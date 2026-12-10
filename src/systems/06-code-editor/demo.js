/* 블록에 마우스를 2초 올리면 뜨는 예시 화면.
 * 그림을 따로 그리지 않고, 게임과 같은 규칙(버그·실행기)을 작게 돌려 같은 그림으로 보여 준다: 그 블록을 끼운 실제 플레이 장면이다. */
import { BY_ID } from '../../blocks/table.js';
import { makeRng } from '../../core/rng.js';
import { createEnemyWorld } from '../../rules/enemies.js';
import { createRuntime } from '../../rules/runtime.js';
import { outlined } from '../01-pixel-render/pixel.js';
import { drawText } from '../01-pixel-render/font.js';
import { PAL } from '../01-pixel-render/palette.js';
import { robotSprites, DIRS, FACE } from '../03-player/sprites.js';
import { bugSprites } from '../04-enemies/sprites.js';
import { attackSprites } from '../05-code-runtime/sprites.js';
import { drawAttacks } from '../05-code-runtime/draw.js';
import { ZONES, paintZone } from '../02-arena/tiles.js';

const W = 256, H = 160, DT = 1 / 60;
const LOOP = 600; // 10초마다 처음부터
const ACTION_FOR = { proj: 'a01', chain: 'a13', beam: 'a16', zone: 'a08', area: 'a05', summon: 'a25', slow: 'a17', beamzone: 'a29' };

/* 그 블록을 보여 줄 줄 구성과 상황 */
function plan(b) {
  const o = { lines: [['s01', b.id]], bugs: 10, move: false };
  if (b.cat === 'action') {
    if (b.id === 'a32') o.lines = [['s01', 'a32', 'a01', 'a02']];
    if (b.id === 'a33') o.lines = [['s01', 'a14', 'a33']];
    if (b.type === 'heal') { o.lines = [['s01', 'a11', 'a01']]; o.hp = 40; }
    if (b.type === 'shield') { o.lines = [['s01', b.id, 'a01']]; o.hurtEvery = 90; }
  } else if (b.cat === 'mod') {
    if (b.on === 'line') o.lines = [['s01', b.id, 'a01', 'a02']];
    else o.lines = [['s01', b.id, b.on === 'any' ? 'a01' : ACTION_FOR[b.on[0]] || 'a01']];
    if (b.boss_mult) o.elite = true;
  } else if (b.cat === 'cond') {
    o.lines = [['s01', b.id, 'a02']];
    if (b.test === 'moving') o.move = true;
    if (b.test === 'lowHp') o.hp = 35;
    if (b.test === 'boss') o.queen = true;
    if (b.test === 'elite') o.elite = true;
    if (b.test === 'sparse') o.bugs = 4;
    if (b.test === 'crowd') o.bugs = 24;
    if (b.test === 'bits') o.bits = 300;
  } else {
    o.lines = [[b.id, 'a02']];
    if (b.active === 'moving') o.move = true;
    if (b.kind === 'hurt' || b.hurt_burst) o.hurtEvery = 100;
    if (b.low_period) o.hp = 35;
    if (b.crowd_period) o.bugs = 24;
    if (b.kind === 'kill' || b.kind === 'pickup') o.lines = [['s01', 'a01'], [b.id, 'a05']];
    if (b.kind === 'hit' || b.kind === 'echo') o.lines = [['s01', 'a01'], [b.id, 'a05']];
    if (b.overclock) o.lines = [[b.id, 'a01', 'a02']];
  }
  return o;
}

/* 문자열 격자 스프라이트 → 2D 캔버스(게임과 같은 그림) */
function bake(list) {
  const map = new Map(list.map((s) => [s.name, s]));
  const cache = new Map();
  return (name, tint) => {
    const key = tint ? `${name}|${tint}` : name;
    let c = cache.get(key);
    if (c) return c;
    const raw = map.get(name);
    if (!raw) return null;
    const s = outlined(raw);
    c = document.createElement('canvas');
    c.width = Math.max(...s.rows.map((r) => r.length)); c.height = s.rows.length;
    const g = c.getContext('2d');
    s.rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.' || ch === ' ' || !s.key[ch]) return;
      g.fillStyle = tint || s.key[ch];
      g.fillRect(x, y, 1, 1);
    }));
    cache.set(key, c);
    return c;
  };
}

