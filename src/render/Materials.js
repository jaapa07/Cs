import * as THREE from 'three';
import { Assets } from '../core/Assets.js';
import { seeded } from '../core/util.js';

/**
 * Biblioteca de materiais PBR. Texturas fotográficas do ambientCG (CC0) + texturas
 * geradas em canvas para padrões sem equivalente no acervo (chapa ondulada, madeira, faixas de risco, letreiros).
 * Cada material define `tile` (metros por repetição) usado pelo gerador de UVs em espaço de mundo.
 */
const cache = new Map();
export const SURFACES = ['concrete', 'metal', 'wood', 'glass', 'dirt', 'tile', 'brick', 'plaster', 'asphalt', 'flesh', 'water', 'grass', 'carpet'];
export const SURF_ID = Object.fromEntries(SURFACES.map((s, i) => [s, i]));
/** Fração de dano que atravessa 10 cm do material (usado na penetração). */
export const PENETRATION = { concrete: 0.12, metal: 0.35, wood: 0.75, glass: 0.95, dirt: 0.2, tile: 0.3, brick: 0.15, plaster: 0.45, asphalt: 0.1, grass: 0.5, carpet: 0.8, water: 0.3, flesh: 0.7 };

function canvasTex(w, h, draw, { srgb = true, repeat = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8; t.userData.shared = true;
  return t;
}

function noiseFill(g, w, h, base, amp, seed = 1) {
  const r = seeded(seed); const img = g.createImageData(w, h); const [R, G, B] = base;
  for (let i = 0; i < w * h; i++) { const n = (r() - 0.5) * amp; img.data[i * 4] = R + n; img.data[i * 4 + 1] = G + n; img.data[i * 4 + 2] = B + n; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
}

/** Normal map de chapa ondulada (onda senoidal ao longo de X). */
function corrugatedNormal() {
  return canvasTex(256, 16, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let x = 0; x < w; x++) {
      const d = Math.cos((x / w) * Math.PI * 2 * 8) * 0.85; const nx = d, nz = Math.sqrt(1 - nx * nx * 0.5);
      for (let y = 0; y < h; y++) { const i = (y * w + x) * 4; img.data[i] = (nx * 0.5 + 0.5) * 255; img.data[i + 1] = 128; img.data[i + 2] = nz * 255; img.data[i + 3] = 255; }
    }
    g.putImageData(img, 0, 0);
  }, { srgb: false });
}

function paintWear(base, seed) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const r = seeded(seed);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,30,20' : '255,255,255'},${r() * 0.05})`; const s = 4 + r() * 40; g.fillRect(r() * w, r() * h, s, s * (0.2 + r())); }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(110,60,25,${0.15 + r() * 0.25})`; const x = r() * w, y = r() * h; g.beginPath(); g.ellipse(x, y, 2 + r() * 12, 2 + r() * 30, 0, 0, Math.PI * 2); g.fill(); }
    const grad = g.createLinearGradient(0, h, 0, h * 0.75); grad.addColorStop(0, 'rgba(60,40,20,0.35)'); grad.addColorStop(1, 'rgba(60,40,20,0)'); g.fillStyle = grad; g.fillRect(0, h * 0.75, w, h * 0.25);
  });
}

function woodPlanks(seed = 3, base = [122, 88, 52]) {
  return canvasTex(512, 512, (g, w, h) => {
    const r = seeded(seed); const pw = w / 4;
    for (let p = 0; p < 4; p++) {
      const t = 0.8 + r() * 0.35; g.fillStyle = `rgb(${base[0] * t},${base[1] * t},${base[2] * t})`; g.fillRect(p * pw, 0, pw, h);
      for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(40,25,10,${0.05 + r() * 0.12})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const x = p * pw + r() * pw; g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 20, h * 0.3, x + (r() - 0.5) * 20, h * 0.7, x + (r() - 0.5) * 10, h); g.stroke(); }
      g.fillStyle = 'rgba(25,15,5,0.7)'; g.fillRect(p * pw, 0, 3, h);
      for (let k = 0; k < 2; k++) { g.fillStyle = 'rgba(30,30,30,0.8)'; g.beginPath(); g.arc(p * pw + pw * 0.5, h * (0.1 + k * 0.8), 3, 0, 7); g.fill(); }
    }
  });
}

