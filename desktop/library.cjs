const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs"),
  fsp = fs.promises,
  path = require("node:path"),
  os = require("node:os");
const formats = {
  image:
    "jpg jpeg png gif bmp webp avif svg heic heif tif tiff psd psb ai eps raw nef cr2 arw dng exr ico",
  video: "mp4 m4v webm mov mkv avi wmv flv ts m2ts mpg mpeg",
  audio: "mp3 wav ogg flac aac m4a opus wma aiff",
  model: "obj stl glb gltf fbx blend 3ds c4d dae ply step stp",
  text: "txt md json csv srt vtt log yaml yml",
  document: "pdf doc docx xls xlsx ppt pptx epub indd fig sketch",
  font: "ttf otf woff woff2",
};
const types = new Map(
  Object.entries(formats).flatMap(([type, s]) =>
    s.split(" ").map((ext) => [ext, type]),
  ),
);
const home = () =>
  process.env.QIJI_HOME ||
  path.join(process.env.APPDATA || os.homedir(), "Qiji", "library");
const clean = (v) => [...new Set(v.map((s) => s.trim()).filter(Boolean))];
const decode = (r) => ({
  ...r,
  tags: JSON.parse(r.tags),
  albums: JSON.parse(r.albums),
  colors: JSON.parse(r.colors),
});
const fields =
  "id,root,rel,name,ext,type,bytes,mtime,CASE WHEN missing OR root IN (SELECT id FROM roots WHERE online=0) THEN 1 ELSE 0 END AS missing,tags,albums,rating,favorite,note,colors,w,h,added";
