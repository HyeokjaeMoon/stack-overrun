/* 맞았다는 표시: 화면 가장자리의 붉은 격자 띠와 머리 위로 떠오르는 피해 숫자.
 * HUD 캔버스는 반투명이 없어(알파 0/1) 격자무늬의 성김으로 옅어지게 한다. */
import { PAL } from '../01-pixel-render/palette.js';
import { drawText } from '../01-pixel-render/font.js';

export const HURT_TICKS = 48;
const CELL = 2;   // 격자 한 칸(HUD px). 월드 픽셀과 같은 크기
const BAND = 16;  // 띠 한 겹의 두께

/* step 칸마다 한 칸을 칠하는 체커 모양(step 1 = 꽉 찬 면) */
function dither(g, x, y, w, h, step) {
  for (let j = 0; j < h; j += CELL) {
    for (let i = 0; i < w; i += CELL) {
      if (step === 1 || ((i / CELL + j / CELL) % step === 0)) g.fillRect(x + i, y + j, CELL, CELL);
    }
  }
}

/* age: 맞은 뒤 지난 틱, (sx, sy): 로봇의 화면 좌표 */
export function drawHurt(g, gfx, age, amount, sx, sy) {
  if (age < 0 || age >= HURT_TICKS) return;
  const W = g.canvas.width, H = g.canvas.height;
  // 띠: 처음엔 세 겹, 시간이 지나면 바깥부터 한 겹씩 남는다
  const rings = age < 14 ? 3 : age < 28 ? 2 : 1;
  const fade = age < 14 ? 1 : age < 28 ? 2 : 3; // 시간이 갈수록 성겨진다
  g.fillStyle = PAL.redDk;
  for (let r = 0; r < rings; r++) {
    const o = r * BAND, step = r + 1 + fade;
    dither(g, o, o, W - o * 2, BAND, step);
    dither(g, o, H - o - BAND, W - o * 2, BAND, step);
    dither(g, o, o + BAND, BAND, H - o * 2 - BAND * 2, step);
    dither(g, W - o - BAND, o + BAND, BAND, H - o * 2 - BAND * 2, step);
  }
  // 피해 숫자: 검정 테두리를 두른 3배 글자가 위로 떠오른다
  const text = `-${Math.ceil(amount || 0)}`;
  const x = Math.round(sx - (text.length * 6 * 3) / 2), y = Math.round(sy - 46 - Math.min(16, age));
  g.save();
  g.translate(x, y);
  g.scale(3, 3);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawText(g, text, dx, dy, PAL.ink);
  drawText(g, text, 0, 0, age < 10 ? PAL.white : PAL.red);
  g.restore();
}
