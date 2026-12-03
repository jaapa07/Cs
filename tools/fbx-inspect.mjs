import fs from 'node:fs';
globalThis.self = globalThis; globalThis.window = globalThis;
globalThis.document = { createElementNS: () => ({ style:{}, addEventListener(){}, removeEventListener(){}, getContext: () => null }), createElement: () => ({ style:{}, getContext: () => null }) };
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
for (const f of process.argv.slice(2)) {
  const buf = fs.readFileSync(f);
  const obj = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  let meshes = 0, bones = 0, tris = 0; const boneNames = [];
  obj.traverse(o => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } if (o.isBone) { bones++; boneNames.push(o.name); } });
  console.log(f.split('/').pop(), { meshes, bones, tris, anims: obj.animations.map(a => `${a.name}(${a.duration.toFixed(2)})`) });
  if (process.env.BONES) console.log(boneNames.join(' '));
}
