/* 밸런스 자동 플레이: npm run sim [-- --seeds 8 --builds all --max 1800]
 * 화면 없이 고정 틱(1/60초)으로 실제 규칙 코드(src/rules)를 돌린다. 빌드 6가지를 같은 시드로 비교하고
 * 결과를 critique/sim/<날짜>.json 에 저장한 뒤 기획서 '균형 확인' 목표의 통과 여부를 출력한다.
 * 로봇은 가까운 버그에서 멀어지는 단순한 규칙으로 움직인다(사람보다 못하다). 점수는 사람 점수와 직접 비교하지 않는다. */
import fs from 'node:fs';
import { makeRng } from '../src/core/rng.js';
import { createEnemyWorld, KINDS, BASE } from '../src/rules/enemies.js';
import { createRuntime } from '../src/rules/runtime.js';
import { createShop, xpNeed } from '../src/rules/shop.js';
import { BY_ID } from '../src/blocks/table.js';
import { statBonus } from '../src/rules/stats.js';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const GOD = process.argv.includes('--god');
const FROM = +arg('from', 1), SEEDS = +arg('seeds', 8), MAXSEC = +arg('max', 1800), ONLY = arg('builds', 'all');
for (const k of ['spawn0', 'spawnK', 'hp0', 'hpT', 'hpPow', 'eliteMult', 'queenHp', 'lateT', 'latePow', 'swarmFrom']) { const v = arg(k, null); if (v != null) BASE[k] = +v; }
const DT = 1 / 60, SPEED = 50;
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
      a = Math.max(1, a - (p.armor || 0));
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
  const shop = createShop({ rng: rng.fork('shop'), events, run, getTime: () => world.t, onStack: (l) => rt.setStack(forBoss(l)), onStat: (id) => {
    p.maxHp = 100 + statBonus(run, 'hp'); p.speed = SPEED * (1 + statBonus(run, 'speed')); p.armor = statBonus(run, 'armor');
    if (id === 'hp') p.heal(20);
  } });
  let bossReady = false;
  const forBoss = (lines) => (bossReady ? lines.map(({ ids, up }) => ({ ids: [ids[0], 'c17', ...ids.slice(1)], up: [-1, 0, ...up.slice(1).map((u) => (u <= 0 ? 1 : u + 1))] })) : lines);
  rt.setStack(shop.lines());
  let chests = 0, levels = 0, chestCount = 0, queenDead = false;
  world.onKill((e) => {
    const k = KINDS[e.kind];
    run.bits += k.bits * (e.elite ? 5 : 1) * (1 + statBonus(run, 'bits'));
    run.xp += k.xp * (e.elite ? 3 : 1) * (1 + statBonus(run, 'xp'));
    if (e.elite) { chests++; chestCount++; }
    if (e.kind === 'queen') queenDead = true;
    rt.signal('pickup');
  });

  world.onSegment(() => { run.bits += 1; run.xp += 1; });

  const count = (cat) => shop.nodes.filter((n) => !n.tray && BY_ID[n.id].cat === cat).length;
  const pickCat = () => {
    if ((levels + chestCount) % 2 === 0) return shop.cats.indexOf('stat'); // 번갈아 스탯을 올린다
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
      if (shop.phase === 'offer' && shop.cat === 'stat') {
        const order = ['dmg', 'haste', 'hp', 'area', 'regen', 'memory', 'armor', 'luck', 'bits', 'xp', 'speed'];
        const rank = (o) => (o.price > run.bits ? 99 : order.indexOf(o.stat));
        const bi = shop.offers.map((o, i) => [rank(o), i]).sort((a, c) => a[0] - c[0])[0];
        if (!bi || bi[0] === 99 || !shop.buy(bi[1])) shop.close();
        continue;
      }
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

  let ticks = 0, heading = 0;
  const maxTicks = MAXSEC * 60;
  while (!p.dead && ticks < maxTicks && !queenDead) {
    ticks++; frame = ticks;
    if (p.invuln > 0) p.invuln--;
    // 16방향 중 몇 걸음 앞이 가장 한산한 쪽으로 간다(가던 방향을 조금 선호해 크게 돌며 달린다: 사람의 몰이 사냥 흉내)
    if (ticks % 6 === 1) {
      const near = [];
      world.query(p.x, p.y, 170, (e) => near.push(e));
      let best = null;
      for (let h = 0; h < 16; h++) {
        const a = (h / 16) * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a);
        let cost = -0.35 * Math.cos(a - heading);
        for (const reach of [25, 60]) {
          const fx = p.x + ux * reach, fy = p.y + uy * reach;
          for (const e of near) {
            const heads = e.segs ? [e, ...e.segs] : [e];
            for (const b of heads) { const d = Math.max(6, Math.hypot(fx - b.x, fy - b.y) - e.r - p.bodyR); if (d < 90) cost += (e.elite ? 3 : 1) * (30 / d) ** 2 * (reach < 40 ? 1 : 0.5); }
          }
          for (const st of world.stings) if (Math.hypot(fx - st.x - st.vx * reach / p.speed, fy - st.y - st.vy * reach / p.speed) < 16) cost += 8;
        }
        if (world.queen) cost += Math.abs(Math.hypot(p.x + ux * 60 - world.queen.x, p.y + uy * 60 - world.queen.y) - 55) / 50; // 조준 공격은 가장 가까운 적을 노리므로 보스에 바짝 붙어야 맞는다
        if (!best || cost < best.cost) best = { a, cost };
      }
      heading = best.a;
    }
    { p.x += Math.cos(heading) * p.speed * DT; p.y += Math.sin(heading) * p.speed * DT; }
    p.heal(statBonus(run, 'regen') * DT);
    world.focus.x = p.x; world.focus.y = p.y;
    world.update(DT, p);
    if (world.queen && !bossReady) { bossReady = true; rt.setStack(forBoss(shop.lines())); }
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
  return { from: log.from, alive: world.list.length, build, seed, sec, kills: run.kills, queenDead, levels, queenLeft: world.queen ? Math.round(world.queen.hp) : null, chests: chestCount, offers: log.offers, afford: log.afford, first: log.first ?? null, score: Math.floor(sec) * 10 + run.kills + (queenDead ? 5000 : 0), blocks: shop.nodes.filter((n) => !n.tray).length };
}

const t0 = Date.now();
const keys = ONLY === 'all' ? Object.keys(BUILDS) : ONLY.split(',');
const results = {};
for (const b of keys) {
  results[b] = [];
  for (let s = FROM; s < FROM + SEEDS; s++) results[b].push(runOne(b, 1000 + s));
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
  console.log(`섞기 레벨업 ${m.levels}번, 상자 ${m.chests}개, 첫 레벨업 ${m.first}초(목표 30초 안), 살 돈 있던 상점 ${m.afford}%(목표 60~75%)`);
}
fs.mkdirSync('critique/sim', { recursive: true });
const day = new Date().toISOString().slice(0, 10);
fs.writeFileSync(`critique/sim/${arg('out', day)}.json`, JSON.stringify({ seeds: SEEDS, maxSec: MAXSEC, summary, runs: results }, null, 1));
console.error(`저장: critique/sim/${day}.json (${((Date.now() - t0) / 1000).toFixed(0)}초)`);
