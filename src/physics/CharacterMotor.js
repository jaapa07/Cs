import * as THREE from 'three';

export const MOVE = {
  maxSpeed: 6.25, walkFactor: 0.52, crouchFactor: 0.34, gravity: 20, jumpHeight: 1.1,
  groundAccel: 9.5, airAccel: 1.2, friction: 5.2, stopSpeed: 1.6, standHeight: 1.8, crouchHeight: 1.22, radius: 0.32,
  eyeOffset: 0.12,
};

const _wish = new THREE.Vector3(), _step = new THREE.Vector3();

/**
 * Movimento estilo FPS clássico (aceleração/atrito por quadro, controle aéreo leve),
 * com cápsula resolvida contra o BVH do mapa. Usado pelo jogador e pelos bots.
 */
export class CharacterMotor {
  constructor(world) {
    this.world = world;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.radius = MOVE.radius; this.height = MOVE.standHeight; this.targetHeight = MOVE.standHeight;
    this.onGround = false; this.groundNormal = new THREE.Vector3(0, 1, 0);
    this.crouching = false; this.landImpact = 0; this.airTime = 0; this.lastGroundY = 0; this.fallDistance = 0;
  }
  get eyeHeight() { return this.height - MOVE.eyeOffset; }
  teleport(p) { this.pos.copy(p); this.vel.set(0, 0, 0); this.onGround = false; this.airTime = 0; this.fallDistance = 0; }

  setCrouch(want) {
    if (want) { this.crouching = true; this.targetHeight = MOVE.crouchHeight; return; }
    if (!this.crouching) return;
    // só levanta se houver espaço acima
    const head = this.pos.clone(); head.y += this.height - 0.05;
    const hit = this.world.raycast(head, new THREE.Vector3(0, 1, 0), MOVE.standHeight - this.height + 0.1);
    if (!hit) { this.crouching = false; this.targetHeight = MOVE.standHeight; }
  }

  /** wish: direção desejada no plano (normalizada ou zero); speed: velocidade alvo em m/s. */
  update(dt, wish, speed, jump) {
    const v = this.vel;
    this.height += (this.targetHeight - this.height) * Math.min(1, dt * 14);
    if (this.onGround) {
      // atrito
      const sp = Math.hypot(v.x, v.z);
      if (sp > 0.0001) { const control = Math.max(sp, MOVE.stopSpeed); const drop = control * MOVE.friction * dt; const k = Math.max(sp - drop, 0) / sp; v.x *= k; v.z *= k; }
      accelerate(v, wish, speed, MOVE.groundAccel, dt);
      if (jump && !this.crouching) { v.y = Math.sqrt(2 * MOVE.gravity * MOVE.jumpHeight); this.onGround = false; }
    } else {
      accelerate(v, wish, Math.min(speed, 0.9), MOVE.airAccel * 10, dt);
    }
    v.y -= MOVE.gravity * dt;
    if (v.y < -40) v.y = -40;

    const wasGround = this.onGround; const prevY = this.pos.y;
    _step.copy(v).multiplyScalar(dt);
    const steps = Math.max(1, Math.ceil(_step.length() / 0.12));
    _step.divideScalar(steps);
    let grounded = false;
    for (let i = 0; i < steps; i++) {
      this.pos.add(_step);
      const r = this.world.collideCapsule(this.pos, this.radius, this.height, v);
      if (r.onGround) { grounded = true; this.groundNormal.copy(r.normal); }
    }
    // "gruda" no chão ao descer rampas/escadas
    if (!grounded && wasGround && v.y <= 0) {
      const hit = this.world.raycast(this.pos.clone().setY(this.pos.y + 0.2), new THREE.Vector3(0, -1, 0), 0.65);
      if (hit && hit.normal.y > 0.6) { this.pos.y = hit.point.y; grounded = true; v.y = 0; }
    }
    if (grounded && !wasGround) { this.landImpact = Math.min(1, this.fallDistance / 4); this.fallDistance = 0; }
    if (!grounded) { this.airTime += dt; if (this.pos.y < prevY) this.fallDistance += prevY - this.pos.y; } else this.airTime = 0;
    if (grounded && v.y < 0) v.y = 0;
    this.onGround = grounded;
    // limites do mundo: nunca cair para fora
    if (this.pos.y < this.world.bounds.min.y - 20) this.fellOut = true;
  }
  get speed2D() { return Math.hypot(this.vel.x, this.vel.z); }
}

function accelerate(v, wish, wishSpeed, accel, dt) {
  if (wish.lengthSq() < 1e-6) return;
  const cur = v.x * wish.x + v.z * wish.z;
  const add = wishSpeed - cur; if (add <= 0) return;
  const a = Math.min(accel * wishSpeed * dt, add);
  v.x += wish.x * a; v.z += wish.z * a;
}
export { _wish };