const overlaps = (a, b) => {
  const rel = path.relative(a, b);
  return (
    rel === "" ||
    (!path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + path.sep))
  );
};
class Library {
  constructor(dir = home()) {
    fs.mkdirSync(dir, { recursive: true });
    this.dir = dir;
    const db = (this.db = new DatabaseSync(path.join(dir, "catalog.sqlite")));
    db.exec(
      "PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;",
    );
    db.exec(
      "CREATE TABLE IF NOT EXISTS roots(id INTEGER PRIMARY KEY AUTOINCREMENT,path TEXT UNIQUE,demo INTEGER DEFAULT 0,online INTEGER DEFAULT 1,scanned INTEGER DEFAULT 0);" +
        "CREATE TABLE IF NOT EXISTS files(id INTEGER PRIMARY KEY AUTOINCREMENT,root INTEGER REFERENCES roots ON DELETE CASCADE,rel TEXT,name TEXT,ext TEXT,type TEXT,bytes INTEGER,mtime INTEGER,identity TEXT,added INTEGER,missing INTEGER DEFAULT 0,tags TEXT DEFAULT '[]',albums TEXT DEFAULT '[]',rating INTEGER DEFAULT 0,favorite INTEGER DEFAULT 0,note TEXT DEFAULT '',colors TEXT DEFAULT '[]',w INTEGER,h INTEGER,thumb BLOB,UNIQUE(root,rel));" +
        "CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT)",
    );
  }
  transaction(fn) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const r = fn();
      this.db.exec("COMMIT");
      return r;
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
  roots() {
    return this.db.prepare("SELECT * FROM roots ORDER BY demo,id").all();
  }
  list() {
    return this.db
      .prepare("SELECT " + fields + " FROM files ORDER BY added DESC,id")
      .all()
      .map(decode);
  }
  file(id) {
    const row = this.db
      .prepare(
        "SELECT f.rel,r.path,f.ext,f.type,f.missing,f.mtime,f.bytes FROM files f JOIN roots r ON r.id=f.root WHERE f.id=?",
      )
      .get(id);
    if (!row) throw Error("资源已移除");
    return { ...row, path: path.join(row.path, row.rel) };
  }
  edit(ids, patch) {
    const read = this.db.prepare("SELECT " + fields + " FROM files WHERE id=?");
    const update = this.db.prepare(
      "UPDATE files SET note=?,tags=?,albums=?,rating=?,favorite=? WHERE id=?",
    );
    return this.transaction(() =>
      ids.map((id) => {
        const row = read.get(id);
        if (!row) throw Error("文件不存在");
        const item = decode(row);
        for (const k of ["tags", "albums"]) {
          if (k in patch) item[k] = clean(patch[k]);
          if (patch["add" + k])
            item[k] = clean([...item[k], ...patch["add" + k]]);
          if (patch["remove" + k])
            item[k] = item[k].filter((x) => !patch["remove" + k].includes(x));
        }
        if (
          Number.isInteger(patch.rating) &&
          patch.rating >= 0 &&
          patch.rating <= 5
        )
          item.rating = patch.rating;
        if (typeof patch.note === "string") item.note = patch.note;
        if ("favorite" in patch) item.favorite = Number(!!patch.favorite);
        update.run(
          item.note,
          JSON.stringify(item.tags),
          JSON.stringify(item.albums),
          item.rating,
          item.favorite,
          id,
        );
        return item;
      }),
    );
  }
  remove(id) {
    this.db.prepare("DELETE FROM roots WHERE id=?").run(id);
  }
  seed(dir, force = false) {
    const db = this.db;
    if (
      !force &&
      db.prepare("SELECT 1 FROM settings WHERE key='initialized'").get()
    ) {
      db.prepare("UPDATE roots SET path=? WHERE demo=1").run(dir);
      return;
    }
    if (this.roots().some((r) => r.demo)) return;
    const entries = JSON.parse(
      fs.readFileSync(path.join(dir, "catalog.json"), "utf8"),
    );
    this.transaction(() => {
      const id = db
        .prepare("INSERT INTO roots(path,demo,scanned) VALUES(?,1,?)")
        .run(dir, Date.now()).lastInsertRowid;
      const insert = db.prepare(
        "INSERT INTO files(root,rel,name,ext,type,bytes,mtime,added,tags,albums,note,favorite,rating) VALUES(?,?,?,'jpg','image',?,?,0,?,?,?,?,?)",
      );
      for (const a of entries) {
        const s = fs.statSync(path.join(dir, a.file));
        insert.run(
          id,
          a.file,
          path.parse(a.file).name,
          s.size,
          Math.trunc(s.mtimeMs),
          JSON.stringify(a.tags),
          JSON.stringify(a.albums),
          a.note,
          +a.favorite,
          a.rating,
        );
      }
      db.exec("INSERT OR REPLACE INTO settings VALUES('initialized','1')");
    });
  }
  async scan(input, progress = () => {}) {
    const known =
      typeof input === "number"
        ? this.roots().find((r) => r.id === input)
        : null;
    if (typeof input === "number" && !known) throw Error("目录已移除");
    if (known?.demo) return;
    let dir;
    try {
      dir = await fsp.realpath(known ? known.path : path.resolve(input));
      await fsp.access(dir, fs.constants.R_OK);
    } catch (e) {
      if (known)
        this.db.prepare("UPDATE roots SET online=0 WHERE id=?").run(known.id);
      throw Error("无法读取目录，请检查磁盘连接或权限");
    }
    const files = [],
      errors = [];
    async function walk(base) {
      let entries;
      try {
        entries = await fsp.readdir(base, { withFileTypes: true });
      } catch (e) {
        if (base === dir) throw e;
        errors.push(base);
        return;
      }
      for (const entry of entries) {
        const full = path.join(base, entry.name);
        if (entry.isSymbolicLink()) continue;
        if (entry.isDirectory()) {
          if (
            ![
              ".git",
              "node_modules",
              "$RECYCLE.BIN",
              "System Volume Information",
            ].includes(entry.name)
          )
            await walk(full);
          continue;
        }
        const { name, ext: suffix } = path.parse(full),
          ext = suffix.slice(1).toLowerCase(),
          type = types.get(ext);
        if (!type || !entry.isFile()) continue;
        try {
          const s = await fsp.stat(full, { bigint: true });
          files.push({
            rel: path.relative(dir, full),
            name,
            ext,
            type,
            bytes: Number(s.size),
            mtime: Number(s.mtimeMs),
            key:
              s.ino && s.nlink === 1n
                ? [s.dev, s.ino, s.birthtimeMs].join("/")
                : null,
          });
          if (files.length % 100 === 0) progress(files.length);
        } catch {
          errors.push(full);
        }
      }
    }
    const check = () => {
      for (const r of this.roots()) {
        if (r.id === known?.id) continue;
        if (overlaps(dir, r.path) || overlaps(r.path, dir))
          throw Error("与已挂载的目录重复或嵌套，请刷新已有目录");
      }
    };
    check();
    await walk(dir);
    const db = this.db;
    return this.transaction(() => {
      check();
      const now = Date.now();
      const root = known
        ? known.id
        : db.prepare("INSERT INTO roots(path) VALUES(?)").run(dir)
            .lastInsertRowid;
      const old = db
        .prepare("SELECT id,rel,identity,mtime,bytes FROM files WHERE root=?")
        .all(root);
      const byPath = new Map(old.map((r) => [r.rel, r]));
      const current = new Set(files.map((f) => f.rel));
      const byKey = new Map(
        old
          .filter((r) => r.identity && !current.has(r.rel))
          .map((r) => [r.identity, r]),
      );
      const add = db.prepare(
        "INSERT INTO files(root,rel,name,ext,type,bytes,mtime,identity,added) VALUES(?,?,?,?,?,?,?,?,?)",
      );
      const replace = db.prepare(
        "UPDATE files SET rel=?,name=?,ext=?,type=?,bytes=?,mtime=?,identity=?,missing=0 WHERE id=?",
      );
      const reset = db.prepare(
        "UPDATE files SET thumb=NULL,w=NULL,h=NULL,colors='[]' WHERE id=?",
      );
      db.prepare("UPDATE files SET missing=1 WHERE root=?").run(root);
      let count = 0;
      for (const f of files) {
        const row = byPath.get(f.rel) || byKey.get(f.key);
        const args = [f.rel, f.name, f.ext, f.type, f.bytes, f.mtime, f.key];
        if (row) {
          byKey.delete(f.key);
          replace.run(...args, row.id);
          if (
            row.bytes !== f.bytes ||
            row.mtime !== f.mtime ||
            row.identity !== f.key
          )
            reset.run(row.id);
        } else {
          add.run(root, ...args, now);
          count++;
        }
      }
      db.prepare("UPDATE roots SET online=1,scanned=? WHERE id=?").run(
        now,
        root,
      );
      return {
        root,
        total: files.length,
        added: count,
        skipped: errors.length,
      };
    });
  }
}
module.exports = { Library, home, formats };
