import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
const q = new URLSearchParams(location.search);
const files = (q.get('f') || '').split(',').filter(Boolean);
const cols = Number(q.get('cols') || 6), anim = q.get('anim');
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); document.body.prepend(r.domElement);
r.toneMapping = THREE.ACESFilmicToneMapping;
const s = new THREE.Scene(); s.background = new THREE.Color('#3a3f47');
s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
const sun = new THREE.DirectionalLight('#fff', 2); sun.position.set(3, 6, 4); s.add(sun);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const rows = Math.ceil(files.length / cols); const cellW = innerWidth / cols, cellH = innerHeight / rows;
const views = []; const info = [];
for (const [i, f] of files.entries()) {
  try {
    const g = await loader.loadAsync('/assets/' + f);
    const root = g.scene; const sc = new THREE.Scene(); sc.add(root);
    if (anim && g.animations.length) { const m = new THREE.AnimationMixer(root); const c = THREE.AnimationClip.findByName(g.animations, anim) || g.animations[0]; m.clipAction(c).play(); m.update(Number(q.get('t') || 0.3)); }
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root); const size = box.getSize(new THREE.Vector3()); const c = box.getCenter(new THREE.Vector3());
    const d = Math.max(size.x, size.y, size.z) * 1.3 || 1;
    const cam = new THREE.PerspectiveCamera(40, cellW / cellH, d / 100, d * 20);
    const yaw = Number(q.get('yaw') || 0.6);
    cam.position.set(c.x + Math.sin(yaw) * d * 1.4, c.y + d * 0.35, c.z + Math.cos(yaw) * d * 1.4); cam.lookAt(c);
    views.push({ sc, cam, i });
    info.push(`${f} [${size.x.toFixed(2)}×${size.y.toFixed(2)}×${size.z.toFixed(2)}] anims:${g.animations.length}`);
    const lab = document.createElement('div'); lab.style.cssText = `position:absolute;left:${(i % cols) * cellW + 4}px;top:${Math.floor(i / cols) * cellH + 4}px`;
    lab.textContent = `${f.split('/').pop()} ${size.x.toFixed(2)}×${size.y.toFixed(2)}×${size.z.toFixed(2)}`; document.getElementById('l').append(lab);
  } catch (e) { info.push(f + ' ERRO ' + e.message); }
}
r.setScissorTest(true); r.autoClear = false;
for (const v of views) {
  const x = (v.i % cols) * cellW, y = innerHeight - (Math.floor(v.i / cols) + 1) * cellH;
  r.setViewport(x, y, cellW, cellH); r.setScissor(x, y, cellW, cellH);
  v.sc.background = s.background; v.sc.environment = s.environment; v.sc.add(sun.clone());
  r.clear(); r.render(v.sc, v.cam);
}
window.__info = info; window.__done = true;
