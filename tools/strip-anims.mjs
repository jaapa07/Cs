// Remove animações não usadas pelo jogo dos personagens (reduz o download) e recomprime com meshopt.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, meshopt, resample } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
const KEEP = new Set(['Death', 'HitRecieve', 'HitRecieve_2', 'Idle', 'Idle_Gun', 'Idle_Gun_Shoot', 'Idle_Neutral', 'Interact', 'Run', 'Run_Back', 'Run_Left', 'Run_Right', 'Walk', 'Wave']);
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
for (const f of process.argv.slice(2)) {
  const before = fs.statSync(f).size;
  const doc = await io.read(f);
  for (const a of doc.getRoot().listAnimations()) if (!KEEP.has(a.getName())) a.dispose();
  await doc.transform(resample({ tolerance: 0.0005 }), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(f, doc);
  console.log(f, (before / 1024).toFixed(0) + 'KB →', (fs.statSync(f).size / 1024).toFixed(0) + 'KB');
}
