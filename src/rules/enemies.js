/* 버그 규칙(그리기 없음). 화면 없이도(npm run sim) 같은 코드로 돌린다.
 * 좌표 단위 = 내부 픽셀, 시간 단위 = 1/60초 틱.
 * 숫자 기준: docs/버그와 상성표.md, docs/balance/adjust.py 의 WORLD. */

export const MAX_BUGS = 700;
/* 가장 가까운 적을 고를 때 여왕 몸의 반지름 */
const QUEEN_BODY = 36;
export const BASE = { hp0: 3, hpT: 330, hpPow: 1.05, lateT: 400, latePow: 2.6, spawn0: 1.0, spawnK: 0.016, eliteMult: 10, queenHp: 8000 };
export const ELITE_EVERY = 90;
export const QUEEN_AT = 1800;     // 30분에 보스
export const MANTIS_WINDUP = 40;    // 돌진 예고
const MANTIS_DASH = 36;
const MANTIS_SPEED = 170;
export const FUSE_TICKS = 50;       // 폭탄 반딧불이 터지기까지
export const BLAST_R = 40;
const BLAST_DMG = 9;
export const WINDUP_TICKS = 30;   // 말벌 예비 동작 0.5초(기획서 최소 0.4초)
const SHOT_COOL = 200;            // 말벌 발사 간격
const STING_SPEED = 100;
const SEG_GAP = 7;
const SEGMENTS = 12;              // 왕지네: 머리 + 마디 11 + 꼬리
const SEG_HP = 0.12;              // 마디 하나의 체력(머리 체력 대비). 마디마다 따로 닳고, 다 닳으면 떨어져 나간다
const CELL = 24;
const SOLVE_ITER = 24;            // 충돌 풀이 반복 횟수
const PAIR_SLACK = 5;
const PLAYER_MASS = 12;            // 걷는 로봇이 버그보다 얼마나 무거운가(원 넓이 기준 배수)             // 이번 틱에 닿을 수 있는 쌍을 고를 때의 여유(px)

/* hp: 기본 체력 배수, armor: 장갑(처음, 분당 증가), speed: 초당 픽셀, r: 충돌 반지름, touch: 접촉 피해
 * 버그는 모두 충돌 원을 가진다. 기는 것끼리, 날것끼리, 그리고 로봇과는 겹치지 않는다. 날것은 기는 것 위로 지나간다.
 * 몸이 닿으면 touch 만큼 피해(다시 맞기까지의 쿨타임은 플레이어 쪽에서 0.5초). */
export const KINDS = {
  ant:       { name: '무한 루프',   hp: 0.45, armor: [0, 0],   speed: 27, r: 8,  touch: 4,  bits: 1, xp: 1, fly: false },
  beetle:    { name: '하드코딩', hp: 1.5,  armor: [2, 0.5], speed: 18, r: 10.5, touch: 7,  bits: 1, xp: 2, fly: false },
  centipede: { name: '스파게티 코드',   hp: 22,   armor: [5, 0.7], speed: 21, r: 6.5, touch: 16, bits: 5, xp: 12, fly: false },
  fly:       { name: '하이젠버그', hp: 0.7,  armor: [0, 0],   speed: 40, r: 7,  touch: 4,  bits: 1, xp: 1, fly: true },
  wasp:      { name: 'SQL 인젝션', hp: 1,    armor: [1, 0.3], speed: 30, r: 10, touch: 5,  bits: 2, xp: 3, fly: true },
  /* 아래는 새로 더한 버그들 */
  flea:      { name: '오프바이원',   hp: 0.45, armor: [0, 0],   speed: 25, r: 7,  touch: 3,  bits: 1, xp: 1, fly: false },
  mite:      { name: '포크 폭탄', hp: 0.6,  armor: [0, 0],   speed: 21, r: 10.5, touch: 6,  bits: 1, xp: 2, fly: false },
  mitelet:   { name: '자식 프로세스', hp: 0.1,  armor: [0, 0],   speed: 36, r: 6,  touch: 2,  bits: 0, xp: 1, fly: false },
  mantis:    { name: '널 포인터', hp: 1.0,  armor: [0, 0.2], speed: 22, r: 10, touch: 5, bits: 2, xp: 4, fly: false },
  bomber:    { name: '커널 패닉', hp: 0.8,  armor: [0, 0],   speed: 36, r: 8,  touch: 3,  bits: 2, xp: 3, fly: true },
  roller:    { name: '데드락', hp: 1.3,  armor: [1, 0.35], speed: 16, r: 10, touch: 7,  bits: 2, xp: 4, fly: false },
  queen:     { name: '메모리 누수', hp: 0,    armor: [4, 0],   speed: 9,  r: 22, touch: 20, bits: 50, xp: 0, fly: false },
};

/* 자연 등장은 한 번에 3종까지. 처음 3분은 1분마다 한 종씩 늘고(OPENING),
 * 그 뒤로는 1분마다 하나를 무작위로 빼고 지금 없는 것 가운데 하나를 무작위로 넣는다 */
