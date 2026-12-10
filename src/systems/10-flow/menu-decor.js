/* 메인 화면 배경의 장식: 천장 배관·케이블, 서버 랙, 구석의 모니터 더미, 콘솔 책상, 바닥 선(고정)과
 * 랙 불빛, 물방울 파문, 떠오르는 비트, 경고 전광판, 줄에 매달린 벌레(움직임). 480x270 픽셀 좌표. */
const FLOOR = 172;
const BLOCK = ['#4aa86a', '#d8a838', '#5a8ad8', '#b868d0'];

const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
/* 위아래 테두리가 있는 상자 */
const box = (g, x, y, w, h, fill, hi, lo = '#010402') => { rect(g, x, y, w, h, fill); rect(g, x, y, w, 1, hi); rect(g, x, y, 1, h, hi); rect(g, x, y + h - 1, w, 1, lo); rect(g, x + w - 1, y, 1, h, lo); };
/* 처진 케이블 */
function cable(g, x0, y0, x1, y1, sag, col) {
  for (let i = 0; i <= 120; i++) {
    const k = i / 120;
    rect(g, Math.round(x0 + (x1 - x0) * k), Math.round(y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * sag), 1, 1, col);
  }
}

const RACKS = [[86, 18], [376, 18]];          // 기둥에 붙은 서버 랙의 [x, 폭]
const RACK_ROWS = Array.from({ length: 14 }, (_, i) => 30 + i * 10);
/* 모니터 더미: [x, y, 폭, 높이] (아래 양쪽 구석) */
const TUBES = [[2, 236, 34, 26], [34, 244, 28, 22], [6, 214, 24, 20], [444, 236, 34, 26], [417, 244, 28, 22], [450, 214, 24, 20]];
const CONSOLES = [186, 266];                  // 로봇 양옆 책상

/* 고정 장식(바탕 위에 한 번만 그린다) */
export function drawStaticDecor(g) {
  // 천장: 보와 배관
  rect(g, 0, 0, 480, 5, '#020905'); rect(g, 0, 5, 480, 1, '#0e3a20');
  for (let x = 6; x < 480; x += 24) { rect(g, x, 1, 2, 3, '#0c2c19'); }
  for (const x of [66, 112, 366, 412]) { rect(g, x, 0, 3, 22, '#04140b'); rect(g, x, 0, 1, 22, '#0e3a20'); rect(g, x - 2, 22, 7, 3, '#0a2615'); rect(g, x - 1, 25, 5, 1, '#9effc4'); }
  // 늘어진 케이블
  for (const [x0, y0, x1, y1, sag, col] of [[0, 8, 104, 6, 16, '#010603'], [14, 5, 150, 4, 9, '#0b2e1a'], [376, 6, 480, 8, 16, '#010603'], [330, 4, 466, 5, 9, '#0b2e1a'], [96, 6, 150, 66, 10, '#010603'], [384, 6, 330, 66, 10, '#010603']]) cable(g, x0, y0, x1, y1, sag, col);
  // 서버 랙
  for (const [x, w] of RACKS) {
    box(g, x, 24, w, FLOOR - 18, '#03100a', '#14502a');
    for (const y of RACK_ROWS) {
      box(g, x + 2, y, w - 4, 8, '#05190e', '#0e3a20');
      for (let k = 0; k < 4; k++) rect(g, x + 8 + k * 2, y + 3, 1, 3, '#010603'); // 통풍구
    }
  }
  // 큰 화면을 거는 틀과 아래 선반
  for (const x of [146, 332]) { rect(g, x, 66, 3, 106, '#020a05'); rect(g, x + 1, 66, 1, 106, '#14502a'); for (let y = 72; y < 170; y += 16) rect(g, x, y, 3, 2, '#2c9c60'); }
  box(g, 148, 169, 184, 4, '#06200f', '#2c9c60');
  // 바닥: 로봇에게서 화면과 랙으로 뻗는 선
  for (const [x1, y1, sag] of [[148, 176, 8], [332, 176, 8], [104, 190, 6], [376, 190, 6], [200, 202, 3], [284, 204, 3]]) {
    cable(g, 240, 186, x1, y1, sag, '#010603');
    rect(g, x1 - 1, y1 - 1, 3, 3, '#0e3a20');
  }
  // 바닥 타일 줄(원근)
  for (const y of [176, 183, 194, 210, 232, 262]) for (let x = (y % 7); x < 480; x += 9) rect(g, x, y, 4, 1, 'rgba(44,156,96,.16)');
  // 콘솔 책상
  for (const x of CONSOLES) {
    box(g, x, 164, 28, 14, '#020a05', '#2c9c60');
    box(g, x + 4, 151, 20, 14, '#03100a', '#3fbf74');
    rect(g, x + 6, 153, 16, 9, '#06240f');
    rect(g, x + 3, 178, 2, 7, '#010603'); rect(g, x + 23, 178, 2, 7, '#010603');
    for (let k = 0; k < 8; k++) rect(g, x + 4 + k * 3, 167, 2, 1, '#14502a'); // 자판
  }
  // 구석의 모니터 더미
  for (const [x, y, w, h] of TUBES) {
    box(g, x, y, w, h, '#06170d', '#1f6e42');
    rect(g, x + 3, y + 3, w - 9, h - 8, '#010603');
    for (let k = 0; k < 3; k++) rect(g, x + w - 4, y + 4 + k * 4, 2, 2, '#14502a'); // 손잡이
    rect(g, x + 3, y + h - 3, w - 6, 1, '#0e3a20');
  }
  // 제목 양옆에 쌓인 코드 블록
  for (const [x, dir] of [[78, 1], [382, -1]]) {
    for (let i = 0; i < 4; i++) {
      const w = 20 - i * 2, bx = x + (dir > 0 ? i * 2 : 0), y = 44 - i * 8, c = BLOCK[(i + (dir > 0 ? 0 : 2)) % 4];
      box(g, bx, y, w, 7, c, '#d8ffe4');
      rect(g, bx + 3, y - 1, 4, 1, c);
      rect(g, bx + 3, y + 3, w - 8, 1, 'rgba(0,0,0,.45)');
    }
  }
}

