const { Library } = require("./library.cjs");
async function run() {
  const [cmd, arg] = process.argv.slice(2);
  const lib = new Library();
  try {
    switch (cmd) {
      case "scan":
        if (!arg) throw Error("请指定目录");
        return await lib.scan(arg);
      case "refresh": {
        const result = [];
        for (const r of lib.roots())
          if (!r.demo) result.push(await lib.scan(r.id));
        return result;
      }
      case "roots":
        return lib.roots();
      case "find":
        return lib.list().filter((f) =>
          [f.name, f.rel, ...f.tags, ...f.albums, f.note]
            .join(" ")
            .toLowerCase()
            .includes((arg || "").toLowerCase()),
        );
      default:
        throw Error(
          "用法: node desktop/cli.cjs roots | scan <目录> | refresh | find [关键词]",
        );
    }
  } finally {
    lib.db.close();
  }
}
run()
  .then((result) => console.log(JSON.stringify(result, null, 2)))
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
