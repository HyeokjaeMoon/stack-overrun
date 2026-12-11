/* 상점·보관함·스택 옮기기 규칙(그리기 없음). 화면(06-code-editor)과 헤드리스 시험이 같이 쓴다.
 * 스택의 주인은 여기다. 블록은 판 위 원하는 곳에 놓고 선으로 잇는다. 시작 블록에서 이어진 것만 작동하고,
 * 바뀔 때마다 onStack([{ids, up}, ...])로 실행기에 넘긴다. 팔면 산 값(paid)의 절반을 돌려받는다. */
import { BLOCKS, BY_ID, CATS, RARITY } from '../blocks/table.js';
import { MAX_LINES, SLOTS, memoryOf, memoryLimit, setMemoryBonus, uniqueTaken, toLine } from './stack.js';
import { STATS, STAT_BY_ID, statLevel, statBonus } from './stats.js';

export const STORAGE = 5;   // 시작에 이어지지 않은 블록을 가질 수 있는 수
/* 조립판 크기(화면 설계 px). 블록 한 칸과 칸 사이 */
export const BOARD_W = 4400, BOARD_H = 2400;
/* 마인드맵: 내 로봇은 맨 왼쪽 가운데, 시작 블록 자리 4개가 위에서 아래로 뻗는다(맨 위부터 채운다) */
export const CHAR_X = 48, CHAR_Y = 808; // 시작 자리 넷의 가운데
export const START_X = 520;
export const START_YS = [0, 1, 2, 3].map((i) => 304 + i * 336);
export const NODE_W = 232, NODE_H = 112, GAP_X = 72, GAP_Y = 24;
export const REROLL_PRICE = 15;
export const PRICE_GROWTH = 1.14;
/* 30분 판: 열 번째 구매부터는 값이 천천히 오른다 */
export const priceGrowth = (bought) => PRICE_GROWTH ** Math.min(bought, 10) * 1.07 ** Math.max(0, bought - 10);
const CAT_IDS = ['start', 'action', 'mod', 'cond'];
const RARS = ['N', 'R', 'E', 'L'];

/* 레벨 k 가 되기 위한 데이터 조각(docs/balance/sim.py 와 같은 곡선. 7번에서 맞춘다) */
export const XP_SCALE = 1.9;
/* 초반 레벨업을 앞당긴다(사람 플레이 후 '초반이 루즈하다'): 1~3 레벨은 필요 경험치를 깎는다 */
const EARLY = [1, 0.5, 0.65, 0.8];
export const xpNeed = (k) => Math.round((6 + 4 * k ** 1.35) * XP_SCALE * (EARLY[k] ?? 1));

/* 등급 출현 확률(%): 0~7.5분 / 7.5~17.5분 / 17.5분~ */
export const oddsAt = (t) => (t < 450 ? [60, 28, 10, 2] : t < 1050 ? [48, 30, 17, 5] : [38, 30, 22, 10]);

export const priceOf = (id, bought) => {
  if (bought === 0) return 0; // 첫 구매는 무료
  const b = BY_ID[id];
  return Math.round(CATS[b.cat].price * RARITY[b.rar].price * priceGrowth(bought));
};