/* 움직이는 장식. t = 밀리초 */
export function drawLiveDecor(g, t) {
  const step = Math.floor(t / 200);
  // 랙 불빛
  for (const [x] of RACKS) {
    RACK_ROWS.forEach((y, i) => {
      const on = (step * 7 + i * 13 + x) % 11;
      rect(g, x + 4, y + 2, 2, 2, on < 6 ? '#9effc4' : '#14502a');
      rect(g, x + 4, y + 5, 2, 1, on % 4 === 0 ? '#e8c04a' : on === 9 ? '#ff5a30' : '#0e3a20');
    });
  }
  // 책상 화면의 파형
  for (const x of CONSOLES) {
    rect(g, x + 4, 148, 20, 2, '#9effc4'); rect(g, x - 1, 163, 30, 1, '#9effc4');
    for (let k = 0; k < 14; k++) { const h = 1 + Math.abs(Math.round(Math.sin(t / 260 + k * 0.9 + x) * 3)); rect(g, x + 7 + k, 161 - h, 1, h, '#62e08a'); }
  }
  // 모니터 더미의 화면
  TUBES.forEach(([x, y, w, h], i) => {
    const sw = w - 9, sh = h - 8, sx = x + 3, sy = y + 3;
    if (i % 3 === 2) { // 지직거리는 잡음
      for (let n = 0; n < 40; n++) rect(g, sx + ((n * 37 + step * 11) % sw), sy + ((n * 17 + step * 5) % sh), 1, 1, n % 3 ? '#2c9c60' : '#9effc4');
      return;
    }
    for (let r = 1; r < sh - 1; r += 3) rect(g, sx + 1, sy + r, 3 + ((step + r * 5 + i * 7) % Math.max(1, sw - 5)), 1, r % 2 ? '#62e08a' : '#2c9c60');
    if (step % 4 < 2) rect(g, sx + sw - 3, sy + sh - 3, 2, 2, '#d8ffe4');
  });
  // 경고 전광판
  box(g, 196, 63, 88, 9, '#0a0804', '#e8c04a');
  const warn = step % 6 < 4;
  for (let k = 0; k < 7; k++) { rect(g, 199 + k * 3, 65, 2, 5, warn && k % 2 === 0 ? '#e8c04a' : '#3a2c0c'); rect(g, 280 - k * 3, 65, 2, 5, warn && k % 2 === 0 ? '#e8c04a' : '#3a2c0c'); }
  for (let k = 0; k < 8; k++) rect(g, 224 + k * 4, 66, 3, 3, k === (step % 8) ? '#ff5a30' : '#7a2416');
  // 떠오르는 비트 조각
  for (let i = 0; i < 26; i++) {
    const x = (i * 71 + 23) % 480, y = FLOOR + 10 - ((t * (0.006 + (i % 5) * 0.003) + i * 41) % 130);
    const c = i % 7 === 0 ? '#e8c04a' : i % 2 ? '#62e08a' : '#9effc4';
    rect(g, x, Math.round(y), i % 9 === 0 ? 2 : 1, i % 9 === 0 ? 2 : 1, c);
  }
  // 천장에서 떨어지는 물방울과 파문
  for (const [x, floorY, period, off] of [[132, 208, 2600, 0], [352, 214, 3100, 900], [96, 232, 3700, 1700], [396, 196, 2900, 2100]]) {
    const p = ((t + off) % period) / period;
    if (p < 0.35) rect(g, x, Math.round(8 + (floorY - 8) * (p / 0.35) ** 2), 1, 3, '#9effc4');
    else if (p < 0.75) {
      const k = (p - 0.35) / 0.4, rx = 2 + k * 13, ry = 1 + k * 3;
      for (let a = 0; a < 24; a++) rect(g, Math.round(x + Math.cos((a / 24) * Math.PI * 2) * rx), Math.round(floorY + Math.sin((a / 24) * Math.PI * 2) * ry), 1, 1, `rgba(158,255,196,${(1 - k) * 0.8})`);
    }
  }
  // 줄에 매달려 흔들리는 벌레 두 마리
  for (const [x, len, phase] of [[134, 62, 0], [350, 48, 2]]) {
    const sway = Math.sin(t / 900 + phase), bx = Math.round(x + sway * 4), by = Math.round(len + Math.sin(t / 1300 + phase) * 6);
    cable(g, x, 5, bx, by, 0, '#2c9c60');
    rect(g, bx - 3, by, 7, 5, '#7a2416'); rect(g, bx - 2, by + 1, 5, 3, '#d04c32'); rect(g, bx - 1, by + 5, 3, 2, '#f48458');
    for (const dy of [0, 2, 4]) { const l = (Math.floor(t / 180) + dy) % 2; rect(g, bx - 5, by + dy + l, 2, 1, '#8c5440'); rect(g, bx + 4, by + dy + 1 - l, 2, 1, '#8c5440'); }
  }
}

