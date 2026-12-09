/* 블록에 마우스를 2초 올리면 뜨는 작은 예시 화면.
 * 로봇 하나와 버그 셋이 나오고, 그 블록이 하는 일을 2.4초짜리 그림으로 되풀이해서 보여 준다. 모두 코드로 그린다(외장 에셋 0). */
import { BY_ID } from '../../blocks/table.js';

const W = 160, H = 96, LOOP = 2400;
const ROBOT = { x: 26, y: 50 };
const BUGS = [{ x: 112, y: 30 }, { x: 132, y: 56 }, { x: 104, y: 74 }];
const C = { bullet: '#ffe14a', fire: '#ff7a3a', cyan: '#48e0ff', green: '#5cff7a', white: '#f4f6f8', red: '#d83a3a', dark: '#7a1c24', gold: '#f2c23a' };

const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
const ease = (a, b, t) => Math.max(0, Math.min(1, (t - a) / (b - a)));

function bug(g, b, t, hitAt) {
  const dead = hitAt != null && t > hitAt + 300;
  if (dead && ((t / 120) | 0) % 2) return;
  const flash = hitAt != null && t > hitAt && t < hitAt + 160;
  const body = flash ? C.white : C.red;
  rect(g, b.x - 4, b.y - 2, 8, 5, body);
  rect(g, b.x - 6, b.y - 1, 2, 3, C.dark); rect(g, b.x + 4, b.y - 1, 2, 3, C.dark);
  rect(g, b.x - 5, b.y - 4, 1, 2, C.dark); rect(g, b.x + 4, b.y - 4, 1, 2, C.dark);
  rect(g, b.x - 5, b.y + 3, 1, 2, C.dark); rect(g, b.x + 4, b.y + 3, 1, 2, C.dark);
}
function robot(g, flash) {
  const c = flash ? C.red : C.cyan;
  rect(g, ROBOT.x - 5, ROBOT.y - 7, 10, 12, '#1a2a3a');
  rect(g, ROBOT.x - 4, ROBOT.y - 6, 8, 5, c);
  rect(g, ROBOT.x - 3, ROBOT.y - 5, 2, 2, '#0d0f14'); rect(g, ROBOT.x + 1, ROBOT.y - 5, 2, 2, '#0d0f14');
  rect(g, ROBOT.x - 3, ROBOT.y + 2, 2, 4, c); rect(g, ROBOT.x + 1, ROBOT.y + 2, 2, 4, c);
}
function ring(g, cx, cy, r, c) {
  const n = Math.max(8, r * 3);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; rect(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, 2, 2, c); }
}
const line = (g, x0, y0, x1, y1, c, w = 2) => {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2);
  for (let i = 0; i <= n; i++) rect(g, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, w, w, c);
};

/* 블록 → 예시 그림의 설정 */
function spec(b) {
  let a = { type: 'proj', n: 1, big: false, tag: '', back: false, crit: false };
  const base = (type) => { a.type = type || 'proj'; };
  if (b.cat === 'action') base(b.type);
  else if (b.cat === 'mod') {
    base((b.on && b.on[0]) || 'proj');
    if (b.count_mult || b.count_add || b.count_set) a.n = Math.min(5, b.count_set || (b.count_mult ? Math.round(b.count_mult) : 1 + (b.count_add || 0)) + (b.count_mult ? 0 : 0)) || 3;
    if (b.dmg_mult > 1 || b.crit_mult || b.boss_mult) a.big = true;
    if (b.back) a.back = true;
    if (b.crit) a.crit = true;
    if (b.area_mult > 1 && a.type === 'proj') a.type = 'area';
    a.tag = b.poison ? 'poison' : b.bounce ? 'bounce' : b.pierce_add ? 'pierce' : b.repeat ? 'repeat' : '';
  } else if (b.cat === 'cond') { base('proj'); a.cond = true; a.big = true; }
  else if (b.cat === 'start') { base('proj'); a.start = b.kind || 'timer'; }
  return a;
}

