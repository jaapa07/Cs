// Converte cada .glb de uma pasta em glTF JSON (.glb.json) com o buffer binário embutido em data URI e remove o .glb.
// Uso: node tools/glb2json.mjs dist-web/assets/models
import fs from 'node:fs'; import path from 'node:path';
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
let n = 0;
for (const f of walk(process.argv[2]).filter(f => f.endsWith('.glb'))) {
  const b = fs.readFileSync(f);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('não é GLB: ' + f);
  let off = 12, json = null, bin = null;
  while (off < b.length) {
    const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4), data = b.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8')); else if (type === 0x004e4942) bin = data;
    off += 8 + len;
  }
  if (bin && json.buffers?.length) {
    const i = 0; // pela especificação GLB, o bloco BIN é sempre buffers[0]
    json.buffers[i].uri = 'data:application/octet-stream;base64,' + bin.toString('base64');
  }
  fs.writeFileSync(f + '.json', JSON.stringify(json)); fs.unlinkSync(f); n++;
}
console.log('convertidos', n);
