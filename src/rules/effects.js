/* 동작 블록의 공격 방식마다 함수 하나. (rt: 실행기, act: 블록 표의 한 줄, a: 바꾸기가 반영된 공격 정보)
 * a.scale 피해 배수, a.area 넓이 배수, a.dur 지속 배수. false 를 돌려주면 이번에는 나가지 않은 것이다. */

const TAU = Math.PI * 2;
const muzzle = (p) => ({ x: p.x, y: p.y - 3 });
const radius = (act, a, r = act.r) => r * Math.sqrt(a.area);
const FACING = { e: 0, se: 0.25, s: 0.5, sw: 0.75, w: 1, nw: 1.25, n: 1.5, ne: 1.75 };

/* 노리는 방향: 대상이 있으면 대상, 없으면 로봇이 보는 쪽 */
function aimAngle(rt, a, from) {
  const e = rt.target(a);
  if (e) return Math.atan2(e.y - from.y, e.x - from.x);
  return (FACING[rt.player.dir] || 0) * Math.PI;
}

/* 탄·빔이 나가는 방향들: 3갈래, 8방향, 뒤로도 한 발 */
function directions(a) {
  let dirs = [0];
  if (a.count === 8) dirs = Array.from({ length: 8 }, (_, i) => (i / 8) * TAU);
  else if (a.count > 1) dirs = Array.from({ length: a.count }, (_, i) => (i - (a.count - 1) / 2) * 0.4);
  if (a.back) dirs = dirs.concat(Math.PI);
  return dirs;
}

function bullet(rt, act, a) {
  if (!rt.target(a)) return false;
  const from = muzzle(rt.player);
  const base = aimAngle(rt, a, from);
  const n = (act.n || 1) + a.extra;
  const gap = n >= 4 ? 0.2 : 0.11;
  const speed = (act.speed || 220) * a.speed;
  let spawned = 0;
  for (const d of directions(a)) {
    for (let i = 0; i < n; i++) {
      const ang = base + d + (i - (n - 1) / 2) * gap;
      spawned += rt.addBullet({
        x: from.x + Math.cos(ang) * 8, y: from.y + Math.sin(ang) * 8,
        vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
        life: Math.round(290 / speed * 60), dmg: act.dmg * a.scale, r: act.size ? 5 : 2.5, a,
        pierce: a.pierce, bounce: a.bounce, homing: a.homing,
        split: act.split || 0, splitDmg: (act.split_dmg || 0) * a.scale, big: act.size > 1,
      }) ? 1 : 0;
    }
  }
  return spawned > 0;
}

function chain(rt, act, a) {
  const from = muzzle(rt.player);
  let any = false;
  const used = new Set();
  for (let bolt = 0; bolt < a.count; bolt++) {
    let x = from.x, y = from.y;
    let e = bolt === 0 ? rt.target(a) : rt.world.nearest(x, y, 200, used);
    const links = act.n + a.chainAdd;
    const points = [{ x, y }];
    for (let i = 0; i < links && e; i++) {
      used.add(e.id);
      points.push({ x: e.x, y: e.y });
      x = e.x; y = e.y;
      rt.damage(e, act.dmg * a.scale, a);
      e = rt.world.nearest(x, y, 90, used);
    }
    if (points.length > 2) rt.markChain(a);
    if (points.length > 1) { rt.addFx('bolt', { points, col: a.col, life: 9 }); any = true; }
  }
  return any;
}

function beam(rt, act, a) {
  if (!rt.target(a)) return false;
  const from = muzzle(rt.player);
  const base = aimAngle(rt, a, from);
  for (const d of directions(a)) {
    const ang = base + d, len = 250;
    const found = new Map();
    for (let s = 10; s <= len; s += 8) rt.world.query(from.x + Math.cos(ang) * s, from.y + Math.sin(ang) * s, 5, (e) => found.set(e.id, e));
    for (const e of found.values()) rt.damage(e, act.dmg * a.scale, a);
    rt.addFx('beam', { x: from.x, y: from.y, ang, len, col: a.col, life: 9 });
  }
}

