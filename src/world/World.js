import * as THREE from 'three';
import { MapBuilder } from './MapBuilder.js';
import { NavSystem } from '../ai/Navigation.js';
import { disposeObject } from '../core/util.js';

/** Instância de um mapa carregado: malhas, colisão, navmesh, zonas, radar. */
export class World {
  static async load(def, gr, onProgress = () => {}) {
    const b = new MapBuilder(def, gr.q);
    def.build(b);
    onProgress(0.15, 'Montando geometria');
    await b.finish(p => onProgress(0.15 + p * 0.6, 'Carregando modelos'));
    const w = new World(def, b, gr);
    onProgress(0.8, 'Gerando navegação');
    await w.nav.build(b.navMeshSource(), def.nav);
    onProgress(0.92, 'Desenhando radar');
    w.buildRadar();
    onProgress(1, 'Pronto');
    return w;
  }
  constructor(def, b, gr) {
    this.def = def; this.gr = gr; this.b = b;
    this.root = b.root; this.collision = b.world;
    this.spawns = b.spawns; this.sites = b.sites; this.buyzones = b.buyzones; this.zones = b.zones; this.callouts = b.callouts;
    this.tactics = b.tactics; this.points = b.points; this.killVolumes = b.killVolumes; this.breakables = b.breakables; this.ambientSounds = b.ambientSounds;
    this.bounds = this.collision.bounds.clone();
    gr.scene.add(this.root);
    gr.setSky(def.sky || {});
    // luzes pontuais (limitadas para desempenho)
    const maxLights = (gr.q.lod >= 2 ? 16 : gr.q.lod === 1 ? 10 : 4) + (def.sky?.night ? 6 : 0);
    this.lights = [];
    for (const l of b.lights.slice(0, maxLights)) {
      const pl = new THREE.PointLight(l.color, l.intensity, l.distance, 2); pl.position.set(...l.pos); pl.position.y -= 0.15;
      this.root.add(pl); this.lights.push(pl);
    }
    this.nav = new NavSystem(this);
  }
  /** Superfície e nome de região num ponto. */
  calloutAt(p) { for (const c of this.callouts) if (c.box.containsPoint(p)) return c.name; return ''; }
  inBuyzone(team, p) { const z = this.buyzones[team]; return !!z && z.containsPoint(p); }
  siteAt(p) { for (const s of Object.values(this.sites)) if (s.box.containsPoint(p)) return s.id; return null; }
  inKillVolume(p) { return this.killVolumes.some(k => k.containsPoint(p)); }

  /** Renderiza uma vista ortográfica de cima do mapa (radar real, não uma imagem estática). */
  buildRadar() {
    const size = 512; const r = this.gr.renderer;
    const bb = this.bounds.clone(); const c = bb.getCenter(new THREE.Vector3()); const s = bb.getSize(new THREE.Vector3());
    const half = Math.max(s.x, s.z) / 2;
    const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 500);
    cam.position.set(c.x, bb.max.y + 50, c.z); cam.up.set(0, 0, -1); cam.lookAt(c.x, 0, c.z);
    const rt = new THREE.WebGLRenderTarget(size, size);
    const prevFog = this.gr.scene.fog; this.gr.scene.fog = null;
    const hidden = []; this.gr.scene.traverse(o => { if (o.isMesh && o.position.y > 0 && /roof|telhado/.test(o.name)) { hidden.push(o); o.visible = false; } });
    const skyVis = this.gr.sky.visible; this.gr.sky.visible = false;
    // corta tetos com um plano de recorte na altura de 4 m acima do chão mais comum
    r.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), (this.def.radarCut ?? 6.5))];
    r.setRenderTarget(rt); r.setClearColor('#20252b', 1); r.clear(); r.render(this.gr.scene, cam); r.setRenderTarget(null); r.clippingPlanes = [];
    this.gr.sky.visible = skyVis; this.gr.scene.fog = prevFog; hidden.forEach(o => (o.visible = true));
    const px = new Uint8Array(size * size * 4); r.readRenderTargetPixels(rt, 0, 0, size, size, px); rt.dispose();
    const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d'); const img = g.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const si = ((size - 1 - y) * size + x) * 4, di = (y * size + x) * 4; const l = (px[si] * 0.3 + px[si + 1] * 0.5 + px[si + 2] * 0.2); img.data[di] = l * 0.55 + 18; img.data[di + 1] = l * 0.7 + 22; img.data[di + 2] = l * 0.6 + 26; img.data[di + 3] = 255; }
    g.putImageData(img, 0, 0);
    g.font = 'bold 18px Barlow Condensed, sans-serif'; g.textAlign = 'center';
    const toPx = (x, z) => [((x - (c.x - half)) / (2 * half)) * size, ((z - (c.z - half)) / (2 * half)) * size];
    for (const st of Object.values(this.sites)) { const [x, y] = toPx(st.center.x, st.center.z); g.fillStyle = 'rgba(230,70,40,0.9)'; g.font = 'bold 30px Arial Black, sans-serif'; g.fillText(st.id, x, y + 10); }
    this.radar = { canvas: cv, center: c, half, toPx };
  }
  dispose() {
    this.gr.scene.remove(this.root); disposeObject(this.root); this.collision.dispose(); this.nav.dispose();
  }
}
