/* 코드 스택 실행기(그리기 없음). 화면 게임과 npm run sim 이 같은 코드를 쓴다.
 *  - 줄마다 자기 시작 블록의 박자로 위에서 아래로 실행한다.
 *  - 조건이 거짓이면 아래 동작을 건너뛰고, 참이면 보너스를 준다. 바꾸기는 아래 동작에 붙는다.
 *  - 맞은 적에서 다시 나가는 공격(분열, 튕김, 처치 폭발, 명중 신호)은 3단까지만.
 *  - 회복은 모든 블록 합쳐 초당 1, 보호막이 막는 양은 초당 4까지. 탄은 동시에 600발까지.
 * 시간 단위 = 1/60초 틱. 난수는 받은 rng 만 쓴다. */
import { BY_ID, RARITY } from '../blocks/table.js';
import { compileLine, linePeriod, insertError, uniqueTaken, toLine, MAX_LINES } from './stack.js';
import { statBonus } from './stats.js';
import { EFFECTS, effectPower, canFire } from './effects.js';

export const MAX_CHAIN = 3;
export const MAX_BULLETS = 600;
const HEAL_PER_SEC = 0.5;
const SHIELD_PER_SEC = 4;
const SHIELD_MAX = 8;
export const STILL_TICKS = 180; // 정지 보너스가 유지되는 시간(3초)
const ONSCREEN_X = 248, ONSCREEN_Y = 142; // 전투 범위(조건·조준이 보는 곳). 화면보다 좁다
export const VIEW_X = 320, VIEW_Y = 180;  // 실제 화면 절반 크기

const round1 = (v) => Math.round(v * 10) / 10;