function wave(rt, act, a) {
  const from = muzzle(rt.player);
  rt.blast(from.x, from.y, radius(act, a), act.dmg * a.scale, a, { slow: act.slow || 0, slowTime: (act.dur || 0) * a.dur });
}

function slash(rt, act, a) {
  const from = muzzle(rt.player);
  const ang = aimAngle(rt, a, from);
  const r = radius(act, a) + 6;
  const found = [];
  rt.world.query(from.x, from.y, r, (e) => {
    const d = Math.atan2(e.y - from.y, e.x - from.x) - ang;
    if (Math.cos(d) >= 0) found.push(e);
  });
  for (const e of found) rt.damage(e, act.dmg * a.scale, a);
  rt.addFx('arc', { x: from.x, y: from.y, r, ang, half: Math.PI / 2, col: a.col, life: 9 });
}

function flame(rt, act, a) {
  const pulse = () => {
    const from = muzzle(rt.player);
    const ang = aimAngle(rt, a, from);
    const r = radius(act, a) + 6;
    const found = [];
    rt.world.query(from.x, from.y, r, (e) => {
      const d = Math.atan2(e.y - from.y, e.x - from.x) - ang;
      if (Math.cos(d) >= Math.cos(0.7)) found.push(e);
    });
    for (const e of found) rt.damage(e, (act.dmg / 3) * a.scale, a);
    rt.addFx('arc', { x: from.x, y: from.y, r, ang, half: 0.7, col: a.col, fill: true, life: 7 });
  };
  pulse(); rt.later(6, pulse); rt.later(12, pulse);
}

function mine(rt, act, a) {
  if (rt.mines.length >= 12) rt.mines.shift();
  // 로봇과 체력 막대에 가리지 않게 왼쪽·오른쪽 옆에 번갈아 놓는다
  const n = (rt.minesPlaced = (rt.minesPlaced || 0) + 1);
  const side = n % 2 ? 1 : -1;
  rt.mines.push({ x: rt.player.x + side * (24 + (n % 3) * 5), y: rt.player.y - 6 + (Math.floor(n / 2) % 3) * 7, r: radius(act, a), dmg: act.dmg * a.scale, a, age: 0 });
}

/* 장판 자리: 가까운 적 발밑, 없으면 내 발밑 */
function spot(rt, a) {
  const e = rt.target(a);
  const p = rt.player;
  return e && Math.hypot(e.x - p.x, e.y - p.y) < 140 ? { x: e.x, y: e.y } : { x: p.x, y: p.y };
}

function field(rt, act, a, pull = false) {
  if (rt.fields.length >= 24) rt.fields.shift();
  rt.fields.push({
    ...spot(rt, a), r: radius(act, a), dmg: act.dps * 0.25 * a.scale, slow: act.slow || 0, pull,
    life: Math.round(act.dur * a.dur * 60), age: 0, a,
  });
}

function orbit(rt, act, a) {
  // 같은 블록의 이전 것은 갈아 끼운다(겹겹이 쌓이지 않게)
  const key = `${a.line}:${a.unit}:${a.nth}`;
  const i = rt.orbits.findIndex((o) => o.key === key);
  const old = i >= 0 ? rt.orbits.splice(i, 1)[0] : null;
  rt.orbits.push({
    key, a, count: 2, radius: radius(act, a), ang: old?.ang || 0, age: 0, next: new Map(),
    life: Math.round(act.dur * a.dur * 60),
    every: act.touch ? 30 : 15, dmg: (act.touch || act.dps * 0.25) * a.scale,
  });
}

function bomb(rt, act, a) {
  rt.bombs.push({ ...spot(rt, a), r: radius(act, a), dmg: act.dmg * a.scale, a, fuse: 60 });
}

