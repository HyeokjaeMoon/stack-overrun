// 화면 없이 블록 92개 실행, 결정성, 메모리 거절, 연쇄 3단을 확인한다: node tools/test-stack.mjs
// (조건 블록 c01·c11·c12·c14·c16 과 처치형 시작 블록은 시험 상황상 '실행 0회'가 정상일 수 있다)
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const root = process.argv[2] || process.cwd();
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const { createEnemyWorld } = await imp('src/rules/enemies.js');
const { createRuntime } = await imp('src/rules/runtime.js');
const { BLOCKS, BY_ID } = await imp('src/blocks/table.js');
const { insertError, memoryOf } = await imp('src/rules/stack.js');
const { makeRng } = await imp('src/core/rng.js');

function game(seed, stack, ticks, { move = false } = {}) {
  const log = [];
  let frame = 0;
  const events = { log: (type, d) => log.push({ frame, type, ...d }) };
  const player = {
    x: 0, y: 0, r: 6, bodyR: 12, bodyDy: -3, hp: 100, maxHp: 100, moving: false, hitAt: -999, inv: 0, dir: 's', dead: false,
    damage(v) { if (this.inv > 0) return false; if (this.absorb) v = this.absorb(v); this.hp = Math.max(1, this.hp - v); this.inv = 30; this.hitAt = frame; return true; },
    heal(v) { this.hp = Math.min(100, this.hp + v); },
  };
  const rng = makeRng(seed);
  const world = createEnemyWorld({ rng: rng.fork('enemies'), events });
  world.t = Number(process.env.T ?? 400);
  const run = { bits: 0, kills: 0 };
  const rt = createRuntime({ rng: rng.fork('stack'), events, world, player, run });
  player.absorb = rt.absorb;
  world.onKill(() => rt.signal('pickup'));
  rt.setStack(stack);
  const used = new Map();
  let maxBullets = 0;
  for (; frame < ticks; frame++) {
    if (player.inv > 0) player.inv--;
    player.moving = move ? Math.floor(frame / 120) % 2 === 0 : false;
    if (player.moving) player.x += 1;
    world.update(1 / 60, player);
    rt.update(1 / 60);
    maxBullets = Math.max(maxBullets, rt.bullets.length);
  }
  for (const e of log) if (e.type === 'cast') used.set(e.block, (used.get(e.block) || 0) + 1);
  return { log, run, player, used, maxBullets, rt };
}

const problems = [];
// 1) 블록 하나씩: 동작은 시작+동작, 나머지는 시작+블록+동작
const actionFor = (m) => (m.cat !== 'mod' || m.on === 'any' || m.on === 'line' ? 'a01' : { proj: 'a01', beam: 'a16', chain: 'a13', area: 'a05', zone: 'a08', slow: 'a08', summon: 'a25', beamzone: 'a29' }[m.on[0]]);
for (const b of BLOCKS) {
  const stack = b.cat === 'start' ? [['s01', 'a05'], [b.id, 'a01', 'a05']] : b.cat === 'action' ? [['s01', 'a01', b.id]] : [['s01', b.id, actionFor(b)]];
  try {
    const r = game(7, stack, 900, { move: true });
    const hits = r.log.filter((e) => e.type === 'hit').length;
    const act = b.cat === 'action' ? b.id : actionFor(b);
    const casts = r.log.filter((e) => e.type === 'cast' && (b.cat === 'start' ? e.line === 1 : e.block === act)).length;
    if (!casts && !['s04', 's14', 'c10', 'c08', 'c13'].includes(b.id)) problems.push(`${b.id} ${b.name}: 실행 0회 (hit ${hits})`);
  } catch (err) {
    problems.push(`${b.id} ${b.name}: ${err.stack.split('\n').slice(0, 3).join(' / ')}`);
  }
}
// 2) 결정성 + 순서
const A = [['s01', 'm01', 'a01', 'a05']], B = [['s01', 'a01', 'm01', 'a05']];
const sig = (r) => JSON.stringify(r.log.filter((e) => ['cast', 'hit', 'kill'].includes(e.type)));
const a1 = game(3, A, 900), a2 = game(3, A, 900), b1 = game(3, B, 900);
console.log('같은 시드·같은 스택 기록 동일:', sig(a1) === sig(a2), '| 순서 바꾸면 다름:', sig(a1) !== sig(b1), '| 처치', a1.run.kills, 'vs', b1.run.kills);
// 3) 메모리
console.log('메모리 초과 거절:', insertError(['s01', 'a32', 'a29'], 'a15'), insertError(['s01', 'a32', 'a29'], 'a01') || '가능', memoryOf(['s01', 'a32', 'a29']));
// 4) 연쇄 3단
const c = game(5, [['s01', 'm13', 'm22', 'a24'], ['s11', 'm13', 'a24']], 1800);
const depths = c.log.filter((e) => e.type === 'hit').map((e) => e.depth || 0);
console.log('연쇄 최대 깊이:', Math.max(...depths), '| chain-stop', c.log.filter((e) => e.type === 'chain-stop').length);
// 5) 장갑
const armored = c.log.find((e) => e.type === 'hit' && e.armor > 0);
console.log('장갑 기록 예:', JSON.stringify(armored));
// 6) 무거운 스택의 탄 상한과 시간
const t0 = Date.now();
const h = game(9, [['s16', 'm18', 'a03', 'a02'], ['s15', 'm18', 'a03', 'm03', 'a01'], ['s01', 'm22', 'a15', 'a18', 'a05']], 3600);
console.log('무거운 스택 60초:', Date.now() - t0, 'ms, 최대 탄', h.maxBullets, '처치', h.run.kills);
console.log(problems.length ? problems.join('\n') : '블록 92개 모두 오류 없음');
