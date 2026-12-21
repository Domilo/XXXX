const { Resvg } = require("@resvg/resvg-js"),
  fs = require("fs");
const bytes = new Resvg(fs.readFileSync("icon.svg")).render().asPng();
fs.writeFileSync("icon.png", bytes);
const header = Buffer.from(
  "00000100010000000000010020000000000016000000",
  "hex",
);
header.writeUInt32LE(bytes.length, 14);
fs.writeFileSync("icon.ico", Buffer.concat([header, bytes]));
