/* 8번 시스템: 타격감. 맞은 버그는 1프레임 흰색으로 번쩍이고 밀려나며(규칙은 src/rules/enemies.js),
 * 여기서는 맞은 자리의 불꽃, 처치 때의 터짐, 떠오르는 피해 숫자, 큰 버그가 죽을 때의 화면 흔들림을 더한다.
 * 불꽃은 로봇(층 3) 아래 층(2.5)에 그려서 이펙트가 아무리 많아도 로봇이 가장 위에 보인다. */
import { PAL, rgb } from '../01-pixel-render/palette.js';
import { drawDigits, digitsWidth } from '../01-pixel-render/digits.js';

const MAX_PARTS = 900, MAX_NUMS = 12;
// 맞힐 때는 살짝만(맞은 버그가 밀리는 것이 화면 떨림에 묻히지 않게), 큰 버그가 죽을 때는 크게
const HIT_SHAKE = [1, 1, -1, -1], KILL_SHAKE = [4, 4, -3, -3, 3, 3, -2, -2, 1, 1, -1, 0];
const hex = (h) => [...rgb(h).map((v) => v / 255), 1];
const TINT = { white: hex(PAL.white), yellow: hex(PAL.yellow), orange: hex('#ff8a3a'), red: hex('#ff4a4a'), green: hex(PAL.green) };

