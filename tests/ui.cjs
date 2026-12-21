const { _electron } = require("playwright-core"),
  fs = require("fs"),
  path = require("path"),
  os = require("os"),
  assert = require("node:assert/strict");
const { Library } = require("../desktop/library.cjs");
async function check() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "qiji-ui-"));
  const home = path.join(dir, "home"),
    assets = path.join(dir, "fixtures");
  fs.mkdirSync(assets);
  fs.mkdirSync(path.join(assets, "子目录"));
  fs.writeFileSync(path.join(assets, "子目录", "文字.txt"), "你好栖集");
  fs.writeFileSync(
    path.join(assets, "三角.obj"),
    "v 0 0 0\nv 1 0 0\nv 1 1 0\nf 1 2 3\n",
  );
  fs.copyFileSync("samples/神奈川冲浪里.jpg", path.join(assets, "Test.jpg"));
  if (process.env.QIJI_FIXTURES)
    fs.cpSync(process.env.QIJI_FIXTURES, assets, { recursive: true });
  const app = await _electron.launch({
    executablePath: process.argv[2] || require("electron"),
    args: process.argv[2] ? [] : ["."],
    env: { ...process.env, QIJI_HOME: home },
    timeout: 15000,
  });
  try {
    const w = await app.firstWindow({ timeout: 10000 });
    w.setDefaultTimeout(6000);
    w.on("console", (msg) => {
      if (msg.type() === "error") console.log(msg.text().slice(0, 280));
    });
    w.on("pageerror", (e) => console.log(e.message));
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(1430, 900),
    );
    await w.waitForFunction(
      () =>
        document.querySelectorAll("article img").length === 16 &&
        document.querySelector("article img")?.naturalWidth > 0,
    );
    if (process.env.QIJI_SCREENSHOTS)
      await w.screenshot({ path: "docs/library.png" });
    const first = w.locator("article").first();
    await first.click();
    if (process.env.QIJI_SCREENSHOTS)
      await w.screenshot({ path: "docs/inspector.png" });
    await w.locator(".detail form input").first().fill("测试,渲染");
    await w.locator(".detail form input").first().press("Enter");
    await w.locator(".chips button").getByText("渲染").waitFor();
    await w.locator("textarea").fill("abc笔记");
    await w.locator("textarea").blur();
    await w.locator(".search input").fill("渲染 abc");
    await w.waitForFunction(
      () => document.querySelectorAll("article").length === 1,
    );
    await w.locator(".search input").fill("");
    await w.locator(".search input").blur();
    await w.keyboard.press("Space");
    await w.waitForFunction(
      () => document.querySelector(".viewer img")?.naturalWidth > 0,
    );
    await w.keyboard.press("Escape");
    await w.keyboard.press("Escape");
    await w.locator("article").nth(4).dblclick();
    await w
      .locator(".viewer")
      .getByText("巴黎街道，雨天.jpg", { exact: true })
      .waitFor();
    await w.keyboard.press("Escape");
    await w.keyboard.press("Escape");
    await w.locator('[title="瀑布流"]').click();
    await w.locator(".masonry").waitFor();
    await w.locator('[title="列表"]').click();
    await app.evaluate(({ dialog }, dir) => {
      dialog.showOpenDialog = async () => ({ filePaths: [dir] });
    }, assets);
    await w.locator(".top .primary").click();
    await w.locator('.nav[title="fixtures"]').click();
    console.log("scanned", await w.locator("article").count());
    await w.locator('.treeLine button[title="子目录"]').click();
    assert.equal(await w.locator("article").count(), 1);
    await w.locator('.nav[title="fixtures"]').click();
    for (const [kind, condition] of [
      ["文本", () => document.querySelector("pre")?.innerText.includes("你好")],
      ["模型", () => document.querySelector(".stage canvas")?.width > 0],
      ["文档", () => document.querySelector(".pdf canvas")?.width > 300],
      ["视频", () => document.querySelector("video")?.readyState >= 2],
      ["音频", () => document.querySelector("audio")?.readyState >= 2],
    ]) {
      if (!process.env.QIJI_FIXTURES && ["视频", "音频", "文档"].includes(kind))
        continue;
      await w.locator(".tabs").getByText(kind, { exact: true }).click();
      await first.dblclick();
      try {
        await w.waitForFunction(condition);
        console.log(kind, "OK");
      } catch (e) {
        console.log(await w.locator("body").innerText());
        throw e;
      }
      await w.keyboard.press("Escape");
    }
    await w.getByTitle("资源库管理").click();
    const backup = path.join(dir, "copy.sqlite");
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async () => ({ filePath });
    }, backup);
    await w.getByText("备份数据库").click();
    await w.getByText("备份已保存").waitFor();
    assert(fs.statSync(backup).size > 100);
    console.log("backup OK");
  } finally {
    await app.close();
  }
  const lib = new Library(home);
  assert.equal(lib.list().find((f) => f.tags.includes("渲染")).note, "abc笔记");
  lib.db.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
check().catch((e) => {
  console.error(e);
  process.exit(1);
});