export const OPENING = ['flea', 'mite', 'mantis'];
export const POOL = ['flea', 'mite', 'mantis', 'bomber', 'roller', 'ant', 'fly', 'beetle', 'wasp', 'centipede'];
const WEIGHT = { ant: 1, fly: 0.8, flea: 0.8, beetle: 0.8, mite: 0.6, wasp: 0.55, mantis: 0.3, bomber: 0.35, roller: 0.4 };
export function nextKinds(kinds, minute, rng) {
  if (minute < OPENING.length) return [...kinds, OPENING[minute]];
  const pick = (list) => list[Math.floor(rng.next() * list.length)];
  const out = pick(kinds), add = pick(POOL.filter((k) => !kinds.includes(k)));
  return [...kinds.filter((k) => k !== out), add];
}
/* mix: 등장 비율. giantEvery: 왕지네가 지금 3종에 들어 있을 때의 간격(초) */
export const makeWave = (kinds, minute) => {
  const small = kinds.filter((k) => k !== 'centipede');
  const total = small.reduce((a, k) => a + WEIGHT[k], 0);
  return { mix: Object.fromEntries(small.map((k) => [k, WEIGHT[k] / total])), giantEvery: kinds.includes('centipede') ? (minute < 18 ? 12 : minute < 24 ? 8 : 5) : 0 };
};
/* 센 버그가 많이 섞인 3종일수록 마릿수를 줄인다 */
const COST = { ant: 1, fly: 1, flea: 1.1, beetle: 2, mite: 3, wasp: 2.2, mantis: 3, bomber: 2.5, roller: 2.6 };
const crowd = (mix) => Math.min(1, 1.0 / Object.entries(mix).reduce((a, [k, v]) => a + COST[k] * v, 0));
/* 포위 돌진·여왕의 알은 지금 3종 가운데 앞에 적힌 것부터 고른다(위험한 종류가 한꺼번에 쏟아지지 않게) */
const MILD = ['ant', 'fly', 'flea', 'mite', 'beetle', 'roller', 'mantis', 'wasp', 'bomber'];
const mild = (mix) => MILD.find((k) => mix[k]);
/* 종류가 들어올 때 바로 오는 첫 무리와, 그 판에 처음 나올 때 띄우는 설명 */
export const FIRST = {
  flea:      { count: 0,  tip: '웅크렸다가 뛰어듭니다' },
  mite:      { count: 5,  tip: '죽으면 새끼 셋으로 갈라집니다' },
  mantis:    { count: 3,  tip: '빨간 점선 쪽으로 돌진합니다' },
  bomber:    { count: 4,  tip: '가까이 오면 터집니다. 먼저 잡으세요' },
  roller:    { count: 4,  tip: '몸을 말면 빠르고 더 단단합니다' },
  ant:       { count: 15, tip: '줄지어 옵니다' },
  fly:       { count: 10, tip: '빠르게 지그재그로 몰려옵니다' },
  beetle:    { count: 5,  tip: '껍질이 단단합니다' },
  wasp:      { count: 3,  tip: '멀리서 침을 쏩니다' },
  centipede: { count: 1,  tip: '마디를 하나씩 부수세요' },
};
/* 5분까지는 완만하게(초반 난이도 유지), 그 뒤로 가파르게 단단해진다 */
/* 10분부터는 한 번 더 곱한다(13분 2배, 16분부터 3배): 좋은 블록을 모은 스택이 너무 쉽게 쓸어 버린다는 플레이 의견 */
export const lateBoost = (t) => 1 + Math.min(2, Math.max(0, t - 600) / 180);
export const baseHp = (t) => BASE.hp0 * (1 + t / BASE.hpT) ** BASE.hpPow * (1 + (Math.max(0, t - 300) / BASE.lateT) ** BASE.latePow) * lateBoost(t);
/* 접촉·폭발·독침 피해도 3분 뒤부터 세진다(13분에 2배, 23분부터 3배) */
export const hurtAt = (t) => 1 + Math.min(2, Math.max(0, t - 180) / 600);
/* 8분 뒤부터 빨라진다(30분에 1.4배) */
export const speedAt = (t) => 1 + 0.4 * Math.min(1, Math.max(0, t - 480) / 1320);
/* 포위 돌진: 8분부터 90초마다 사방에서 한꺼번에 */
export const SWARM_FROM = 600, SWARM_EVERY = 90;