export default {
  name: '08-effects',

  init(ctx) {
    const { gfx, events } = ctx;
    const atlas = gfx.buildAtlas([
      { name: 'd1', rows: ['x'], key: { x: PAL.white } },
      { name: 'd2', rows: ['xx', 'xx'], key: { x: PAL.white } },
      { name: 'd3', rows: ['.x.', 'xxx', '.x.'], key: { x: PAL.white } },
      { name: 'd4', rows: ['.xx.', 'xxxx', 'xxxx', '.xx.'], key: { x: PAL.white } },
      { name: 'ring', rows: ['..xxxx..', '.x....x.', 'x......x', 'x......x', 'x......x', 'x......x', '.x....x.', '..xxxx..'], key: { x: PAL.white } },
      { name: 'pring', rows: ['....xxxxxxxx....', '..xxx......xxx..', '.xx..........xx.', '.x............x.', 'xx............xx', 'x..............x', 'x..............x', 'x..............x', 'x..............x', 'x..............x', 'xx............xx', '.x............x.', '.xx..........xx.', '..xxx......xxx..', '....xxxxxxxx....'], key: { x: PAL.sky } },
      { name: 'blob', rows: ['..xxxxx..', '.xxxxxxx.', 'xxxxxxxxx', 'xxxxxxxxx', 'xxxxxxxxx', 'xxxxxxxxx', 'xxxxxxxxx', '.xxxxxxx.', '..xxxxx..'], key: { x: PAL.white } },
      { name: 'big', rows: ['.xxx.', 'xxxxx', 'xxxxx', 'xxxxx', '.xxx.'], key: { x: PAL.white } },
      { name: 'mark', rows: ['xxxxx', '.xxx.', '..x..'], key: { x: PAL.sky } },
    ], 64);
    const layer = gfx.layer(atlas, MAX_PARTS + 50, { layer: 2.8, name: 'hit-fx' });
    const top = gfx.layer(atlas, 8, { layer: 3.6, name: 'player-mark' });
    const parts = [], nums = [], bars = new Map();
    let tick = 0, shake = [], at0 = 0, stopAt = -30;
    const quake = (s) => { if (s.length >= shake.length - at0) { shake = s; at0 = 0; } };
    this.parts = parts;
    ctx.api = Object.assign(ctx.api || {}, { fxInfo: () => ({ parts: parts.length, nums: nums.map((n) => [Math.round(n.x), Math.round(n.y), n.text]), sample: parts.slice(0, 3).map((q) => [Math.round(q.x), Math.round(q.y), q.size]) }), center: () => ({ ...gfx.center }), keepBig: () => { for (const e of ctx.enemies.list) if (!e.elite && e.kind !== 'centipede' && e.kind !== 'queen') e.dead = true; ctx.enemies.list.splice(0, ctx.enemies.list.length, ...ctx.enemies.list.filter((e) => !e.dead)); } });

    const burst = (x, y, n, speed, life, cols, size = 'd2', to = parts) => {
      for (let i = 0; i < n && parts.length < MAX_PARTS; i++) {
        const a = (i / n) * Math.PI * 2 + ((tick * 0.7 + i * 1.3) % 1) * 0.6;
        const v = speed * (0.6 + ((i * 37 + tick) % 7) / 10);
        to.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, age: 0, life: life + (i % 3), col: cols[i % cols.length], size });
      }
    };

    /* 피해 숫자: 막 뜬 숫자 가까이에 또 뜨면 하나로 합친다(몰려 있을 때 숫자가 서로 겹쳐 안 읽히지 않게) */
    const addNum = (x, y, v) => {
      // 로봇 위에는 숫자를 겹쳐 놓지 않고 머리 위 한 자리로 올린다(합치기보다 먼저 옮겨야 겹쳐 쌓이지 않는다)
      const p = ctx.player;
      // (내가 받은 피해 숫자는 머리 위에 뜨므로, 적 숫자는 좌우로 비켜 놓는다)
      if (p && Math.abs(x - p.x) < 34 && y > p.y - 70 && y < p.y + 22) { x = p.x + (x < p.x ? -34 : 34); y = p.y - 18; }
      const near = nums.find((n) => n.age < 14 && Math.abs(n.x - x) < 30 && Math.abs(n.y - y) < 18);
      if (near) { near.v += v; near.text = String(near.v); return; }
      if (nums.length < MAX_NUMS) nums.push({ x, y, v, text: String(v), age: 0 });
    };

    ctx.enemies.onHit((e, dealt, source, at = e) => {
      // 체력 막대는 정예와 보스(여왕 버그)에게만. 일반 버그에는 없다
      if (e.elite || e.kind === 'queen') bars.set(e, { t: 600, prev: e.hp + dealt, at: tick });
      if ((e.elite || e.kind === 'centipede' || e.kind === 'queen') && dealt >= 1) {
        // 히트스톱은 0.5초에 한 번만: 연사로 큰 버그를 계속 맞히면 버그 전체가 멈춰 버렸다
        if (tick - stopAt >= 30) { stopAt = tick; ctx.hitStop = 2; }
        quake(HIT_SHAKE);
      }
      burst(at.x, at.y - 2, e.elite ? 6 : 2, 1.6, 7, ['white', 'yellow'], e.elite ? 'd4' : 'd2'); // 파편은 적게: 많으면 공격 모양을 덮는다
      if (dealt >= 1 && ctx.settings?.nums !== false) addNum(at.x + ((e.id * 7) % 13) - 6, at.y - (e.elite ? Math.max(e.r + 16, 40) + 16 : 30), Math.round(dealt));
    });
    ctx.enemies.onKill((e) => {
      const big = e.elite || e.kind === 'queen' || e.kind === 'centipede';
      burst(e.x, e.y, big ? 16 : 4, big ? 1.8 : 1.3, big ? 14 : 8, big ? ['orange', 'yellow', 'white'] : ['orange'], big ? 'big' : 'd2');
      if (big) parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, age: 0, life: 4, col: 'white', size: 'blob' });
      parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, age: 0, life: 9, col: 'orange', size: 'ring' });
      if (big) { quake(KILL_SHAKE); events.log('kill-shake', { kind: e.kind }); }
    });
    // 지네 마디가 떨어져 나갈 때의 작은 터짐
    ctx.enemies.onSegment((e, at) => burst(at.x, at.y, 8, 1.4, 11, ['orange', 'yellow', 'white'], 'd4'));
    ctx.fxShake = { get x() { return ctx.settings?.shake !== false ? shake[at0] || 0 : 0; } };

    this.step = () => {
      tick++;
      let k = 0;
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.vx *= 0.9; p.vy *= 0.9; p.age++;
        if (p.age < p.life) parts[k++] = p;
      }
      parts.length = k;
      k = 0;
      for (const [e, b] of bars) { if (b.t <= 1 || e.dead) bars.delete(e); else b.t--; }
      for (const n of nums) { n.age++; if (n.age < 36) nums[k++] = n; }
      nums.length = k;
      if (at0 < shake.length) at0++;
    };

    gfx.onPlace(() => {
      layer.begin();
      const L = gfx.center.x - gfx.WW / 2 - 8, R = gfx.center.x + gfx.WW / 2 + 8;
      const T = gfx.center.y - gfx.WH / 2 - 8, B = gfx.center.y + gfx.WH / 2 + 8;
      for (const p of parts) if (p.x > L && p.x < R && p.y > T && p.y < B) layer.push(p.size, p.x, p.y, { tint: p.age > p.life * 0.6 ? TINT.red : TINT[p.col] });
      layer.end();
      // 로봇 머리 위 표식: 이펙트와 버그 무리 속에서도 내 위치를 알려 준다(가장 위 층)
      top.begin();
      const pl = ctx.player;
      if (pl && !pl.dead) { top.push('pring', pl.x, pl.y + 4); top.push('mark', pl.x, pl.y - 26 - (Math.floor(tick / 10) % 2)); }
      top.end();
    });

    gfx.onWorldHud((h) => {
      // 정예·보스 체력 막대: 맞은 뒤 머리 위에 나온다(검은 틀, 붉은 칸, 방금 잃은 만큼 흰 칸)
      for (const [e, b] of bars) {
        const s = gfx.worldToScreen(e.x, e.y - Math.max(e.r + 16, 40)); // 왕관 위
        const w = 44, x = Math.round(s.x - w / 2), y = s.y;
        h.fillStyle = PAL.ink; h.fillRect(x - 2, y - 2, w + 4, 9);
        h.fillStyle = '#3a3f4e'; h.fillRect(x, y, w, 5);
        const cur = Math.max(1, Math.round(w * Math.max(0, e.hp) / e.maxHp));
        const old = Math.max(cur + 2, Math.round(w * Math.min(e.maxHp, b.prev) / e.maxHp)); // 방금 잃은 만큼은 흰 칸(최소 2px)
        if (tick - b.at < 60) { h.fillStyle = PAL.white; h.fillRect(x, y, Math.min(w, old), 5); }
        h.fillStyle = PAL.red; h.fillRect(x, y, cur, 5);
        h.fillStyle = PAL.ink; for (const q of [0.25, 0.5, 0.75]) h.fillRect(x + Math.round(w * q), y, 1, 5); // 4등분 눈금
      }
      for (const n of nums) {
        const s = gfx.worldToScreen(n.x, n.y - n.age * 0.6);
        const text = String(n.text);
        drawDigits(h, text, Math.round(s.x - digitsWidth(text, 7) / 2), s.y - 8, PAL.white, { w: 7, h: 11, s: 2 });
      }
    }, () => (nums.length || bars.size ? `n${tick}` : ''));
  },

  update(ctx) {
    if (ctx.paused) return;
    this.step();
  },
};