function hazardStripes() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d9a91c'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1b1b';
    for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 32, 0); g.lineTo(i * 64 + 32 + h, h); g.lineTo(i * 64 + h, h); g.fill(); }
    noiseOverlay(g, w, h, 0.08, 9);
  });
}
function noiseOverlay(g, w, h, a, seed) { const r = seeded(seed); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${r() * a})`; g.fillRect(r() * w, r() * h, 2 + r() * 6, 2 + r() * 6); } }

function grating() {
  return canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#5d6166';
    for (let i = 0; i < 8; i++) { g.fillRect(i * 16, 0, 4, h); g.fillRect(0, i * 16, w, 3); }
  });
}

function tileMosaic(seed, colors) {
  return canvasTex(512, 512, (g, w, h) => {
    const r = seeded(seed); const n = 8, s = w / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = colors[Math.floor(r() * colors.length)]; g.fillRect(x * s, y * s, s, s); }
    g.strokeStyle = 'rgba(30,30,30,0.5)'; g.lineWidth = 3; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); }
    noiseOverlay(g, w, h, 0.06, seed + 1);
  });
}

function grass() { return canvasTex(256, 256, (g, w, h) => { noiseFill(g, w, h, [72, 92, 44], 40, 5); const r = seeded(6); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${90 + r() * 40},${110 + r() * 40},${40 + r() * 20},0.6)`; g.fillRect(r() * w, r() * h, 1, 3 + r() * 5); } }); }
function dirt() { return canvasTex(256, 256, (g, w, h) => { noiseFill(g, w, h, [104, 84, 62], 36, 11); const r = seeded(12); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(60,45,30,${r() * 0.4})`; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 4, 0, 7); g.fill(); } }); }

const DEFS = {
  concrete: () => ({ pbr: 'sidewalk_concrete', tile: 3, color: '#a9a49b', surf: 'concrete' }),
  concrete_dark: () => ({ pbr: 'sidewalk_concrete', tile: 3, color: '#77746f', surf: 'concrete' }),
  concrete_wall: () => ({ pbr: 'wall_plaster_dirty', tile: 3.5, color: '#9c978e', surf: 'concrete' }),
  asphalt: () => ({ pbr: 'street_asphalt', tile: 5, surf: 'asphalt' }),
  asphalt_wet: () => ({ pbr: 'street_asphalt_wet', tile: 5, surf: 'asphalt', rough: 0.6 }),
  brick: () => ({ pbr: 'wall_brick', tile: 2.2, color: '#b98f78', surf: 'brick' }),
  brick_raw: () => ({ pbr: 'wall_brick', tile: 1.6, color: '#d08a62', surf: 'brick' }),
  plaster: () => ({ pbr: 'wall_plaster_dirty', tile: 3, surf: 'plaster' }),
  plaster_terracota: () => ({ pbr: 'wall_plaster_dirty', tile: 3, color: '#d07a55', surf: 'plaster' }),
  plaster_amarelo: () => ({ pbr: 'wall_plaster_dirty', tile: 3, color: '#e8c25a', surf: 'plaster' }),
  plaster_rosa: () => ({ pbr: 'wall_plaster_dirty', tile: 3, color: '#df8f9c', surf: 'plaster' }),
  plaster_azul: () => ({ pbr: 'wall_plaster_dirty', tile: 3, color: '#6aa0c8', surf: 'plaster' }),
  plaster_verde: () => ({ pbr: 'wall_plaster_dirty', tile: 3, color: '#7fbf8e', surf: 'plaster' }),
  plaster_lilas: () => ({ pbr: 'wall_plaster_dirty', tile: 3, color: '#a68fcf', surf: 'plaster' }),
  plaster_branco: () => ({ pbr: 'wall_plaster_dirty', tile: 3, color: '#f0ece2', surf: 'plaster' }),
  metal_rust: () => ({ pbr: 'metal_rusty_paint', tile: 2.5, surf: 'metal', metal: 0.6 }),
  metal_plate: () => ({ pbr: 'metal_rusty_paint', tile: 2.5, color: '#9aa0a6', surf: 'metal', metal: 0.7, rough: 0.55 }),
  metal_dark: () => ({ pbr: 'metal_rusty_paint', tile: 2, color: '#55595e', surf: 'metal', metal: 0.75, rough: 0.5 }),
  tiles_floor: () => ({ pbr: 'hospital_floor', tile: 2.5, surf: 'tile', rough: 0.35 }),
  tiles_small: () => ({ pbr: 'hospital_small_tiles', tile: 1.2, surf: 'tile' }),
  tiles_wall: () => ({ pbr: 'hospital_wall_tiles', tile: 1.5, surf: 'tile' }),
  corrugated_grey: () => ({ map: paintWear('#8d9296', 21), normal: corrugatedNormal(), tile: 2.4, surf: 'metal', metal: 0.55, rough: 0.55 }),
  corrugated_blue: () => ({ map: paintWear('#3d6b8f', 22), normal: corrugatedNormal(), tile: 2.4, surf: 'metal', metal: 0.4, rough: 0.6 }),
  container_red: () => ({ map: paintWear('#9a3426', 31), normal: corrugatedNormal(), tile: 2.4, surf: 'metal', metal: 0.35, rough: 0.6 }),
  container_blue: () => ({ map: paintWear('#2f5d86', 32), normal: corrugatedNormal(), tile: 2.4, surf: 'metal', metal: 0.35, rough: 0.6 }),
  container_green: () => ({ map: paintWear('#3f6b43', 33), normal: corrugatedNormal(), tile: 2.4, surf: 'metal', metal: 0.35, rough: 0.6 }),
  container_orange: () => ({ map: paintWear('#c0692a', 34), normal: corrugatedNormal(), tile: 2.4, surf: 'metal', metal: 0.35, rough: 0.6 }),
  container_white: () => ({ map: paintWear('#d6d3cb', 35), normal: corrugatedNormal(), tile: 2.4, surf: 'metal', metal: 0.3, rough: 0.6 }),
  wood: () => ({ map: woodPlanks(3), tile: 1.6, surf: 'wood', rough: 0.85 }),
  wood_dark: () => ({ map: woodPlanks(4, [80, 56, 34]), tile: 1.6, surf: 'wood', rough: 0.85 }),
  hazard: () => ({ map: hazardStripes(), tile: 1, surf: 'metal', rough: 0.6 }),
  grating: () => ({ map: grating(), tile: 1, surf: 'metal', metal: 0.8, rough: 0.5, alphaTest: 0.5, side: THREE.DoubleSide }),
  terrazzo: () => ({ map: tileMosaic(41, ['#d9d4c8', '#cfc9bb', '#e3dfd5', '#c8c1b1']), tile: 3, surf: 'tile', rough: 0.25 }),
  tiles_blue: () => ({ map: tileMosaic(42, ['#3c6f9c', '#4579a6', '#356390', '#f2efe6']), tile: 1.2, surf: 'tile', rough: 0.3 }),
  carpet: () => ({ map: canvasTex(128, 128, (g, w, h) => noiseFill(g, w, h, [58, 66, 92], 18, 7)), tile: 1, surf: 'carpet', rough: 1 }),
  grass: () => ({ map: grass(), tile: 2, surf: 'grass', rough: 1 }),
  dirt: () => ({ map: dirt(), tile: 3, surf: 'dirt', rough: 1 }),
  glass: () => ({ glass: true, surf: 'glass' }),
  rubber: () => ({ color: '#222326', surf: 'metal', rough: 0.9 }),
  painted_white: () => ({ color: '#e7e4dc', surf: 'plaster', rough: 0.8 }),
  painted_dark: () => ({ color: '#2e3135', surf: 'metal', rough: 0.6, metal: 0.3 }),
  light_panel: () => ({ color: '#ffffff', emissive: '#fff4dc', emissiveIntensity: 2.2, surf: 'glass' }),
  light_blue: () => ({ color: '#bfe6ff', emissive: '#8fd0ff', emissiveIntensity: 1.6, surf: 'glass' }),
  water: () => ({ color: '#2d4a58', surf: 'water', rough: 0.05, metal: 0.2, transparent: 0.85 }),
};

export function getMaterial(name) {
  if (cache.has(name)) return cache.get(name);
  const d = (DEFS[name] ?? DEFS.concrete)();
  let mat;
  if (d.glass) {
    mat = new THREE.MeshPhysicalMaterial({ color: '#cfe7ef', roughness: 0.05, metalness: 0, transmission: 0, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.5 });
  } else {
    const opts = { color: d.color ?? '#ffffff', roughness: d.rough ?? 1, metalness: d.metal ?? 0 };
    if (d.pbr) Object.assign(opts, Object.fromEntries(Object.entries(Assets.pbr(d.pbr)).filter(([, v]) => v)));
    if (d.map) opts.map = d.map;
    if (d.normal) { opts.normalMap = d.normal; opts.normalScale = new THREE.Vector2(0.55, 0.55); }
    if (d.emissive) { opts.emissive = new THREE.Color(d.emissive); opts.emissiveIntensity = d.emissiveIntensity; }
    if (d.alphaTest) { opts.alphaTest = d.alphaTest; opts.transparent = false; }
    if (d.side) opts.side = d.side;
    if (d.transparent) { opts.transparent = true; opts.opacity = d.transparent; }
    mat = new THREE.MeshStandardMaterial(opts);
    if (d.pbr && d.rough != null) mat.roughness = d.rough;
  }
  mat.name = name; mat.userData.shared = true; mat.userData.surf = d.surf ?? 'concrete'; mat.userData.tile = d.tile ?? 2;
  cache.set(name, mat);
  return mat;
}
export const materialNames = () => Object.keys(DEFS);

/** Placa de sinalização com texto (canvas). */
export function signMaterial(text, { bg = '#1f3b57', fg = '#ffffff', font = 'bold 64px "Barlow Condensed", Arial Narrow, sans-serif', w = 512, h = 160, border = '#e8e3d6', icon = null } = {}) {
  const key = `sign:${text}:${bg}:${fg}:${w}:${h}`;
  if (cache.has(key)) return cache.get(key);
  const t = canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); }
    g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = text.split('\n'); const lh = h / (lines.length + 0.4);
    lines.forEach((l, i) => g.fillText(l, w / 2 + (icon ? 30 : 0), lh * (i + 0.7), w - 40));
    if (icon === 'arrow') { g.beginPath(); g.moveTo(40, h / 2); g.lineTo(80, h / 2 - 30); g.lineTo(80, h / 2 + 30); g.fill(); }
    noiseOverlay(g, w, h, 0.07, text.length);
  }, { repeat: false });
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.1 });
  m.userData.shared = true; m.userData.surf = 'metal';
  cache.set(key, m); return m;
}

/** Grafite/mural original para a Favela do Mirante. */
export function muralMaterial(seed, words) {
  const key = 'mural:' + seed;
  if (cache.has(key)) return cache.get(key);
  const r = seeded(seed);
  const pal = ['#f2c14e', '#f78154', '#4d9078', '#5fad56', '#b4436c', '#2d7dd2', '#97cc04', '#eeb902', '#f45d01'];
  const t = canvasTex(512, 256, g => {
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, 512, 256);
    for (let i = 0; i < 7; i++) { g.fillStyle = pal[Math.floor(r() * pal.length)]; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(r() * 512, r() * 256, 40 + r() * 120, 20 + r() * 60, r() * 3, 0, 7); g.fill(); }
    g.globalAlpha = 1; g.lineWidth = 10; g.strokeStyle = '#111'; g.font = 'bold italic 92px Impact, Arial Black, sans-serif'; g.textAlign = 'center';
    const word = words[Math.floor(r() * words.length)];
    g.fillStyle = pal[Math.floor(r() * pal.length)]; g.strokeText(word, 256, 160); g.fillText(word, 256, 160);
  }, { repeat: false });
  const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  m.userData.shared = true; cache.set(key, m); return m;
}

export { canvasTex };