export function createShop({ rng, events, run, getTime = () => 0, onStack = () => {}, onStat = () => {} }) {
  const shop = {
    nodes: [],          // 가진 블록 모두: { key, id, paid, from(선을 보낸 블록 key|null), x, y, tray }
    bought: 0,          // 산 블록 수. 블록 값이 여기에 따라 오른다(스탯은 무료라 세지 않는다)
    phase: null,        // null | 'category' | 'offer' | 'place' | 'stack'
    cats: [],
    cat: null,
    offers: [],
    rerolled: false,
    source: 'levelup',
    queue: [],          // 아직 열지 않은 상점의 출처
    justBought: null,   // 방금 산 블록의 key
    message: '',
    version: 0,         // 화면이 다시 그릴 때를 아는 값
  };
  const touch = () => { shop.version++; };
  let nextKey = 1;
  const makeNode = (id, paid = 0, more = {}) => ({ key: nextKey++, id, paid, from: null, x: 0, y: 0, tray: true, ...more });

  /* ---------- 판 읽기 ---------- */
  const isStart = (n) => BY_ID[n.id].cat === 'start';
  const byKey = (nodes, key) => nodes.find((n) => n.key === key);
  const kidsOf = (nodes, key) => nodes.filter((n) => n.from === key).sort((a, b) => a.y - b.y || a.x - b.x || a.key - b.key);
  const rootOf = (nodes, n) => { let c = n; while (c.from != null) c = byKey(nodes, c.from); return c; };
  /* 시작 블록 n 에서 이어진 나무를 실행 순서(위 갈래 먼저)로 */
  const treeOf = (nodes, n) => {
    const out = [], up = [];
    const walk = (node, parent) => {
      const i = out.length;
      out.push(node); up.push(parent);
      for (const k of kidsOf(nodes, node.key)) walk(k, i);
    };
    walk(n, -1);
    return { nodes: out, ids: out.map((x) => x.id), up };
  };
  const startsOf = (nodes) => nodes.filter((n) => !n.tray && isStart(n)).sort((a, b) => a.y - b.y || a.x - b.x || a.key - b.key);
  /* 시작에 이어지지 않은 블록(보관함 + 판 위에 그냥 놓은 것) */
  const looseOf = (nodes) => nodes.filter((n) => n.tray || !isStart(rootOf(nodes, n)));

  shop.node = (key) => byKey(shop.nodes, key);
  shop.trees = () => startsOf(shop.nodes).map((n) => treeOf(shop.nodes, n));
  shop.lines = () => shop.trees().map((t) => ({ ids: t.ids, up: t.up }));
  shop.ids = () => shop.trees().map((t) => t.ids);
  shop.loose = () => looseOf(shop.nodes);
  shop.tray = () => shop.nodes.filter((n) => n.tray);
  shop.rootOf = (n) => rootOf(shop.nodes, n);

  /* 블록 id 줄들을 판 위에 펼쳐 놓는다 */
  const layout = (lines) => {
    const nodes = [];
    let row = 0, li = 0;
    for (const raw of lines) {
      const y0 = START_YS[Math.min(li++, START_YS.length - 1)];
      row = 0;
      const { ids, up } = toLine(raw);
      const made = [], depth = [], rowOf = [], branches = [];
      ids.forEach((id, i) => {
        const p = up[i];
        depth[i] = p < 0 ? 0 : depth[p] + 1;
        rowOf[i] = p < 0 ? row : branches[p] ? ++row : rowOf[p];
        if (p >= 0) branches[p] = true;
        made[i] = makeNode(id, 0, { tray: false, from: p < 0 ? null : made[p].key, x: START_X + depth[i] * (NODE_W + GAP_X), y: y0 + rowOf[i] * (NODE_H + GAP_Y) });
      });
      nodes.push(...made);
      row++;
    }
    return nodes;
  };

  shop.reset = (stack) => {
    shop.nodes = layout(stack || [['s01', 'a01']]);
    shop.bought = 0; shop.phase = null; shop.offers = []; shop.queue = [];
    shop.justBought = null; shop.message = ''; shop.rerolled = false;
    run.stats = {};
    setMemoryBonus(0);
    touch();
  };

  /* 시험 도구가 실행기의 스택을 직접 바꾼 경우에 맞춘다(산 값은 0으로 본다) */
  shop.sync = (stack) => {
    const want = stack.map(toLine);
    if (JSON.stringify(want) === JSON.stringify(shop.lines())) return;
    shop.nodes = layout(want).concat(shop.loose().map((n) => ({ ...n, tray: true, from: null })));
    touch();
  };


  /* 시험 도구: 보관함에 블록을 넣어 준다 */
  shop.give = (id, paid = 20) => {
    if (!BY_ID[id] || shop.loose().length >= STORAGE) return false;
    shop.nodes.push(makeNode(id, paid));
    touch();
    return true;
  };

  /* ---------- 상점 ---------- */
  const rollRarity = (min = 0) => {
    // 행운: 등급이 높을수록 가중치를 더 많이 올린다(레어 0.5배, 에픽 1배, 레전더리 1.5배만큼)
    const luck = statBonus(run, 'luck');
    const odds = oddsAt(getTime()).map((v, i) => v * (1 + luck * i * 0.5));
    const total = odds.slice(min).reduce((s, v) => s + v, 0);
    let r = rng.next() * total;
    for (let i = min; i < 4; i++) { r -= odds[i]; if (r <= 0) return i; }
    return 3;
  };
  const rollOffers = () => {
    const picked = [];
    const free = (b) => b.cat === shop.cat && !picked.includes(b.id) && !uniqueTaken([], shop.nodes.map((n) => n.id), b.id);
    // 상자 상점은 최소 1칸이 레어 이상
    const rareSlot = shop.source === 'chest' ? Math.floor(rng.next() * 3) : -1;
    for (let n = 0; n < 3; n++) {
      let r = rollRarity(n === rareSlot ? 1 : 0);
      let pool = [];
      for (; r >= 0 && !pool.length; r--) pool = BLOCKS.filter((b) => free(b) && b.rar === RARS[r]);
      if (!pool.length) pool = BLOCKS.filter(free);
      picked.push(pool[Math.floor(rng.next() * pool.length)].id);
    }
    shop.offers = picked.map((id) => ({ id, price: priceOf(id, shop.bought) }));
  };

  /* 아직 다 올리지 않은 스탯 중 3개 */
  const rollStats = () => {
    const pool = STATS.filter((s) => statLevel(run, s.id) < s.max).map((s) => s.id);
    const picked = [];
    while (picked.length < 3 && pool.length) picked.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
    shop.offers = picked.map((stat) => ({ stat, price: 0 })); // 스탯 강화는 비트가 들지 않는다
  };
  const rollAll = () => (shop.cat === 'stat' ? rollStats() : rollOffers());

  shop.open = (source = 'levelup') => {
    if (shop.phase && shop.phase !== 'stack') { shop.queue.push(source); return; }
    // 첫 화면은 둘 중 하나: 코드 블록(종류는 무작위) 또는 스탯 강화
    shop.cats = [CAT_IDS[Math.floor(rng.next() * 4)], 'stat'];
    Object.assign(shop, { phase: 'category', source, cat: null, offers: [], rerolled: false, justBought: null, message: '' });
    events.log('shop-open', { source, cats: shop.cats, bits: Math.floor(run.bits), level: run.level || 0 });
    touch();
  };

  shop.pickCategory = (i) => {
    if (shop.phase !== 'category' || !shop.cats[i]) return false;
    shop.cat = shop.cats[i];
    shop.phase = 'offer';
    rollAll();
    // '살 수 있었는가'는 7번 시스템의 경제 확인에 쓴다
    events.log('shop-offers', { cat: shop.cat, offers: shop.offers.map((o) => `${o.id || o.stat}:${o.price}`), bits: Math.floor(run.bits), affordable: shop.offers.some((o) => o.price <= run.bits) });
    shop.message = '';
    touch();
    return true;
  };

  shop.buy = (i) => {
    const o = shop.offers[i];
    if (shop.phase !== 'offer' || !o) return false;
    const reason = !o.stat && shop.loose().length >= STORAGE ? 'storage-full' : o.price > run.bits ? 'no-bits' : '';
    if (reason) { events.log('buy-rejected', { block: o.id || o.stat, reason }); shop.message = reason; touch(); return false; }
    run.bits -= o.price;
    if (o.stat) {
      run.stats = run.stats || {};
      run.stats[o.stat] = statLevel(run, o.stat) + 1;
      if (o.stat === 'memory') setMemoryBonus(run.stats.memory);
      onStat(o.stat, run.stats[o.stat]);
      events.log('buy-stat', { stat: o.stat, name: STAT_BY_ID[o.stat].name, level: run.stats[o.stat], price: o.price, bits: Math.floor(run.bits) });
      shop.close();
      return true;
    }
    const node = makeNode(o.id, o.price);
    shop.nodes.push(node);
    shop.justBought = node.key;
    shop.bought++;
    shop.phase = 'place';
    shop.message = '';
    events.log('buy', { block: o.id, price: o.price, bits: Math.floor(run.bits) });
    touch();
    return true;
  };

  shop.reroll = () => {
    if (shop.phase !== 'offer' || shop.rerolled) return false;
    if (run.bits < REROLL_PRICE) { shop.message = 'no-bits'; events.log('buy-rejected', { block: 'reroll', reason: 'no-bits' }); touch(); return false; }
    run.bits -= REROLL_PRICE;
    shop.rerolled = true;
    rollAll();
    events.log('shop-reroll', { offers: shop.offers.map((o) => `${o.id || o.stat}:${o.price}`), bits: Math.floor(run.bits) });
    touch();
    return true;
  };

  /* 건너뛰기 또는 계속하기. 밀린 상점이 있으면 바로 다음 것을 연다. */
  shop.close = () => {
    if (!shop.phase) return;
    events.log(shop.phase === 'stack' ? 'stack-close' : shop.phase === 'place' ? 'shop-close' : 'shop-skip', { bits: Math.floor(run.bits) });
    shop.phase = null;
    shop.justBought = null;
    shop.message = '';
    touch();
    if (shop.queue.length) shop.open(shop.queue.shift());
  };

  shop.openStack = () => {
    if (shop.phase) return;
    shop.phase = 'stack';
    shop.message = '';
    events.log('stack-open', {});
    touch();
  };

  /* ---------- 옮기기 ----------
   * op: { type: 'place', key, x, y }        판의 원하는 곳에 놓기(선은 그대로)
   *     { type: 'link', key, parent }       parent 다음에 잇기
   *     { type: 'insert', key, child }      child 로 가는 선 가운데에 끼우기
   *     { type: 'unlink', key }             key 로 들어오는 선 끊기
   *     { type: 'swap', key, start }        시작 블록 바꾸기
   *     { type: 'stash', key }              보관함으로
   *     { type: 'sell', key }               팔기(산 값의 반) */
  const clamp = (v, max) => Math.max(0, Math.min(max, Math.round(v / 8) * 8));
  const overlaps = (nodes, n, x, y) => nodes.some((o) => o !== n && !o.tray && Math.abs(o.x - x) < NODE_W + 8 && Math.abs(o.y - y) < NODE_H + 8);
  /* (x, y) 가 비어 있지 않으면 가까운 빈 자리 */
  const freeSpot = (nodes, n, x, y) => {
    x = clamp(x, BOARD_W - NODE_W); y = clamp(y, BOARD_H - NODE_H);
    if (!overlaps(nodes, n, x, y)) return { x, y };
    let best = null;
    for (let gy = 0; gy <= BOARD_H - NODE_H; gy += 24) {
      for (let gx = 0; gx <= BOARD_W - NODE_W; gx += 24) {
        const d = (gx - x) ** 2 + (gy - y) ** 2 * 2;
        if ((!best || d < best.d) && !overlaps(nodes, n, gx, gy)) best = { x: gx, y: gy, d };
      }
    }
    return best ? { x: best.x, y: best.y } : { x, y };
  };
  /* parent 의 오른쪽, 비어 있는 첫 줄(아래로 내려가며)에 놓는다 */
  const putRightOf = (nodes, n, parent) => {
    for (let x = parent.x + NODE_W + GAP_X; x <= BOARD_W - NODE_W; x += NODE_W + GAP_X) {
      for (let y = parent.y; y <= BOARD_H - NODE_H; y += NODE_H + GAP_Y) {
        if (!overlaps(nodes, n, x, y)) { Object.assign(n, { x, y, tray: false }); return; }
      }
    }
    Object.assign(n, freeSpot(nodes, n, parent.x, parent.y + NODE_H + GAP_Y), { tray: false });
  };

  /* 선에서 빼낸다: 뒤에 있던 블록들은 앞 블록에 그대로 이어진다 */
  const splice = (nodes, n) => {
    for (const k of nodes.filter((o) => o.from === n.key)) k.from = n.from;
    n.from = null;
  };

  const check = (nodes) => {
    const starts = startsOf(nodes);
    if (starts.length > MAX_LINES) return 'lines';
    if (!starts.length) return 'last-line';
    for (const s of starts) {
      const ids = treeOf(nodes, s).ids;
      if (ids.length > SLOTS) return 'slots';
      if (memoryOf(ids) > memoryLimit()) return 'memory';
    }
    if (looseOf(nodes).length > STORAGE) return 'storage-full';
    return '';
  };

  /* 자동 정렬: 줄은 위 시작 자리부터 가로로 펴고, 갈래는 아래 줄로, 선이 없는 블록은 맨 아래에 모은다.
   * 위아래 순서를 지키므로 실행 순서는 바뀌지 않는다 */
  const arrange = (nodes) => {
    const starts = startsOf(nodes);
    let low = 0;
    starts.forEach((s, line) => {
      const { nodes: tree } = treeOf(nodes, s);
      let row = 0;
      const sorted = tree.map((n) => ({ ...n })); // 옮기기 전의 위아래 순서로 따라간다
      const order = (key) => kidsOf(sorted, key).map((k) => byKey(tree, k.key));
      const walk = (n, depth) => {
        n.x = Math.min(START_X + depth * (NODE_W + GAP_X), BOARD_W - NODE_W);
        n.y = START_YS[line] + row * (NODE_H + GAP_Y);
        order(n.key).forEach((k, i) => { if (i) row++; walk(k, depth + 1); });
      };
      walk(s, 0);
      low = Math.max(low, START_YS[line] + row * (NODE_H + GAP_Y));
    });
    looseOf(nodes).filter((n) => !n.tray).forEach((n, i) => {
      n.from = null;
      n.x = START_X + (i % 6) * (NODE_W + GAP_X);
      n.y = Math.min(BOARD_H - NODE_H, Math.max(low, START_YS[2]) + 2 * (NODE_H + GAP_Y) + Math.floor(i / 6) * (NODE_H + GAP_Y));
    });
    return nodes;
  };

  /* 작업을 한 결과를 만든다(원본은 그대로) */
  const plan = (op) => {
    const nodes = shop.nodes.map((n) => ({ ...n }));
    if (op.type === 'arrange') return { nodes: arrange(nodes) };
    const n = byKey(nodes, op.key);
    if (!n) return { reason: 'unknown' };
    if (op.type === 'place') {
      if (isStart(n)) {
        // 시작 블록은 맨 위 빈 자리부터. 이어진 블록들도 같이 옮긴다
        const slot = START_YS.find((y) => !nodes.some((o) => o !== n && !o.tray && isStart(o) && o.y === y));
        if (slot == null) return { reason: 'lines' };
        const dx = START_X - n.x, dy = slot - n.y;
        if (!n.tray) for (const m of treeOf(nodes, n).nodes) { m.x += dx; m.y += dy; }
        Object.assign(n, { x: START_X, y: slot, tray: false });
      } else Object.assign(n, freeSpot(nodes, n, op.x, op.y), { tray: false });
    } else if (op.type === 'link') {
      const p = byKey(nodes, op.parent);
      if (!p || p.tray || p === n) return { reason: 'same' };
      if (isStart(n)) return { reason: 'start-on-top' };
      for (let c = p; c; c = byKey(nodes, c.from)) if (c === n) return { reason: 'cycle' };
      if (n.from === p.key) return { reason: 'same' };
      n.from = p.key;
      if (n.tray) putRightOf(nodes, n, p);
    } else if (op.type === 'insert') {
      const c = byKey(nodes, op.child);
      if (!c || c === n || c.from == null || c.from === n.key) return { reason: 'same' };
      if (isStart(n)) return { reason: 'start-on-top' };
      splice(nodes, n);
      const p = byKey(nodes, c.from);
      n.from = p.key;
      c.from = n.key;
      if (n.tray) {
        // 뒤쪽을 한 칸 밀고 그 자리에 놓는다
        const at = { x: c.x, y: c.y };
        for (const m of treeOf(nodes, c).nodes) m.x = clamp(m.x + NODE_W + GAP_X, BOARD_W - NODE_W);
        n.tray = false;
        Object.assign(n, freeSpot(nodes, n, at.x, at.y));
      }
    } else if (op.type === 'unlink') {
      if (n.from == null) return { reason: 'same' };
      n.from = null;
    } else if (op.type === 'swap') {
      const old = byKey(nodes, op.start);
      if (!old || old === n || !isStart(n) || !isStart(old)) return { reason: 'start-on-top' };
      const was = { x: n.x, y: n.y, tray: n.tray };
      Object.assign(n, { x: old.x, y: old.y, tray: false });
      Object.assign(old, was);
      for (const k of nodes.filter((o) => o.from === old.key)) k.from = n.key;
    } else if (op.type === 'stash') {
      if (n.tray) return { reason: 'same' };
      if (isStart(n)) for (const k of nodes.filter((o) => o.from === n.key)) k.from = null;
      else splice(nodes, n);
      n.tray = true;
    } else if (op.type === 'sell') {
      if (isStart(n)) for (const k of nodes.filter((o) => o.from === n.key)) k.from = null;
      else splice(nodes, n);
      nodes.splice(nodes.indexOf(n), 1);
    } else return { reason: 'unknown' };
    const reason = check(nodes);
    return reason ? { reason } : { nodes };
  };

  /* 작업을 한 뒤의 줄들. 못 하면 null */
  shop.preview = (op) => {
    const p = plan(op);
    return p.reason ? null : startsOf(p.nodes).map((s) => treeOf(p.nodes, s));
  };
  shop.error = (op) => plan(op).reason || '';

  shop.apply = (op) => {
    const item = shop.node(op.key);
    const p = plan(op);
    const info = { block: item?.id, op: op.type, ...(op.parent ? { after: shop.node(op.parent)?.id } : {}), ...(op.child ? { before: shop.node(op.child)?.id } : {}) };
    if (p.reason) {
      if (p.reason !== 'same') {
        events.log('insert-rejected', { ...info, reason: p.reason });
        shop.message = p.reason;
        touch();
      }
      return false;
    }
    const before = JSON.stringify(shop.lines());
    shop.nodes = p.nodes;
    shop.justBought = null;
    shop.message = '';
    if (op.type === 'sell') {
      const refund = Math.floor(item.paid / 2);
      run.bits += refund;
      events.log('sell', { block: item.id, refund, bits: Math.floor(run.bits) });
    } else {
      events.log('block-move', info);
    }
    touch();
    if (JSON.stringify(shop.lines()) !== before) onStack(shop.lines());
    return true;
  };

  shop.reset();
  shop.version = 0;
  return shop;
}
