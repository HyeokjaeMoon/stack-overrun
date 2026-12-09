/* 밸런스 자동 플레이: npm run sim [-- --seeds 8 --builds all --max 900]
 * 화면 없이 고정 틱(1/60초)으로 실제 규칙 코드(src/rules)를 돌린다. 빌드 6가지를 같은 시드로 비교하고
 * 결과를 critique/sim/<날짜>.json 에 저장한 뒤 기획서 '균형 확인' 목표의 통과 여부를 출력한다.
 * 로봇은 가까운 버그에서 멀어지는 단순한 규칙으로 움직인다(사람보다 못하다). 점수는 사람 점수와 직접 비교하지 않는다. */
import fs from 'node:fs';
import { makeRng } from '../src/core/rng.js';
import { createEnemyWorld, KINDS, BASE } from '../src/rules/enemies.js';
import { createRuntime } from '../src/rules/runtime.js';
import { createShop, xpNeed } from '../src/rules/shop.js';
import { BY_ID } from '../src/blocks/table.js';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const GOD = process.argv.includes('--god');
const SEEDS = +arg('seeds', 8), MAXSEC = +arg('max', 900), ONLY = arg('builds', 'all');
for (const k of ['spawn0', 'spawnK', 'hp0', 'hpT', 'hpPow', 'eliteMult', 'queenHp']) { const v = arg(k, null); if (v != null) BASE[k] = +v; }
const DT = 1 / 60, SPEED = 64;
const RW = { N: 1, R: 2, E: 3, L: 4 };

/* 연속형 = 약하게 여러 번(장판·빔·소환·보호), 한방형 = 한 번에 세게(범위·연쇄·폭풍) */
const CONT = new Set(['zone', 'slow', 'summon', 'beam', 'beamzone', 'shield', 'heal']);
const BURST = new Set(['area', 'chain', 'storm', 'proj']);
const ok = (b, build) => {
  if (build === 'normal') return b.rar === 'N';
  if (build === 'cont') return b.cat === 'action' ? CONT.has(b.type) : b.cat === 'start' || !!(b.count_mult || b.count_add || b.area_mult || b.dur_mult);
  if (build === 'burst') return b.cat === 'action' ? BURST.has(b.type) : b.cat === 'start' || !!(b.dmg_mult || b.acc_set || b.crit);
  return true;
};
const BUILDS = { mix: '섞기', allin: '몰빵', normal: '노말만', cont: '연속형만', burst: '한방형만', value: '가성비' };

