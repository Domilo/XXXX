const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { Library } = require("../desktop/library.cjs");
function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "qiji-test-"));
  const lib = new Library(path.join(dir, "db")),
    root = path.join(dir, "素材");
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(root, "abc.txt"), "hello");
  t.after(() => {
    lib.db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return { lib, root, dir };
}
test("递归扫描、跳过未知格式、拒绝重复挂载", async (t) => {
  const { lib, root, dir } = setup(t);
  fs.mkdirSync(path.join(root, "sub"));
  fs.writeFileSync(path.join(root, "sub", "A.OBJ"), "# obj");
  fs.writeFileSync(path.join(root, "ignore.exe"), "");
  const report = await lib.scan(root);
  assert.equal(report.total, 2);
  assert.equal((await lib.scan(report.root)).added, 0);
  for (const p of [root, dir, path.join(root, "sub")])
    await assert.rejects(lib.scan(p), /重复/);
  assert.equal(lib.list().find((a) => a.ext === "obj").type, "model");
});
test("保持改名文件的标注，移除目录不删除原文件", async (t) => {
  const { lib, root } = setup(t);
  const report = await lib.scan(root);
  const id = lib.list()[0].id;
  lib.edit([id], {
    tags: ["图", "图", "  测试 "],
    albums: ["A"],
    note: "中文",
    favorite: true,
    rating: 5,
  });
  fs.renameSync(path.join(root, "abc.txt"), path.join(root, "改名.txt"));
  await lib.scan(report.root);
  const [a] = lib.list();
  assert.equal(a.rel, "改名.txt");
  assert.equal(a.id, id);
  assert.equal(a.note, "中文");
  assert.deepEqual(a.tags, ["图", "测试"]);
  const reopened = new Library(lib.dir);
  assert.equal(reopened.list()[0].rating, 5);
  reopened.db.close();
  lib.remove(report.root);
  assert.equal(lib.list().length, 0);
  assert.equal(fs.readFileSync(path.join(root, "改名.txt"), "utf8"), "hello");
});
test("离线目录、单文件丢失与恢复", async (t) => {
  const { lib, root } = setup(t);
  const report = await lib.scan(root);
  lib.edit([lib.list()[0].id], { note: "保留" });
  fs.renameSync(root, root + "x");
  await assert.rejects(lib.scan(report.root));
  assert.equal(lib.roots()[0].online, 0);
  assert.equal(lib.list()[0].missing, 1);
  fs.renameSync(root + "x", root);
  fs.renameSync(path.join(root, "abc.txt"), root + ".txt");
  await lib.scan(report.root);
  assert.equal(lib.list()[0].missing, 1);
  fs.renameSync(root + ".txt", path.join(root, "abc.txt"));
  await lib.scan(report.root);
  assert.equal(lib.list()[0].missing, 0);
  assert.equal(lib.list()[0].note, "保留");
});
test("示例库可移除与重建，批量修改原子提交", (t) => {
  const { lib } = setup(t);
  const samples = path.resolve("samples");
  lib.seed(samples);
  assert.equal(lib.list().length, 16);
  const ids = lib.list().map((a) => a.id);
  assert.throws(() => lib.edit([...ids, 9999], { addtags: ["X"] }));
  assert.equal(lib.list()[0].tags.includes("X"), false);
  lib.edit(ids, { addtags: ["X"], addalbums: ["测试"] });
  assert(
    lib.list().every((a) => a.tags.includes("X") && a.albums.includes("测试")),
  );
  lib.remove(lib.roots()[0].id);
  lib.seed(samples);
  assert.equal(lib.list().length, 0);
  lib.seed(samples, true);
  assert.equal(lib.list().length, 16);
});
