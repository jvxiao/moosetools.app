/**
 * 生成 favicon 全套尺寸。
 *
 * 为什么需要这一步：Google 抓搜索结果图标时先找 /favicon.ico，没有就只看
 * 页面里声明的位图。之前站上只有一张 32×32 的 SVG，线上 /favicon.ico 是 404，
 * 所以搜索结果里图标位置是空的（见 docs/上线配置.md「站点图标」一节）。
 *
 * 用法：
 *   node scripts/build-icons.mjs [源图路径]
 * 默认读 assets/icon-source/moose-shield-1024.png，写出：
 *   public/favicon.ico            16/32/48 三档，PNG 载荷
 *   public/icons/icon-{48,96,192,512}.png
 *   app/apple-icon.png            180（Next 自动出 /apple-icon.png）
 *
 * 换图只要替换源图后重跑本脚本，不需要改代码。
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import sharp from 'sharp';

const SOURCE = process.argv[2] ?? 'assets/icon-source/moose-shield-1024.png';
const ICO_SIZES = [16, 32, 48];
const PNG_SIZES = [48, 96, 192, 512];

const root = resolve(process.cwd());

async function pngAt(input, size) {
  return sharp(input)
    .resize(size, size, { fit: 'cover', kernel: 'lanczos3' })
    .png({ compressionLevel: 9, palette: false })
    .toBuffer();
}

/** ICO 头 6 字节 + 每张 16 字节目录项 + PNG 数据。Vista 之后的浏览器都认 PNG 载荷。 */
function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);

  const directory = Buffer.alloc(16 * images.length);
  let offset = header.length + directory.length;

  images.forEach((image, index) => {
    const entry = index * 16;
    // 256 在 ICO 里写 0；这里最大 48，直接写实际边长。
    directory.writeUInt8(image.size >= 256 ? 0 : image.size, entry);
    directory.writeUInt8(image.size >= 256 ? 0 : image.size, entry + 1);
    directory.writeUInt8(0, entry + 2); // 调色板数
    directory.writeUInt8(0, entry + 3); // reserved
    directory.writeUInt16LE(1, entry + 4); // color planes
    directory.writeUInt16LE(32, entry + 6); // bits per pixel
    directory.writeUInt32LE(image.data.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += image.data.length;
  });

  return Buffer.concat([header, directory, ...images.map((image) => image.data)]);
}

const source = resolve(root, SOURCE);
const sourceBuffer = await readFile(source);

// 统一成 1024 的正方形源，仓库里不留 1536 的原始文件。
const master = await sharp(sourceBuffer).resize(1024, 1024, { fit: 'cover' }).png().toBuffer();
await writeFile(resolve(root, 'assets/icon-source/moose-shield-1024.png'), master);

await mkdir(resolve(root, 'public/icons'), { recursive: true });

for (const size of PNG_SIZES) {
  const data = await pngAt(master, size);
  await writeFile(resolve(root, `public/icons/icon-${size}.png`), data);
  console.log(`icons/icon-${size}.png  ${data.length} B`);
}

const icoImages = [];
for (const size of ICO_SIZES) {
  icoImages.push({ size, data: await pngAt(master, size) });
}
const ico = buildIco(icoImages);
await writeFile(resolve(root, 'public/favicon.ico'), ico);
console.log(`favicon.ico  ${ico.length} B  (${ICO_SIZES.join('/')})`);

const apple = await pngAt(master, 180);
await writeFile(resolve(root, 'app/apple-icon.png'), apple);
console.log(`app/apple-icon.png  180  ${apple.length} B`);

/**
 * 导航栏用的小标记：图标那块深色底在导航上会变成一个小方块，所以单独导出
 * 透明底的橙色「盾 + 鹿」。
 *
 * 抠法：橙色和底色的差别在色度上——橙的 R 比 B 高出一大截，深色底和白色留白
 * 都几乎没有这个差。于是把 (R - B) 归一化成 alpha：橙留、底透明，抗锯齿的边缘
 * 因为是两者线性混合，alpha 也是线性过渡，缩小后不会出现硬边。
 */
async function buildMark(input, size) {
  const { data, info } = await sharp(input)
    .resize(size, size, { kernel: 'lanczos3' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const out = Buffer.alloc(info.width * info.height * 4);
  const SPAN = 150; // 纯橙的 R-B 大约 158，取 150 让主体直接吃满

  for (let i = 0; i < data.length; i += 4) {
    const chroma = data[i] - data[i + 2];
    const a = Math.max(0, Math.min(1, chroma / SPAN));
    out[i] = data[i];
    out[i + 1] = data[i + 1];
    out[i + 2] = data[i + 2];
    out[i + 3] = Math.round(a * (data[i + 3] / 255) * 255);
  }

  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

for (const size of [64, 128, 256]) {
  const data = await buildMark(master, size);
  await writeFile(resolve(root, `public/icons/mark-${size}.png`), data);
  console.log(`icons/mark-${size}.png  ${data.length} B`);
}