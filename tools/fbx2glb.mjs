// Converte FBX (CC0, Quaternius/Kenney) em GLB usando o FBXLoader e o GLTFExporter do three.js.
// Uso: node tools/fbx2glb.mjs entrada.fbx saida.glb [--anims]
import fs from 'node:fs';
globalThis.self = globalThis; globalThis.window = globalThis;
globalThis.document = { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => null }), createElement: () => ({ style: {}, getContext: () => null }) };
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend?.(); this.onload?.(); }); } readAsDataURL(b) { b.arrayBuffer().then(r => { this.result = 'data:application/octet-stream;base64,' + Buffer.from(r).toString('base64'); this.onloadend?.(); this.onload?.(); }); } };
const THREE = await import('three');
const { FBXLoader } = await import('./FBXLoaderPatched.js');
const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
const [inp, out] = process.argv.slice(2);
const keepAnims = process.argv.includes('--anims');
const buf = fs.readFileSync(inp);
const origWarn = console.warn; console.warn = () => {};
const obj = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
console.warn = origWarn;
// materiais: FBX vem como Phong; convertemos para Standard mantendo a cor
obj.traverse(o => {
  if (!o.isMesh) return;
  const NAMED = { black: '#1d1e20', metal: '#5a5d62', lightmetal: '#8a8d92', darkmetal: '#2e3033', lightwood: '#8a5a33', darkwood: '#4a2e1a', wood: '#6b4426', bulletyellow: '#c9a030', bulletorange: '#b8622a', barrels: '#2b2c2e', grey: '#5d5f63', gray: '#5d5f63', white: '#d8d8d8', brown: '#5b3a22' };
  const pick = m => { const c = m.color; const white = !c || (c.r > 0.99 && c.g > 0.99 && c.b > 0.99); const k = (m.name || '').toLowerCase().replace(/[^a-z]/g, ''); return white && NAMED[k] ? new THREE.Color(NAMED[k]) : (c?.clone() ?? new THREE.Color(1, 1, 1)); };
  const conv = m => new THREE.MeshStandardMaterial({ name: m.name, color: pick(m), roughness: 0.75, metalness: /metal|gun|steel|iron/i.test(m.name) ? 0.6 : 0.05, map: m.map ?? null });
  o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  // FBX ASCII da Kenney: índices de material chegam como caracteres ("0", ","); normalizamos
  if (!Array.isArray(o.material)) o.geometry.clearGroups();
  else { const n = o.material.length; let last = 0; for (const g of o.geometry.groups) { let v = Number(g.materialIndex); if (!Number.isFinite(v)) v = last; v = Math.min(Math.max(0, v), n - 1); g.materialIndex = last = v; } if (!o.geometry.groups.length) o.material = o.material[0]; }
});
// une grupos repetidos (FBX costuma gerar um grupo por face): reordena triângulos por material → 1 draw call por material
obj.traverse(o => {
  if (!o.isMesh || !Array.isArray(o.material)) return;
  let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; const nMat = o.material.length;
  if (g.groups.length <= nMat) return;
  const buckets = Array.from({ length: nMat }, () => []);
  for (const gr of g.groups) buckets[gr.materialIndex].push(gr);
  const out = new THREE.BufferGeometry(); let cursor = 0; const newGroups = [];
  for (const [name, attr] of Object.entries(g.attributes)) {
    const isz = attr.itemSize; const arr = new attr.array.constructor(attr.array.length); let w = 0;
    for (const b of buckets) for (const gr of b) { arr.set(attr.array.subarray(gr.start * isz, (gr.start + gr.count) * isz), w); w += gr.count * isz; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, isz, attr.normalized));
  }
  buckets.forEach((b, mi) => { const n = b.reduce((s, gr) => s + gr.count, 0); if (n) newGroups.push({ start: cursor, count: n, materialIndex: mi }); cursor += n; });
  for (const ng of newGroups) out.addGroup(ng.start, ng.count, ng.materialIndex);
  o.geometry = out;
});
const exporter = new GLTFExporter();
const result = await exporter.parseAsync(obj, { binary: true, animations: keepAnims ? obj.animations : [], onlyVisible: true });
fs.writeFileSync(out, Buffer.from(result));
console.log('ok', out, (result.byteLength / 1024).toFixed(1) + ' KB', keepAnims ? obj.animations.map(a => a.name).join(',') : '');