/* 화면 앞의 로봇(뒷모습): 등짐, 어깨판, 깜빡이는 안테나, 빛나는 테두리 */
export function drawRobot(g, t) {
  const dark = '#010603', body = '#07180e', rim = '#3fbf74', glow = '#9effc4';
  const breath = Math.floor(t / 600) % 2;
  // 뒤의 코드와 갈라지게 몸과 책상 둘레를 어둡게 먼저 깐다
  for (const [x, y, w, h] of [[226, 134, 28, 24], [221, 142, 38, 10], [214, 152, 52, 26], [226, 176, 28, 14]]) {
    rect(g, x, y, w, h, '#010603'); rect(g, x - 2, y + 2, w + 4, h - 4, 'rgba(1,6,3,.7)');
  }
  g.save(); g.translate(0, breath);
  rect(g, 239, 130, 2, 7, rim); rect(g, 238, 127, 4, 4, Math.floor(t / 500) % 2 ? '#ff5a30' : '#7a2416');
  box(g, 229, 137, 22, 17, body, rim, dark);                                   // 머리
  rect(g, 226, 142, 3, 7, rim); rect(g, 251, 142, 3, 7, rim);                  // 귀
  for (let y = 141; y < 151; y += 3) rect(g, 233, y, 14, 1, dark);
  rect(g, 236, 154, 8, 2, rim);                                                // 목
  box(g, 224, 156, 32, 18, dark, rim, dark);                                   // 몸통
  box(g, 218, 156, 8, 7, body, glow, dark); box(g, 254, 156, 8, 7, body, glow, dark); // 어깨판
  box(g, 230, 158, 20, 14, body, '#2c9c60', dark);                             // 등짐
  for (let k = 0; k < 3; k++) rect(g, 233, 161 + k * 3, 8, 1, dark);
  for (let k = 0; k < 3; k++) rect(g, 244, 161 + k * 3, 3, 2, (Math.floor(t / 350) + k) % 3 === 0 ? glow : '#14502a');
  for (const x of [219, 256]) { box(g, x, 163, 5, 10, body, rim, dark); rect(g, x, 173, 5, 3, dark); rect(g, x, 173, 5, 1, rim); }
  g.restore();
  for (const x of [229, 243]) { box(g, x, 174, 8, 10, body, rim, dark); box(g, x - 2, 183, 12, 4, dark, rim, dark); rect(g, x + 2, 178, 4, 1, '#2c9c60'); }
}
