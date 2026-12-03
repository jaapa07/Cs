import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Settings } from '../core/Settings.js';
import { Assets } from '../core/Assets.js';

const skyCache = new Map();
let skyMeta = null;
function loadTex(file) {
  if (!skyCache.has(file)) {
    const p = Assets.tex.loadAsync(Assets.url('skies/' + file)).then(t => {
      t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; t.userData.shared = true; return t;
    });
    p.catch(() => skyCache.delete(file));
    skyCache.set(file, p);
  }
  return skyCache.get(file);
}
/**
 * Panorama de céu: fundo (4096 px nos presets alto/ultra, 2048 px nos outros), versão de 512 px para a luz ambiente
 * e metadados (posição do sol, cor do horizonte). Fica em cache entre mapas.
 */
async function loadSky(name, big) {
  skyMeta ??= fetch(Assets.url('skies/skies.json')).then(r => { if (!r.ok) throw new Error('skies.json ' + r.status); return r.json(); });
  skyMeta.catch(() => { skyMeta = null; });
  const meta = (await skyMeta)[name];
  if (!meta) throw new Error('céu desconhecido ' + name);
  const [bg, env] = await Promise.all([loadTex(name + (big ? '.jpg' : '_2k.jpg')), loadTex(name + '_env.jpg')]);
  return { bg, env, meta };
}