function runOne(build, seed) {
  const rng = makeRng(seed);
  const log = { offers: 0, afford: 0 };
  const events = { log(type, d) { if (type === 'shop-offers') { log.offers++; if (d.affordable) log.afford++; } } };
  const run = { t: 0, bits: 0, xp: 0, level: 0, kills: 0 };
  let frame = 0;
  const p = {
    x: 0, y: 0, r: 6, bodyR: 12, bodyDy: -3, hp: 100, maxHp: 100, invuln: 0, hitAt: -999, dead: false, speed: SPEED,
    damage(a, from = '?') {
      if (p.invuln > 0 || p.dead || a <= 0) return false;
      if (p.absorb) a = p.absorb(a);
      p.hp = Math.max(GOD ? 1 : 0, p.hp - a); p.lastFrom = from; log.from = log.from || {}; log.from[from] = (log.from[from] || 0) + a; p.invuln = 30; p.hitAt = frame;
      if (p.hp <= 0) p.dead = true;
      return true;
    },
    heal(a) { if (!p.dead) p.hp = Math.min(p.maxHp, p.hp + a); },
  };
  const world = createEnemyWorld({ rng: rng.fork('bugs'), events });
  const rt = createRuntime({ rng: rng.fork('stack'), events, world, player: p, run });
  p.absorb = rt.absorb;
  const shop = createShop({ rng: rng.fork('shop'), events, run, getTime: () => world.t, onStack: (l) => rt.setStack(l) });
  rt.setStack(shop.lines());
  let chests = 0, levels = 0, chestCount = 0, queenDead = false;
  world.onKill((e) => {
    const k = KINDS[e.kind];
    run.bits += k.bits * (e.elite ? 5 : 1);
    run.xp += k.xp * (e.elite ? 3 : 1);
    if (e.elite) { chests++; chestCount++; }
    if (e.kind === 'queen') queenDead = true;
    rt.signal('pickup');
  });

  const count = (cat) => shop.nodes.filter((n) => !n.tray && BY_ID[n.id].cat === cat).length;
  const pickCat = () => {
    const want = build === 'allin' || build === 'normal' ? ['action', 'start', 'mod', 'cond']
      : count('action') < 3 + count('start') ? ['action', 'mod', 'start', 'cond']
      : count('mod') < count('action') ? ['mod', 'cond', 'action', 'start'] : ['cond', 'start', 'mod', 'action'];
    for (const c of want) { const i = shop.cats.indexOf(c); if (i >= 0) return i; }
    return 0;
  };
  const priority = (o) => {
    const b = BY_ID[o.id];
    if (o.price > run.bits || !ok(b, build)) return -1;
    if (build === 'allin') return RW[b.rar] * 1000 + o.price;
    if (build === 'normal') return 100 - o.price;
    if (build === 'value') return (RW[b.rar] + 0.5) / Math.max(1, o.price);
    if (b.rar === 'L' && shop.nodes.some((n) => BY_ID[n.id].rar === 'L')) return -1;
    const guard = b.cat === 'action' && (b.type === 'heal' || b.type === 'shield') && !shop.nodes.some((n) => { const t = BY_ID[n.id]; return t.type === 'heal' || t.type === 'shield'; });
    return (RW[b.rar] + 0.5) / Math.max(1, o.price) * (b.rar === 'E' ? 0.6 : 1) * (guard ? 3 : 1);
  };
  const place = (node) => {
    const b = BY_ID[node.id];
    const ops = [];
    if (b.cat === 'start') ops.push({ type: 'place', key: node.key, x: 0, y: 0 });
    else {
      const parents = shop.nodes.filter((n) => !n.tray && n !== node).sort((a, c) => (a.x - c.x) || (a.y - c.y));
      for (const q of parents.reverse()) ops.push({ type: 'link', key: node.key, parent: q.key });
    }
    for (const op of ops) if (!shop.error(op)) { shop.apply(op); return; }
  };
  const resolveShop = () => {
    let guard = 0;
    while (shop.phase && guard++ < 20) {
      if (shop.phase === 'category') { shop.pickCategory(pickCat()); continue; }
      if (shop.phase === 'offer') {
        let best = -1, bi = -1;
        shop.offers.forEach((o, i) => { const v = priority(o); if (v > best) { best = v; bi = i; } });
        if (bi < 0) { shop.close(); continue; }
        if (!shop.buy(bi)) {
          const loose = shop.loose().sort((a, c) => a.paid - c.paid)[0];
          if (loose) { shop.apply({ type: 'sell', key: loose.key }); if (!shop.buy(bi)) shop.close(); } else shop.close();
        }
        continue;
      }
      if (shop.phase === 'place') { const node = shop.node(shop.justBought); if (node) place(node); }
      shop.close();
    }
  };

  let ticks = 0;
  const maxTicks = MAXSEC * 60;
  while (!p.dead && ticks < maxTicks && !queenDead) {
    ticks++; frame = ticks;
    if (p.invuln > 0) p.invuln--;
    // 가까운 버그는 세게, 멀리 있는 무리는 약하게 밀어낸다. 판 가운데로 천천히 돌아간다.
    let ax = -p.x * 0.001, ay = -p.y * 0.001;
    world.query(p.x, p.y, 150, (e) => { const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1; const w = ((150 - d) / 150) ** 2 * 4; ax += (dx / d) * w; ay += (dy / d) * w; });
    // 날아오는 독침은 진행 방향의 옆으로 피한다
    for (const st of world.stings) {
      const rx = p.x - st.x, ry = p.y - st.y, sp = Math.hypot(st.vx, st.vy) || 1;
      const ahead = (rx * st.vx + ry * st.vy) / sp;
      if (ahead < 0 || ahead > 150) continue;
      const side = (rx * -st.vy + ry * st.vx) / sp;
      if (Math.abs(side) > 36) continue;
      const k = (side >= 0 ? 1 : -1) * 10;
      ax += (-st.vy / sp) * k; ay += (st.vx / sp) * k;
    }
    const n = Math.hypot(ax, ay);
    if (n > 0.01) { p.x += (ax / n) * SPEED * DT; p.y += (ay / n) * SPEED * DT; }
    world.focus.x = p.x; world.focus.y = p.y;
    world.update(DT, p);
    run.t = world.t;
    rt.update(DT);
    while (run.xp >= xpNeed(run.level + 1)) {
      run.xp -= xpNeed(run.level + 1); run.level++; levels++;
      if (levels === 1) log.first = +world.t.toFixed(1);
      shop.sync(rt.stackLines()); shop.open('levelup'); resolveShop();
    }
    while (chests > 0) { chests--; shop.sync(rt.stackLines()); shop.open('chest'); resolveShop(); }
  }
  const sec = ticks / 60;
  return { from: log.from, alive: world.list.length, build, seed, sec, kills: run.kills, queenDead, levels, chests: chestCount, offers: log.offers, afford: log.afford, first: log.first ?? null, score: Math.floor(sec) * 10 + run.kills + (queenDead ? 5000 : 0), blocks: shop.nodes.filter((n) => !n.tray).length };
}

