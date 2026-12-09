/* 상점·보관함·스택 옮기기 규칙(그리기 없음). 화면(06-code-editor)과 헤드리스 시험이 같이 쓴다.
 * 스택의 주인은 여기다. 바뀔 때마다 onStack(블록 id 줄들)로 실행기에 넘긴다.
 * 블록 하나 = { id, paid }. 팔면 산 값(paid)의 절반을 돌려받는다. */
import { BLOCKS, BY_ID, CATS, RARITY } from '../blocks/table.js';
import { MAX_LINES, SLOTS, MEMORY, memoryOf, uniqueTaken } from './stack.js';

export const STORAGE = 5;
export const REROLL_PRICE = 15;
export const PRICE_GROWTH = 1.07;
const CAT_IDS = ['start', 'action', 'mod', 'cond'];
const RARS = ['N', 'R', 'E', 'L'];

/* 레벨 k 가 되기 위한 데이터 조각(docs/balance/sim.py 와 같은 곡선. 7번에서 맞춘다) */
export const xpNeed = (k) => Math.round(6 + 4 * k ** 1.35);

/* 등급 출현 확률(%): 0~5분 / 5~10분 / 10~15분 */
export const oddsAt = (t) => (t < 300 ? [60, 28, 10, 2] : t < 600 ? [48, 30, 17, 5] : [38, 30, 22, 10]);

export const priceOf = (id, bought) => {
  if (bought === 0) return 0; // 첫 구매는 무료
  const b = BY_ID[id];
  return Math.round(CATS[b.cat].price * RARITY[b.rar].price * PRICE_GROWTH ** bought);
};

