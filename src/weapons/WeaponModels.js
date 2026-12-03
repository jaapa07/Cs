import * as THREE from 'three';
import { Assets } from '../core/Assets.js';
import { WEAPONS } from '../data/weapons.js';
import { SKINS } from '../core/Progression.js';

const protoCache = new Map();

/** Textura de desgaste (riscos e manchas) usada como roughnessMap: tira o aspecto de plástico liso das armas. */
let wearTex = null;
function wearTexture() {
  if (wearTex) return wearTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const v = 140 + Math.random() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},0.25)`; g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 6, 2 + Math.random() * 6); }
  g.lineWidth = 0.7;
  for (let i = 0; i < 160; i++) { const v = 60 + Math.random() * 70 | 0; g.strokeStyle = `rgba(${v},${v},${v},0.55)`; g.beginPath(); const x = Math.random() * 256, y = Math.random() * 256, a = Math.random() * 6.28, l = 6 + Math.random() * 26; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  wearTex = new THREE.CanvasTexture(c); wearTex.wrapS = wearTex.wrapT = THREE.RepeatWrapping; wearTex.repeat.set(3, 3);
  return wearTex;
}

/**
 * Constrói um protótipo da arma normalizado: origem na empunhadura, cano para −Z, +Y para cima.
 * userData: muzzle (Vector3), fore (Vector3|null), length, height, magazine (Object3D|null)
 */
export async function weaponPrototype(id, skinId = 'padrao') {
  const key = id + ':' + skinId;
  if (protoCache.has(key)) return protoCache.get(key);
  const p = (async () => {
    const def = WEAPONS[id];
    const src = await Assets.instance(def.model);
    const skin = SKINS.find(s => s.id === skinId)?.colors;
    src.rotation.set(...def.rot); src.updateMatrixWorld(true);
    // materiais: tinta da arma + skin do jogador
    src.traverse(o => {
      if (!o.isMesh) return;
      o.material = [o.material].flat().map(m => {
        const n = m.clone(); n.userData = { shared: true };
        const tint = def.tint?.[m.name] ?? def.tint?.['*'];
        if (tint) n.color.set(tint);
        if (skin && /Main|White/.test(m.name)) n.color.set(m.name === 'Main' ? skin[0] : skin[1]);
        const polymer = /Main|Wood/.test(m.name);
        n.metalness = polymer ? 0.05 : 0.4; n.roughness = polymer ? 0.8 : 0.6; n.roughnessMap = wearTexture(); n.envMapIntensity = polymer ? 0.3 : 0.4;
        if (!polymer && n.color.getHSL({}).l > 0.12) n.color.multiplyScalar(0.75); // metal claro demais vira cinza "lavado" sob o céu
        return n;
      });
      if (o.material.length === 1) o.material = o.material[0];
      o.castShadow = true;
    });
    const wrap = new THREE.Group(); wrap.add(src);
    let box = new THREE.Box3().setFromObject(src);
    const size = box.getSize(new THREE.Vector3());
    const s = def.len / Math.max(size.z, 0.0001);
    src.scale.multiplyScalar(s); src.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(src); const sz = box.getSize(new THREE.Vector3());
    const g = def.grip ?? [0.3, -0.3];
    const gz = box.max.z - sz.z * g[0];          // ponto de empunhadura a partir da coronha (+Z)
    const gy = box.min.y + sz.y * (0.5 + g[1]);
    src.position.sub(new THREE.Vector3((box.min.x + box.max.x) / 2, gy, gz));
    const muzzle = new THREE.Vector3(0, (box.max.y + box.min.y) / 2 - gy + sz.y * 0.12, box.min.z - gz);
    const fore = def.fore ? new THREE.Vector3(0, box.min.y + sz.y * (0.5 + def.fore[1]) - gy, box.max.z - sz.z * def.fore[0] - gz) : null;
    wrap.userData = { muzzle, fore, length: def.len, height: sz.y, def };
    return wrap;
  })();
  protoCache.set(key, p);
  return p;
}

export async function weaponInstance(id, skinId) {
  const proto = await weaponPrototype(id, skinId);
  const c = proto.clone(true); c.userData = { ...proto.userData };
  return c;
}

// ---------- equipamentos modelados por código (originais) ----------
const metal = (c, r = 0.45, m = 0.6) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

export function grenadeModel(type) {
  const g = new THREE.Group();
  if (type === 'he') {
    const body = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.045], [0.025, -0.043], [0.034, -0.03], [0.036, 0], [0.034, 0.03], [0.022, 0.045], [0.012, 0.05], [0, 0.05]].map(([x, y]) => new THREE.Vector2(x, y)), 14), metal('#3d4a32', 0.7, 0.2));
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.025, 10), metal('#8a8d90')); fuse.position.y = 0.062;
    const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.075, 0.004), metal('#9a9da0')); spoon.position.set(0.03, 0.035, 0); spoon.rotation.z = -0.25;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0025, 6, 14), metal('#c7c9cc')); ring.position.set(-0.018, 0.07, 0);
    g.add(body, fuse, spoon, ring);
  } else if (type === 'molotov') {
    const glass = new THREE.MeshStandardMaterial({ color: '#4d7a3a', roughness: 0.15, metalness: 0, transparent: true, opacity: 0.85 });
    const b = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.09], [0.035, -0.09], [0.037, 0.02], [0.016, 0.06], [0.013, 0.1], [0, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 14), glass);
    const cloth = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 7), new THREE.MeshStandardMaterial({ color: '#d9cfb4', roughness: 1 })); cloth.position.y = 0.12; cloth.rotation.z = 0.3;
    g.add(b, cloth);
  } else {
    const colors = { flash: '#5f6366', smoke: '#5e6e5a', incend: '#7a3c27', decoy: '#4d5156' };
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.11, 14), metal(colors[type] ?? '#555', 0.6, 0.4));
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.02, 12), metal('#9a9da0')); top.position.y = 0.065;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0305, 0.0305, 0.014, 14), metal(type === 'smoke' ? '#d9d4c8' : type === 'flash' ? '#e3c13b' : '#b8b8b8', 0.6, 0.1)); band.position.y = 0.025;
    const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.09, 0.004), metal('#9a9da0')); spoon.position.set(0.033, 0.02, 0);
    if (type === 'flash') for (let i = 0; i < 6; i++) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 6), metal('#111')); h.rotation.z = Math.PI / 2; const a = (i / 6) * Math.PI * 2; h.position.set(Math.cos(a) * 0.03, -0.02, Math.sin(a) * 0.03); h.lookAt(0, -0.02, 0); g.add(h); }
    g.add(can, top, band, spoon);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/** Carga explosiva (bomba do modo competitivo): blocos de explosivo, fiação e visor do temporizador. */
export function bombModel() {
  const g = new THREE.Group();
  const block = new THREE.MeshStandardMaterial({ color: '#c9b98e', roughness: 0.9 });
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 0.2), block); m.position.set(-0.115 + i * 0.077, 0.025, 0); g.add(m); }
  const tape = new THREE.MeshStandardMaterial({ color: '#202020', roughness: 0.7 });
  for (const z of [-0.06, 0.06]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.054, 0.025), tape); t.position.set(0, 0.025, z); g.add(t); }
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.09), metal('#2a2c2e', 0.5, 0.5)); box.position.set(0, 0.068, 0); g.add(box);
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const tex = new THREE.CanvasTexture(cv);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.04), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); screen.rotation.x = -Math.PI / 2; screen.position.set(0, 0.0865, 0); g.add(screen);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshStandardMaterial({ color: '#ff2a1a', emissive: '#ff2a1a', emissiveIntensity: 2 })); led.position.set(0.055, 0.09, 0.03); g.add(led);
  const wireMat = [new THREE.MeshStandardMaterial({ color: '#c0281c' }), new THREE.MeshStandardMaterial({ color: '#2357c2' }), new THREE.MeshStandardMaterial({ color: '#d8c22a' })];
  wireMat.forEach((m, i) => { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.07, 0.07, -0.03 + i * 0.03), new THREE.Vector3(-0.1, 0.1, -0.02 + i * 0.02), new THREE.Vector3(-0.12, 0.05, i * 0.03)]); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 8, 0.004, 5), m)); });
  g.userData = { canvas: cv, tex, led, setText(t, color = '#ff3b2a') { const x = cv.getContext('2d'); x.fillStyle = '#0b120b'; x.fillRect(0, 0, 128, 64); x.fillStyle = color; x.font = 'bold 44px monospace'; x.textAlign = 'center'; x.fillText(t, 64, 48); tex.needsUpdate = true; } };
  g.userData.setText('----');
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/** Kit de desarme (bolsa com alicate) para o HUD/viewmodel. */
export function defuseKitModel() {
  const g = new THREE.Group();
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.1), new THREE.MeshStandardMaterial({ color: '#2d3a2a', roughness: 1 }));
  const tool = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.14), metal('#b9bcc0')); tool.position.y = 0.03; tool.rotation.y = 0.4;
  g.add(bag, tool); return g;
}
