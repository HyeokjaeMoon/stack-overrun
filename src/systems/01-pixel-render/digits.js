/* 피해 숫자: 글꼴을 늘리지 않고 큰 숫자를 1px 격자 위에 바로 그린다(바닥·스프라이트와 픽셀 크기가 같다). */
import { PAL } from './palette.js';

/* 칸 7개: 위, 오른쪽 위, 오른쪽 아래, 아래, 왼쪽 아래, 왼쪽 위, 가운데 */
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };

export const digitsWidth = (text, w, gap = 2) => text.length * (w + gap) - gap;

export function drawDigits(g, text, x, y, color, { w, h, s }) {
  const mid = Math.floor((h - s) / 2);
  const rects = {
    a: [0, 0, w, s], b: [w - s, 0, s, mid + s], c: [w - s, mid, s, h - mid], d: [0, h - s, w, s],
    e: [0, mid, s, h - mid], f: [0, 0, s, mid + s], g: [0, mid, w, s],
  };
  const pass = (fill, grow) => {
    g.fillStyle = fill;
    [...text].forEach((ch, i) => {
      const ox = x + i * (w + 2);
      // 1 은 막대 두 개로 읽히지 않게 가운데 기둥, 깃, 받침으로 그린다
      const cx = Math.floor((w - s) / 2);
      const list = ch === '1' ? [[cx, 0, s, h], [cx - s, s - 1, s, s], [cx - s, h - s, s * 3, s]] : [...(SEG[ch] || '')].map((k) => rects[k]);
      for (const [rx, ry, rw, rh] of list) g.fillRect(ox + rx - grow, y + ry - grow, rw + grow * 2, rh + grow * 2);
    });
  };
  pass(PAL.ink, 1);
  pass(color, 0);
}
