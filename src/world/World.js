import * as THREE from 'three';
import { MapBuilder } from './MapBuilder.js';
import { NavSystem } from '../ai/Navigation.js';
import { disposeObject } from '../core/util.js';
import { getMaterial } from '../render/Materials.js';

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
    await w.skyReady;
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
    this.skyReady = gr.setSky(def.sky || {});
    this.buildOuter(def.outer ?? [{ mat: 'dirt', y: -0.06 }]);
    // luzes pontuais (limitadas para desempenho)
    const maxLights = (gr.q.lod >= 2 ? 16 : gr.q.lod === 1 ? 10 : 4) + (def.sky?.night ? 6 : 0);
    this.lights = [];
    for (const l of b.lights.slice(0, maxLights)) {
      const pl = new THREE.PointLight(l.color, l.intensity, l.distance, 2); pl.position.set(...l.pos); pl.position.y -= 0.15;
      this.root.add(pl); this.lights.push(pl);
    }
    this.nav = new NavSystem(this);
  }
  /**
   * Chão de fundo fora da área jogável (sem colisão), para o mapa não flutuar no vazio. Some na névoa.
   * Cada item: { mat, y, x0, x1, z0, z1 } (por padrão um quadrado de 4 km).
   */
  buildOuter(list) {
    for (const o of list) {
      const x0 = o.x0 ?? -2000, x1 = o.x1 ?? 2000, z0 = o.z0 ?? -2000, z1 = o.z1 ?? 2000;
      const base = getMaterial(o.mat); const tile = base.userData.tile ?? 2;
      // cópia do material com um esmaecimento extra: até 95% da distância de desenho o chão já virou a cor da névoa,
      // que é a cor do horizonte do céu (assim não aparece a borda do plano cortada pelo plano distante da câmera)
      const mat = base.clone(); mat.userData = { ...base.userData, shared: false };
      mat.onBeforeCompile = sh => {
        sh.uniforms.uFadeFar = this.gr.farUniform; // acompanha a distância de desenho do preset
        sh.fragmentShader = 'uniform float uFadeFar;\n' + sh.fragmentShader.replace('#include <fog_fragment>', `#include <fog_fragment>
#ifdef USE_FOG
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(uFadeFar * 0.45, uFadeFar * 0.95, vFogDepth));
#endif`);
      };
      mat.customProgramCacheKey = () => 'outer-fade';
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2);
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / tile, uv.getY(i) * (z1 - z0) / tile);
      const m = new THREE.Mesh(g, mat); m.position.set((x0 + x1) / 2, o.y ?? -0.06, (z0 + z1) / 2);
      m.receiveShadow = true; m.name = 'outer'; m.userData.outer = true;
      this.root.add(m);
    }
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
    // a câmera fica na altura de corte (radarCut) olhando para baixo: o que está acima dela (tetos) fica de fora.
    // (antes era um plano de recorte global, que podia continuar ativo na renderização seguinte)
    cam.position.set(c.x, this.def.radarCut ?? 6.5, c.z); cam.up.set(0, 0, -1); cam.lookAt(c.x, -1000, c.z); cam.near = 0.001; cam.updateProjectionMatrix();
    const rt = new THREE.WebGLRenderTarget(size, size);
    const sc = this.gr.scene;
    const prevFog = sc.fog, prevBg = sc.background, skyVis = this.gr.sky.visible;
    sc.fog = null; sc.background = new THREE.Color('#20252b'); this.gr.sky.visible = false;
    const hidden = [];
    this.root.traverse(o => { if (o.visible && (o.userData.outer || (o.isMesh && o.position.y > 0 && /roof|telhado/.test(o.name)))) { hidden.push(o); o.visible = false; } });
    r.setRenderTarget(rt); r.render(sc, cam); r.setRenderTarget(null);
    hidden.forEach(o => (o.visible = true));
    sc.fog = prevFog; sc.background = prevBg; this.gr.sky.visible = skyVis;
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