const t0 = Date.now();
const keys = ONLY === 'all' ? Object.keys(BUILDS) : ONLY.split(',');
const results = {};
for (const b of keys) {
  results[b] = [];
  for (let s = 1; s <= SEEDS; s++) results[b].push(runOne(b, 1000 + s));
  console.error(`${BUILDS[b]} 완료(${((Date.now() - t0) / 1000).toFixed(0)}초)`);
}
const avg = (arr, f) => (arr.length ? arr.reduce((s, x) => s + f(x), 0) / arr.length : 0);
const summary = {};
for (const b of keys) {
  const r = results[b];
  summary[b] = {
    name: BUILDS[b], score: Math.round(avg(r, (x) => x.score)), sec: +avg(r, (x) => x.sec).toFixed(0),
    survived: +(avg(r, (x) => (x.sec >= MAXSEC - 1 || x.queenDead ? 1 : 0)) * 100).toFixed(0), queen: +(avg(r, (x) => (x.queenDead ? 1 : 0)) * 100).toFixed(0),
    levels: +avg(r, (x) => x.levels).toFixed(1), chests: +avg(r, (x) => x.chests).toFixed(1),
    afford: +((r.reduce((s, x) => s + x.afford, 0) / Math.max(1, r.reduce((s, x) => s + x.offers, 0))) * 100).toFixed(0),
    first: +avg(r.filter((x) => x.first != null), (x) => x.first).toFixed(1),
  };
}
console.log('빌드 | 평균 점수 | 평균 생존(초) | 끝까지 | 여왕 | 레벨업 | 상자 | 살 돈 있던 상점 | 첫 레벨업(초)');
for (const b of keys) { const s = summary[b]; console.log(`${s.name} | ${s.score} | ${s.sec} | ${s.survived}% | ${s.queen}% | ${s.levels} | ${s.chests} | ${s.afford}% | ${s.first}`); }
if (keys.length === 6) {
  const S = (k) => summary[k].score;
  const goals = [
    ['섞기가 몰빵보다 15% 이상 높다', S('mix') >= S('allin') * 1.15],
    ['섞기가 노말만보다 25% 이상 높다', S('mix') >= S('normal') * 1.25],
    ['몰빵이 노말만보다 5% 이상 높다', S('allin') >= S('normal') * 1.05],
    ['연속형만·한방형만이 섞기보다 10% 이상 낮다', S('cont') <= S('mix') * 0.9 && S('burst') <= S('mix') * 0.9],
  ];
  summary.goals = goals.map(([t, v]) => ({ goal: t, pass: v }));
  for (const [t, v] of goals) console.log(`${v ? '통과' : '미달'}: ${t}`);
  const m = summary.mix;
  console.log(`섞기 레벨업 ${m.levels}번(목표 20~25), 상자 ${m.chests}개(목표 7~9), 첫 레벨업 ${m.first}초(목표 30초 안), 살 돈 있던 상점 ${m.afford}%(목표 60~75%)`);
}
fs.mkdirSync('critique/sim', { recursive: true });
const day = new Date().toISOString().slice(0, 10);
fs.writeFileSync(`critique/sim/${day}.json`, JSON.stringify({ seeds: SEEDS, maxSec: MAXSEC, summary, runs: results }, null, 1));
console.error(`저장: critique/sim/${day}.json (${((Date.now() - t0) / 1000).toFixed(0)}초)`);