function blackhole(rt, act, a) { field(rt, act, a, true); }

function laser(rt, act, a) {
  const from = muzzle(rt.player);
  const n = a.count === 8 ? 4 : a.count;
  const ticks = Math.round(act.dur * a.dur * 60);
  for (let i = 0; i < n; i++) {
    rt.lasers.push({ a, ang: aimAngle(rt, a, from) + (i / n) * TAU, spin: TAU / 90, len: 90 * Math.sqrt(a.area), dmg: act.dps * 0.25 * a.scale, life: ticks, age: 0, next: new Map() });
  }
  while (rt.lasers.length > 8) rt.lasers.shift();
}

function summon(rt, act, a, drone) {
  const mine = rt.summons.filter((s) => s.a.id === act.id);
  if (mine.length >= act.max + a.maxAdd) rt.summons.splice(rt.summons.indexOf(mine[0]), 1);
  rt.summons.push({
    // 포탑은 로봇 옆에(왼쪽·오른쪽 번갈아) 세운다
    x: rt.player.x + (drone ? 0 : (mine.length % 2 ? -44 : 44)), y: rt.player.y - (drone ? 0 : 16), a, drone, slot: mine.length, age: 0,
    life: Math.round(act.dur * a.dur * 60), dmg: act.dps * 0.5 * a.scale,
  });
}
const turret = (rt, act, a) => summon(rt, act, a, false);
const drone = (rt, act, a) => summon(rt, act, a, true);

function storm(rt, act, a) {
  const n = rt.lines[a.line]?.line.normals || 0;
  if (!n) return false;
  const targets = rt.world.list.filter((e) => !e.dead && rt.onScreen(e));
  for (let i = 0; i < n; i++) {
    rt.later(1 + i * 4, () => {
      const e = targets.length ? targets[Math.floor(rt.rng.next() * targets.length)] : null;
      const x = e ? e.x : rt.player.x + rt.rng.range(-200, 200);
      const y = e ? e.y : rt.player.y + rt.rng.range(-110, 110);
      rt.blast(x, y, radius(act, a), act.dmg * a.scale, a);
      rt.addFx('strike', { x, y, col: a.col, life: 9 });
    });
  }
}

function collapse(rt, act, a) {
  const from = muzzle(rt.player);
  const r = radius(act, a);
  rt.blast(from.x, from.y, r, act.dmg * a.scale, a);
  rt.addFx('boom', { x: from.x, y: from.y, r, col: a.col, life: 18 });
  if (act.self_dmg && rt.player.hp > 1) {
    rt.player.hp = Math.max(1, rt.player.hp - act.self_dmg);
    rt.events.log('self-damage', { block: act.id, hp: rt.player.hp });
  }
}

const heal = (rt, act, a) => { rt.heal(act.heal * a.scale); rt.addFx('heal', { x: rt.player.x, y: rt.player.y, col: a.col, life: 20 }); };
const shield = (rt, act, a) => { rt.addShield(act.shield * a.scale); };
const copy = () => false; // 실행기에서 처리한다

/* 지금 나갈 수 있는가(노릴 적이 있어야 하는 것들) */
export function canFire(rt, act, a) {
  if (act.fx === 'bullet' || act.fx === 'beam' || act.fx === 'chain') return !!rt.target(a);
  if (act.fx === 'storm') return (rt.lines[a.line]?.line.normals || 0) > 0;
  return true;
}

export const EFFECTS = {
  bullet, chain, beam, wave, slash, flame, mine, field, orbit, bomb, blackhole, laser, turret, drone, storm, collapse, heal, shield, copy,
};

/* 핵심 복제가 고를 '가장 강한 동작'의 기준 */
export function effectPower(act) {
  if (act.dps) return act.dps * (act.dur || 1);
  return (act.dmg || 0) * (act.n || 1) * (act.fx === 'chain' ? 1 : act.r ? 1.5 : 1);
}
