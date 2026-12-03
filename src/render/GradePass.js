import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Gradação de cor final (depois do tone mapping): contraste em curva S, saturação, sombras frias e
 * altas luzes quentes (split toning), vinheta, granulação leve e tinta vermelha de dano nas bordas.
 */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 },
    uContrast: { value: 1.12 }, uSaturation: { value: 1.1 }, uVignette: { value: 0.32 }, uGrain: { value: 0.035 },
    uShadow: { value: new THREE.Color('#2a3d52') }, uHigh: { value: new THREE.Color('#ffd9a8') }, uSplit: { value: 0.12 },
    uHurt: { value: 0 },
  },
  vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime, uContrast, uSaturation, uVignette, uGrain, uSplit, uHurt; uniform vec3 uShadow, uHigh;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 7.13) * 43758.5453); }
    void main() {
      vec4 src = texture2D(tDiffuse, vUv); vec3 c = src.rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSaturation);
      // curva S em torno do meio-tom
      c = clamp((c - 0.5) * uContrast + 0.5, 0.0, 1.0);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.25);
      // split toning
      float sh = 1.0 - smoothstep(0.0, 0.45, l), hi = smoothstep(0.55, 1.0, l);
      c = mix(c, c * uShadow * 2.2, sh * uSplit); c = mix(c, c * uHigh * 1.1, hi * uSplit);
      // vinheta + dano
      vec2 d = vUv - 0.5; float r = dot(d, d) * 2.0;
      c *= 1.0 - uVignette * smoothstep(0.15, 1.0, r);
      c = mix(c, vec3(0.55, 0.02, 0.02), uHurt * smoothstep(0.2, 1.1, r) * 0.85);
      c += (hash(vUv * 1000.0) - 0.5) * uGrain;
      gl_FragColor = vec4(c, src.a);
    }`,
};

export class GradePass extends ShaderPass {
  constructor() { super(GradeShader); }
  set(o = {}) {
    const u = this.uniforms;
    for (const [k, v] of Object.entries(o)) { const key = 'u' + k[0].toUpperCase() + k.slice(1); if (!u[key]) continue; if (u[key].value?.isColor) u[key].value.set(v); else u[key].value = v; }
  }
}
