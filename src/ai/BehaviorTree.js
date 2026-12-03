// Behavior Tree mínima e testável. Nós retornam SUCCESS, FAILURE ou RUNNING.
export const S = 'success', F = 'failure', R = 'running';

export class Node { constructor(name) { this.name = name; } tick() { return F; } }
export class Selector extends Node {
  constructor(name, children) { super(name); this.children = children; }
  tick(ctx) { for (const c of this.children) { const r = c.tick(ctx); if (r !== F) { ctx.trace?.push(c.name); return r; } } return F; }
}
export class Sequence extends Node {
  constructor(name, children) { super(name); this.children = children; }
  tick(ctx) { for (const c of this.children) { const r = c.tick(ctx); if (r !== S) return r; } return S; }
}
export class Condition extends Node { constructor(name, fn) { super(name); this.fn = fn; } tick(ctx) { return this.fn(ctx) ? S : F; } }
export class Action extends Node { constructor(name, fn) { super(name); this.fn = fn; } tick(ctx) { const r = this.fn(ctx); return r === undefined ? S : r === true ? S : r === false ? F : r; } }
export class Inverter extends Node { constructor(child) { super('not ' + child.name); this.child = child; } tick(ctx) { const r = this.child.tick(ctx); return r === S ? F : r === F ? S : R; } }
export const sel = (n, ...c) => new Selector(n, c), seq = (n, ...c) => new Sequence(n, c), cond = (n, f) => new Condition(n, f), act = (n, f) => new Action(n, f);