const dir8 = (x, y) => (Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8;

export function createEnemyWorld({ rng, events }) {
  const list = [];
  const stings = [];
  const pops = [];         // 독침이 부딪힌 자리(그리기용)
  const grid = new Map();
  const killListeners = [];
  const segListeners = [];
  const hitListeners = [];
  const newListeners = [];
  const births = [];       // 다음 틱에 태어날 새끼(맞는 도중에 목록을 바꾸지 않는다)
  let nextId = 1;
  let frame = 0;

  const world = {
    list, stings, pops,
    blasts: [],          // 터진 자리(그리기용)
    kinds: [],           // 지금 자연 등장하는 종류
    minute: -1,          // kinds 를 마지막으로 바꾼 분
    wave: makeWave(['flea'], 0),
    seen: new Set(),     // 이번 판에 알린 종류
    t: 0,                // 판 시간(초)
    endless: false,      // 보스를 잡고 계속하는 중
    spawning: true,      // 자연 등장 켜기
    only: null,          // 이 종류만 나온다(시뮬레이션: 도감에 있는 버그)
    queen: null,
    focus: { x: 0, y: 0 },   // 플레이어 위치(왕지네가 몸을 뻗는 방향 계산)
    hazards: [],             // 장판·지뢰 자리(날파리가 피해 간다). 실행기가 매 틱 채운다.
    acc: 0, next: null, giantT: 0, nextElite: ELITE_EVERY, nextSwarm: SWARM_FROM, queenSpawned: false,

    clear() {
      world.hazards.length = 0;
      list.length = 0; stings.length = 0; pops.length = 0; grid.clear(); occupied.clear();
      births.length = 0; world.blasts.length = 0; world.seen.clear();
      Object.assign(world, { kinds: [], minute: -1, wave: makeWave(['flea'], 0), only: null });
      Object.assign(world, { t: 0, queen: null, acc: 0, next: null, giantT: 0, nextElite: ELITE_EVERY, nextSwarm: SWARM_FROM, queenSpawned: false, endless: false });
    },

    onKill(fn) { killListeners.push(fn); },
    onHit(fn) { hitListeners.push(fn); },
    onSegment(fn) { segListeners.push(fn); },
    onNewKind(fn) { newListeners.push(fn); },

    spawn(kind, x, y, { elite = false, quiet = false } = {}) {
      const def = KINDS[kind];
      if (list.length >= MAX_BUGS && !elite && kind !== 'queen') return null;
      if (kind !== 'queen') ({ x, y } = freeSpot(x, y, def.r * (elite ? 1.5 : 1), def.fly));
      const hp = kind === 'queen' ? BASE.queenHp : baseHp(world.t) * def.hp * (elite ? BASE.eliteMult : 1);
      const e = {
        id: nextId++, kind, x, y, vx: 0, vy: 0, hp, maxHp: hp, elite,
        armor: def.armor[0] + def.armor[1] * (world.t / 60),
        r: def.r * (elite ? 1.5 : 1),
        dir: 2, phase: Math.floor(rng.range(0, 1000)), state: 'move', stateT: Math.floor(rng.range(0, SHOT_COOL)),
        flash: 0, kx: 0, ky: 0, dead: false, trail: null, segs: null,
      };
      if (kind === 'centipede') {
        // 처음에는 몸이 바깥쪽으로 곧게 뻗어 있다
        const n = Math.max(1, Math.hypot(x - world.focus.x, y - world.focus.y));
        const ox = (x - world.focus.x) / n, oy = (y - world.focus.y) / n;
        e.trail = [];
        for (let i = 0; i <= (SEGMENTS * SEG_GAP * (elite ? 1.5 : 1)) / 2 + 2; i++) e.trail.push({ x: x + ox * i * 2, y: y + oy * i * 2 });
        e.segs = [];
        e.segMax = e.maxHp * SEG_HP;
        e.segHp = Array.from({ length: SEGMENTS }, () => e.segMax);
        e.segFlash = Array.from({ length: SEGMENTS }, () => 0);
        e.touched = null;
        layoutSegments(e);
      }
      list.push(e);
      addOccupied(e);
      if (kind === 'queen') world.queen = e;
      if (!quiet && (elite || kind === 'queen' || kind === 'centipede')) events.log('spawn', { kind, elite, id: e.id });
      return e;
    },

    /* 피해를 준다. 장갑을 빼되 최소 25%는 들어간다(독처럼 장갑을 무시하면 ignoreArmor). 반환: 실제로 들어간 피해 */
    hit(e, amount, source = 'shot', ignoreArmor = false, onDealt = null, push = true) {
      if (e.dead) return 0;
      if (e.segs) {
        // 왕지네: 닿은 마디가 각자 맞는다. 위치 없이 노린 공격은 꼬리부터. 마디가 남아 있을수록 머리는 덜 다친다
        let parts = e.touched || (e.segHp.length ? [e.segHp.length] : [0]);
        e.touched = null;
        parts = [...new Set(parts.map((i) => Math.min(i, e.segHp.length)))].sort((a, b) => b - a);
        if (!parts.includes(0)) return hitSegments(e, parts, amount, source, ignoreArmor, onDealt);
        if (parts.length > 1) hitSegments(e, parts.filter((i) => i), amount, source, ignoreArmor, null);
        amount *= 1 - 0.6 * (e.segHp.length / SEGMENTS);
      }
      const dealt = ignoreArmor ? amount : Math.max(amount * 0.25, amount - e.armor);
      e.hp -= dealt;
      e.flash = 1; // 번쩍임은 1프레임
      // 밀림·멈칫은 버그마다 1초에 한 번만: 연사가 빨라지면 계속 밀리고 멈춰서 다가오지 못했다
      if (push && !e.dead && e.hp > 0 && e.kind !== 'queen' && frame >= (e.pushAt || 0)) { // 맞으면 쏜 쪽 반대로 밀려난다(큰 버그일수록 덜)
        e.pushAt = frame + 60;
        const dx = e.x - world.focus.x, dy = e.y - world.focus.y, d = Math.hypot(dx, dy) || 1;
        const k = e.kind === 'centipede' ? 0.5 : e.elite ? 0.8 : 1.5;
        e.kx += (dx / d) * k; e.ky += (dy / d) * k;
        e.x += (dx / d) * k * 1.2; e.y += (dy / d) * k * 1.2; // 맞은 순간 바로 한 걸음 밀린다
        if (e.kind !== 'centipede') world.slow(e, 0.95, 0.08); // 맞는 순간 잠깐 멈칫(히트스톱)
      }
      for (const fn of hitListeners) fn(e, dealt, source, e);
      onDealt?.(dealt); // 처치 기록보다 먼저 남긴다
      if (e.hp <= 0) {
        e.dead = true;
        if (e === world.queen) world.queen = null;
        events.log('kill', { kind: e.kind, elite: e.elite, id: e.id, source });
        for (const fn of killListeners) fn(e, source);
        if (e.kind === 'mite') for (let i = 0; i < 3; i++) births.push({ x: e.x + Math.cos(i * 2.1) * 8, y: e.y + Math.sin(i * 2.1) * 8 });
      }
      return dealt;
    },

    /* (x, y) 반지름 r 에 닿는 버그마다 fn(e). 왕지네는 마디 어디에 닿아도 한 번만. */
    query(x, y, r, fn) {
      const seen = new Set(), long = [];
      const x0 = Math.floor((x - r - 24) / CELL), x1 = Math.floor((x + r + 24) / CELL);
      const y0 = Math.floor((y - r - 24) / CELL), y1 = Math.floor((y + r + 24) / CELL);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cy = y0; cy <= y1; cy++) {
          const cell = grid.get(key(cx, cy));
          if (!cell) continue;
          for (const item of cell) {
            const e = item.e;
            if (e.dead || (seen.has(e.id) && !e.segs)) continue;
            const dx = item.x - x, dy = item.y - y, rr = r + item.r;
            if (dx * dx + dy * dy > rr * rr) continue;
            // 왕지네는 닿은 마디를 모두 모아 한 번에 부른다
            if (e.segs) { if (!seen.has(e.id)) { seen.add(e.id); e.touched = []; long.push(e); } e.touched.push(item.part); }
            else { seen.add(e.id); fn(e); }
          }
        }
      }
      for (const e of long) if (!e.dead) fn(e);
    },

    /* 이동을 frac 만큼 늦춘다. 더 센 감속이 우선한다. */
    slow(e, frac, seconds) {
      if (e.kind === 'queen') frac *= 0.5;
      const ticks = Math.round(seconds * 60);
      if (!e.slowT || frac >= e.slowF) { e.slowF = frac; e.slowT = Math.max(ticks, e.slowT || 0); }
    },

    /* (x, y) 반지름 r 에 처음 닿는 버그 하나(skip 에 있는 id 는 건너뜀). 탄 판정용으로 할당 없이 돈다. */
    hitTest(x, y, r, skip) {
      // 여왕의 몸에 닿으면 같은 자리의 잔챙이보다 여왕이 먼저 맞는다
      const q = world.queen;
      if (q && !q.dead && !(skip && skip.has(q.id))) {
        const a = q.dir * Math.PI / 4;
        for (const back of [-24, 0, 18]) {
          const reach = r + 15;
          if ((q.x + Math.cos(a) * back - x) ** 2 + (q.y + Math.sin(a) * back - y) ** 2 < reach * reach) return q;
        }
      }
      const x0 = Math.floor((x - r - 16) / CELL), x1 = Math.floor((x + r + 16) / CELL);
      const y0 = Math.floor((y - r - 16) / CELL), y1 = Math.floor((y + r + 16) / CELL);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cy = y0; cy <= y1; cy++) {
          const cell = grid.get(key(cx, cy));
          if (!cell) continue;
          for (const item of cell) {
            if (item.e.dead || (skip && skip.has(item.e.id))) continue;
            const dx = item.x - x, dy = item.y - y, rr = r + item.r;
            if (dx * dx + dy * dy <= rr * rr) { if (item.e.segs) item.e.touched = [item.part]; return item.e; }
          }
        }
      }
      return null;
    },

    nearest(x, y, maxDist = 400, skip = null) {
      let best = null, bd = maxDist;
      for (const e of list) {
        if (e.dead || (skip && skip.has(e.id))) continue;
        // 몸 표면까지의 거리(여왕처럼 큰 몸은 그만큼 가깝다)
        const body = e.kind === 'queen' ? QUEEN_BODY : e.r, lim = bd + body, d2 = (e.x - x) ** 2 + (e.y - y) ** 2;
        if (lim > 0 && d2 < lim * lim) { bd = Math.sqrt(d2) - body; best = e; }
      }
      return best;
    },

    update(dt, player) {
      frame++;
      world.focus.x = player.x; world.focus.y = player.y;
      if (world.spawning) {
        world.t += dt;
        spawnTick(dt, player);
      }
      for (const b of births) world.spawn('mitelet', b.x, b.y, { quiet: true });
      births.length = 0;
      for (const b of world.blasts) b.age++;
      while (world.blasts.length && world.blasts[0].age > 16) world.blasts.shift();
      for (const e of list) if (!e.dead) move(e, dt, player);
      // 죽은 것 치우기(순서 유지)
      let n = 0;
      for (const e of list) if (!e.dead) list[n++] = e;
      list.length = n;
      solve(player);
      buildGrid();
      contact(player);
      moveStings(dt, player);
      for (const q of pops) q.age++;
      while (pops.length && pops[0].age > 12) pops.shift();
    },
  };

  const key = (cx, cy) => cx * 100003 + cy;

  function buildGrid() {
    grid.clear();
    occupied.clear();
    for (const e of list) addOccupied(e);
    const put = (e, x, y, r, part = 0) => {
      const k = key(Math.floor(x / CELL), Math.floor(y / CELL));
      let c = grid.get(k);
      if (!c) grid.set(k, c = []);
      c.push({ e, x, y, r, part });
    };
    for (const e of list) {
      if (e.segs) {
        e.touched = null;
        put(e, e.x, e.y, e.r);
        e.segs.forEach((s, i) => put(e, s.x, s.y, e.r, i + 1));
      } else if (e.kind === 'queen') {
        // 여왕은 크므로 여러 칸에 나눠 넣는다
        const a = e.dir * Math.PI / 4;
        for (const back of [-24, 0, 18]) put(e, e.x + Math.cos(a) * back, e.y + Math.sin(a) * back, 15);
      } else put(e, e.x, e.y, e.r);
    }
  }

  /* 마디 피해(parts 는 큰 번호부터, 1이 머리 바로 뒤). 닳은 마디는 빠지고 뒤가 당겨진다 */
  function hitSegments(e, parts, amount, source, ignoreArmor, onDealt) {
    const dmg = ignoreArmor ? amount : Math.max(amount * 0.25, amount - e.armor);
    let total = 0;
    for (const i of parts) {
      if (i < 1 || i > e.segHp.length) continue;
      const k = i - 1, at = e.segs[k];
      total += Math.min(dmg, e.segHp[k]);
      e.segHp[k] -= dmg;
      e.segFlash[k] = 1;
      if (at) at.flash = 1;
      if (e.segHp[k] <= 0) {
        e.segHp.splice(k, 1); e.segFlash.splice(k, 1);
        events.log('seg-break', { id: e.id, left: e.segHp.length, source });
        for (const fn of segListeners) fn(e, at || e);
      }
    }
    if (total > 0) {
      const spot = e.segs[Math.min(parts[0], e.segs.length) - 1] || e;
      for (const fn of hitListeners) fn(e, total, source, spot);
      onDealt?.(total);
    }
    return total;
  }

  /* ───── 충돌 ─────
   * 버그 하나 = 원 하나(왕지네는 머리와 마디마다, 여왕은 세 개). 높이가 같은 것끼리만 부딪힌다(날것/기는 것).
   * 왕지네 마디와 여왕은 밀리지 않고 남을 밀어낸다. 왕지네는 머리가 다른 몸에 들어가지 않으므로 마디도 따라 비켜 간다. */
  function circles(e, out) {
    if (e.kind === 'queen') {
      const a = e.dir * Math.PI / 4;
      for (const back of [-24, 0, 18]) out.push({ e, x: e.x + Math.cos(a) * back, y: e.y + Math.sin(a) * back, r: 15, w: 0 });
      return;
    }
    out.push({ e, x: e.x, y: e.y, r: e.r, w: (e.segs ? 0.25 : 1) / (e.r * e.r), head: true });
    if (e.segs) for (const s of e.segs) out.push({ e, x: s.x, y: s.y, r: e.r, w: 0 });
  }

  function solve(p) {
    const bodies = [];
    for (const e of list) circles(e, bodies);
    // 로봇: 서 있으면 밀리지 않고, 걷는 중이면 무리에 조금 막힌다
    const bodyR = p.bodyR ?? p.r, dy0 = p.bodyDy ?? 0;
    const me = { e: null, x: p.x, y: p.y + dy0, r: bodyR, w: p.moving ? 1 / (bodyR * bodyR * PLAYER_MASS) : 0 };
    bodies.push(me);
    // 큰 원(여왕)은 전부와, 나머지는 격자로 이웃만 짝짓는다
    const cells = new Map(), big = [], pairs = [];
    const SIZE = 36;
    const tryPair = (a, b) => {
      if (a.e === b.e || (a.w === 0 && b.w === 0 && a.e && b.e)) return;
      if (a.e && b.e && KINDS[a.e.kind].fly !== KINDS[b.e.kind].fly) return;
      // 여왕은 다른 버그와 겹친다(서로 밀지 않는다). 로봇과는 부딪힌다
      if (a.e && b.e && (a.e.kind === 'queen' || b.e.kind === 'queen')) return;
      const dx = a.x - b.x, dy = a.y - b.y, m = a.r + b.r + PAIR_SLACK;
      if (dx * dx + dy * dy < m * m) pairs.push(a, b);
    };
    for (const b of bodies) {
      if (b.r > 15 - 0.01 && b.e?.kind === 'queen') { big.push(b); continue; }
      const cx = Math.floor(b.x / SIZE), cy = Math.floor(b.y / SIZE);
      for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
          const c = cells.get(key(cx + i, cy + j));
          if (c) for (const o of c) tryPair(b, o);
        }
      }
      let c = cells.get(key(cx, cy));
      if (!c) cells.set(key(cx, cy), c = []);
      c.push(b);
    }
    for (const q of big) for (const b of bodies) tryPair(q, b);

    // 빽빽할수록 반복을 줄여 계산량을 잡는다
    const iters = bodies.length > 500 ? 8 : bodies.length > 300 ? 12 : SOLVE_ITER;
    for (let it = 0; it < iters; it++) {
      for (let k = 0; k < pairs.length; k += 2) {
        const a = pairs[k], b = pairs[k + 1];
        let dx = a.x - b.x, dy = a.y - b.y;
        const min = a.r + b.r, d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        let d = Math.sqrt(d2);
        if (d < 0.001) { const ang = ((a.e?.id || 0) * 2.39996) % (Math.PI * 2); dx = Math.cos(ang); dy = Math.sin(ang); d = 1; }
        let wa = a.w, wb = b.w;
        // 밀리지 않는 몸(왕지네 마디, 여왕)과 부딪히면 로봇이 비켜난다
        if (wa + wb === 0) { if (!a.e) wa = 1; else wb = 1; }
        const over = (min - Math.sqrt(d2)) / d / (wa + wb);
        a.x += dx * over * wa; a.y += dy * over * wa;
        b.x -= dx * over * wb; b.y -= dy * over * wb;
      }
    }
    for (const b of bodies) if (b.head) { b.e.x = b.x; b.e.y = b.y; }
    p.x = me.x; p.y = me.y - dy0;
  }

  /* 등장 자리: 다른 버그와 겹치지 않는 가장 가까운 곳 */
  const occupied = new Map();
  function addOccupied(e) {
    const out = [];
    circles(e, out);
    for (const c of out) {
      const k = key(Math.floor(c.x / CELL), Math.floor(c.y / CELL));
      let cell = occupied.get(k);
      if (!cell) occupied.set(k, cell = []);
      cell.push(c);
    }
  }
  function isFree(x, y, r, fly) {
    const reach = Math.ceil((r + 15) / CELL);
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    for (let i = -reach; i <= reach; i++) {
      for (let j = -reach; j <= reach; j++) {
        const cell = occupied.get(key(cx + i, cy + j));
        if (cell) for (const c of cell) if (KINDS[c.e.kind].fly === fly && (c.x - x) ** 2 + (c.y - y) ** 2 < (c.r + r) ** 2) return false;
      }
    }
    return true;
  }
  function freeSpot(x, y, r, fly) {
    for (let i = 0; i < 80; i++) {
      const d = i === 0 ? 0 : 4 + i * 1.1, a = i * 2.39996;
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      if (isFree(px, py, r, fly)) return { x: px, y: py };
    }
    return { x, y };
  }

  function move(e, dt, p) {
    const def = KINDS[e.kind];
    if (e.flash > 0) e.flash--;
    if (e.segFlash) for (let i = 0; i < e.segFlash.length; i++) if (e.segFlash[i] > 0) e.segFlash[i]--;
    const dx = p.x - e.x, dy = p.y + (p.bodyDy ?? 0) - e.y;
    const dist = Math.hypot(dx, dy) || 0.01;
    let ux = dx / dist, uy = dy / dist;
    let speed = def.speed * (e.elite ? 0.9 : 1) * (e.kind === 'queen' ? 1 : speedAt(world.t));
    if (e.slowT > 0) { e.slowT--; speed *= 1 - e.slowF; }
    const age = frame + e.phase;

    if (e.kind === 'flea') {
      // 웅크리기(느림) → 뛰기(빠름). 뛰는 동안에는 방향을 바꾸지 않는다
      e.stateT++;
      if (e.state === 'hop') {
        ux = e.hx; uy = e.hy; speed = 95 * (e.slowT > 0 ? 1 - e.slowF : 1);
        if (e.stateT >= 20) { e.state = 'move'; e.stateT = 0; }
      } else if (dist < 120) {
        speed *= 0.2; // 웅크리기
        if (e.stateT >= 60 + (e.id % 5) * 8) { e.state = 'hop'; e.stateT = 0; e.hx = ux; e.hy = uy; }
      } else e.stateT = Math.min(e.stateT, 30);
    } else if (e.kind === 'mantis') {
      e.stateT++;
      if (e.state === 'windup') {
        speed = 0; ux = e.hx; uy = e.hy;
        if (e.stateT >= MANTIS_WINDUP) { e.state = 'dash'; e.stateT = 0; events.log('attack-active', { id: e.id, kind: 'dash' }); }
      } else if (e.state === 'dash') {
        ux = e.hx; uy = e.hy; speed = MANTIS_SPEED * (e.slowT > 0 ? 1 - e.slowF : 1);
        if (e.stateT >= MANTIS_DASH) { e.state = 'recoil'; e.stateT = 0; }
      } else if (e.state === 'recoil') {
        speed = 0;
        if (e.stateT >= 50) { e.state = 'move'; e.stateT = 0; }
      } else if (e.stateT >= 60 && dist < 150 && Math.abs(dy) < 130) {
        e.state = 'windup'; e.stateT = 0; e.hx = ux; e.hy = uy;
        events.log('attack-windup', { id: e.id, kind: 'dash', ticks: MANTIS_WINDUP });
      }
    } else if (e.kind === 'bomber') {
      if (e.state === 'windup') {
        speed = 0;
        if (++e.stateT >= FUSE_TICKS) {
          // 스스로 터지면 처치가 아니다(보상 없음)
          e.dead = true;
          world.blasts.push({ x: e.x, y: e.y, age: 0 });
          const hurt = dist < BLAST_R + (p.bodyR ?? p.r) && !p.dead ? p.damage(Math.round(BLAST_DMG * (e.elite ? 1.5 : 1) * hurtAt(world.t)), 'bomber') : false;
          events.log('explode', { id: e.id, hurt: !!hurt });
          return;
        }
      } else {
        const w = Math.sin(age / 17) * 0.5 * Math.min(1, dist / 80);
        [ux, uy] = [ux - uy * w, uy + ux * w];
        if (dist < 30) { e.state = 'windup'; e.stateT = 0; events.log('attack-windup', { id: e.id, kind: 'blast', ticks: FUSE_TICKS }); }
      }
    } else if (e.kind === 'roller') {
      // 걷기 150틱 → 몸 말고 굴러오기 90틱(빠르고 장갑이 늘어난다)
      e.stateT++;
      const base = def.armor[0] + def.armor[1] * (world.t / 60);
      if (e.state === 'roll') {
        speed = 75 * (e.slowT > 0 ? 1 - e.slowF : 1);
        if (e.stateT >= 90) { e.state = 'move'; e.stateT = 0; e.armor = base; }
      } else if (e.stateT >= 150 && dist < 300) { e.state = 'roll'; e.stateT = 0; e.armor = base + 3; }
    } else if (e.kind === 'ant') {
      const w = Math.sin(age / 22) * 0.35;
      [ux, uy] = [ux - uy * w, uy + ux * w];
    } else if (e.kind === 'fly') {
      const w = Math.sin(age / 11) * 1.1 * Math.min(1, dist / 60);
      [ux, uy] = [ux - uy * w, uy + ux * w];
      // 장판과 지뢰는 돌아서 간다
      for (const h of world.hazards) {
        const hx = e.x - h.x, hy = e.y - h.y, hd = Math.hypot(hx, hy);
        if (hd > 0.01 && hd < h.r + 22) { const k = 2.4 * (1 - Math.max(0, hd - h.r) / 22); ux += (hx / hd) * k; uy += (hy / hd) * k; }
      }
      const n = Math.hypot(ux, uy) || 1; ux /= n; uy /= n;
    } else if (e.kind === 'centipede') {
      const w = Math.sin(age / 26) * 0.9 * Math.min(1, dist / 70);
      [ux, uy] = [ux - uy * w, uy + ux * w];
      const n = Math.hypot(ux, uy); ux /= n; uy /= n;
    } else if (e.kind === 'wasp') {
      // 120px 안팎에서 맴돌다가 예비 동작 뒤에 쏜다
      e.stateT++;
      if (e.state === 'windup') {
        speed = 0;
        if (e.stateT >= WINDUP_TICKS) {
          const a = Math.atan2(dy, dx);
          stings.push({ x: e.x + Math.cos(a) * 13, y: e.y + Math.sin(a) * 13, vx: Math.cos(a) * STING_SPEED, vy: Math.sin(a) * STING_SPEED, life: 150, dmg: e.elite ? 7 : 4, dir: dir8(Math.cos(a), Math.sin(a)) });
          events.log('attack-active', { id: e.id, kind: 'sting' });
          e.state = 'recoil'; e.stateT = 0;
        }
      } else if (e.state === 'recoil') {
        speed = 0;
        if (e.stateT >= 18) { e.state = 'move'; e.stateT = 18; }
      } else {
        if (dist < 95) { ux = -ux; uy = -uy; }
        else if (dist < 130) { const s = e.id % 2 ? 1 : -1; [ux, uy] = [-uy * s, ux * s]; speed *= 0.6; }
        // 화면 안(세로 ±120)에 들어와 있을 때만 쏜다: 보이지 않는 곳에서 날아오지 않게
        if (e.stateT >= SHOT_COOL && Math.abs(dx) < 220 && Math.abs(dy) < 120) {
          e.state = 'windup'; e.stateT = 0;
          events.log('attack-windup', { id: e.id, kind: 'sting', ticks: WINDUP_TICKS });
        }
      }
    } else if (e.kind === 'queen') {
      e.stateT++;
      if (e.stateT >= 240) {
        e.stateT = 0;
        const a = e.dir * Math.PI / 4 + Math.PI;
        const egg = mild(world.wave.mix);
        for (let i = 0; i < 6; i++) world.spawn(egg, e.x + Math.cos(a) * 38 + rng.range(-8, 8), e.y + Math.sin(a) * 38 + rng.range(-8, 8));
        events.log('queen-lay', { count: 6 });
      }
    }

    // 플레이어와 겹친 채로 더 파고들지 않는다
    const stop = dist < e.r + (p.bodyR ?? p.r);
    e.vx = stop ? 0 : ux * speed; e.vy = stop ? 0 : uy * speed;
    e.x += e.vx * dt + e.kx; e.y += e.vy * dt + e.ky;
    e.kx *= 0.7; e.ky *= 0.7;
    // 보는 방향: 말벌은 늘 플레이어를 본다
    // 예비 동작에서는 꽁무니(침)를 로봇 쪽으로 돌린다
    if (e.kind === 'wasp') e.dir = e.state === 'move' ? dir8(dx, dy) : dir8(-dx, -dy);
    else if (e.kind === 'flea' || e.kind === 'mantis') e.dir = e.state === 'move' ? dir8(dx, dy) : dir8(e.hx, e.hy);
    else if (e.kind === 'fly' || e.kind === 'bomber') { if ((frame + e.id) % 8 === 0) e.dir = dir8(dx, dy); }  // 지그재그에 몸이 홱홱 돌지 않게
    else if ((e.vx || e.vy) && (frame + e.id) % 4 === 0) e.dir = dir8(e.vx, e.vy);

    // 너무 멀어진 버그는 반대편 가장자리로 다시 데려온다
    if (dist > 900 && e.kind !== 'queen' && world.spawning) {
      const q = ringPoint(p);
      if (e.trail) for (const s of e.trail) { s.x += q.x - e.x; s.y += q.y - e.y; }
      e.x = q.x; e.y = q.y;
    }

    if (e.trail) {
      const head = e.trail[0];
      let d = Math.hypot(e.x - head.x, e.y - head.y);
      while (d >= 2) {
        const h = e.trail[0];
        e.trail.unshift({ x: h.x + ((e.x - h.x) / d) * 2, y: h.y + ((e.y - h.y) / d) * 2 });
        e.trail.pop();
        d -= 2;
      }
      layoutSegments(e);
    }
  }

  /* 왕지네 마디: 머리가 지나간 길 위에 일정 간격으로 놓는다 */
  function layoutSegments(e) {
    const gap = (SEG_GAP * (e.elite ? 1.5 : 1)) / 2;
    e.segs.length = 0;
    const n = e.segHp.length;
    for (let i = 1; i <= n; i++) {
      const k = Math.min(e.trail.length - 2, Math.round(i * gap));
      const a = e.trail[k], b = e.trail[Math.max(0, k - 2)];
      e.segs.push({ x: a.x, y: a.y, dir: dir8(b.x - a.x, b.y - a.y), tail: i === n, flash: e.segFlash[i - 1] });
    }
  }

  function contact(p) {
    if (p.dead) return;
    // 몸이 맞닿으면 접촉(충돌 때문에 파고들지는 않는다)
    let worst = 0, from = '';
    world.query(p.x, p.y + (p.bodyDy ?? 0), (p.bodyR ?? p.r) + 1, (e) => {
      const dmg = Math.round(KINDS[e.kind].touch * (e.elite ? 1.5 : 1) * hurtAt(world.t));
      if (dmg > worst) { worst = dmg; from = e.kind; }
    });
    if (worst > 0) p.damage(worst, from);
  }

  function moveStings(dt, p) {
    let n = 0;
    for (const s of stings) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.life--;
      // 판정은 머리부터 발끝까지의 세로 캡슐(그림 위로 지나가면 맞은 것이다)
      const dx = s.x - p.x, dy = s.y - Math.max(p.y - 9, Math.min(p.y + 6, s.y));
      // 몸에 닿으면 사라진다. 쿨타임 중이면 피해 없이 튕겨 나간 것으로 표시한다.
      if (dx * dx + dy * dy < (p.r + 2) ** 2) {
        const hurt = p.damage(Math.round(s.dmg * hurtAt(world.t)), 'sting');
        pops.push({ x: s.x, y: s.y, age: 0 });
        events.log('sting-hit', { damaged: hurt });
        continue;
      }
      if (s.life > 0) stings[n++] = s;
    }
    stings.length = n;
  }

  /* 화면 바로 바깥의 무작위 지점 */
  function ringPoint(p) {
    const w = 502, h = 292;
    const side = rng.next() * (w + h) * 2;
    if (side < w * 2) return { x: p.x - w + side, y: p.y + (rng.next() < 0.5 ? -h : h) };
    return { x: p.x + (rng.next() < 0.5 ? -w : w), y: p.y - h + rng.next() * h * 2 };
  }

  /* 떼개미는 줄지어, 날파리·벼룩은 뭉쳐서 온다 */
  const GROUP = { ant: 5, fly: 4, flea: 3 };
  /* mix 는 마릿수 비율이므로, 무리를 뽑을 때는 무리 크기로 나눈 비율을 쓴다 */
  function pickKind(mix) {
    const odds = Object.entries(mix).map(([k, v]) => [k, v / (GROUP[k] || 1)]);
    let r = rng.next() * odds.reduce((a, [, v]) => a + v, 0);
    for (const [k, v] of odds) { r -= v; if (r <= 0) return k; }
    return odds[0][0];
  }

  /* 판이 시작할 때: 화면이 넓어 가장자리에서 오면 한참 걸리므로, 첫 무리 몇 개는 중간 거리에서 걸어 들어온다 */
  function openingGroups(p) {
    const first = world.only ? smallOnly()[0] : 'flea';
    for (let g = 0; g < 6; g++) {
      const a = (g / 6) * Math.PI * 2 + rng.range(-0.4, 0.4);
      const ux = Math.cos(a), uy = Math.sin(a);
      for (let i = 0; i < 4; i++) world.spawn(first, p.x + ux * (210 + i * 11), p.y + uy * (170 + i * 11));
    }
  }

  /* only 가 있을 때 쓸 수 있는 작은 버그. 하나도 없으면(처음 온 사람) 맨 처음 만나는 버그 */
  const smallOnly = () => { const a = world.only.filter((k) => WEIGHT[k]); return a.length ? a : ['flea']; };
  /* only 안에서 무작위 3종까지(처음 3분은 1종씩 늘린다) */
  const pickOnly = (minute) => {
    const pool = world.only.includes('centipede') ? [...smallOnly(), 'centipede'] : [...smallOnly()];
    const small = smallOnly(), out = [small[Math.floor(rng.next() * small.length)]];
    pool.splice(pool.indexOf(out[0]), 1);
    while (out.length < Math.min(3, minute + 1) && pool.length) out.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
    return out;
  };

  function spawnTick(dt, p) {
    if (world.t <= dt) openingGroups(p);
    // 1분마다 3종 구성이 바뀐다. 새로 들어온 종류의 첫 무리는 가까이로 들어와 바로 보이게 한다
    while (world.minute < Math.floor(world.t / 60)) {
      const minute = ++world.minute, before = world.kinds;
      world.kinds = world.only ? pickOnly(minute) : nextKinds(before, minute, rng);
      world.wave = makeWave(world.kinds, minute);
      if (world.t - minute * 60 > 2) continue; // 시간을 건너뛴 장면에서는 알리지 않는다
      for (const kind of world.kinds.filter((k) => !before.includes(k))) {
        const { count, tip } = FIRST[kind];
        const a = rng.range(0, Math.PI * 2), cx = p.x + Math.cos(a) * 300, cy = p.y + Math.sin(a) * 200;
        for (let i = 0; i < count; i++) world.spawn(kind, cx + rng.range(-40, 40), cy + rng.range(-40, 40));
        if (world.seen.has(kind)) continue;
        world.seen.add(kind);
        events.log('new-bug', { kind });
        for (const fn of newListeners) fn({ kind, tip });
      }
    }
    const wave = world.wave;
    // 초반 2분은 더 빽빽하게(처음 2.1배 → 2분에 1배): 사람 플레이에서 초반이 루즈하다고 함
    const early = 1 + 1.1 * Math.max(0, 1 - world.t / 120);
    // 15분 뒤에는 마릿수보다 단단함으로 어려워진다(화면 상한 때문)
    const rate = BASE.spawn0 + Math.min(world.t, 900) * BASE.spawnK + Math.max(0, world.t - 900) * BASE.spawnK * 0.4;
    world.acc += rate * early * crowd(wave.mix) * dt;
    if (world.t >= world.nextSwarm) {
      world.nextSwarm += SWARM_EVERY;
      const n = Math.min(70, 28 + Math.floor((world.t - SWARM_FROM) / 30));
      const kind = mild(wave.mix);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        world.spawn(kind, p.x + Math.cos(a) * 300, p.y + Math.sin(a) * 210);
      }
      events.log('swarm', { kind, count: n });
    }
    while (world.acc >= 1) {
      // 뽑은 무리는 마릿수가 찰 때까지 붙들고 기다린다(다시 뽑으면 혼자 오는 버그만 계속 나와 한 종류만 보인다)
      if (!wave.mix[world.next]) world.next = pickKind(wave.mix);
      const kind = world.next, group = GROUP[kind] || 1;
      if (world.acc < group) break;
      world.acc -= group;
      world.next = null;
      const q = ringPoint(p);
      const ox = q.x - p.x, oy = q.y - p.y, d = Math.hypot(ox, oy) || 1;
      for (let i = 0; i < group; i++) {
        if (kind === 'ant') world.spawn(kind, q.x + (ox / d) * i * 11, q.y + (oy / d) * i * 11);
        else world.spawn(kind, q.x + rng.range(-12, 12) * (group > 1), q.y + rng.range(-12, 12) * (group > 1));
      }
    }
    if (wave.giantEvery) {
      world.giantT += dt;
      if (world.giantT >= wave.giantEvery) {
        world.giantT = 0;
        const q = ringPoint(p);
        world.spawn('centipede', q.x, q.y);
      }
    }
    if (world.t >= world.nextElite && (world.t < QUEEN_AT || world.endless)) {
      world.nextElite += world.t < 900 ? ELITE_EVERY : ELITE_EVERY / 2;
      const q = ringPoint(p);
      // 정예 종류: 지금 나오는 버그 중 하나
      const kinds = Object.keys(wave.mix).filter((k) => wave.mix[k] > 0);
      world.spawn(kinds[Math.floor(rng.next() * kinds.length)], q.x, q.y, { elite: true });
    }
    if (world.t >= QUEEN_AT && !world.queenSpawned && (!world.only || world.only.includes('queen'))) {
      world.queenSpawned = true;
      world.spawn('queen', p.x, p.y - 190);
    }
  }

  return world;
}