function drawAction(g, a, t0, t) {
  // t0: 이 동작이 시작하는 시각(ms)
  const k = t - t0;
  const type = a.type;
  const tgt = BUGS[0];
  if (type === 'proj' || type === 'copy') {
    const shots = type === 'copy' ? [0, 380] : a.tag === 'repeat' ? [0, 300] : [0];
    for (const d of shots) {
      const p = ease(d, d + 520, k);
      if (p <= 0 || p >= 1) continue;
      for (let i = 0; i < a.n; i++) {
        const off = a.n === 1 ? 0 : (i - (a.n - 1) / 2) * 0.28;
        const dx = tgt.x - ROBOT.x, dy = tgt.y - ROBOT.y;
        const ang = Math.atan2(dy, dx) + off;
        const dist = Math.hypot(dx, dy) * p;
        const s = a.big ? 5 : 3;
        rect(g, ROBOT.x + Math.cos(ang) * dist, ROBOT.y + Math.sin(ang) * dist, s, s, a.big ? C.fire : C.bullet);
        if (a.back) rect(g, ROBOT.x - Math.cos(ang) * dist, ROBOT.y - Math.sin(ang) * dist, s, s, C.bullet);
      }
    }
    return 520;
  }
  if (type === 'chain') {
    const pts = [ROBOT, ...BUGS];
    const upto = Math.floor(ease(0, 360, k) * (pts.length - 1)) + 1;
    if (k < 700) for (let i = 0; i < upto; i++) line(g, pts[i].x, pts[i].y, pts[i + 1].x + ((k / 60) % 2 ? 2 : -2), pts[i + 1].y, C.cyan);
    return 360;
  }
  if (type === 'beam' || type === 'beamzone') {
    if (k > 0 && k < 520) line(g, ROBOT.x + 6, ROBOT.y - 2, 150, tgt.y, k % 120 < 60 ? C.white : C.cyan, a.big ? 5 : 3);
    if (type === 'beamzone' && k > 400 && k < 1700) ring(g, tgt.x, tgt.y, 14, C.fire);
    return 260;
  }
  if (type === 'area') {
    const p = ease(0, 520, k);
    if (p > 0 && p < 1) ring(g, ROBOT.x, ROBOT.y, 6 + p * (a.big ? 56 : 44), a.big ? C.fire : C.gold);
    return 300;
  }
  if (type === 'zone' || type === 'slow') {
    if (k > 0 && k < 1500) {
      const r = 20 + (((k / 200) | 0) % 2) * 2;
      ring(g, 120, 56, r, type === 'slow' ? C.cyan : C.green);
    }
    return 700;
  }
  if (type === 'heal') {
    const p = ease(0, 700, k);
    if (p > 0 && p < 1) { const y = ROBOT.y - 12 - p * 14; rect(g, ROBOT.x - 1, y, 3, 9, C.green); rect(g, ROBOT.x - 4, y + 3, 9, 3, C.green); }
    return 0;
  }
  if (type === 'shield') {
    if (k > 0 && k < 1700) ring(g, ROBOT.x, ROBOT.y - 1, 15 + (((k / 150) | 0) % 2), C.cyan);
    return 0;
  }
  if (type === 'summon') {
    if (k > 0) {
      const ang = (k / 400) * Math.PI * 2;
      const dx = ROBOT.x + 18 + Math.cos(ang) * 8, dy = ROBOT.y - 16 + Math.sin(ang) * 6;
      rect(g, dx - 3, dy - 2, 6, 4, C.cyan); rect(g, dx - 1, dy - 4, 2, 2, C.white);
      const p = ease(500, 900, k);
      if (p > 0 && p < 1) rect(g, dx + (tgt.x - dx) * p, dy + (tgt.y - dy) * p, 3, 3, C.bullet);
    }
    return 900;
  }
  if (type === 'storm') {
    for (let i = 0; i < 8; i++) {
      const at = 100 + i * 140;
      if (k > at && k < at + 140) { const x = 40 + ((i * 37) % 110), y = 14 + ((i * 53) % 70); line(g, x, y - 12, x, y + 4, C.white, 2); rect(g, x - 3, y + 4, 8, 3, C.bullet); }
    }
    return 900;
  }
  return 0;
}

