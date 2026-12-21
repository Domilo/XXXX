const { nativeImage } = require("electron");
const { imageSizeFromFile } = require("image-size/fromFile");
function palette(img) {
  const buf = img.resize({ width: 42, height: 42 }).toBitmap();
  const buckets = new Map();
  for (let i = 0; i < buf.length; i += 4) {
    if (buf[i + 3] < 150) continue;
    const rgb = [buf[i + 2], buf[i + 1], buf[i]];
    const key = rgb.map((n) => n >> 5).join();
    const bin = buckets.get(key) || { sum: [0, 0, 0], n: 0 };
    rgb.forEach((v, j) => (bin.sum[j] += v));
    bin.n++;
    buckets.set(key, bin);
  }
  const colors = [];
  for (const bin of [...buckets.values()].sort((a, b) => b.n - a.n)) {
    const rgb = bin.sum.map((n) => Math.round(n / bin.n));
    if (colors.every((c) => Math.hypot(...rgb.map((v, j) => v - c[j])) > 50))
      colors.push(rgb);
    if (colors.length === 6) break;
  }
  return colors.map((rgb) => "#" + Buffer.from(rgb).toString("hex"));
}
async function generate(lib, id) {
  const f = lib.file(id);
  let w = null,
    h = null,
    thumb = Buffer.alloc(0),
    colors = [];
  if (f.type === "image")
    try {
      const dim = await imageSizeFromFile(f.path);
      w = dim.width;
      h = dim.height;
    } catch {}
  try {
    let img;
    if (
      ["jpg", "jpeg", "webp", "png", "bmp", "gif", "ico"].includes(f.ext) &&
      w * h > 0 &&
      w * h < 24000000 &&
      f.bytes < 50000000
    )
      img = nativeImage.createFromPath(f.path);
    if (!img || img.isEmpty())
      img = await nativeImage.createThumbnailFromPath(f.path, {
        width: 560,
        height: 560,
      });
    if (!img.isEmpty()) {
      const size = img.getSize();
      if (Math.max(size.width, size.height) > 560)
        img = img.resize(
          size.width > size.height ? { width: 560 } : { height: 560 },
        );
      colors = palette(img);
      thumb = img.toPNG();
      if (thumb.length > 130000) thumb = img.toJPEG(83);
    }
  } catch {}
  const updated = lib.db
    .prepare(
      "UPDATE files SET w=?,h=?,colors=?,thumb=? WHERE id=? AND mtime=? AND bytes=? AND missing=0",
    )
    .run(w, h, JSON.stringify(colors), thumb, id, f.mtime, f.bytes);
  if (updated.changes) return { id, w, h, colors, ready: thumb.length > 0 };
}
module.exports = { generate };
