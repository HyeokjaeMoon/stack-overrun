/* 화면 언어(한국어·영어·일본어). 게임 코드는 한국어 문구를 그대로 쓰고, 화면에 붙는 글자를 여기서 바꾼다.
 * 주소 끝이 /ko /en /ja 이면 그 언어다. 번역표는 strings.js(문구)와 blocks.js(블록 93개)에 있다. */
import { BY_ID } from '../blocks/table.js';
import { STRINGS } from './strings.js';
import { BLOCK_TEXT } from './blocks.js';

export const LANGS = [['ko', '한국어'], ['en', 'English'], ['ja', '日本語']];
const STORE = 'stack-overrun.lang';
const SUFFIX = /\/(ko|en|ja)\/?$/;
const HANGUL = /[가-힣]/;

function detect() {
  const fromPath = location.pathname.match(SUFFIX)?.[1];
  if (fromPath) return fromPath;
  try {
    const saved = localStorage.getItem(STORE);
    if (LANGS.some(([id]) => id === saved)) return saved;
  } catch { /* 저장소를 못 쓰면 한국어 */ }
  return 'ko';
}

export const LANG = detect();
const COL = { en: 1, ja: 2 }[LANG] || 0;

/* 언어 없는 주소 + 새 언어 */
const pathFor = (lang) => `${location.pathname.replace(SUFFIX, '/').replace(/index\.html$/, '')}${lang}`;

export function setLang(lang) {
  try { localStorage.setItem(STORE, lang); } catch { /* 무시 */ }
  location.assign(pathFor(lang) + location.search);
}

const exact = new Map();
const patterns = [];
if (COL) {
  for (const row of STRINGS) {
    const ko = row[0], to = row[COL];
    if (!/\{\d\}/.test(ko)) { exact.set(ko, to); continue; }
    const order = [];
    const re = ko.split(/(\{\d\})/).map((piece) => {
      const m = piece.match(/^\{(\d)\}$/);
      if (!m) return piece.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      order.push(+m[1]);
      return '([\\s\\S]*?)';
    }).join('');
    patterns.push({ re: new RegExp(`^${re}$`), order, to, weight: ko.replace(/\{\d\}/g, '').length });
  }
  patterns.sort((a, b) => b.weight - a.weight);
  for (const [id, row] of Object.entries(BLOCK_TEXT)) {
    const b = BY_ID[id];
    if (!b) continue;
    const [name, desc, limit] = row[COL - 1];
    exact.set(b.name, name);
    exact.set(b.desc, desc);
    if (b.limit) exact.set(b.limit, limit);
  }
}

const missing = new Set();
const SPLIT = [' · ', ', ', ' → ', ' / '];

function find(s) {
  const hit = exact.get(s);
  if (hit != null) return hit;
  for (const p of patterns) {
    const m = s.match(p.re);
    if (!m) continue;
    // 글자가 거의 없는 짧은 틀("{0} 비트" 등)은 구분 기호를 건너 삼키지 않는다
    if (p.weight < 5 && m.slice(1).some((g) => g.includes(' · '))) continue;
    const args = [];
    p.order.forEach((n, i) => { args[n] = part(m[i + 1]); });
    return p.to.replace(/\{(\d)\}/g, (_, n) => args[+n] ?? '');
  }
  return null;
}

/* 한 덩어리: 통째로 찾고, 없으면 구분 기호로 나눠 조각마다 찾는다 */
function part(s) {
  if (!HANGUL.test(s)) return s;
  const [, head, body, tail] = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const hit = find(body);
  if (hit != null) return head + hit + tail;
  for (const sep of SPLIT) if (body.includes(sep)) return head + body.split(sep).map(part).join(sep) + tail;
  missing.add(body);
  return s;
}

export const tr = (s) => (COL ? part(String(s)) : s);
export const missingText = () => [...missing];

function apply(node) {
  if (node.nodeType === 3) {
    if (!HANGUL.test(node.nodeValue)) return;
    const next = part(node.nodeValue);
    if (next !== node.nodeValue) node.nodeValue = next;
  } else if (node.nodeType === 1 && node.tagName !== 'SCRIPT' && node.tagName !== 'STYLE') {
    for (const c of node.childNodes) apply(c);
  }
}

/* 주소 끝에 언어를 붙이고, 영어·일본어면 화면에 붙는 글자를 지켜보며 바꾼다 */
export function startI18n() {
  document.documentElement.lang = LANG;
  if (location.protocol.startsWith('http') && !SUFFIX.test(location.pathname)) {
    history.replaceState(null, '', pathFor(LANG) + location.search + location.hash);
  }
  if (!COL) return;
  apply(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') apply(m.target);
      else for (const n of m.addedNodes) apply(n);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true });
}
