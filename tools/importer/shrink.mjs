import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
const root = process.argv[2];
const dirs = ['products', 'categories', 'site', 'brand'].map(d => path.join(root, 'src/assets', d));
let n = 0, saved = 0, bad = [];
for (const dir of dirs) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    try {
      const img = sharp(p, { failOn: 'none' });
      const m = await img.metadata();
      if (m.format !== 'jpeg' && m.format !== 'png') bad.push(`${f}:${m.format}`);
      if ((m.width || 0) > 1600 || (m.height || 0) > 1600) {
        const before = fs.statSync(p).size;
        const buf = await sharp(p, { failOn: 'none' }).rotate().resize({ width: 1600, height: 1600, fit: 'inside' })
          .toFormat(m.format === 'png' ? 'png' : 'jpeg', { quality: 85, mozjpeg: true }).toBuffer();
        fs.writeFileSync(p, buf); n++; saved += before - buf.length;
      }
    } catch (e) { bad.push(`${f}:ERR ${e.message}`); }
  }
}
console.log('resized', n, 'saved MB', (saved / 1e6).toFixed(1), 'odd', bad);