export function createShop({ rng, events, run, getTime = () => 0, onStack = () => {} }) {
  const shop = {
    lines: [[{ id: 's01', paid: 0 }, { id: 'a01', paid: 0 }]],
    storage: [],
    bought: 0,
    phase: null,        // null | 'category' | 'offer' | 'place' | 'stack'
    cats: [],
    cat: null,
    offers: [],
    rerolled: false,
    source: 'levelup',
    queue: [],          // 아직 열지 않은 상점의 출처
    justBought: -1,     // 방금 산 블록의 보관함 칸
    message: '',
    version: 0,         // 화면이 다시 그릴 때를 아는 값
  };
  const touch = () => { shop.version++; };
  const ids = () => shop.lines.map((l) => l.map((b) => b.id));
  const owned = () => shop.storage.map((b) => b.id);

  shop.ids = ids;

  shop.reset = (stack) => {
    shop.lines = (stack || [['s01', 'a01']]).map((l) => l.map((id) => ({ id, paid: 0 })));
    shop.storage = []; shop.bought = 0; shop.phase = null; shop.offers = []; shop.queue = [];
    shop.justBought = -1; shop.message = ''; shop.rerolled = false;
    touch();
  };

  /* 시험 도구가 실행기의 스택을 직접 바꾼 경우에 맞춘다(산 값은 0으로 본다) */
  shop.sync = (stack) => {
    if (JSON.stringify(stack) === JSON.stringify(ids())) return;
    shop.lines = stack.map((l) => l.map((id) => ({ id, paid: 0 })));
    touch();
  };

  /* ---------- 상점 ---------- */
  const rollRarity = (min = 0) => {
    const odds = oddsAt(getTime());
    const total = odds.slice(min).reduce((s, v) => s + v, 0);
    let r = rng.next() * total;
    for (let i = min; i < 4; i++) { r -= odds[i]; if (r <= 0) return i; }
    return 3;
  };
  const rollOffers = () => {
    const picked = [];
    const free = (b) => b.cat === shop.cat && !picked.includes(b.id) && !uniqueTaken(ids(), owned(), b.id);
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

  shop.open = (source = 'levelup') => {
    if (shop.phase && shop.phase !== 'stack') { shop.queue.push(source); return; }
    const first = Math.floor(rng.next() * 4);
    const second = (first + 1 + Math.floor(rng.next() * 3)) % 4;
    shop.cats = [CAT_IDS[first], CAT_IDS[second]];
    Object.assign(shop, { phase: 'category', source, cat: null, offers: [], rerolled: false, justBought: -1, message: '' });
    events.log('shop-open', { source, cats: shop.cats, bits: Math.floor(run.bits), level: run.level || 0 });
    touch();
  };

  shop.pickCategory = (i) => {
    if (shop.phase !== 'category' || !shop.cats[i]) return false;
    shop.cat = shop.cats[i];
    shop.phase = 'offer';
    rollOffers();
    // '살 수 있었는가'는 7번 시스템의 경제 확인에 쓴다
    events.log('shop-offers', { cat: shop.cat, offers: shop.offers.map((o) => `${o.id}:${o.price}`), bits: Math.floor(run.bits), affordable: shop.offers.some((o) => o.price <= run.bits) });
    shop.message = '';
    touch();
    return true;
  };

  shop.buy = (i) => {
    const o = shop.offers[i];
    if (shop.phase !== 'offer' || !o) return false;
    const reason = shop.storage.length >= STORAGE ? 'storage-full' : o.price > run.bits ? 'no-bits' : '';
    if (reason) { events.log('buy-rejected', { block: o.id, reason }); shop.message = reason; touch(); return false; }
    run.bits -= o.price;
    shop.storage.push({ id: o.id, paid: o.price });
    shop.justBought = shop.storage.length - 1;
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
    rollOffers();
    events.log('shop-reroll', { offers: shop.offers.map((o) => `${o.id}:${o.price}`), bits: Math.floor(run.bits) });
    touch();
    return true;
  };

  /* 건너뛰기 또는 계속하기. 밀린 상점이 있으면 바로 다음 것을 연다. */
  shop.close = () => {
    if (!shop.phase) return;
    events.log(shop.phase === 'stack' ? 'stack-close' : shop.phase === 'place' ? 'shop-close' : 'shop-skip', { bits: Math.floor(run.bits) });
    shop.phase = null;
    shop.justBought = -1;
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

  /* ---------- 옮기기 ---------- */
  /* ref: { z: 's', i }(보관함) | { z: 'l', line, i }(스택) | { z: 'sell' } */
  shop.get = (ref) => (ref.z === 's' ? shop.storage[ref.i] : shop.lines[ref.line]?.[ref.i]);

  const check = (lines, storage) => {
    if (lines.length > MAX_LINES) return 'lines';
    if (!lines.length) return 'last-line';
    for (const l of lines) {
      const list = l.map((b) => b.id);
      if (BY_ID[list[0]].cat !== 'start') return 'need-start';
      if (list.slice(1).some((id) => BY_ID[id].cat === 'start')) return 'start-on-top';
      if (list.length > SLOTS) return 'slots';
      if (memoryOf(list) > MEMORY) return 'memory';
    }
    if (storage.length > STORAGE) return 'storage-full';
    return '';
  };

  /* from 의 블록을 to 로 옮긴 결과를 만든다(원본은 그대로) */
  const plan = (from, to) => {
    const item = shop.get(from);
    if (!item) return { reason: 'unknown' };
    const lines = shop.lines.map((l) => l.slice());
    const storage = shop.storage.slice();
    const isStart = BY_ID[item.id].cat === 'start';
    const src = from.z === 's' ? storage : lines[from.line];

    if (to.z === 'sell') {
      src.splice(from.i, 1);
    } else if (to.z === 's') {
      if (from.z === 's') {
        const other = storage[to.i];
        if (!other) return { reason: 'same' };
        storage[to.i] = item; storage[from.i] = other;
      } else if (storage[to.i]) {
        src[from.i] = storage[to.i]; storage[to.i] = item; // 맞바꾸기
      } else {
        src.splice(from.i, 1); storage.push(item);
      }
    } else {
      if (to.line >= lines.length) {
        if (!isStart) return { reason: 'need-start' };
        if (lines.length >= MAX_LINES) return { reason: 'lines' };
        src.splice(from.i, 1); lines.push([item]);
      } else {
        const dst = lines[to.line];
        const same = from.z === 'l' && from.line === to.line;
        if (isStart) {
          // 시작 블록은 맨 위 칸의 시작 블록과 맞바꾼다
          if (to.i !== 0) return { reason: 'start-on-top' };
          const old = dst[0];
          dst[0] = item; src[from.i] = old;
        } else if (to.i === 0) {
          return { reason: 'start-on-top' };
        } else if (same) {
          src.splice(from.i, 1);
          dst.splice(Math.min(to.i, dst.length), 0, item);
        } else {
          const room = dst.length < SLOTS && memoryOf(dst.map((b) => b.id)) + RARITY[BY_ID[item.id].rar].mem <= MEMORY;
          if (room) { src.splice(from.i, 1); dst.splice(Math.min(to.i, dst.length), 0, item); }
          else if (dst[to.i]) { src[from.i] = dst[to.i]; dst[to.i] = item; } // 꽉 찬 줄: 맞바꾸기
          else return { reason: dst.length >= SLOTS ? 'slots' : 'memory' };
        }
      }
    }
    const kept = lines.filter((l) => l.length);
    const reason = check(kept, storage);
    return reason ? { reason } : { lines: kept, storage };
  };

  /* 옮긴 뒤의 줄들(블록 id). 못 옮기면 null */
  shop.preview = (from, to) => { const p = plan(from, to); return p.reason ? null : p.lines.map((l) => l.map((b) => b.id)); };

  /* 옮길 수 있는가: '' 이면 가능 */
  shop.moveError = (from, to) => plan(from, to).reason || '';

  shop.move = (from, to) => {
    const item = shop.get(from);
    const p = plan(from, to);
    const where = (r) => (r.z === 's' ? `storage:${r.i}` : r.z === 'l' ? `line${r.line}:${r.i}` : 'sell');
    if (p.reason) {
      if (p.reason !== 'same') {
        events.log('insert-rejected', { block: item?.id, from: where(from), to: where(to), reason: p.reason });
        shop.message = p.reason;
        touch();
      }
      return false;
    }
    shop.lines = p.lines;
    shop.storage = p.storage;
    shop.justBought = -1;
    shop.message = '';
    if (to.z === 'sell') {
      const refund = Math.floor(item.paid / 2);
      run.bits += refund;
      events.log('sell', { block: item.id, refund, bits: Math.floor(run.bits) });
    } else {
      events.log('block-move', { block: item.id, from: where(from), to: where(to) });
    }
    touch();
    onStack(ids());
    return true;
  };

  return shop;
}
