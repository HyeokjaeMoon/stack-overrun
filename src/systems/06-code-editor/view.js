/* 상점·조립판 화면의 DOM. 글꼴은 Mona S(src/fonts/).
 * 규칙은 src/rules/shop.js 가 갖고, 여기서는 상태를 그리고 클릭·끌기를 규칙 호출로 바꾼다.
 * 상점(종류 2택, 블록 3택)은 고르는 것만 크게 보이고, 조립판은 블록을 원하는 곳에 놓고 선으로 잇는다. */
import { paintZone, ZONES } from '../02-arena/tiles.js';
import { BLOCKS, BY_ID, CATS, RARITY } from '../../blocks/table.js';
import { compileLine, linePeriod, memoryOf, memoryLimit, whyUnused, MAX_LINES } from '../../rules/stack.js';
import { STORAGE, REROLL_PRICE, priceGrowth, NODE_W, NODE_H, BOARD_W, BOARD_H, CHAR_X, CHAR_Y, START_X, START_YS } from '../../rules/shop.js';
import { COMBOS } from '../../rules/combos.js';
import { STATS, STAT_BY_ID, statLevel } from '../../rules/stats.js';
import { readCollection } from '../../rules/collection.js';
import { PAL } from '../01-pixel-render/palette.js';
import { icon, iconOf, CAT_ICON } from './art.js';
import { createDemo } from './demo.js';

const WHY = {
  'storage-full': `안 쓰는 블록은 ${STORAGE}개까지입니다. 하나를 팔거나 선으로 이으세요`,
  'no-bits': '비트가 모자랍니다',
  get memory() { return `한 줄의 메모리는 ${memoryLimit()}까지입니다`; },
  slots: '한 줄에 블록은 6개까지입니다',
  'start-on-top': '시작 블록은 줄의 맨 앞입니다. 다른 블록 뒤에 이을 수 없습니다',
  'last-line': '시작 블록이 하나는 있어야 합니다. 새 시작 블록을 먼저 놓으세요',
  lines: `시작 블록(줄)은 ${MAX_LINES}개까지입니다`,
  cycle: '선이 빙 돌아 제자리로 올 수는 없습니다',
  unknown: '옮길 수 없습니다',
};
const CAT_TEXT = {
  start: ['언제 쏠지 정합니다', '새 줄이 하나 열립니다'],
  action: ['무엇을 쏠지 정합니다', '이을수록 공격이 늘어납니다'],
  mod: ['공격 모양을 바꿉니다', '뒤에 오는 동작에 붙습니다'],
  cond: ['상황이 맞으면 세집니다', '뒤에 오는 동작에 붙습니다'],
};
const CAT_HOW = {
  start: '언제 쏠지 정하는 블록입니다. 여기서 오른쪽으로 선을 이어 나갑니다.',
  action: '공격 하나입니다. 줄이 실행될 때마다 이어진 동작을 모두 씁니다.',
  mod: '선에서 다음에 만나는 동작을 바꿉니다. 갈라지기 전에 두면 양쪽에 붙습니다.',
  cond: '선에서 다음에 만나는 동작을, 조건에 맞을 때만 실행하거나 세게 합니다.',
};
const START_WHEN = { hurt: '맞을 때', pickup: '조각 주울 때', kill: '처치할 때', hit: '다른 줄이 맞힐 때', echo: '다른 줄이 실행될 때' };
const COLOR_NAME = { yellow: '노랑', red: '빨강', green: '초록', sky: '하늘', white: '하양' };
const SVG = 'http://www.w3.org/2000/svg';
/* 판 바탕: 경기장과 같은 회로판 타일을 한 번 그려 깐다(장식 전용 난수) */
let boardArt = '';
function boardBackground() {
  if (!boardArt) {
    let seed = 20261211;
    boardArt = paintZone(ZONES[0], () => (seed = (seed * 48271) % 2147483647) / 2147483647).base.toDataURL();
  }
  return `linear-gradient(rgba(6, 14, 10, .35), rgba(6, 14, 10, .35)), url(${boardArt})`;
}

const el = (tag, cls, ...kids) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  for (const k of kids) if (k != null && k !== false) n.append(k);
  return n;
};
const at = (n, x, y) => { n.style.left = `${x}px`; n.style.top = `${y}px`; return n; };

/* 색 글자(숫자·가격) */
export function pix(text, color = PAL.white) {
  const n = el('span', 'px', text);
  n.style.color = color;
  return n;
}

const swatch = (b) => {
  if (!b.col) return null;
  const d = el('i', 'swatch');
  d.style.background = PAL[b.col];
  return d;
};

/* 블록 한 개(조립판·보관함 공용, 264x112) */
function block(id, { note = '', off = false } = {}) {
  const b = BY_ID[id];
  const head = el('div', 'head', icon(iconOf(b), 36), el('span', 'cat', note || CATS[b.cat].name), swatch(b), el('span', 'mem', String(RARITY[b.rar].mem)));
  const inner = el('div', 'in', head, el('div', `nm${b.name.length > 6 ? ' long' : ''}`, b.name));
  const n = el('div', `blk body c-${b.cat} r-${b.rar}${off ? ' off' : ''}`, inner);
  n.dataset.block = id;
  return n;
}