const hexOf = (t) => (t ? `rgb(${t.slice(0, 3).map((v) => Math.round(v * 255)).join(',')})` : null);

export function createDemo(root) {
  const box = document.createElement('div');
  box.className = 'demo';
  const title = document.createElement('div');
  title.className = 'demoTitle';
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const cap = document.createElement('div');
  cap.className = 'demoCap';
  box.append(title, cv, cap);
  box.style.display = 'none';
  root.append(box);
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;

  let sprite = null, floor = null, sim = null, raf = 0, last = 0, acc = 0, block = null;
  const blit = (name, x, y, { tint, flip } = {}) => {
    const img = sprite(name, tint);
    if (!img) return;
    const left = Math.round(x) - (img.width >> 1), top = Math.round(y) - (img.height >> 1);
    if (!flip) { g.drawImage(img, left, top); return; }
    g.save(); g.translate(left + img.width, top); g.scale(-1, 1); g.drawImage(img, 0, 0); g.restore();
  };
  const layer = { push: (name, x, y, o) => blit(name, x, y, { tint: hexOf(o?.tint) }) };

  /* 처음부터 다시: 버그 세계와 실행기를 새로 만든다 */
  function restart() {
    const o = plan(block);
    const events = { log() {} };
    const world = createEnemyWorld({ rng: makeRng(7), events });
    world.spawning = false;
    const p = {
      x: 0, y: 0, r: 6, bodyR: 12, bodyDy: -3, hp: o.hp || 100, maxHp: 100, hitAt: -999, dead: false, dir: 'e', moving: false,
      damage() { return false; }, // 예시에서는 닳지 않는다
      heal(n) { p.hp = Math.min(p.maxHp, p.hp + n); },
    };
    const rt = createRuntime({ rng: makeRng(11), events, world, player: p, run: { bits: o.bits || 0 } });
    const nums = [];
    world.onHit((e, dealt, source, at = e) => { if (dealt >= 1 && nums.length < 14) nums.push({ x: at.x, y: at.y - 16, n: Math.round(dealt), age: 0 }); });
    world.onKill((e) => { rt.addFx('death', { x: e.x, y: e.y, life: 12 }); rt.signal('pickup'); });
    rt.setStack(o.lines);
    sim = { o, world, p, rt, nums, tick: 0, rng: makeRng(3), n: 0 };
    if (o.queen) world.spawn('queen', 90, -10);
    for (let i = 0; i < o.bugs; i++) addBug(60 + sim.rng.next() * 50);
  }

  function addBug(dist) {
    const { world, p, rng } = sim;
    const a = rng.next() * Math.PI * 2;
    const kind = sim.n++ % 4 === 3 ? 'beetle' : 'ant';
    const elite = !!sim.o.elite && !world.list.some((e) => e.elite);
    const e = world.spawn(kind, p.x + Math.cos(a) * dist * 1.4, p.y + Math.sin(a) * dist * 0.9, { elite, quiet: true });
    if (e) { e.hp = e.maxHp = elite ? 600 : kind === 'ant' ? 24 : 60; e.armor = 0; }
  }

  function step() {
    const { o, world, p, rt, nums } = sim;
    sim.tick++;
    p.moving = o.move;
    if (o.move) { // 크게 원을 그리며 걷는다
      const a = sim.tick / 70, vx = -Math.sin(a) * 0.55, vy = Math.cos(a) * 0.55;
      p.x += vx; p.y += vy;
      p.dir = DIRS[(Math.round(Math.atan2(vy, vx) / (Math.PI / 4)) + 8) % 8];
    }
    if (o.hurtEvery && sim.tick % o.hurtEvery === 30) { p.hitAt = sim.tick; if (rt.shield > 0) rt.absorb(1); }
    if (sim.tick % 20 === 0 && world.list.length < o.bugs) addBug(130);
    world.focus.x = p.x; world.focus.y = p.y;
    world.update(DT, p);
    rt.update(DT);
    for (const n of nums) n.age++;
    while (nums.length && nums[0].age > 30) nums.shift();
    if (sim.tick >= LOOP) restart();
  }

  function draw() {
    const { world, p, rt, nums, tick } = sim;
    const cx = Math.round(p.x), cy = Math.round(p.y);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(floor, 200 + cx, 200 + cy, W, H, 0, 0, W, H);
    g.setTransform(1, 0, 0, 1, W / 2 - cx, H / 2 - cy);
    const view = { L: cx - W / 2 - 8, R: cx + W / 2 + 8, T: cy - H / 2 - 8, B: cy + H / 2 + 8 };
    const over = [];
    drawAttacks(rt, p, layer, { push: (...a) => over.push(a) }, view);
    for (const e of world.list) {
      const f = Math.floor((tick + e.phase) / 6) % 2;
      const tint = e.flash > 0 ? '#ffffff' : null;
      if (e.elite) blit(`elite-aura-${Math.floor(tick / 12) % 2}`, e.x, e.y);
      blit(`${e.kind}-${e.dir}-${f}${e.elite ? '-e0' : ''}`, e.x, e.y, { tint });
      if (e.elite) blit('crown', e.x, e.y - 22);
    }
    const [face, flip] = FACE[p.dir];
    const hurt = tick - p.hitAt < 12;
    blit('bot-shadow', p.x, p.y + 8);
    const pose = p.moving ? 1 + (Math.floor(tick / 8) % 4) : 0;
    blit(`bot-${face}-${pose}-halo`, p.x, p.y - 2, { flip });
    blit(`bot-${face}-${pose}${hurt ? '-w' : ''}`, p.x, p.y - 2, { flip });
    for (const a of over) layer.push(...a);
    for (const n of nums) {
      const text = String(n.n), x = Math.round(n.x - text.length * 3), y = Math.round(n.y - n.age * 0.4);
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawText(g, text, x + dx, y + dy, PAL.ink);
      drawText(g, text, x, y, n.age < 8 ? PAL.yellow : PAL.white);
    }
    // 체력 막대
    g.fillStyle = PAL.ink; g.fillRect(cx - 11, cy + 13, 22, 4);
    g.fillStyle = PAL.green; g.fillRect(cx - 10, cy + 14, Math.round(20 * p.hp / p.maxHp), 2);
  }

  const frame = (now) => {
    acc = Math.min(0.1, acc + (now - last) / 1000);
    last = now;
    while (acc >= DT) { step(); acc -= DT; }
    draw();
    raf = requestAnimationFrame(frame);
  };

  return {
    show(id, x, y, maxX, maxY) {
      block = BY_ID[id];
      if (!block) return;
      // 그림은 처음 보여 줄 때 한 번만 만든다
      sprite ||= bake([...robotSprites(), ...bugSprites(), ...attackSprites()]);
      floor ||= paintZone(ZONES[0], makeRng(5).next).base;
      title.textContent = block.name;
      cap.textContent = block.desc;
      box.style.display = 'block';
      box.style.left = `${Math.max(16, Math.min(maxX - 1080, x + 40))}px`;
      box.style.top = `${Math.max(16, Math.min(maxY - 860, y + 40))}px`;
      restart();
      for (let i = 0; i < 30; i++) step();
      draw();
      last = performance.now(); acc = 0;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    },
    hide() { cancelAnimationFrame(raf); box.style.display = 'none'; },
    get visible() { return box.style.display !== 'none'; },
  };
}