/** Renderizador principal: cena do mundo + passada do viewmodel (primeira pessoa) + pós-processamento. */
export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: !!window.__ZQ_TEST });
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.info.autoReset = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(Settings.data.video.fov, 16 / 9, 0.05, 600);
    this.scene.add(this.camera);
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(62, 16 / 9, 0.01, 10);
    this.vmScene.add(this.vmCamera);
    this.hemi = new THREE.HemisphereLight('#cfe0ff', '#5a4c3e', 0.7); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff1d8', 2.6); this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);
    this.vmHemi = new THREE.HemisphereLight('#dfe8ff', '#4a4038', 0.55); this.vmScene.add(this.vmHemi);
    this.vmSun = new THREE.DirectionalLight('#fff1d8', 1.6); this.vmSun.position.set(0.5, 1, 0.3); this.vmScene.add(this.vmSun);
    this.vmLightTint = new THREE.Color(1, 1, 1);
    this.sky = new Sky(); this.sky.scale.setScalar(2000); this.scene.add(this.sky);
    this.pmrem = new THREE.PMREMGenerator(r);
    this.sunDir = new THREE.Vector3();
    this.composer = null; this.fpsLimit = 0; this.lastFrame = 0;
    this.applyQuality();
    Settings.on('change', p => { if (p.startsWith('video')) this.applyQuality(); });
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  applyQuality() {
    const q = Settings.quality; const v = Settings.data.video;
    this.q = q;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, q.pixelRatio) * (v.resolutionScale || 1));
    this.renderer.shadowMap.enabled = q.shadows; this.sun.castShadow = q.shadows;
    if (q.shadows) { this.sun.shadow.mapSize.set(q.shadowSize, q.shadowSize); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.camera.fov = v.fov; this.camera.far = q.drawDistance; this.camera.updateProjectionMatrix();
    (this.farUniform ??= { value: 0 }).value = q.drawDistance;
    this.fpsLimit = v.fpsLimit || 0;
    this.renderer.toneMappingExposure = v.brightness ?? 1;
    this.buildComposer();
    this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  }

  buildComposer() {
    this.composer?.dispose?.();
    const q = this.q; const r = this.renderer;
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x || 1, size.y || 1, { type: THREE.HalfFloatType, samples: q.aa && r.capabilities.isWebGL2 && !window.__ZQ_TEST ? 4 : 0 });
    this.composer = new EffectComposer(r, rt);
    this.renderPass = new RenderPass(this.scene, this.camera); this.composer.addPass(this.renderPass);
    if (q.ao) { this.gtao = new GTAOPass(this.scene, this.camera, size.x, size.y); this.gtao.blendIntensity = 0.7; this.composer.addPass(this.gtao); } else this.gtao = null;
    // viewmodel por cima, limpando apenas a profundidade
    this.vmPass = new RenderPass(this.vmScene, this.vmCamera); this.vmPass.clear = false; this.vmPass.clearDepth = true; this.composer.addPass(this.vmPass);
    if (q.bloom) { this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.22, 0.4, 0.92); this.composer.addPass(this.bloom); } else this.bloom = null;
    this.composer.addPass(new OutputPass());
    if (q.aa) { this.smaa = new SMAAPass(size.x, size.y); this.composer.addPass(this.smaa); }
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = this.vmCamera.aspect = w / h; this.camera.updateProjectionMatrix(); this.vmCamera.updateProjectionMatrix();
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.composer?.setSize(w, h); this.gtao?.setSize?.(s.x, s.y);
  }

  /**
   * Céu + névoa + mapa de ambiente.
   * Com `hdri`, o fundo e o ambiente vêm de um panorama do Poly Haven (public/assets/skies), girado para o sol
   * do panorama coincidir com a luz direcional; a névoa assume a cor do horizonte do panorama.
   * Sem `hdri` (ou se o arquivo falhar), usa o céu físico procedural.
   */
  setSky({ elevation = 35, azimuth = 210, turbidity = 6, rayleigh = 1.6, mie = 0.005, fog = '#b7c3cc', fogDensity = 0.006, sunColor = '#fff1d8', sunIntensity = 2.6, hemi = 0.7, hemiSky = '#cfe0ff', hemiGround = '#5a4c3e', exposure = 1, night = false, hdri = null, bgIntensity = null, envIntensity = null } = {}) {
    const u = this.sky.material.uniforms;
    u.turbidity.value = turbidity; u.rayleigh.value = rayleigh; u.mieCoefficient.value = mie; u.mieDirectionalG.value = 0.8;
    const phi = THREE.MathUtils.degToRad(90 - elevation), theta = THREE.MathUtils.degToRad(azimuth);
    this.sunDir.setFromSphericalCoords(1, phi, theta); u.sunPosition.value.copy(this.sunDir);
    this.sun.color.set(sunColor); this.sun.intensity = sunIntensity;
    this.hemi.intensity = hemi * 0.6; this.hemi.color.set(hemiSky); this.hemi.groundColor.set(hemiGround);
    this.scene.fog = new THREE.FogExp2(fog, fogDensity);
    this.renderer.toneMappingExposure = exposure * 0.9 * (Settings.data.video.brightness ?? 1);
    this.vmSun.intensity = sunIntensity * 0.4; this.vmHemi.intensity = hemi * 0.6; this.vmHemi.color.set(hemiSky); this.vmHemi.groundColor.set(hemiGround); this.vmSun.color.set(sunColor);
    this.skyToken = (this.skyToken ?? 0) + 1;
    this.proceduralSky(night, fog);
    if (!hdri) return Promise.resolve(false);
    const token = this.skyToken;
    return loadSky(hdri, this.q.lod >= 2 && !matchMedia('(pointer: coarse)').matches).then(({ bg, env, meta }) => {
      if (token !== this.skyToken) return false;            // outro mapa já pediu outro céu
      const bgI = bgIntensity ?? (night ? 0.45 : 1.25);
      const envI = envIntensity ?? (night ? 1.2 : 2.6);
      // gira o panorama: o ângulo do sol no mundo (atan2(z, x)) deve cair na coluna do sol no panorama
      const worldAng = Math.atan2(this.sunDir.z, this.sunDir.x), texAng = (meta.sunU - 0.5) * Math.PI * 2;
      const rot = new THREE.Euler(0, worldAng - texAng, 0);
      this.envRT?.dispose(); this.envRT = this.pmrem.fromEquirectangular(env);
      for (const sc of [this.scene, this.vmScene]) { sc.environment = this.envRT.texture; sc.environmentRotation.copy(rot); }
      this.scene.environmentIntensity = envI; this.vmScene.environmentIntensity = envI * 0.8;
      this.scene.background = bg; this.scene.backgroundRotation.copy(rot); this.scene.backgroundIntensity = bgI;
      this.sky.visible = false;
      // névoa = horizonte do panorama, com o mesmo ganho do fundo (os dois passam pelo mesmo tone mapping)
      this.scene.fog.color.set(meta.horizon).multiplyScalar(bgI);
      return true;
    }).catch(e => { console.warn('céu HDRI indisponível, usando o procedural:', hdri, e?.message || e); return false; });
  }

  proceduralSky(night, fog) {
    const u = this.sky.material.uniforms;
    const envScene = new THREE.Scene(); const sky2 = new Sky(); sky2.scale.setScalar(1000); sky2.material.uniforms = THREE.UniformsUtils.clone(u); envScene.add(sky2);
    if (night) { envScene.background = new THREE.Color('#0c1220'); }
    this.envRT?.dispose(); this.envRT = this.pmrem.fromScene(envScene, 0.02);
    for (const sc of [this.scene, this.vmScene]) { sc.environment = this.envRT.texture; sc.environmentRotation.set(0, 0, 0); }
    this.scene.environmentIntensity = night ? 0.3 : 0.32;
    this.vmScene.environmentIntensity = night ? 0.15 : 0.3;
    this.sky.visible = !night;
    this.scene.backgroundIntensity = 1; this.scene.backgroundRotation.set(0, 0, 0);
    if (night) this.scene.background = new THREE.Color(fog); else this.scene.background = null;
  }

  /** A sombra do sol segue a câmera (encaixada em texels para não tremer). */
  updateShadow() {
    if (!this.q.shadows) return;
    const s = this.sun.shadow.camera; const range = this.q.shadowSize >= 2048 ? 55 : 40;
    s.left = s.bottom = -range; s.right = s.top = range; s.near = 1; s.far = 220; s.updateProjectionMatrix();
    const step = (range * 2) / this.q.shadowSize;
    const c = this.camera.getWorldPosition(new THREE.Vector3());
    c.x = Math.round(c.x / step) * step; c.z = Math.round(c.z / step) * step;
    this.sun.target.position.copy(c); this.sun.position.copy(c).addScaledVector(this.sunDir, 100);
  }

  render() {
    this.renderer.info.reset();
    this.updateShadow();
    this.vmCamera.position.set(0, 0, 0); this.vmCamera.quaternion.identity();
    this.composer.render();
  }
  shouldRender(now) {
    if (!this.fpsLimit) return true;
    const minDt = 1000 / this.fpsLimit; if (now - this.lastFrame < minDt - 1) return false; this.lastFrame = now; return true;
  }
}