/* 한 장면(t: 0~LOOP ms)을 그린다 */
function scene(g, a, t) {
  g.fillStyle = '#0c1812'; g.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 16) rect(g, x, 0, 1, H, '#14271c');
  for (let y = 0; y < H; y += 16) rect(g, 0, y, W, 1, '#14271c');
  const start = 500;
  let hurtFlash = false;
  let hitAt = null;
  if (a.start) {
    // 시작 블록: 신호가 오면 동작이 나간다
    if (a.start === 'timer') { rect(g, 6, 6, 40, 5, '#343b49'); rect(g, 6, 6, 40 * ease(0, start, t), 5, C.green); }
    else if (a.start === 'hurt') hurtFlash = t < start && ((t / 100) | 0) % 2 === 0;
    else if (a.start === 'kill') { /* 버그가 먼저 쓰러진다 */ }
    else if (a.start === 'pickup') { if (t < start) rect(g, 40 + ease(0, start, t) * -14, 56, 4, 4, C.green); }
    else { rect(g, 6, 6, 8, 8, C.gold); if (t > start - 100 && t < start + 100) rect(g, 6, 6, 8, 8, C.white); }
  }
  if (a.cond) {
    const on = t > 150 && t < start + 200;
    if (on) { ring(g, BUGS[0].x, BUGS[0].y, 11, C.green); rect(g, 10, 8, 3, 3, C.green); rect(g, 13, 11, 3, 3, C.green); rect(g, 16, 5, 3, 8, C.green); }
  }
  if (a.tag === 'poison' && t > start + 500) rect(g, BUGS[0].x - 2, BUGS[0].y - 9, 4, 4, '#9a5cff');
  if (a.tag === 'bounce' && t > start + 520 && t < start + 900) {
    const p = ease(520, 900, t - start);
    rect(g, BUGS[0].x + (BUGS[1].x - BUGS[0].x) * p, BUGS[0].y + (BUGS[1].y - BUGS[0].y) * p, 3, 3, C.bullet);
  }
  const done = drawAction;
  const trav = { proj: 520, copy: 520, chain: 360, beam: 260, beamzone: 260, area: 300, zone: 700, slow: 700, summon: 900, storm: 900, heal: 0, shield: 0 }[a.type] || 0;
  hitAt = trav ? start + trav + (a.tag === 'repeat' ? 300 : a.type === 'copy' ? 380 : 0) : null;
  BUGS.forEach((b, i) => {
    const bugHit = a.type === 'chain' ? (start + 120 * (i + 1)) : (a.type === 'area' || a.type === 'zone' || a.type === 'storm' || a.type === 'slow') ? hitAt : i === 0 ? hitAt : null;
    bug(g, b, t, a.start === 'kill' && i === 0 ? Math.min(bugHit ?? 9999, 220) : bugHit);
  });
  robot(g, hurtFlash);
  done(g, a, start, t);
  void trav;
}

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
  let raf = 0, a = null, t0 = 0;
  const frame = (now) => {
    scene(g, a, (now - t0) % LOOP);
    raf = requestAnimationFrame(frame);
  };
  return {
    show(id, x, y, maxX, maxY) {
      const b = BY_ID[id];
      if (!b) return;
      a = spec(b);
      title.textContent = b.name;
      cap.textContent = b.desc;
      box.style.display = 'block';
      box.style.left = `${Math.max(16, Math.min(maxX - 520, x + 40))}px`;
      box.style.top = `${Math.max(16, Math.min(maxY - 440, y + 40))}px`;
      t0 = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    },
    hide() { cancelAnimationFrame(raf); box.style.display = 'none'; },
    get visible() { return box.style.display !== 'none'; },
  };
}
