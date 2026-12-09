/* 상점·스택 화면의 DOM. 글꼴은 Mona S(src/fonts/).
 * 규칙은 src/rules/shop.js 가 갖고, 여기서는 상태를 그리고 클릭·끌기를 규칙 호출로 바꾼다. */
import { BY_ID, CATS, RARITY } from '../../blocks/table.js';
import { compileLine, linePeriod, memoryOf, whyUnused, SLOTS, MEMORY, MAX_LINES } from '../../rules/stack.js';
import { STORAGE, REROLL_PRICE } from '../../rules/shop.js';
import { PAL } from '../01-pixel-render/palette.js';

const WHY = {
  'storage-full': '보관함이 꽉 찼습니다. 블록 하나를 팔거나 스택에 끼우세요',
  'no-bits': '비트가 모자랍니다',
  memory: '이 줄은 메모리 12를 넘습니다',
  slots: '이 줄은 6칸이 모두 찼습니다',
  'need-start': '새 줄은 시작 블록으로만 열 수 있습니다',
  'start-on-top': '시작 블록은 맨 위 칸에만, 맨 위 칸에는 시작 블록만 들어갑니다',
  'last-line': '마지막 줄의 시작 블록은 뺄 수 없습니다',
  lines: '줄은 3개까지입니다',
  unknown: '옮길 수 없습니다',
};

const el = (tag, cls, ...kids) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  for (const k of kids) if (k != null && k !== false) n.append(k);
  return n;
};

/* 색 글자(숫자·가격) */
export function pix(text, color = PAL.white) {
  const n = el('span', 'px', text);
  n.style.color = color;
  return n;
}

const attackColor = (b) => (b.col ? PAL[b.col] : null);
const COLOR_NAME = { yellow: '노랑', red: '빨강', green: '초록', sky: '하늘', white: '하양' };

const band = (col, cls = 'band') => { const d = el('i', cls); d.style.background = col; return d; };

function chip(id, extra = '') {
  const b = BY_ID[id];
  const off = extra.includes('unused');
  const col = attackColor(b);
  const inner = el('div', 'in', off && el('span', 'ico', '✕'), col && band(col), el('span', 'nm', b.name), el('span', 'mem', String(RARITY[b.rar].mem)));
  const n = el('div', `blk chip c-${b.cat} r-${b.rar}${extra}`, inner);
  n.dataset.block = id;
  return n;
}

/* 종류(바탕색·모양·기호)와 등급(테두리 색) 읽는 법 */
function legend(top) {
  const sample = (cls, label) => el('div', `blk lg ${cls}`, el('div', 'in', label));
  const cats = el('div', 'legend', el('span', '', '종류'), ...Object.keys(CATS).map((c) => sample(`c-${c} r-none`, CATS[c].name)));
  const rars = el('div', 'legend', el('span', '', '등급과 메모리'), ...Object.keys(RARITY).map((r) => sample(`c-none r-${r}`, `${RARITY[r].name} ${RARITY[r].mem}`)));
  cats.style.top = `${top}px`;
  rars.style.top = `${top + 80}px`;
  return [cats, rars];
}