export function createRuntime({ rng, events, world, player, run }) {
  const rt = {
    rng, events, world, player, run,
    lines: [],            // 컴파일된 줄 + 상태
    bullets: [], fields: [], orbits: [], mines: [], bombs: [], summons: [], lasers: [],
    fx: [],               // 잠깐 보이는 그림(고리, 번개, 빔 ...). 그리기 전용
    queue: [],
    poisons: new Map(),
    tick: 0,
    shield: 0,
    cool: STILL_TICKS,     // 정지 보너스의 남은 시간(틱). 서 있으면 줄고 움직이면 찬다
    healLeft: HEAL_PER_SEC,
    shieldLeft: SHIELD_PER_SEC,
    hurtSeen: -999,
  };

  /* ───── 스택 편집 ───── */
  rt.stackIds = () => rt.lines.map((l) => l.line.ids.slice());
  rt.stackLines = () => rt.lines.map((l) => ({ ids: l.line.ids.slice(), up: l.line.up.slice() }));

  /* 통째로 갈아 끼운다. 줄은 블록 id 배열(한 줄로 이은 것) 또는 { ids, up }. 규칙에 어긋나는 블록은 빼고 기록한다. */
  rt.setStack = (lines) => {
    const out = [];
    for (const raw of lines.slice(0, MAX_LINES)) {
      const { ids, up } = toLine(raw);
      const built = [], builtUp = [], at = [];  // at[i] = 원래 i 번 블록(빠졌으면 그 앞 블록)의 새 번호
      ids.forEach((id, i) => {
        const parent = up[i] >= 0 ? at[up[i]] ?? -1 : -1;
        const reason = uniqueTaken(out.map((l) => l.ids).concat([built]), [], id) ? 'unique' : insertError(built, id);
        if (reason) { events.log('insert-rejected', { line: out.length, block: id, reason }); at[i] = parent; return; }
        at[i] = built.length;
        built.push(id);
        builtUp.push(built.length === 1 ? -1 : Math.max(0, parent));
      });
      if (built.length) out.push({ ids: built, up: builtUp });
    }
    const keep = rt.lines;
    rt.lines = out.map(({ ids, up }, i) => {
      const old = keep[i];
      // 블록을 더 끼우기만 했으면 박자와 횟수를 이어 간다. 블록을 빼거나 바꿨으면 처음부터 센다.
      const grown = old && old.line.ids[0] === ids[0] && isSubsequence(old.line.ids, ids);
      const state = grown ? old.state : newState();
      if (grown && old.line.ids.length !== ids.length) { state.hit = {}; state.cd = {}; }
      const line = compileLine(ids, up);
      for (const m of line.unused) events.log('block-unused', { line: i, block: m });
      const had = old?.line.combos || [];
      for (const c of line.combos) if (!had.includes(c)) events.log('combo', { line: i, id: c.id, name: c.name });
      return { line, state };
    });
    dropRemoved(new Set(out.flatMap((l) => l.ids)));
    const branched = out.some((l) => l.up.some((p, i) => p !== i - 1));
    events.log('stack', { lines: out.map((l) => l.ids.join('+')), ...(branched ? { up: out.map((l) => l.up) } : {}) });
    return rt.stackIds();
  };
  const isSubsequence = (small, big) => { let i = 0; for (const v of big) if (v === small[i]) i++; return i === small.length; };
  /* 스택에서 뺀 블록이 남긴 것(장판, 소환, 레이저 ...)은 바로 사라진다 */
  const dropRemoved = (ids) => {
    for (const k of ['fields', 'orbits', 'mines', 'bombs', 'summons', 'lasers']) rt[k] = rt[k].filter((o) => ids.has(o.a.id));
  };
  const newState = () => ({ t: 0, exec: 0, hit: {}, cd: {}, chained: false, wait: 0, queued: 0 });

  rt.reset = () => {
    for (const k of ['bullets', 'fields', 'orbits', 'mines', 'bombs', 'summons', 'lasers', 'fx', 'queue']) rt[k].length = 0;
    rt.poisons.clear();
    rt.lines = [];
    Object.assign(rt, { tick: 0, shield: 0, healLeft: HEAL_PER_SEC, shieldLeft: SHIELD_PER_SEC, hurtSeen: -999, cool: STILL_TICKS });
    world.hazards.length = 0;
  };

  /* ───── 공통 도구(effects.js 가 쓴다) ───── */
  rt.onScreen = (e) => Math.abs(e.x - player.x) < ONSCREEN_X && Math.abs(e.y - player.y) < ONSCREEN_Y;
  rt.inView = (e) => Math.abs(e.x - player.x) < VIEW_X && Math.abs(e.y - player.y) < VIEW_Y;
  rt.crowd = () => { let n = 0; for (const e of world.list) if (!e.dead && rt.onScreen(e)) n++; return n; };

  /* 노릴 적: 보통은 가장 가까운 적, '강적 조준'이면 체력이 가장 많은 적. nth=1 이면 두 번째 */
  rt.target = (a, x = player.x, y = player.y, nth = a?.nth || 0) => {
    if (a?.aimStrong) {
      let best = null;
      for (const e of world.list) if (!e.dead && rt.onScreen(e) && (!best || e.hp > best.hp)) best = e;
      return best;
    }
    const first = world.nearest(x, y, 260);
    if (!nth || !first) return first;
    return world.nearest(x, y, 260, new Set([first.id])) || first;
  };

  rt.addFx = (type, data) => { if (rt.fx.length < 400) rt.fx.push({ type, age: 0, life: 8, ...data }); };

  rt.canChain = (a) => {
    if (a.depth < MAX_CHAIN) return true;
    events.log('chain-stop', { block: a.id, depth: a.depth });
    return false;
  };
  rt.child = (a) => ({ ...a, depth: a.depth + 1 });
  rt.markChain = (a) => { const l = rt.lines[a.line]; if (l) l.state.chained = true; };

  /* 적 하나에 피해. 모든 공격이 여기를 지난다. */
  rt.damage = (e, amount, a) => {
    if (e.dead) return 0;
    let raw = amount * (1 + statBonus(run, 'dmg'));
    let crit = false;
    if (a.crit && rng.next() < a.crit.p) { raw *= a.crit.mult; crit = true; }
    if (a.bossMult && e.kind === 'queen') raw *= a.bossMult;
    const dealt = world.hit(e, raw, a.id, false, (d) => {
      events.log('hit', { block: a.id, line: a.line, depth: a.depth, id: e.id, kind: e.kind, raw: round1(raw), dealt: round1(d), armor: round1(e.armor), ...(a.via ? { via: a.via } : {}), ...(crit ? { crit: true } : {}) });
    }, !a.noPush);
    rt.addFx('spark', { x: e.x, y: e.y, col: a.col, life: 5 });
    const l = rt.lines[a.line];
    if (l) l.state.hit[a.unit] = true;
    if (a.poison && !a.isPoison) rt.poisons.set(e.id, { e, per: (raw * a.poison) / 6, left: 6, a });
    if (a.lifesteal) rt.heal(a.lifesteal);
    if (e.dead && a.onKill.length) {
      for (const k of a.onKill) {
        if (!rt.canChain(a)) break;
        const child = rt.child(a);
        child.via = k[2] || 'on-kill';
        child.col = 'red';           // 폭발은 폭발 색(탄과 구별)
        rt.markChain(a);
        rt.later(3, () => rt.blast(e.x, e.y, k[1], k[0] * a.scale, child));
      }
    }
    // 명중 신호: 다른 줄의 명중이 이 줄을 깨운다(연쇄 1단)
    for (let i = 0; i < rt.lines.length; i++) {
      const o = rt.lines[i];
      if (i !== a.line && o.line.start.kind === 'hit') rt.trigger(i, a.depth + 1);
    }
    return dealt;
  };

  /* 원 범위 피해 */
  rt.blast = (x, y, r, dmg, a, { fx = true, slow = 0, slowTime = 0 } = {}) => {
    const found = [];
    world.query(x, y, r, (e) => found.push(e));
    for (const e of found) {
      if (slow) world.slow(e, slow, slowTime);
      if (dmg > 0) rt.damage(e, dmg, a);
    }
    if (fx) rt.addFx('ring', { x, y, r, col: a.col, id: a.id, via: a.via, life: 10 });
    return found.length;
  };

  rt.later = (ticks, fn) => rt.queue.push({ t: ticks, fn });

  rt.addBullet = (b) => {
    if (rt.bullets.length >= MAX_BULLETS) return false;
    // 강적을 노리고 쏜 탄: 목표 쪽으로 나가는 탄은 목표가 살아 있는 동안 앞의 잔챙이를 지나간다
    if (b.a.aimStrong) {
      const goal = rt.target(b.a, b.x, b.y);
      if (goal) {
        const off = Math.atan2(goal.y - b.y, goal.x - b.x) - Math.atan2(b.vy, b.vx);
        if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.5) { b.goal = goal; if (b.homing) b.mark = goal; }
      }
    }
    rt.bullets.push(b);
    return true;
  };

  rt.heal = (amount) => {
    const v = Math.min(amount * (1 + statBonus(run, 'regen') / 1.5), rt.healLeft);
    if (v <= 0) return;
    rt.healLeft -= v;
    player.heal(v);
  };
  rt.addShield = (amount) => { rt.shield = Math.min(SHIELD_MAX, rt.shield + amount); };
  /* 플레이어가 맞기 직전에 부른다. 반환: 보호막이 막고 남은 피해 */
  rt.absorb = (amount) => {
    const v = Math.min(amount, rt.shield, rt.shieldLeft);
    if (v <= 0) return amount;
    rt.shield -= v; rt.shieldLeft -= v;
    events.log('shield', { blocked: round1(v), left: round1(rt.shield) });
    return amount - v;
  };

  /* ───── 실행 ───── */
  rt.trigger = (i, depth = 0, times = 1) => {
    const l = rt.lines[i];
    if (!l || player.dead) return;
    if (depth > MAX_CHAIN) { events.log('chain-stop', { block: l.line.start.id, depth }); return; }
    if (times === 1 && l.state.wait > 0) return;
    if (l.state.queued) return;
    l.state.queued = times;
    l.state.depth = depth;
  };
  /* 게임에서 일어난 사건을 알린다: 'kill', 'pickup' */
  rt.signal = (kind) => {
    for (let i = 0; i < rt.lines.length; i++) if (rt.lines[i].line.start.kind === kind) rt.trigger(i);
  };

  const periodOf = (line) => linePeriod(line, { hpRatio: player.hp / player.maxHp, crowd: line.start.crowd_period ? rt.crowd() : 0 }) * (1 - statBonus(run, 'haste'));

  /* 정지 보너스(정지 시계, 멈춰 있으면): 3초 서 있으면 과열로 꺼지고, 1초 움직이면 다시 다 찬다 */
  const stillOn = () => !player.moving && rt.cool > 0;
  rt.usesStill = () => rt.lines.some((l) => l.line.start.active === 'still' || l.line.ids.includes('c05'));

  const TESTS = {
    weakNear: () => { let ok = false; world.query(player.x, player.y, 80, (e) => { if (e.hp <= e.maxHp / 2) ok = true; }); return ok; },
    crowd: (c) => rng.next() < Math.min(1, rt.crowd() / c.crowd_n),
    sparse: () => rt.crowd() <= 20,
    moving: () => player.moving,
    still: () => stillOn(),
    fullHp: (c) => player.hp >= player.maxHp * c.hp_th,
    every2: (c, s) => s.exec % 2 === 0,
    every3: (c, s) => s.exec % 3 === 0,
    lowHp: () => player.hp <= player.maxHp / 2,
    boss: () => !!world.queen,
    prevHit: (c, s, u) => !!s.hit[u - 1],
    bits: () => (run.bits || 0) >= 100,
    elite: () => world.list.some((e) => e.elite && !e.dead),
    chained: (c, s) => s.chained,
    always: () => true,
    balance: (c, s, u, line) => line.kinds >= c.need_kinds,
  };

  function runLine(i, depth) {
    const { line, state } = rt.lines[i];
    state.exec++;
    const start = line.start;
    let lineMult = start.line_dmg || 1;
    if (start.every4 && state.exec % 4 === 0) lineMult *= start.every4;
    let compiler = 1, rounds = 1;
    for (const m of line.lineMods) {
      if (m.compiler) compiler = Math.max(compiler, m.compiler);
      if (m.recursion && line.normals >= m.need_normals) rounds = m.recursion;
    }
    const wasChained = state.chained;
    state.chained = false;

    for (let round = 0; round < rounds; round++) {
      line.units.forEach((unit, u) => {
        const { act } = unit;
        let bonus = 1, chainAdd = 0;
        for (const c of unit.conds) {
          const ok = c.test === 'chained' ? wasChained || state.chained : TESTS[c.test](c, state, u, line);
          if (ok) { bonus *= c.bonus; chainAdd += c.chain_add || 0; }
          else if (!c.no_skip) {
            events.log('skip', { line: i, block: act.id, by: c.id });
            return;
          }
        }
        if (act.max_rate) {
          if ((state.cd[u] || 0) > rt.tick) return;
          state.cd[u] = rt.tick + Math.round(60 / act.max_rate);
        }
        let others = 1;
        for (const o of line.units) if (o !== unit) for (const c of o.conds) if (c.others) others *= c.others;
        const mult = lineMult * bonus * others * (act.rar === 'N' || act.rar === 'R' ? compiler : 1);
        cast(i, u, unit, depth, mult, chainAdd);
      });
    }
    // 연계 특수 능력: 몇 번에 한 번 따로 발동한다
    for (const c of line.combos) {
      if (!c.act || state.exec % c.every) continue;
      const { a } = buildAttack(i, 8, { act: c.act, mods: [], conds: [] }, depth, lineMult, 0);
      c.tune?.(a);
      if (canFire(rt, c.act, a)) { events.log('combo-fire', { line: i, id: c.id }); EFFECTS[c.act.fx](rt, c.act, a); }
    }
    events.log('run', { line: i, n: state.exec });
    // 공명: 다른 줄이 실행되면 함께
    if (start.kind !== 'echo') {
      for (let k = 0; k < rt.lines.length; k++) if (k !== i && rt.lines[k].line.start.kind === 'echo') rt.trigger(k);
    }
  }

  /* 동작 하나의 공격 정보(바꾸기를 모두 반영) */
  function buildAttack(i, u, unit, depth, mult, chainAdd) {
    const { act, mods } = unit;
    const a = {
      id: act.id, col: act.col, line: i, unit: u, depth, nth: 0,
      scale: mult * RARITY[act.rar].dmg,      // 피해 배수
      area: 1 + statBonus(run, 'area'), dur: 1, speed: 1, pierce: act.pierce || 0, bounce: 0, chainAdd,
      count: 1, back: false, extra: 0, maxAdd: 0, homing: !!act.homing,
      onKill: [], poison: 0, crit: null, aimStrong: false, bossMult: 0, lifesteal: act.lifesteal || 0,
    };
    let repeat = 1, second = 0;
    for (const m of mods) {
      if (m.dmg_mult) a.scale *= m.dmg_mult;
      if (m.area_mult) a.area *= m.area_mult;
      if (m.dur_mult) a.dur *= m.dur_mult;
      if (m.speed_mult) a.speed *= m.speed_mult;
      if (m.pierce_add) a.pierce += m.pierce_add;
      if (m.bounce) a.bounce += m.bounce;
      if (m.chain_add) a.chainAdd += m.chain_add;
      if (m.count_set) a.count = m.count_set;
      else if (m.count_mult) a.count = Math.max(a.count, m.count_mult);
      if (m.back) a.back = true;
      else if (m.count_add) a.extra += m.count_add;
      if (m.max_add) a.maxAdd += m.max_add;
      if (m.acc_set) a.homing = true;
      if (m.on_kill_area) a.onKill.push([...m.on_kill_area, m.id]);
      if (m.poison) a.poison = m.poison;
      if (m.crit) a.crit = { p: m.crit, mult: m.crit_mult };
      if (m.aim_strong) { a.aimStrong = true; a.bossMult = m.boss_mult / m.dmg_mult; }
      if (m.repeat) repeat = m.repeat;
      if (m.second) second = m.second;
    }
    if (unit.conds.some((c) => c.aim_strong)) a.aimStrong = true; // '강적 우선' 조건
    for (const c of rt.lines[i]?.line.combos || []) c.boost?.(a, act);
    return { a, repeat, second };
  }

  function cast(i, u, unit, depth, mult, chainAdd) {
    const { a, repeat, second } = buildAttack(i, u, unit, depth, mult, chainAdd);
    const state = rt.lines[i].state;
    state.hit[u] = false;
    let act = unit.act;
    // 핵심 복제: 이 줄에서 가장 강한 다른 동작을 바꾸기까지 그대로 한 번 더
    if (act.fx === 'copy') {
      const line = rt.lines[i].line;
      let best = null;
      for (const o of line.units) if (o.act.rar !== 'L' && (!best || effectPower(o.act) > effectPower(best.act))) best = o;
      if (!best) return;
      const copied = buildAttack(i, u, best, depth, mult * act.mult, chainAdd).a;
      copied.area *= act.mult;
      events.log('cast', { line: i, slot: unit.slot, block: act.id, copies: best.act.id });
      EFFECTS[best.act.fx](rt, best.act, copied);
      return;
    }
    // 기록은 원인(cast)이 결과(hit)보다 먼저 남게 한다
    const fire = (atk) => {
      if (!canFire(rt, act, atk)) return;
      events.log('cast', { line: i, slot: unit.slot, block: act.id, power: round1(atk.scale) });
      EFFECTS[act.fx](rt, act, atk);
    };
    fire(a);
    for (let r = 1; r < repeat; r++) rt.later(6 * r, () => fire(a));
    if (second) fire({ ...a, nth: 1, scale: a.scale * second });
  }

  /* ───── 한 틱 ───── */
  rt.update = (dt) => {
    rt.tick++;
    rt.cool = player.moving ? Math.min(STILL_TICKS, rt.cool + 3) : Math.max(0, rt.cool - 1);
    if (rt.tick % 60 === 0) { rt.healLeft = HEAL_PER_SEC * (1 + statBonus(run, 'regen') / 1.5); rt.shieldLeft = SHIELD_PER_SEC; }

    // 맞았을 때 시작하는 줄
    if (player.hitAt !== rt.hurtSeen) {
      rt.hurtSeen = player.hitAt;
      if (player.hitAt > -999) {
        for (let i = 0; i < rt.lines.length; i++) {
          const s = rt.lines[i].line.start;
          if (s.kind === 'hurt') rt.trigger(i);
          if (s.hurt_burst) rt.trigger(i, 0, s.hurt_burst);
        }
      }
    }

    if (!player.dead) {
      for (let i = 0; i < rt.lines.length; i++) {
        const { line, state } = rt.lines[i];
        const s = line.start;
        if (state.wait > 0) state.wait--;
        if (s.kind === 'timer') {
          const active = s.active === 'moving' ? player.moving : s.active === 'still' ? stillOn() : true;
          if (active) state.t += dt;
          const period = periodOf(line);
          if (state.t >= period) { state.t = Math.min(state.t - period, period); runLine(i, 0); }
        }
        if (state.queued && (s.kind === 'timer' || state.wait <= 0)) {
          const n = state.queued;
          state.queued = 0;
          if (s.kind !== 'timer') state.wait = Math.round(periodOf(line) * 60);
          runLine(i, state.depth || 0);
          for (let k = 1; k < n; k++) rt.later(6 * k, () => rt.lines[i]?.line === line && runLine(i, 0));
        }
      }
    }

    // 예약된 일
    for (let k = 0, n = rt.queue.length; k < n; k++) rt.queue[k].t--;
    const due = rt.queue.filter((q) => q.t <= 0);
    if (due.length) {
      rt.queue = rt.queue.filter((q) => q.t > 0);
      for (const q of due) q.fn();
    }

    updateBullets(dt);
    updateZones(dt);
    updatePoison();

    let n = 0;
    for (const f of rt.fx) if (++f.age < f.life) rt.fx[n++] = f;
    rt.fx.length = n;

    // 날파리가 피해 갈 자리
    const hz = world.hazards;
    hz.length = 0;
    for (const f of rt.fields) hz.push({ x: f.x, y: f.y, r: f.r });
    for (const m of rt.mines) hz.push({ x: m.x, y: m.y, r: 8 });
  };

  function updateBullets(dt) {
    let n = 0;
    const list = rt.bullets;
    for (let k = 0; k < list.length; k++) {
      const b = list[k];
      b.life--;
      if (b.homing) {
        if (!b.mark || b.mark.dead) b.mark = world.nearest(b.x, b.y, 150, b.skip);
        if (b.mark) {
          const want = Math.atan2(b.mark.y - b.y, b.mark.x - b.x);
          const cur = Math.atan2(b.vy, b.vx), sp = Math.hypot(b.vx, b.vy);
          const diff = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
          const ang = cur + Math.max(-0.14, Math.min(0.14, diff));
          b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp;
        }
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
      let alive = b.life > 0;
      let e = alive && world.hitTest(b.x, b.y, b.r, b.skip);
      while (e && b.goal && !b.goal.dead && e !== b.goal) { (b.skip ||= new Set()).add(e.id); e = world.hitTest(b.x, b.y, b.r, b.skip); }
      if (e) {
        (b.skip ||= new Set()).add(e.id);
        rt.damage(e, b.dmg, b.a);
        if (b.split && rt.canChain(b.a)) {
          const child = rt.child(b.a);
          child.via = 'split';
          rt.markChain(b.a);
          const base = Math.atan2(b.vy, b.vx);
          for (let s = 0; s < b.split; s++) {
            const ang = base + (s - (b.split - 1) / 2) * 0.8;
            rt.addBullet({ x: e.x, y: e.y, vx: Math.cos(ang) * 190, vy: Math.sin(ang) * 190, life: 40, dmg: b.splitDmg, r: 2, a: child, skip: new Set([e.id]), pierce: 0, bounce: 0, small: true });
          }
        }
        if (b.bounce > 0 && rt.canChain(b.a)) {
          const next = world.nearest(e.x, e.y, 110, b.skip);
          if (next) {
            const ang = Math.atan2(next.y - e.y, next.x - e.x), sp = Math.hypot(b.vx, b.vy);
            b.bounce--;
            b.x = e.x; b.y = e.y; b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp;
            b.a = rt.child(b.a);
            b.a.via = 'bounce';
            b.life = Math.max(b.life, 45);
            rt.markChain(b.a);
          } else alive = false;
        } else if (b.pierce > 0) b.pierce--;
        else alive = false;
      }
      if (alive) list[n++] = b;
    }
    // 이번 틱에 갈라져 새로 생긴 탄도 위 반복에서 함께 돌았다
    list.length = n;
  }

  function updateZones() {
    let n = 0;
    // 장판·블랙홀
    for (const f of rt.fields) {
      f.age++;
      if (f.pull) {
        world.query(f.x, f.y, f.r, (e) => {
          if (e.kind === 'queen' || e.segs) return;
          const dx = f.x - e.x, dy = f.y - e.y, d = Math.hypot(dx, dy);
          if (d > 6) { e.x += (dx / d) * 0.8; e.y += (dy / d) * 0.8; }
        });
      }
      if (f.age % 15 === 1) rt.blast(f.x, f.y, f.r, f.dmg, { ...f.a, noPush: true }, { fx: false, slow: f.slow, slowTime: 0.4 });
      if (f.age < f.life) rt.fields[n++] = f;
      else if (f.a.nova) { // 특이점: 모아 놓은 적을 한 번에 터뜨린다
        rt.blast(f.x, f.y, f.r * 1.3, f.dmg * 20, { ...f.a, via: 'x6' });
        rt.addFx('boom', { x: f.x, y: f.y, r: f.r * 1.3, col: 'white', life: 18 });
      }
    }
    rt.fields.length = n;

    // 돌아다니는 톱날·탄
    n = 0;
    for (const o of rt.orbits) {
      o.age++;
      o.ang += 0.075;
      for (let k = 0; k < o.count; k++) {
        const ang = o.ang + (k / o.count) * Math.PI * 2;
        world.query(player.x + Math.cos(ang) * o.radius, player.y - 3 + Math.sin(ang) * o.radius, 5, (e) => {
          if ((o.next.get(e.id) || 0) > o.age) return;
          o.next.set(e.id, o.age + o.every);
          rt.damage(e, o.dmg, o.a);
        });
      }
      if (o.age < o.life) rt.orbits[n++] = o;
    }
    rt.orbits.length = n;

    // 회전 레이저
    n = 0;
    for (const l of rt.lasers) {
      l.age++;
      l.ang += l.spin;
      if (l.age % 3 === 0) {
        for (let d = 12; d <= l.len; d += 8) {
          world.query(player.x + Math.cos(l.ang) * d, player.y - 3 + Math.sin(l.ang) * d, 4, (e) => {
            if ((l.next.get(e.id) || 0) > l.age) return;
            l.next.set(e.id, l.age + 15);
            rt.damage(e, l.dmg, { ...l.a, noPush: true });
          });
        }
      }
      if (l.age < l.life) rt.lasers[n++] = l;
    }
    rt.lasers.length = n;

    // 지뢰
    n = 0;
    for (const m of rt.mines) {
      m.age++;
      if (m.age > 12 && world.hitTest(m.x, m.y, 6)) { rt.blast(m.x, m.y, m.r, m.dmg, m.a); continue; }
      if (m.age < 720) rt.mines[n++] = m;
    }
    rt.mines.length = n;

    // 지연 폭탄
    n = 0;
    for (const b of rt.bombs) {
      if (--b.fuse <= 0) { rt.blast(b.x, b.y, b.r, b.dmg, b.a); rt.addFx('boom', { x: b.x, y: b.y, r: b.r, col: b.a.col, life: 12 }); continue; }
      rt.bombs[n++] = b;
    }
    rt.bombs.length = n;

    // 포탑·드론
    n = 0;
    for (const s of rt.summons) {
      s.age++;
      if (s.drone) {
        const ang = s.age / 40 + s.slot * 2.1;
        s.x += (player.x + Math.cos(ang) * 26 - s.x) * 0.12;
        s.y += (player.y - 14 + Math.sin(ang) * 14 - s.y) * 0.12;
      }
      // 사격은 대상까지 바로 닿는 사격선이다(어디서 나온 피해인지 보이게)
      if (s.age % 30 === 5) {
        const e = rt.target(s.a, s.x, s.y);
        if (e && Math.hypot(e.x - s.x, e.y - s.y) < 170) {
          rt.addFx('tracer', { x: s.x, y: s.y - 5, tx: e.x, ty: e.y, col: s.a.col, life: 12 });
          rt.damage(e, s.dmg, { ...s.a, noPush: true });
        }
      }
      if (s.age < s.life) rt.summons[n++] = s;
    }
    rt.summons.length = n;
  }

  function updatePoison() {
    if (rt.tick % 30 !== 0) return;
    for (const [id, p] of rt.poisons) {
      if (p.e.dead) { rt.poisons.delete(id); continue; }
      const dealt = world.hit(p.e, p.per, p.a.id, true);
      events.log('hit', { block: p.a.id, line: p.a.line, id, kind: p.e.kind, raw: round1(p.per), dealt: round1(dealt), poison: true });
      if (--p.left <= 0 || p.e.dead) rt.poisons.delete(id);
    }
  }

  world.onKill(() => { run.kills = (run.kills || 0) + 1; rt.signal('kill'); });

  rt.BY_ID = BY_ID;
  return rt;
}
