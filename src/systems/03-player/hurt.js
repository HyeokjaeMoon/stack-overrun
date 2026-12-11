/* 맞았다는 표시: 화면 가장자리의 붉은 격자 띠와 머리 위로 떠오르는 피해 숫자.
 * HUD 캔버스는 반투명이 없어(알파 0/1) 격자무늬의 성김으로 옅어지게 한다. */
import { PAL } from '../01-pixel-render/palette.js';
import { drawDigits, digitsWidth } from '../01-pixel-render/digits.js';

export const HURT_TICKS = 48; // 약 0.8초
const CELL = 2;   // 격자 한 칸(HUD px). 월드 픽셀과 같은 크기
const BAND = 5;   // 띠 한 겹의 두께(가장자리만: 화면을 덮지 않게)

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
  const rings = age < 10 ? 3 : age < 26 ? 2 : 1;
  const fade = age < 10 ? 1 : age < 26 ? 2 : 4; // 시간이 갈수록 성겨진다
  g.fillStyle = PAL.redDk;
  for (let r = 0; r < rings; r++) {
    const o = r * BAND, step = r + 1 + fade;
    dither(g, o, o, W - o * 2, BAND, step);
    dither(g, o, H - o - BAND, W - o * 2, BAND, step);
    dither(g, o, o + BAND, BAND, H - o * 2 - BAND * 2, step);
    dither(g, W - o - BAND, o + BAND, BAND, H - o * 2 - BAND * 2, step);
  }
  // 피해 숫자: 검정 테두리를 두른 큰 숫자가 위로 떠오른다
  const text = `-${Math.ceil(amount || 0)}`;
  // 붉은 개미 위에서도 읽히게 크고 밝은 분홍 글자에 두꺼운 테두리
  const w = digitsWidth(text, 9), x = Math.round(sx - w / 2), y = Math.round(sy - 50 - Math.min(16, age));
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) drawDigits(g, text, x + dx, y + dy, PAL.ink, { w: 9, h: 17, s: 3 }); // 두꺼운 검은 테두리
  drawDigits(g, text, x, y, '#ff9a9a', { w: 9, h: 17, s: 3 });
}