export function createView({ root, shop, run, events, actions }) {
  let selected = null;   // 고른 블록의 자리(ref)
  let drag = null;       // { ref, x, y, ghost, moved }
  let hover = null;      // 설명을 보여 줄 블록 id
  let auto = false;      // selected 가 방금 산 블록을 자동으로 고른 것인가
  let hint = null;       // 고른 블록을 어디에 둘 수 있는지의 안내
  let detail = null;

  const refKey = (r) => (r.z === 's' ? `s:${r.i}` : r.z === 'l' ? `l:${r.line}:${r.i}` : 'sell');
  const parseRef = (s) => {
    const p = s.split(':');
    return p[0] === 'sell' ? { z: 'sell' } : p[0] === 's' ? { z: 's', i: +p[1] } : { z: 'l', line: +p[1], i: +p[2] };
  };

  function slot(ref, content) {
    const s = el('div', 'slot', content);
    s.dataset.ref = refKey(ref);
    return s;
  }

  function column(x, title, right) {
    const c = el('div', 'col', el('h3', '', title, right && el('small', '', right)));
    c.style.left = `${x}px`;
    return c;
  }

  function stackArea(modal) {
    for (let li = 0; li < MAX_LINES; li++) {
      const line = shop.lines[li];
      const col = column(24 + li * 472, `${li + 1}줄`);
      if (!line && li !== shop.lines.length) col.classList.add('locked');
      const ids = line ? line.map((b) => b.id) : [];
      const compiled = line ? compileLine(ids) : null;
      const mem = memoryOf(ids);
      col.querySelector('h3').append(el('small', '', `남은 메모리 ${MEMORY - mem}`));
      const bar = el('div', 'membar');
      for (let i = 0; i < MEMORY; i++) bar.append(el('i', i < mem ? 'on' : ''));
      col.append(bar);
      const unused = new Set(compiled?.unusedAt);
      for (let i = 0; i < SLOTS; i++) {
        const ref = { z: 'l', line: li, i };
        if (!line?.[i]) {
          const text = line ? (i === line.length ? '+ 끼우기' : '') : i === 0 ? (li === shop.lines.length ? '+ 시작 블록' : '잠김') : '';
          col.append(slot(ref, el('div', 'empty', text)));
          continue;
        }
        const b = BY_ID[line[i].id];
        // 바꾸기·조건은 들여 써서 '바로 아래 동작에 붙는다'를 보인다
        const linked = b.cat === 'mod' || b.cat === 'cond';
        col.append(slot(ref, chip(b.id, `${linked ? ' link' : ''}${unused.has(i) ? ' unused' : ''}`)));
      }
      modal.append(col);
    }
    const store = column(1440, '보관함');
    store.classList.add('store');
    store.querySelector('h3').append(el('small', '', `${shop.storage.length}/${STORAGE}`));
    const spacer = el('div', 'membar'); spacer.style.visibility = 'hidden';
    store.append(spacer);
    for (let i = 0; i < STORAGE; i++) {
      const item = shop.storage[i];
      store.append(slot({ z: 's', i }, item ? chip(item.id) : el('div', 'empty', `빈 칸 ${i + 1}`)));
    }
    const sell = el('div', 'sell', '끌어다 팔기(반값)');
    sell.dataset.ref = 'sell';
    // 방금 산 블록이 자동으로 골라진 상태에서는 한 번 눌러 팔 수 없다(실수 방지)
    if (selected && !auto && shop.get(selected)) sell.textContent = `눌러서 팔기 +${Math.floor(shop.get(selected).paid / 2)} 비트`;
    store.append(sell);
    modal.append(store);
  }

  function offerRow(o, i) {
    const b = BY_ID[o.id];
    const poor = o.price > run.bits || shop.storage.length >= STORAGE;
    const col = attackColor(b);
    const head = el('div', 'head',
      el('span', 'meta', `[${i + 1}]`),
      el('span', 'nm', b.name),
      el('span', 'meta', `${RARITY[b.rar].name} · 메모리 ${RARITY[b.rar].mem}`),
      col && el('span', 'attack', band(col, ''), `${COLOR_NAME[b.col]} 공격`),
      el('span', 'price', o.price === 0 ? pix('무료', PAL.green) : pix(`${o.price} 비트`, o.price > run.bits ? PAL.red : PAL.gold)));
    const idle = b.cat === 'mod' && Array.isArray(b.on) && !shop.lines.some((l) => l.some((x) => { const a = BY_ID[x.id]; return a.cat === 'action' && b.on.includes(a.type); }))
      && !shop.storage.some((x) => { const a = BY_ID[x.id]; return a.cat === 'action' && b.on.includes(a.type); });
    const text = el('div', '', b.desc, b.limit && el('span', 'limit', ` (제한: ${b.limit})`), idle && el('span', 'idle', ' — 지금 가진 동작에는 붙지 않음'));
    const row = el('div', `blk offer c-${b.cat} r-${b.rar}${poor ? ' poor' : ''}`, el('div', 'in', head, text));
    row.dataset.offer = String(i);
    return row;
  }

  function catCard(cat, i) {
    const text = {
      start: '언제 실행할지 정하고 새 줄을 연다',
      action: '무엇을 쏠지 정한다',
      mod: '바로 아래 동작을 바꾼다',
      cond: '맞을 때만 바로 아래 동작이 세진다',
    }[cat];
    const inner = el('div', 'in', el('div', 'nm', `[${i + 1}] ${CATS[cat].name} 블록`), el('div', '', text));
    const card = el('div', `blk catcard c-${cat} r-none`, inner);
    card.dataset.cat = String(i);
    return card;
  }

  function button(label, key, cls, fn, disabled) {
    const b = el('button', `btn ${cls}`, label);
    b.dataset.act = key;
    b.disabled = !!disabled;
    b.addEventListener('click', () => { events.log('ui-click', { target: key }); fn(); });
    return b;
  }

  function describe(id) {
    if (!detail) return;
    detail.replaceChildren();
    if (!id) { detail.append(el('p', '', '블록에 마우스를 올리면 설명이 보입니다.'), el('p', '', '끌어서 옮기거나, 눌러 고른 뒤 초록 칸을 누르세요.')); return; }
    const b = BY_ID[id];
    detail.append(
      el('div', 'head', chip(id), el('span', '', `${CATS[b.cat].name} · ${RARITY[b.rar].name} · 메모리 ${RARITY[b.rar].mem}`)),
      el('p', '', b.desc));
    if (b.limit) { const p = el('p', '', `제한: ${b.limit}`); p.style.color = '#ffd24a'; detail.append(p); }
    if (shop.lines.some((l) => compileLine(l.map((x) => x.id)).unused.includes(id))) {
      const p = el('p', '', '붙을 동작이 아래에 없어 지금은 작동하지 않습니다'); p.style.color = '#ff9a9a'; detail.append(p);
    }
    // 시작 블록이면 그 줄이 지금 얼마나 자주 실행되는지도
    const line = shop.lines.find((l) => l[0].id === id);
    if (line) detail.append(el('p', '', `이 줄은 지금 ${linePeriod(compileLine(line.map((x) => x.id))).toFixed(2)}초 간격`));
  }

  /* 고른 블록을 둘 칸을 초록으로. 바꾸기·조건은 '실제로 작동하는 자리'만 밝힌다.
   * 반환: 화면에 띄울 안내 문장 */
  function mark(modal, ref) {
    const item = ref && shop.get(ref);
    const cat = item && BY_ID[item.id].cat;
    const linked = cat === 'mod' || cat === 'cond';
    const legal = [];
    for (const s of modal.querySelectorAll('[data-ref]')) {
      s.classList.remove('can');
      const to = parseRef(s.dataset.ref);
      if (!ref || to.z === 'sell' || refKey(to) === refKey(ref) || shop.moveError(ref, to)) continue;
      if (to.z === 'l' && to.i > (shop.lines[to.line]?.length ?? 0)) continue; // 빈 칸은 바로 다음 칸만
      if (to.z === 's' && (ref.z === 's' || (!shop.storage[to.i] && to.i > shop.storage.length))) continue;
      legal.push({ s, to });
    }
    let good = legal;
    if (linked) {
      good = legal.filter(({ to }) => {
        if (to.z !== 'l') return ref.z === 'l';
        const lines = shop.preview(ref, to);
        const ids = lines?.[to.line];
        if (!ids) return false;
        const at = Math.min(to.i, ids.length - 1);
        return !compileLine(ids).unusedAt.includes(at);
      });
    }
    for (const { s } of good) s.classList.add('can');
    if (!item || ref.z !== 's') return null;
    if (linked && !good.length) return `${BY_ID[item.id].name}: 지금은 붙을 동작이 없습니다. 보관함에 두세요`;
    return cat === 'start' ? '초록 칸의 시작 블록과 바꾸거나, 새 줄을 엽니다' : '초록 블록을 누르면 그 위에 끼워지고 아래로 밀립니다';
  }

  /* 안내 한 줄: 거절 이유 > 옮기기 안내 > 작동하지 않는 블록의 이유 */
  function messageLine() {
    if (shop.message) return [WHY[shop.message] || shop.message, '#ff9a9a'];
    if (hint) return [hint, '#5cff7a'];
    for (const line of shop.lines) {
      const ids = line.map((x) => x.id);
      const at = compileLine(ids).unusedAt;
      if (at.length) return [`✕ ${whyUnused(ids, at[0])}`, '#ffd24a'];
    }
    return null;
  }

  function render() {
    root.querySelector('.modal')?.remove();
    detail = null;
    root.classList.toggle('open', !!shop.phase);
    if (!shop.phase) { selected = null; return; }
    if (selected && !shop.get(selected)) selected = null;
    // 방금 산 블록은 바로 골라 둔다: 초록 칸 한 번 누르면 끼워진다
    auto = false;
    if (shop.phase === 'place' && shop.justBought >= 0) { selected = { z: 's', i: shop.justBought }; auto = true; }

    const modal = el('div', 'modal');
    const titles = {
      category: shop.source === 'chest' ? '상자 상점' : '레벨 업!',
      offer: `${CATS[shop.cat]?.name} 사기`,
      place: '초록 칸에 끼우기',
      stack: '코드 스택',
    }[shop.phase];
    modal.append(el('div', 'title', titles));
    modal.append(el('div', 'wallet', '내 돈', pix(`${Math.floor(run.bits)} 비트`, PAL.gold)));

    if (shop.phase === 'category') {
      modal.append(el('div', 'cats', ...shop.cats.map(catCard)), ...legend(428));
    } else if (shop.phase === 'offer') {
      modal.append(el('div', 'offers', ...shop.offers.map(offerRow)));
    } else {
      detail = el('div', 'detail');
      const guide = el('div', 'guide',
        el('span', '', el('i'), '쏘는 색'), el('span', '', el('b', '', '2'), '쓰는 메모리'), el('span', '', '바꾸기·조건은 바로 아래 동작에 붙음'));
      modal.append(detail, guide, ...legend(392));
    }
    const btns = el('div', 'btns');
    if (shop.phase === 'offer') btns.append(button(shop.rerolled ? '다시 뽑기 이미 씀' : `다시 뽑기 [R] ${REROLL_PRICE}비트`, 'reroll', '', actions.reroll, shop.rerolled || run.bits < REROLL_PRICE));
    if (shop.phase === 'category' || shop.phase === 'offer') btns.append(button('건너뛰기 [Space]', 'skip', '', actions.close));
    if (shop.phase === 'place') btns.append(button('계속하기 [Space]', 'continue', 'go', actions.close));
    if (shop.phase === 'stack') btns.append(button('닫기 [Tab]', 'close', 'go', actions.close));
    modal.append(btns);
    stackArea(modal);

    modal.addEventListener('pointerdown', onDown);
    modal.addEventListener('pointerover', onOver);
    root.append(modal);
    describe(hover && shop.phase !== 'category' ? hover : selected ? shop.get(selected)?.id : null);
    hint = mark(modal, selected);
    const msg = shop.phase === 'category' || shop.phase === 'offer' ? (shop.message ? messageLine() : null) : messageLine();
    if (msg) { const n = el('div', 'msg', msg[0]); n.style.color = msg[1]; modal.append(n); }
    if (selected) modal.querySelector(`.slot[data-ref="${refKey(selected)}"]`)?.classList.add('picked');
  }

  function onOver(e) {
    const c = e.target.closest('.slot [data-block]');
    const id = c?.dataset.block || null;
    if (id && id !== hover) { hover = id; describe(id); }
  }

  function onDown(e) {
    if (e.button !== 0) return;
    const card = e.target.closest('[data-cat], [data-offer]');
    if (card) {
      events.log('ui-click', { target: card.dataset.cat != null ? `cat${card.dataset.cat}` : `offer${card.dataset.offer}` });
      if (card.dataset.cat != null) actions.pickCategory(+card.dataset.cat);
      else actions.buy(+card.dataset.offer);
      return;
    }
    const s = e.target.closest('[data-ref]');
    if (!s) return;
    const ref = parseRef(s.dataset.ref);
    e.preventDefault();
    // 고른 블록이 있고 초록 칸(또는 팔기)을 눌렀으면 옮긴다
    if (selected && (s.classList.contains('can') || (ref.z === 'sell' && !auto))) {
      events.log('ui-click', { target: refKey(ref) });
      const from = selected;
      selected = null;
      hover = null;
      actions.move(from, ref);
      return;
    }
    if (ref.z === 'sell' || !shop.get(ref)) return;
    drag = { ref, x: e.clientX, y: e.clientY, ghost: null, source: s };
  }

  addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    if (!drag.ghost) {
      drag.ghost = el('div', 'ghost', chip(shop.get(drag.ref).id));
      root.append(drag.ghost);
      const modal = root.querySelector('.modal');
      if (modal) mark(modal, drag.ref);
    }
    const box = root.getBoundingClientRect(), k = box.width / 1920;
    drag.ghost.style.left = `${(e.clientX - box.left) / k - 228}px`;
    drag.ghost.style.top = `${(e.clientY - box.top) / k - 30}px`;
    for (const o of root.querySelectorAll('.over')) o.classList.remove('over');
    document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-ref]')?.classList.add('over');
  });

  addEventListener('pointerup', (e) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.ghost) {
      d.ghost.remove();
      const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-ref]');
      events.log('ui-drag', { from: refKey(d.ref), to: t?.dataset.ref || 'nowhere' });
      selected = null;
      hover = null;
      if (t && t.dataset.ref !== refKey(d.ref)) actions.move(d.ref, parseRef(t.dataset.ref));
      else render();
    } else {
      events.log('ui-click', { target: refKey(d.ref) });
      selected = selected && refKey(selected) === refKey(d.ref) ? null : d.ref;
      hover = null;
      render();
    }
  });

  /* 플레이 중 왼쪽 위에 보이는 내 스택(이름표) */
  let mini = null, miniKey = '';
  function renderMini(ids) {
    const key = JSON.stringify([ids, shop.storage.length]);
    if (key === miniKey && mini) return;
    miniKey = key;
    mini?.remove();
    mini = el('div', 'mini', ...ids.map((line) => {
      const unused = new Set(compileLine(line).unusedAt);
      return el('div', 'ln', ...line.map((id, i) => {
        const b = BY_ID[id];
        const col = attackColor(b);
        const off = unused.has(i);
        const inner = el('div', 'in', off && el('span', 'ico', '✕'), col && band(col), b.name);
        return el('div', `blk m c-${b.cat} r-${b.rar}${off ? ' unused' : ''}`, inner);
      }));
    }), shop.storage.length > 0 && el('div', 'kept', `보관함 ${shop.storage.length} · Tab`));
    root.prepend(mini);
  }

  return {
    render,
    renderMini,
    clearSelection() { selected = null; hover = null; },
  };
}
