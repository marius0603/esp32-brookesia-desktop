// Encode the existing desktop artwork as LVGL 9 native pixel buffers.
// The alpha plane of RGB565A8 follows all color rows, without row padding.
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const root = path.resolve(__dirname, '../packages/resources/square-home/shell/images');

async function encode(name, alpha) {
  const file = path.join(root, 'home-' + name);
  const { data, info } = await sharp(file + '.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width, height} = info;
  const count = width * height;
  const bin = Buffer.alloc(12 + count * (alpha ? 3 : 2));
  bin[0] = 0x19;
  bin[1] = alpha ? 0x14 : 0x12;
  bin.writeUInt16LE(width, 4);
  bin.writeUInt16LE(height, 6);
  bin.writeUInt16LE(width * 2, 8);
  for (let i = 0; i < count; ++i) {
    const p = i * 4;
    const rgb = ((data[p] >> 3) << 11) | ((data[p+1] >> 2) << 5) | (data[p+2] >> 3);
    bin.writeUInt16LE(rgb, 12 + i * 2);
    if (alpha) bin[12 + count * 2 + i] = data[p+3];
    else if (data[p+3] !== 255) throw Error('Expected an opaque background');
  }
  fs.writeFileSync(file + '.bin', bin);
}
Promise.all([encode('coast', false), encode('book', true), encode('ocean', true)])
  .catch(error => { console.error(error); process.exitCode = 1; });