const unitText = (u) => [...u.conds, ...u.mods].map((m) => `[${m.name}]`).join('') + u.act.name;
function lineSummary(tree, i) {
  const line = compileLine(tree.ids, tree.up);
  const when = line.start.kind === 'timer' ? `${linePeriod(line).toFixed(1)}초마다` : START_WHEN[line.start.kind] || line.start.name;
  return `${i + 1}번 줄 · ${when} → ${line.units.length ? line.units.map(unitText).join(', ') : '아직 동작이 없습니다'} (메모리 ${memoryOf(tree.ids)}/${memoryLimit()})${line.combos.map((c) => ` ★${c.name}`).join('')}`;
}

export function createView({ root, shop, run, events, actions }) {
  let selected = null;   // 고른 블록 key
  let drag = null;       // { key, mode: 'move' | 'wire', x, y, dx, dy, ghost }
  let hover = null;      // 설명을 보여 줄 블록 key
  let modal = null, board = null, detail = null, svg = null, viewport = null, host = null;
  let cam = null;       // 화이트보드 카메라 { x, y, z }: 판 좌표 (0,0)이 보이는 틀 안 (x, y) 에 오고 z 배로 보인다
  let pan = null;       // 빈 곳을 끌어 옮기는 중
  const DW = 3840;
  /* 블록에 마우스를 2초 올리면 예시 화면 */
  const demo = createDemo(root);
  let demoId = null, demoTimer = 0;
  const demoStop = () => { clearTimeout(demoTimer); demoId = null; demo.hide(); };

  const bits = () => Math.floor(run.bits);
  const price = (cat, rar) => Math.round(CATS[cat].price * RARITY[rar].price * priceGrowth(shop.bought));

  /* 설계 좌표(1920x1080)로 */
  const local = (e) => {
    const box = root.getBoundingClientRect(), k = box.width / DW;
    return { x: (e.clientX - box.left) / k, y: (e.clientY - box.top) / k };
  };
  const onBoard = (e) => {
    const box = board.getBoundingClientRect(), k = box.width / BOARD_W;
    const vb = viewport.getBoundingClientRect();
    return { x: (e.clientX - box.left) / k, y: (e.clientY - box.top) / k, inside: e.clientX >= vb.left && e.clientX <= vb.right && e.clientY >= vb.top && e.clientY <= vb.bottom };
  };

  function button(label, key, cls, fn, disabled) {
    const b = el('button', `btn ${cls}`, label);
    b.dataset.act = key;
    b.disabled = !!disabled;
    b.addEventListener('click', () => { events.log('ui-click', { target: key }); fn(); });
    return b;
  }

  function header(title, sub) {
    host.append(el('div', 'title', title), el('div', 'wallet', icon('coin', 48, PAL.gold), '내 돈', pix(`${bits()} 비트`, PAL.gold)));
    if (sub) host.append(el('div', 'subtitle', sub));
  }

  /* ---------- 상점 ---------- */
  function badge(cost) {
    if (cost === 0) return el('div', 'badge ok', '첫 구매는 무료');
    if (cost > run.bits) return el('div', 'badge no', `비트 ${cost - bits()} 모자람`);
    if (cost > run.bits * 0.6) return el('div', 'badge warn', '비쌈: 가진 돈 대부분');
    return el('div', 'badge ok', '살 만한 값');
  }

  function catBadge(cat) {
    if (shop.bought === 0) return el('div', 'badge ok', '첫 구매는 무료');
    const low = price(cat, 'N'), rare = price(cat, 'R');
    if (low > run.bits) return el('div', 'badge no', `못 삼: ${low - bits()}비트 모자람`);
    if (rare > run.bits) return el('div', 'badge warn', '비쌈: 노말만 살 수 있음');
    return el('div', 'badge ok', '살 수 있음');
  }

  const statLine = () => STATS.filter((s) => statLevel(run, s.id)).map((s) => `${s.name} ${s.show(statLevel(run, s.id))}`).join(' · ');

  function statCard(i) {
    const card = el('div', 'card catcard c-stat',
      el('div', 'ribbon', `[${i + 1}] 스탯 강화`),
      el('div', 'portrait', icon('robot', 144)),
      el('div', 'big', '내 로봇을 강화합니다'),
      el('div', 'desc', '스탯 3개 중 하나를 고릅니다'),
      el('div', 'warnText', ' '),
      el('div', 'cost', pix('무료', PAL.green)));
    card.dataset.cat = String(i);
    return card;
  }

  function statOffer(o, i) {
    const s = STAT_BY_ID[o.stat], lv = statLevel(run, o.stat);
    const card = el('div', 'card offer c-stat',
      el('div', 'ribbon', `[${i + 1}] 스탯 ${lv}/${s.max} 단계`),
      el('div', 'portrait', icon('robot', 96)),
      el('div', 'big', s.name),
      el('div', 'meta', `${lv ? s.show(lv) : '지금 0'} → ${s.show(lv + 1)}`),
      el('div', 'desc', s.desc),
      el('div', 'cost', pix('무료', PAL.green)));
    card.dataset.offer = String(i);
    return card;
  }

  function catCard(cat, i) {
    if (cat === 'stat') return statCard(i);
    const cost = shop.bought === 0 ? pix('무료', PAL.green) : pix(`${price(cat, 'N')} 비트부터`, price(cat, 'N') > run.bits ? PAL.red : PAL.gold);
    const card = el('div', `card catcard c-${cat}`,
      el('div', 'ribbon', `[${i + 1}] ${CATS[cat].name} 블록`),
      el('div', 'portrait', icon(CAT_ICON[cat], 144)),
      el('div', 'big', CAT_TEXT[cat][0]),
      el('div', 'desc', CAT_TEXT[cat][1]),
      el('div', 'warnText', cat === 'start' ? '주의: 가장 비싼 종류입니다' : ' '),
      el('div', 'cost', cost),
      shop.bought === 0 ? null : catBadge(cat));
    card.dataset.cat = String(i);
    return card;
  }

  function offerCard(o, i) {
    if (o.stat) return statOffer(o, i);
    const b = BY_ID[o.id];
    const full = shop.loose().length >= STORAGE;
    const idle = b.cat === 'mod' && Array.isArray(b.on) && !shop.nodes.some((n) => { const a = BY_ID[n.id]; return a.cat === 'action' && b.on.includes(a.type); });
    const card = el('div', `card offer c-${b.cat} r-${b.rar}${o.price > run.bits || full ? ' poor' : ''}`,
      el('div', 'ribbon', `[${i + 1}] ${RARITY[b.rar].name} ${CATS[b.cat].name}`),
      el('div', 'portrait', icon(iconOf(b), 96)),
      el('div', 'big', b.name),
      el('div', 'meta', `메모리 ${RARITY[b.rar].mem}`, b.col && el('span', 'attack', swatch(b), `${COLOR_NAME[b.col]} 공격`)),
      el('div', 'desc', b.desc),
      b.limit && el('div', 'warnText', `제한: ${b.limit}`),
      idle && el('div', 'warnText', '주의: 지금 가진 동작에는 안 붙음'),
      el('div', 'cost', o.price === 0 ? pix('무료', PAL.green) : pix(`${o.price} 비트`, o.price > run.bits ? PAL.red : PAL.gold)),
      full ? el('div', 'badge no', '보관함이 꽉 참') : o.price === 0 ? null : badge(o.price));
    card.dataset.offer = String(i);
    return card;
  }

  const chip = (id) => {
    const b = BY_ID[id];
    return el('div', `m c-${b.cat} r-${b.rar}`, icon(iconOf(b), 24), swatch(b), b.name);
  };
  const membar = (used) => el('div', 'bar', ...Array.from({ length: memoryLimit() }, (_, i) => el('i', i < used ? 'on' : '')));

  function status() {
    const loose = shop.loose();
    return el('div', 'status mini-in',
      el('div', 'statusHead', '지금 내 블록',
        el('div', 'slots', `보관함 ${loose.length}/${STORAGE}`, ...Array.from({ length: STORAGE }, (_, i) => el('i', i < loose.length ? `on c-${BY_ID[loose[i].id].cat}` : '')))),
      el('div', 'rows', ...shop.trees().map((t, i) => {
        const used = memoryOf(t.ids);
        const row = el('div', 'row', el('span', 'no', `${i + 1}번 줄`), ...t.ids.map(chip), membar(used), el('span', 'memno', `${used}/${memoryLimit()}`));
        row.title = lineSummary(t, i);
        return row;
      }), statLine() && el('div', 'row stats', `스탯 · ${statLine()}`)));
  }

  function renderShop() {
    if (shop.phase === 'category') {
      header(shop.source === 'chest' ? '상자 상점' : '레벨 업!', '코드 블록을 살까요, 스탯을 올릴까요? 고르면 3개가 나옵니다.');
      host.append(el('div', 'cards two', ...shop.cats.map(catCard)));
    } else {
      if (shop.cat === 'stat') header('스탯 강화', '하나만 고를 수 있습니다. 이번 판 동안 계속 적용됩니다.');
      else header(`${CATS[shop.cat].name} 블록 사기`, '하나만 살 수 있습니다. 산 블록은 바로 조립판에 이어 붙입니다.');
      host.append(el('div', 'cards three', ...shop.offers.map(offerCard)));
    }
    const btns = el('div', 'btns bottom');
    if (shop.phase === 'offer') btns.append(button(shop.rerolled ? '다시 뽑기 이미 씀' : `다시 뽑기 [R] ${REROLL_PRICE}비트`, 'reroll', '', actions.reroll, shop.rerolled || run.bits < REROLL_PRICE));
    btns.append(button('건너뛰기 [Space]', 'skip', '', actions.close));
    host.append(status(), btns);
    if (shop.message) host.append(el('div', 'msg shopMsg', WHY[shop.message] || shop.message));
  }

  /* ---------- 조립판 ---------- */
  const wirePath = (x0, y0, x1, y1) => {
    const mx = Math.round((x0 + x1) / 8) * 4, s = Math.sign(y1 - y0);
    const d = Math.min(24, Math.floor(Math.abs(y1 - y0) / 2), Math.floor(Math.abs(x1 - x0) / 4));
    return `M${x0} ${y0} H${mx - d} L${mx} ${y0 + s * d} V${y1 - s * d} L${mx + d} ${y1} H${x1}`;
  };
  /* 두 블록을 잇는 선. 곧은 길이 다른 블록 뒤를 지나가면(남의 줄에 이어진 것처럼 보인다)
   * 블록 위나 아래의 빈 길로 꺾어 돌아간다. mid 는 끊기 단추를 둘 자리. */
  const route = (p, c) => {
    const x0 = p.x + NODE_W, y0 = p.y + NODE_H / 2, x1 = c.x, y1 = c.y + NODE_H / 2;
    const others = shop.nodes.filter((n) => !n.tray && n.key !== p.key && n.key !== c.key);
    const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
    const inX = others.filter((n) => n.x < hi && n.x + NODE_W > lo);
    const hits = (x, y) => inX.some((n) => x > n.x - 8 && x < n.x + NODE_W + 8 && y > n.y - 8 && y < n.y + NODE_H + 8);
    const mx = (x0 + x1) / 2;
    let blocked = false;
    for (let i = 1; i < 24 && !blocked; i++) {
      const t = i / 24;
      blocked = hits(x0 + (mx - x0) * t, y0) || hits(mx, y0 + (y1 - y0) * t) || hits(mx + (x1 - mx) * t, y1);
    }
    if (!blocked) return { d: wirePath(x0, y0, x1, y1), m: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 } };
    const clear = (y) => { for (let x = lo; x <= hi; x += 16) if (hits(x, y)) return false; return true; };
    const lanes = inX.flatMap((n) => [n.y - 24, n.y + NODE_H + 24]).filter(clear)
      .sort((a, b) => Math.abs(a - y0) + Math.abs(a - y1) - Math.abs(b - y0) - Math.abs(b - y1));
    const cy = lanes[0] ?? Math.max(...inX.map((n) => n.y + NODE_H)) + 24;
    return { d: `M${x0} ${y0} H${x0 + 24} V${cy} H${x1 - 24} V${y1} H${x1}`, m: { x: (x0 + x1) / 2, y: cy } };
  };
  const path = (d, cls) => {
    const n = document.createElementNS(SVG, 'path');
    n.setAttribute('d', d);
    n.setAttribute('class', cls);
    svg.append(n);
    return n;
  };

  const applyCam = () => { if (board && cam) board.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.z})`; };

  function renderBoard() {
    viewport = el('div', 'viewport');
    board = el('div', 'board');
    board.style.backgroundImage = boardBackground();
    svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('width', BOARD_W);
    svg.setAttribute('height', BOARD_H);
    board.append(svg);
    viewport.append(board);
    viewport.addEventListener('wheel', onWheel, { passive: false });
    modal.append(viewport);
    if (!cam) {
      const rr = root.getBoundingClientRect(), vb = viewport.getBoundingClientRect(), k = rr.width / DW;
      const z = 1.4; // 시작 자리 넷과 내 로봇이 한 화면에 들어온다
      cam = { z, x: 24, y: -(START_YS[0] - 56) * z };
    }
    applyCam();
    const trees = shop.trees();
    // 내 로봇(맨 왼쪽 가운데)과 시작 블록 자리 4개: 마인드맵처럼 뻗는다
    const hero = at(el('div', 'hero', icon('robot', 72), el('b', '', '내 로봇')), CHAR_X, CHAR_Y);
    board.append(hero);
    const usedY = new Set(shop.nodes.filter((n) => !n.tray && BY_ID[n.id].cat === 'start').map((n) => n.y));
    START_YS.forEach((y, i) => {
      const filled = usedY.has(y);
      const d = wirePath(CHAR_X + NODE_W, CHAR_Y + NODE_H / 2, START_X, y + NODE_H / 2);
      path(d, 'wireBack');
      path(d, filled ? 'wire' : 'wire ghostwire');
      if (!filled) board.append(at(el('div', 'slotGhost', icon('clock', 36), el('span', '', `시작 자리 ${i + 1}`)), START_X, y));
    });
    const end = trees[0]?.nodes.at(-1); // 산 블록을 이을 자리를 그 옆에서 알려 준다
    if (end && shop.phase === 'place' && shop.node(shop.justBought)?.tray) board.append(at(el('div', 'msg nextHint', '◀ 아래에서 산 블록을 끌어 여기에 이으세요'), end.x + NODE_W + 56, end.y + 16));
    const live = new Map(); // key -> { tree, i, compiled }
    for (const tree of trees) {
      const compiled = compileLine(tree.ids, tree.up);
      tree.nodes.forEach((n, i) => live.set(n.key, { tree, i, compiled }));
    }
    for (const n of shop.nodes) {
      if (n.tray) continue;
      const info = live.get(n.key);
      const b = BY_ID[n.id];
      const unused = !!info && info.compiled.unusedAt.includes(info.i);
      let note = '';
      if (!info) note = '연결 안 됨';
      else if (unused) note = '✕ 안 붙음';
      const node = at(el('div', 'node', block(n.id, { note, off: !info || unused })), n.x, n.y);
      node.dataset.key = String(n.key);
      if (b.cat === 'start' && info) {
        // 이 줄이 쓴 메모리(12칸 중)
        const used = memoryOf(info.tree.ids);
        node.append(el('div', 'membar', ...Array.from({ length: memoryLimit() }, (_, i) => el('i', i < used ? 'on' : ''))), el('span', 'memtxt', `메모리 ${used}/${memoryLimit()}`));
      }
      if (b.cat !== 'start') node.append(el('i', 'port in'));
      const out = el('i', 'port out');
      out.dataset.port = String(n.key);
      node.append(out);
      board.append(node);
      if (n.from != null) {
        const p = shop.node(n.from);
        const { d, m } = route(p, n);
        path(d, 'wireBack');
        path(d, info ? 'wire' : 'wire dead');
        const hit = path(d, 'wirehit'); // 선 자체를 눌러도 끊긴다(아무것도 고르지 않았을 때)
        hit.dataset.cut = String(n.key);
        const cut = at(el('div', 'cut', '✕'), m.x - 28, m.y - 28);
        cut.dataset.cut = String(n.key);
        cut.title = '선 끊기';
        // 평소에는 선을 가리지 않게 숨기고, 선에 마우스를 올리면 보인다
        hit.addEventListener('pointerenter', () => cut.classList.add('show'));
        hit.addEventListener('pointerleave', () => cut.classList.remove('show'));
        board.append(cut);
      }
    }
    if (trees.length < MAX_LINES) viewport.append(el('div', 'boardHint', `시작 블록 ${trees.length}/${MAX_LINES}`));
  }

  function renderTray() {
    const tray = el('div', 'tray');
    tray.append(el('div', 'trayName', '보관함', pix(`${shop.loose().length}/${STORAGE}`, PAL.visor)));
    const items = shop.tray();
    for (let i = 0; i < STORAGE; i++) {
      const n = items[i];
      const cell = at(el('div', 'cell'), 232 + i * 252, 0);
      if (n) {
        const node = el('div', 'node stored', block(n.id));
        node.dataset.key = String(n.key);
        cell.append(node);
      } else cell.append(el('div', 'empty', '빈 칸'));
      tray.append(cell);
    }
    const sel = selected != null && shop.node(selected);
    const justBought = sel && shop.phase === 'place' && shop.justBought === sel.key;
    const sell = el('div', 'sell', sel && !justBought ? `눌러서 팔기 +${Math.floor(sel.paid / 2)}` : '끌어서 팔기(반값)');
    sell.dataset.sell = '1';
    tray.append(sell);
    modal.append(tray);
  }

  /* 고른(또는 끄는) 블록을 둘 수 있는 곳을 초록으로. 바꾸기·조건은 '실제로 작동하는 자리'만 밝힌다. */
  function mark(key) {
    for (const n of modal.querySelectorAll('.can')) n.classList.remove('can');
    const item = key != null && shop.node(key);
    if (!item) return null;
    const cat = BY_ID[item.id].cat;
    const linked = cat === 'mod' || cat === 'cond';
    const works = (op) => {
      const trees = shop.preview(op);
      if (!trees) return false;
      for (const t of trees) {
        const i = t.nodes.findIndex((n) => n.key === key);
        if (i >= 0) return !linked || !compileLine(t.ids, t.up).unusedAt.includes(i);
      }
      return false;
    };
    let count = 0;
    for (const node of board.querySelectorAll('.node')) {
      const k = +node.dataset.key;
      if (k === key || k === item.from) continue;
      const op = cat === 'start' ? (BY_ID[shop.node(k).id].cat === 'start' ? { type: 'swap', key, start: k } : null) : { type: 'link', key, parent: k };
      if (op && works(op)) { node.classList.add('can'); count++; }
    }
    for (const cut of board.querySelectorAll('.cut')) {
      const child = +cut.dataset.cut;
      if (child !== key && cat !== 'start' && works({ type: 'insert', key, child })) { cut.classList.add('can'); cut.textContent = '+'; count++; }
    }
    if (cat === 'start') return '빈 곳을 누르면 새 줄, 시작 블록을 누르면 서로 바꿉니다';
    if (!count) return `${BY_ID[item.id].name}: 지금은 붙을 곳이 없습니다. 보관함에 두어도 됩니다`;
    return linked ? '초록 + 를 누르면 그 선 가운데에 끼워집니다' : '초록 블록 = 그 뒤에 잇기 · 초록 + = 선 가운데에 끼우기';
  }

  function describe(key) {
    if (!detail) return;
    detail.replaceChildren();
    const n = key != null && shop.node(key);
    if (!n) {
      const rows = shop.trees().map((t, i) => el('div', 'line', lineSummary(t, i)));
      detail.append(...rows.slice(0, 2));
      // 연계 특수 능력 조건: 한 줄에 맞춰 이으면 생긴다
      for (const part of [COMBOS.slice(0, 3), COMBOS.slice(3)]) detail.append(el('div', 'line how combo', `★연계(한 줄) ${part.map((c) => `${c.name}=${c.need}`).join(' · ')}`));
      if (rows.length > 2) detail.replaceChildren(...rows.slice(0, 4));
      return;
    }
    const b = BY_ID[n.id];
    detail.append(
      el('div', 'line head', icon(iconOf(b), 36), el('b', '', b.name), el('span', 'meta', `${CATS[b.cat].name} · ${RARITY[b.rar].name} · 메모리 ${RARITY[b.rar].mem}`)),
      el('div', 'line', b.desc, b.limit && el('span', 'warnText', ` (제한: ${b.limit})`)));
    const made = shop.trees().find((t) => t.nodes.some((x) => x.key === key));
    const active = made ? compileLine(made.ids, made.up).combos : [];
    let why = '';
    for (const t of shop.trees()) {
      const i = t.nodes.findIndex((x) => x.key === key);
      if (i >= 0 && compileLine(t.ids, t.up).unusedAt.includes(i)) why = whyUnused(t.ids, i, t.up);
    }
    if (!why && !n.tray && shop.loose().some((x) => x.key === key)) why = '지금은 작동하지 않습니다. 시작 블록에서 이어지는 선에 연결하세요.';
    detail.append(el('div', `line ${why ? 'badText' : 'how'}`, why || (active.length ? active.map((c) => `★${c.name}: ${c.desc}`).join(' · ') : CAT_HOW[b.cat])));
  }

  let palCat = 'start';
  let guide = false; // '배치 추천' 표가 열려 있는가
  /* 시뮬레이션 전용 블록 창고: 93개 전부를 눌러서 보관함에 담는다(돈 0) */
  function renderPalette() {
    const box = el('div', 'palette');
    box.append(el('div', 'palTitle', '블록 창고', el('small', '', `컬렉션 ${readCollection().size}/${BLOCKS.length} · 눌러서 보관함에 담고 판에 끌어 놓기`)));
    const tabs = el('div', 'palTabs');
    for (const [k, c] of Object.entries(CATS)) { const t = el('div', `palTab c-${k}${k === palCat ? ' on' : ''}`, c.name); t.dataset.palCat = k; tabs.append(t); }
    box.append(tabs);
    const list = el('div', 'palList');
    const have = readCollection(); // 컬렉션에 있는(한 번이라도 산) 블록만 보인다
    const mine = BLOCKS.filter((x) => x.cat === palCat && have.has(x.id));
    if (!mine.length) list.append(el('div', 'palEmpty', '이 종류는 아직 얻은 블록이 없습니다.', el('small', '', '한 판 하면서 상점에서 사면 여기에 나타납니다')));
    for (const b of mine) {
      const row = el('div', `palRow c-${b.cat}`, el('b', '', b.name), el('i', '', RARITY[b.rar].name), el('span', '', b.desc));
      row.dataset.pal = b.id;
      list.append(row);
    }
    box.append(list);
    modal.append(box);
  }

  function renderEditor() {
    header(shop.phase === 'place' ? '산 블록 붙이기' : '블록 조립판');
    const how = el('div', 'howto',
      el('span', '', el('b', '', '1'), '블록을 끌어 원하는 곳에 놓기'),
      el('span', '', el('b', '', '2'), '오른쪽 네모를 끌어 다음 블록에 잇기'),
      el('span', '', el('b', '', '3'), '시작에서 이어진 블록만 작동'),
      el('span', '', el('b', '', '4'), '빈 곳을 끌어 이동 · 휠로 확대/축소'));
    const btns = el('div', 'btns top');
    if (shop.phase === 'place') btns.append(button('계속하기 [Space]', 'continue', 'go', actions.close));
    else btns.append(button('닫기 [Tab]', 'close', 'go', actions.close));
    btns.append(button('자동 정렬', 'arrange', '', () => { cam = null; actions.edit({ type: 'arrange' }); }));
    btns.append(button(guide ? '배치 추천 닫기' : '배치 추천', 'guide', '', () => { guide = !guide; render(); }));
    modal.append(how, btns);
    renderBoard();
    renderTray();
    if (shop.sandbox && shop.phase === 'stack') renderPalette();
    if (guide) modal.append(el('div', 'guide',
      el('b', '', '추천 배치 순서: 시작 → 조건 → 바꾸기 → 동작 → (다음 조건·바꾸기 → 다음 동작)'),
      ...[['시작', '맨 앞에 하나. 언제 실행할지'], ['조건', '꾸며 줄 동작 앞. 맞을 때만 실행하거나 세게'], ['바꾸기', '꾸며 줄 동작 앞. 공격 모양을 바꿈'], ['동작', '조건·바꾸기 뒤. 실제 공격']].map(([a, b]) => el('div', '', `${a} · ${b}`)),
      el('div', 'how', '조건·바꾸기는 "다음에 만나는 동작 하나"에만 붙습니다. 맨 끝에 두면 아무 일도 안 합니다.'),
      el('div', 'how', '갈라지기 전에 두면 양쪽에 붙습니다. 예외: 최적화 컴파일러·무한 재귀는 어디든, "명중했으면"은 동작 뒤.')));
    detail = el('div', 'detail');
    modal.append(detail);
  }

  let wasOpen = false, lastPhase = null;
  function render() {
    demoStop();
    root.querySelector('.modal')?.remove();
    modal = board = detail = svg = viewport = host = null;
    root.classList.toggle('open', !!shop.phase);
    if (!shop.phase) { selected = null; wasOpen = false; lastPhase = null; return; }
    if (selected != null && !shop.node(selected)) selected = null;
    // 방금 산 블록은 바로 골라 둔다: 초록 자리를 한 번 누르면 붙는다
    if (shop.phase === 'place' && shop.justBought != null) selected = shop.justBought;

    modal = el('div', 'modal');
    // 열릴 때는 어둡게 번지며 카드가 아래에서 올라오고, 종류→블록 단계가 바뀔 때는 카드만 다시 올라온다
    if (!wasOpen) modal.classList.add('enter');
    else if (shop.phase !== lastPhase && (shop.phase === 'category' || shop.phase === 'offer')) modal.classList.add('swap');
    wasOpen = true; lastPhase = shop.phase;
    root.append(modal);
    host = modal;
    if (shop.phase === 'category' || shop.phase === 'offer') { host = el('div', 'stage'); modal.append(host); modal.style.backgroundImage = boardBackground(); modal.style.backgroundSize = '4096px 4096px'; renderShop(); modal.addEventListener('pointerdown', onCard); return; }
    renderEditor();
    modal.addEventListener('pointerdown', onDown);
    modal.addEventListener('pointerover', onOver);
    describe(hover ?? selected);
    const hint = mark(selected);
    if (selected != null) modal.querySelector(`.node[data-key="${selected}"]`)?.classList.add('picked');
    // 안내 한 줄: 거절 이유 > 놓을 곳 안내
    const refused = shop.message ? WHY[shop.message] || shop.message : '';
    if (refused || hint) viewport.append(el('div', `msg${refused ? '' : ' hintMsg'}`, refused || hint));
  }

  function onCard(e) {
    if (e.button !== 0) return;
    const card = e.target.closest('[data-cat], [data-offer]');
    if (!card) return;
    events.log('ui-click', { target: card.dataset.cat != null ? `cat${card.dataset.cat}` : `offer${card.dataset.offer}` });
    if (card.dataset.cat != null) actions.pickCategory(+card.dataset.cat);
    else actions.buy(+card.dataset.offer);
  }

  function onOver(e) {
    const node = e.target.closest('.node[data-key]');
    const key = node ? +node.dataset.key : null;
    if (key != null && key !== hover && !drag) { hover = key; describe(key); }
  }

  const edit = (op) => { selected = null; hover = null; actions.edit(op); };

  function onDown(e) {
    if (e.button !== 0 || e.target.closest('button')) return;
    const port = e.target.closest('[data-port]');
    if (port) {
      e.preventDefault();
      drag = { key: +port.dataset.port, mode: 'wire', x: e.clientX, y: e.clientY, line: null };
      return;
    }
    const palTab = e.target.closest('[data-pal-cat]');
    if (palTab) { palCat = palTab.dataset.palCat; events.log('ui-click', { target: `palcat:${palCat}` }); render(); return; }
    const palRow = e.target.closest('[data-pal]');
    if (palRow) { events.log('ui-click', { target: `pal:${palRow.dataset.pal}` }); actions.give(palRow.dataset.pal); return; }
    const cut = e.target.closest('[data-cut]');
    if (cut) {
      const child = +cut.dataset.cut;
      const insert = selected != null && cut.classList.contains('can');
      if (selected != null && !insert && cut.classList.contains('wirehit')) return; // 고른 블록이 있으면 선 클릭은 무시
      events.log('ui-click', { target: insert ? 'wire-plus' : 'wire-cut' });
      edit(insert ? { type: 'insert', key: selected, child } : { type: 'unlink', key: child });
      return;
    }
    const node = e.target.closest('.node[data-key]');
    if (node) {
      e.preventDefault();
      const key = +node.dataset.key;
      if (selected != null && selected !== key && node.classList.contains('can')) {
        events.log('ui-click', { target: `after:${shop.node(key).id}` });
        const start = BY_ID[shop.node(selected).id].cat === 'start';
        edit(start ? { type: 'swap', key: selected, start: key } : { type: 'link', key: selected, parent: key });
        return;
      }
      const box = node.getBoundingClientRect(), k = box.width / NODE_W;
      drag = { key, mode: 'move', x: e.clientX, y: e.clientY, dx: (e.clientX - box.left) / k, dy: (e.clientY - box.top) / k, ghost: null };
      return;
    }
    if (e.target.closest('[data-sell]')) {
      const n = selected != null && shop.node(selected);
      if (n && !(shop.phase === 'place' && shop.justBought === n.key)) { events.log('ui-click', { target: 'sell' }); edit({ type: 'sell', key: n.key }); }
      return;
    }
    if (e.target.closest('.viewport')) {
      e.preventDefault();
      pan = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false };
      viewport.classList.add('panning');
    }
  }

  function onWheel(e) {
    e.preventDefault();
    const rr = root.getBoundingClientRect(), vb = viewport.getBoundingClientRect(), k = rr.width / DW;
    const mx = (e.clientX - vb.left) / k, my = (e.clientY - vb.top) / k;
    const wx = (mx - cam.x) / cam.z, wy = (my - cam.y) / cam.z;
    const z = Math.max(0.3, Math.min(2.5, cam.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    cam = { z, x: mx - wx * z, y: my - wy * z };
    applyCam();
  }

  const under = (e, selector) => document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.matches?.(selector));

  addEventListener('pointermove', (e) => {
    if (modal && !drag && !pan) {
      const t = e.target.closest?.('.node[data-key], .offer[data-offer]');
      let id = null;
      if (t?.dataset.key != null) id = shop.node(+t.dataset.key)?.id;
      else if (t) id = shop.offers[+t.dataset.offer]?.id; // 스탯 카드는 id 가 없어 예시 화면도 없다
      if (id !== demoId) {
        demoStop();
        if (id) { demoId = id; const p = local(e); demoTimer = setTimeout(() => demo.show(id, p.x, p.y, DW, 2160), 2000); }
      }
    } else if (demoId) demoStop();
    if (pan && viewport) {
      const k = root.getBoundingClientRect().width / DW;
      if (Math.hypot(e.clientX - pan.x, e.clientY - pan.y) > 6) pan.moved = true;
      if (pan.moved) { cam = { ...cam, x: pan.cx + (e.clientX - pan.x) / k, y: pan.cy + (e.clientY - pan.y) / k }; applyCam(); }
      return;
    }
    if (!drag || !modal) return;
    if (!drag.ghost && !drag.line && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    for (const o of modal.querySelectorAll('.over')) o.classList.remove('over');
    if (drag.mode === 'wire') {
      const p = shop.node(drag.key), to = onBoard(e);
      if (!drag.line) {
        for (const n of modal.querySelectorAll('.can')) n.classList.remove('can');
        drag.line = path('', 'wire live');
        for (const node of board.querySelectorAll('.node')) {
          const k = +node.dataset.key;
          if (k !== drag.key && !shop.error({ type: 'link', key: k, parent: drag.key })) node.classList.add('can');
        }
      }
      drag.line.setAttribute('d', wirePath(p.x + NODE_W, p.y + NODE_H / 2, to.x, to.y));
      under(e, '.board .node')?.classList.add('over');
      return;
    }
    if (!drag.ghost) {
      drag.ghost = el('div', 'ghost', block(shop.node(drag.key).id));
      drag.z = shop.node(drag.key).tray ? 1 : cam.z;
      drag.ghost.style.transformOrigin = '0 0';
      drag.ghost.style.transform = `scale(${drag.z})`;
      root.append(drag.ghost);
      mark(drag.key);
    }
    const p = local(e);
    at(drag.ghost, p.x - drag.dx * drag.z, p.y - drag.dy * drag.z);
    const target = under(e, '.cut') || under(e, '.node[data-key]') || under(e, '.sell');
    if (target && +target.dataset.key !== drag.key) target.classList.add('over');
  });

  addEventListener('pointerup', (e) => {
    if (pan) {
      const was = pan;
      pan = null;
      viewport?.classList.remove('panning');
      if (!was.moved && selected != null && modal && viewport) {
        const p = onBoard(e);
        events.log('ui-click', { target: 'board' });
        edit({ type: 'place', key: selected, x: p.x - NODE_W / 2, y: p.y - NODE_H / 2 });
      }
      return;
    }
    if (!drag) return;
    const d = drag;
    drag = null;
    const item = shop.node(d.key);
    if (!modal || !item) { d.ghost?.remove(); return; }
    if (d.mode === 'wire') {
      const target = under(e, '.board .node');
      events.log('ui-drag', { from: item.id, to: target ? shop.node(+target.dataset.key).id : 'nowhere', wire: true });
      if (target && +target.dataset.key !== d.key) edit({ type: 'link', key: +target.dataset.key, parent: d.key });
      else render();
      return;
    }
    if (!d.ghost) {
      events.log('ui-click', { target: item.id });
      selected = selected === d.key ? null : d.key;
      hover = null;
      render();
      return;
    }
    d.ghost.remove();
    const cut = under(e, '.cut');
    const node = document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.matches?.('.board .node') && +n.dataset.key !== d.key);
    const p = onBoard(e);
    let op = null, to = 'nowhere';
    if (under(e, '.sell')) { op = { type: 'sell', key: d.key }; to = 'sell'; }
    else if (under(e, '.tray')) { op = { type: 'stash', key: d.key }; to = 'tray'; }
    else if (cut && +cut.dataset.cut !== d.key) { op = { type: 'insert', key: d.key, child: +cut.dataset.cut }; to = 'wire'; }
    else if (node) {
      const k = +node.dataset.key;
      const bothStart = BY_ID[item.id].cat === 'start' && BY_ID[shop.node(k).id].cat === 'start';
      op = bothStart ? { type: 'swap', key: d.key, start: k } : { type: 'link', key: d.key, parent: k };
      to = shop.node(k).id;
    } else if (p.inside) { op = { type: 'place', key: d.key, x: p.x - d.dx, y: p.y - d.dy }; to = 'board'; }
    events.log('ui-drag', { from: item.id, to });
    selected = null;
    hover = null;
    if (op) actions.edit(op);
    else render();
  });

  /* 플레이 중 왼쪽 위에 보이는 내 줄(작은 이름표). 갈라진 곳은 들여 쓴다 */
  let mini = null, miniKey = '';
  function renderMini(lines) {
    const key = JSON.stringify([lines, shop.loose().length, run.stats]);
    if (key === miniKey && mini) return;
    miniKey = key;
    mini?.remove();
    mini = el('div', 'mini', ...lines.map((line) => {
      const unused = new Set(compileLine(line.ids, line.up).unusedAt);
      const indent = [];
      const combos = compileLine(line.ids, line.up).combos;
      return el('div', 'ln', ...combos.map((c) => el('div', 'kept', `★ ${c.name}`)), ...line.ids.map((id, i) => {
        const b = BY_ID[id];
        const p = line.up[i];
        indent[i] = p < 0 ? 0 : indent[p] + (p === i - 1 ? 0 : 1);
        const off = unused.has(i);
        const tag = el('div', `m c-${b.cat} r-${b.rar}${off ? ' off' : ''}`, off ? el('span', 'badText', '✕') : icon(iconOf(b), 24), swatch(b), b.name);
        tag.style.marginLeft = `${indent[i] * 24}px`;
        return tag;
      }));
    }), shop.loose().length > 0 && el('div', 'kept', `안 쓰는 블록 ${shop.loose().length} · Tab`));
    root.prepend(mini);
  }

  return {
    render,
    renderMini,
    clearSelection() { selected = null; hover = null; },
  };
}
