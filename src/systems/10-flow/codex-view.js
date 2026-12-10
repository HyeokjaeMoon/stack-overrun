/* 컬렉션 화면의 버그 칸. 그림은 게임과 같은 코드 스프라이트를 작은 캔버스에 찍는다. */
import { KINDS } from '../../rules/enemies.js';
import { CODEX } from '../../rules/codex.js';
import { bugSprites } from '../04-enemies/sprites.js';
import { outlined } from '../01-pixel-render/pixel.js';

let sprites = null;
const images = new Map();

/* 왕지네는 머리·마디·꼬리를 이어 붙인다. [이름, x 위치] */
const partsOf = (kind) => (kind === 'centipede'
  ? [['pedeTail-0-0', -30], ['pedeSeg-0-1', -20], ['pedeSeg-0-0', -10], ['pedeHead-0-0', 2]]
  : [[`${kind}-0-0`, 0]]);

/* 그림 한 장. dark 면 윤곽만 보이는 실루엣 */
function picture(kind, dark) {
  const key = `${kind}-${dark}`;
  if (images.has(key)) return images.get(key);
  sprites ||= new Map(bugSprites().map((s) => [s.name, s]));
  const parts = partsOf(kind).map(([name, x]) => {
    const s = outlined(sprites.get(name));
    return { s, x, w: s.rows[0].length, h: s.rows.length };
  });
  // 칠해진 칸만 모아 여백을 잘라 낸다
  const dots = [];
  for (const { s, x, w, h } of parts) {
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const ch = s.rows[r][c];
        if (ch !== '.' && ch !== ' ') dots.push([x + c - (w >> 1), r - (h >> 1), s.key[ch]]);
      }
    }
  }
  const xs = dots.map((d) => d[0]), ys = dots.map((d) => d[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const cv = document.createElement('canvas');
  cv.width = Math.max(...xs) - x0 + 1; cv.height = Math.max(...ys) - y0 + 1;
  const g = cv.getContext('2d');
  for (const [x, y, col] of dots) { g.fillStyle = dark ? '#5c6b7c' : col; g.fillRect(x - x0, y - y0, 1, 1); }
  const out = { url: cv.toDataURL(), w: cv.width, h: cv.height };
  images.set(key, out);
  return out;
}

export function codexCells(codex) {
  return CODEX.map(({ kind, desc }) => {
    const n = codex.get(kind) || 0;
    const p = picture(kind, !n);
    const k = Math.max(2, Math.min(6, Math.floor(Math.min(480 / p.w, 180 / p.h))));
    const img = `<div class="pic"><img alt="" src="${p.url}" style="width:${p.w * k}px;height:${p.h * k}px"></div>`;
    if (!n) return `<div class="bug nope">${img}<b>???</b><span>아직 잡지 못했습니다</span></div>`;
    return `<div class="bug">${img}<b>${KINDS[kind].name}</b><span>${desc}</span><small>처치 ${n}</small></div>`;
  }).join('');
}
