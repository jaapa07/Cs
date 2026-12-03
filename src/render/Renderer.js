import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GradePass } from './GradePass.js';
import { Settings } from '../core/Settings.js';

/** Renderizador principal: cena do mundo + passada do viewmodel (primeira pessoa) + pós-processamento. */
export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: !!window.__ZQ_TEST });
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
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
    if (q.bloom) { this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.3, 0.5, 0.88); this.composer.addPass(this.bloom); } else this.bloom = null;
    this.composer.addPass(new OutputPass());
    this.grade = new GradePass(); this.grade.set(this.gradeOpts ?? {}); if (!q.lowEnd) this.composer.addPass(this.grade);
    if (q.aa) { this.smaa = new SMAAPass(size.x, size.y); this.composer.addPass(this.smaa); }
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = this.vmCamera.aspect = w / h; this.camera.updateProjectionMatrix(); this.vmCamera.updateProjectionMatrix();
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.composer?.setSize(w, h); this.gtao?.setSize?.(s.x, s.y);
  }

  /** Céu físico + névoa + mapa de ambiente PMREM a partir do próprio céu. */
  setSky({ elevation = 35, azimuth = 210, turbidity = 6, rayleigh = 1.6, mie = 0.005, fog = '#b7c3cc', fogDensity = 0.006, sunColor = '#fff1d8', sunIntensity = 2.6, hemi = 0.7, hemiSky = '#cfe0ff', hemiGround = '#5a4c3e', exposure = 1, night = false, grade = null } = {}) {
    // gradação por mapa: noite mais fria e escura nas bordas, dia quente e contrastado
    this.gradeOpts = { contrast: 1.12, saturation: 1.1, vignette: 0.32, split: 0.12, shadow: '#2a3d52', high: '#ffd9a8', ...(night ? { contrast: 1.08, saturation: 0.95, vignette: 0.42, split: 0.18, shadow: '#1d3352', high: '#ffcf99' } : {}), ...(grade ?? {}) };
    this.grade?.set(this.gradeOpts);
    const u = this.sky.material.uniforms;
    u.turbidity.value = turbidity; u.rayleigh.value = rayleigh; u.mieCoefficient.value = mie; u.mieDirectionalG.value = 0.8;
    const phi = THREE.MathUtils.degToRad(90 - elevation), theta = THREE.MathUtils.degToRad(azimuth);
    this.sunDir.setFromSphericalCoords(1, phi, theta); u.sunPosition.value.copy(this.sunDir);
    this.sun.color.set(sunColor); this.sun.intensity = sunIntensity;
    this.hemi.intensity = hemi * 0.6; this.hemi.color.set(hemiSky); this.hemi.groundColor.set(hemiGround);
    this.scene.fog = new THREE.FogExp2(fog, fogDensity);
    this.renderer.toneMappingExposure = exposure * 0.9 * (Settings.data.video.brightness ?? 1);
    this.vmSun.intensity = sunIntensity * 0.3; this.vmHemi.intensity = hemi * 0.6; this.vmHemi.color.set(hemiSky); this.vmHemi.groundColor.set(hemiGround); this.vmSun.color.set(sunColor);
    // ambiente
    const envScene = new THREE.Scene(); const sky2 = new Sky(); sky2.scale.setScalar(1000); sky2.material.uniforms = THREE.UniformsUtils.clone(u); envScene.add(sky2);
    if (night) { envScene.background = new THREE.Color('#0c1220'); }
    this.envRT?.dispose(); this.envRT = this.pmrem.fromScene(envScene, 0.02);
    this.scene.environment = this.envRT.texture; this.scene.environmentIntensity = night ? 0.22 : 0.2; // o céu físico (com o disco do sol) é muito intenso no PMREM: valores altos deixam tudo lavado
    this.vmScene.environment = this.envRT.texture; this.vmScene.environmentIntensity = night ? 0.04 : 0.06;
    this.sky.visible = !night;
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
    if (this.grade) { this.grade.uniforms.uTime.value = performance.now() / 1000 % 100; this.grade.uniforms.uHurt.value = this.hurt ?? 0; }
    this.composer.render();
  }
  shouldRender(now) {
    if (!this.fpsLimit) return true;
    const minDt = 1000 / this.fpsLimit; if (now - this.lastFrame < minDt - 1) return false; this.lastFrame = now; return true;
  }
}
