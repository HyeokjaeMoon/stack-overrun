/* 로봇 발밑 체력바: 금테 + 양끝 금장식(보석). 버그가 빽빽해도 읽히게 검정 테두리를 두르고 항상 보인다. 크기는 로봇 폭에 맞춘다. */
import { PAL } from '../01-pixel-render/palette.js';

export const BAR_W = 30;      // 체력 칸 폭
const BAR_H = 3;

/* 끝 장식(5x7). k 검정, g 금, h 금 밝은 면, d 금 어두운 면, r 보석 */
const CAP = [
  '..kk.',
  '.khgk',
  'khggk',
  'kgrgk',
  'kdggk',
  '.kdgk',
  '..kk.',
];

function drawCap(g, x, y, mirror) {
  const col = { k: PAL.ink, g: PAL.gold, h: PAL.goldHi, d: PAL.goldDk, r: PAL.red };
  CAP.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const c = row[i];
      if (c === '.') continue;
      g.fillStyle = col[c];
      g.fillRect(mirror ? x + row.length - 1 - i : x + i, y + j, 1, 1);
    }
  });
}

/* (cx, y): 막대 가운데 x, 체력 칸 윗줄 y. ratio 현재 체력, lost 방금 깎이기 전 비율(없으면 null) */
export function drawHpBar(g, cx, y, ratio, lost) {
  const x = cx - BAR_W / 2;
  const box = (bx, by, w, h, c) => { g.fillStyle = c; g.fillRect(bx, by, w, h); };
  // 바깥 검정 → 금테(위는 밝게, 아래는 어둡게) → 체력
  box(x - 1, y - 2, BAR_W + 2, BAR_H + 4, PAL.ink);
  box(x - 1, y - 1, BAR_W + 2, 1, PAL.goldHi);
  box(x - 1, y + BAR_H, BAR_W + 2, 1, PAL.goldDk);
  box(x, y, BAR_W, BAR_H, PAL.redDk);
  const px = (r) => Math.round(r * BAR_W);
  if (lost !== null) box(x, y, px(lost), BAR_H, PAL.white);
  const fill = ratio > 0 ? Math.max(1, px(ratio)) : 0;
  const low = ratio <= 0.35;
  box(x, y, fill, BAR_H, low ? PAL.red : PAL.greenDk);
  box(x, y, fill, 2, low ? PAL.orange : PAL.green);
  drawCap(g, x - 5, y - 2, false);
  drawCap(g, x + BAR_W, y - 2, true);
}
