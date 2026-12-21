const {
  app,
  BrowserWindow,
  ipcMain,
  protocol,
  net,
  shell,
  dialog,
  clipboard,
  session,
  nativeImage,
} = require("electron");
const path = require("node:path"),
  fs = require("node:fs"),
  { pathToFileURL } = require("node:url"),
  { backup } = require("node:sqlite");
const { Library } = require("./library.cjs"),
  { generate } = require("./preview.cjs");
const devHome = process.env.QIJI_HOME;
if (devHome) fs.mkdirSync(devHome, { recursive: true });
if (devHome) app.setPath("userData", path.resolve(devHome));
app.setName("Qiji");
const samples = app.isPackaged
  ? path.join(process.resourcesPath, "samples")
  : path.resolve(__dirname, "../samples");
const icon = path.resolve(__dirname, "../icon.png");
let win,
  lib,
  scanning = false,
  rendering = false,
  repeat = false;
protocol.registerSchemesAsPrivileged([
  {
    scheme: "vault",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
    },
  },
]);
const send = (channel, data) => {
  if (win && !win.isDestroyed()) win.webContents.send(channel, data);
};
async function thumbnails() {
  if (rendering) {
    repeat = true;
    return;
  }
  rendering = true;
  try {
    do {
      repeat = false;
      const files = lib.db
        .prepare(
          "SELECT f.id FROM files f JOIN roots r ON f.root=r.id WHERE f.thumb IS NULL AND f.missing=0 AND r.online AND f.type IN ('image','video') ORDER BY f.added DESC,f.id",
        )
        .all();
      let batch = [];
      for (const { id } of files) {
        if (!win || win.isDestroyed()) break;
        const result = await generate(lib, id).catch(() => null);
        if (result) batch.push(result);
        if (batch.length >= 24 || (files.length > 24 && id === files[7].id)) {
          send("thumbs", batch);
          batch = [];
        }
        await new Promise((resolve) => setImmediate(resolve));
      }
      if (batch.length) send("thumbs", batch);
    } while (repeat);
  } finally {
    rendering = false;
  }
}
async function scan(targets) {
  if (scanning) throw Error("正在扫描，请稍候");
  scanning = true;
  const messages = [];
  try {
    for (const t of targets) {
      try {
        const report = await lib.scan(t, (n) =>
          send("progress", "正在扫描 · " + n + " 项"),
        );
        if (report)
          messages.push(
            "找到 " +
              report.total +
              " 项，新增 " +
              report.added +
              " 项" +
              (report.skipped
                ? "，跳过 " + report.skipped + " 个无法读取的项目"
                : ""),
          );
      } catch (e) {
        messages.push(e.message);
      }
    }
    return messages.join(" · ") || "已刷新";
  } finally {
    scanning = false;
  }
}
async function resource(req) {
  try {
    const u = new URL(req.url),
      id = Number(u.pathname.slice(1));
    if (!Number.isSafeInteger(id)) throw Error();
    if (u.hostname === "thumb") {
      const blob = lib.db
        .prepare("SELECT thumb FROM files WHERE id=?")
        .get(id)?.thumb;
      if (!blob?.length) throw Error();
      return new Response(blob, {
        headers: {
          "Content-Type": blob[0] === 137 ? "image/png" : "image/jpeg",
          "Cache-Control": "no-store",
        },
      });
    }
    if (u.hostname !== "file") throw Error();
    const f = lib.file(id);
    if (
      f.missing ||
      !["image", "audio", "video", "document", "font", "model"].includes(f.type)
    )
      throw Error();
    const headers = {};
    if (req.headers.has("range")) headers.Range = req.headers.get("range");
    const res = await net.fetch(pathToFileURL(f.path).href, { headers });
    const h = new Headers(res.headers);
    h.set("Access-Control-Allow-Origin", "*");
    h.set(
      "Content-Security-Policy",
      "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    );
    return new Response(res.body, { status: res.status, headers: h });
  } catch {
    return new Response(null, { status: 404 });
  }
}
function handlers() {
  const actions = {
    list: () => {
      const ready = new Set(
        lib.db
          .prepare("SELECT id FROM files WHERE length(thumb)>0")
          .all()
          .map((x) => x.id),
      );
      const data = {
        dir: lib.dir,
        roots: lib.roots(),
        files: lib.list().map((f) => ({ ...f, ready: ready.has(f.id) })),
      };
      setImmediate(thumbnails);
      return data;
    },
    pick: async () => {
      const result = await dialog.showOpenDialog(win, {
        title: "挂载素材目录",
        properties: ["openDirectory", "multiSelections"],
      });
      if (!result.canceled) return scan(result.filePaths);
    },
    drop: async (dir) => {
      if (!dir || !(await fs.promises.stat(dir)).isDirectory())
        throw Error("请拖入文件夹");
      return scan([dir]);
    },
    refresh: (id) =>
      scan(
        id
          ? [id]
          : lib
              .roots()
              .filter((r) => !r.demo)
              .map((r) => r.id),
      ),
    demo: () => lib.seed(samples, true),
    remove: (id) => {
      if (scanning) throw Error("请等待扫描完成");
      lib.remove(id);
    },
    edit: (ids, patch) => lib.edit(ids, patch),
    reveal: (id) => shell.showItemInFolder(lib.file(id).path),
    copy: (value) => clipboard.writeText(String(value)),
    read: async (id) => {
      const f = lib.file(id);
      if (f.type !== "text") throw Error();
      const file = await fs.promises.open(f.path);
      try {
        const buf = Buffer.alloc(256 * 1024);
        const { bytesRead } = await file.read(buf);
        return (
          buf.subarray(0, bytesRead).toString("utf8") +
          (f.bytes > buf.length ? "\n… 仅显示前 256 KiB" : "")
        );
      } finally {
        await file.close();
      }
    },
    backup: async () => {
      const result = await dialog.showSaveDialog(win, {
        title: "备份索引、标签、缩略图和备注",
        defaultPath: "Qiji-" + Date.now() + ".sqlite",
        filters: [{ name: "SQLite", extensions: ["sqlite"] }],
      });
      if (result.canceled) return;
      if (fs.existsSync(result.filePath))
        throw Error("为保护已有文件，请用新文件名保存");
      await backup(lib.db, result.filePath);
      return "备份已保存";
    },
  };
  for (const [key, fn] of Object.entries(actions))
    ipcMain.handle(key, (e, ...args) => {
      if (e.senderFrame !== win.webContents.mainFrame) throw Error("无权访问");
      return fn(...args);
    });
  ipcMain.on("drag", (e, id) => {
    try {
      const file = lib.file(id).path;
      if (fs.existsSync(file))
        e.sender.startDrag({
          file,
          icon: nativeImage.createFromPath(icon).resize({ width: 40 }),
        });
    } catch {}
  });
}
async function launch() {
  lib = new Library();
  lib.seed(samples);
  protocol.handle("vault", resource);
  session.defaultSession.setPermissionRequestHandler((_, __, done) =>
    done(false),
  );
  handlers();
  win = new BrowserWindow({
    width: 1480,
    height: 945,
    minWidth: 1030,
    minHeight: 690,
    show: false,
    backgroundColor: "#fafbf9",
    icon,
    titleBarStyle: "hidden",
    titleBarOverlay: { color: "#ffffff", symbolColor: "#34443e", height: 58 },
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });
  win.removeMenu();
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.once("ready-to-show", () => win.show());
  await win.loadFile(path.resolve(__dirname, "../dist/index.html"));
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (win) {
      win.restore();
      win.focus();
    }
  });
  app.on("window-all-closed", () => app.quit());
  app
    .whenReady()
    .then(launch)
    .catch((err) => {
      dialog.showErrorBox("栖集启动失败", err.message);
      app.quit();
    });
}
