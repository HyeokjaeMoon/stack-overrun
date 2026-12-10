/* 메인 화면 배경: 어두운 홀, 코드가 흐르는 큰 화면들, 젖은 바닥의 반사, 화면 앞에 선 로봇.
 * 모두 코드로 찍는 480x270 픽셀 그림이고, 화면에는 늘려서 보여 준다. */
const W = 480, H = 270, FLOOR = 172;
const FPS = 15;   // 뚝뚝 끊기는 픽셀 움직임

/* 3x5 글자: 숫자 하나가 한 줄(3비트) */
const GLYPH = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152',
  K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644', Q: '25563', R: '65655', S: '34216', T: '72222',
  U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247',
  0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616', 6: '34652', 7: '71244', 8: '25252', 9: '25316',
  '(': '12221', ')': '42224', '{': '32623', '}': '62326', '[': '64446', ']': '31113', '=': '07070', '<': '12421', '>': '42124',
  '+': '02720', '-': '00700', ';': '02024', '.': '00002', ',': '00024', '!': '22202', '&': '25263', '/': '11244', ':': '02020',
};
const CODE = [
  'ON TIMER(1.2) {', '  FIRE(BOLT);', '  IF(ENEMY.NEAR) {', '    BOOM(AREA);', '  }', '}', 'ON HURT() { SHIELD(2); }',
  'FOR(BUG OF SWARM) {', '  CHAIN(BUG, +1);', '  DAMAGE += 20;', '}', 'WHILE(HP < 30) HEAL();', 'ON KILL(BIT) {',
  '  STACK.PUSH(BLOCK);', '  QUEUE.RUN();', '}', 'IF(STOPPED && BOSS) AIM();', 'PATCH(0X7F, "BUG");', 'RETURN STACK[0];',
  '// WARNING: OVERRUN', 'ERROR 404: BUG FOUND', 'SCAN(MEMORY);', 'LET LV = LV + 1;',
];

let seed = 31;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* 코드가 빽빽한 긴 판(위아래로 이어 붙는다) */
function codeSheet(w, h) {
  const c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = '#04150d'; g.fillRect(0, 0, w, h);
  const put = (text, x, y, col) => {
    g.fillStyle = col;
    for (const ch of text) {
      const gl = GLYPH[ch];
      if (gl) for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (+gl[r] & (4 >> k)) g.fillRect(x + k, y + r, 1, 1);
      x += 4;
    }
  };
  for (let y = 1; y + 6 < h; y += 7) {
    let x = 2 + Math.floor(rand() * 4) * 4;
    while (x < w - 12) {
      const line = CODE[Math.floor(rand() * CODE.length)].trim();
      const p = rand();
      put(line, x, y, p < 0.08 ? '#d8ffe4' : p < 0.5 ? '#62e08a' : '#2c9c60');
      x += line.length * 4 + 8 + Math.floor(rand() * 12);
    }
  }
  // 밝은 네모 칸(커서·창)
  for (let i = 0; i < (w * h) / 1800; i++) {
    const bw = 3 + Math.floor(rand() * 8), bh = rand() < 0.6 ? 5 : 11;
    g.fillStyle = rand() < 0.4 ? '#d8ffe4' : '#62e08a';
    g.fillRect(Math.floor(rand() * (w - bw)), Math.floor(rand() * (h - bh)), bw, bh);
  }
  return c;
}

/* 화면: 왼쪽·오른쪽 가장자리의 [x, 위, 아래]. 다르면 비스듬히 선 것처럼 보인다 */
const SCREENS = [
  { l: [150, 78, 168], r: [330, 78, 168], speed: 9, off: 0 },
  { l: [20, 24, 196], r: [72, 52, 176], speed: 7, off: 90 },
  { l: [408, 52, 176], r: [460, 24, 196], speed: 8, off: 200 },
  { l: [112, 86, 170], r: [119, 90, 168], speed: 5, off: 40 },
  { l: [361, 90, 168], r: [368, 86, 170], speed: 6, off: 150 },
];

/* 바탕: 빛이 퍼지는 벽과 바닥을 4x4 점 무늬로 색 단계를 나눠 찍는다 */
const SHADES = ['#010503', '#020a06', '#031009', '#05180d', '#072212', '#0a2e18', '#0e3d20', '#14502a'];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function backdrop() {
  const c = canvas(W, H), g = c.getContext('2d');
  const glow = (x, y, cx, cy, rx, ry, power) => power / (1 + ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let v = 0.4 + glow(x, y, 240, 122, 120, 72, 4.6) + glow(x, y, 46, 110, 34, 90, 3) + glow(x, y, 434, 110, 34, 90, 3);
      if (y >= FLOOR) v = v * 0.55 + glow(x, y, 240, 188, 150, 26, 2.4) - (y - FLOOR) / 70;
      const k = Math.max(0, Math.min(SHADES.length - 1, Math.floor(v + BAYER[(y % 4) * 4 + (x % 4)] / 16)));
      g.fillStyle = SHADES[k]; g.fillRect(x, y, 1, 1);
    }
  }
  // 기둥
  for (const [x, w] of [[0, 14], [84, 22], [374, 22], [466, 14]]) {
    g.fillStyle = '#010704'; g.fillRect(x, 0, w, FLOOR + 14);
    g.fillStyle = '#0c3a20'; g.fillRect(x < 240 ? x + w - 1 : x, 20, 1, FLOOR - 6);
  }
  // 바닥 질감
  for (let i = 0; i < 700; i++) {
    const y = FLOOR + 2 + Math.floor(rand() * (H - FLOOR - 2));
    g.fillStyle = rand() < 0.5 ? '#000000' : '#0a2c18';
    g.fillRect(Math.floor(rand() * W), y, 1 + Math.floor(rand() * 3), 1);
  }
  return c;
}

/* 물웅덩이 모양(여기에만 반사가 진하게 비친다) */
function puddles() {
  const c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#fff';
  const blob = (cx, cy, rx, ry) => {
    for (let y = -ry; y <= ry; y++) {
      const half = Math.round(rx * Math.sqrt(1 - (y / (ry + 0.5)) ** 2) + (rand() - 0.5) * rx * 0.45);
      g.fillRect(cx - half, cy + y, half * 2, 1);
    }
  };
  blob(240, 196, 52, 7); blob(232, 218, 84, 10); blob(268, 244, 40, 6); blob(48, 214, 34, 7); blob(430, 220, 38, 8);
  blob(150, 184, 26, 3); blob(330, 188, 30, 3); blob(112, 250, 30, 5); blob(380, 255, 26, 4);
  return c;
}

/* 화면 앞에 선 로봇(뒷모습)과 의자 */
function figure(g) {
  const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const dark = '#010603', rim = '#3fbf74';
  px(239, 134, 3, 4, dark); px(238, 132, 5, 2, rim);             // 안테나
  px(231, 138, 19, 15, dark); px(231, 137, 19, 1, rim);          // 머리
  px(230, 139, 1, 13, rim); px(250, 139, 1, 13, rim);
  px(227, 154, 27, 18, dark); px(228, 153, 25, 1, rim);          // 몸통
  px(223, 156, 4, 14, dark); px(254, 156, 4, 14, dark);          // 팔
  px(222, 156, 1, 13, rim); px(258, 156, 1, 13, rim);
  px(232, 172, 6, 11, dark); px(243, 172, 6, 11, dark);          // 다리
  px(229, 182, 10, 3, dark); px(242, 182, 10, 3, dark);
  px(236, 158, 9, 8, '#06200f'); px(238, 160, 2, 2, rim);
}

/* 화면 위를 기어가는 벌레 그림자 */
const BUG = ['.x..x..x.', '..x.x.x..', 'xxxxxxxx.', 'xxxxxxxxx', 'xxxxxxxx.', '..x.x.x..', '.x..x..x.'];

export function createMenuBackground() {
  const view = canvas(W, H), g = view.getContext('2d');
  view.className = 'homebg';
  const base = backdrop(), sheet = codeSheet(180, 420), water = puddles();
  const lit = canvas(W, H), lg = lit.getContext('2d');       // 화면들만 모은 층(반사에 다시 쓴다)
  const refl = canvas(W, H), rg = refl.getContext('2d');
  let raf = 0, last = -1;

  function drawScreens(t) {
    lg.clearRect(0, 0, W, H);
    for (const s of SCREENS) {
      const w = s.r[0] - s.l[0], scroll = Math.floor((t * s.speed) / 1000) + s.off;
      for (let i = 0; i < w; i++) {
        const k = i / (w - 1 || 1);
        const top = Math.round(s.l[1] + (s.r[1] - s.l[1]) * k), bottom = Math.round(s.l[2] + (s.r[2] - s.l[2]) * k);
        const sx = (i + s.off) % sheet.width, sy = scroll % (sheet.height - 130), sh = Math.min(120, bottom - top);
        lg.drawImage(sheet, sx, sy, 1, sh, s.l[0] + i, top, 1, bottom - top);
      }
      // 테두리 빛
      lg.fillStyle = '#9effc4';
      lg.fillRect(s.l[0], s.l[1], 1, s.l[2] - s.l[1]);
      lg.fillRect(s.r[0] - 1, s.r[1], 1, s.r[2] - s.r[1]);
    }
    // 지직거리는 가로줄
    const tick = Math.floor(t / 220);
    for (let n = 0; n < 3; n++) {
      const s = SCREENS[(tick * 3 + n * 2) % SCREENS.length], y = s.l[1] + ((tick * (37 + n * 11)) % (s.l[2] - s.l[1]));
      lg.fillStyle = n ? 'rgba(98,224,138,.5)' : 'rgba(216,255,228,.8)';
      lg.fillRect(s.l[0] + ((tick * 17) % 20), y, Math.max(3, (s.r[0] - s.l[0]) >> 1), 2);
    }
  }

  function draw(t) {
    drawScreens(t);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.drawImage(base, 0, 0);
    // 화면 둘레의 번짐
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.16;
    for (const d of [3, -3]) { g.drawImage(lit, d, 0); g.drawImage(lit, 0, d); }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.drawImage(lit, 0, 0);

    // 바닥 반사: 화면을 뒤집어 한 줄씩 물결치게 찍는다
    rg.clearRect(0, 0, W, H);
    for (let y = FLOOR; y < H; y++) {
      const from = FLOOR - 6 - (y - FLOOR) * 1.25;
      if (from < 0) break;
      const wave = Math.round(Math.sin(y * 0.9 + t / 420) * 1.6);
      rg.drawImage(lit, 0, Math.floor(from), W, 1, wave, y, W, 1);
    }
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.1; g.drawImage(refl, 0, 0);
    rg.globalCompositeOperation = 'destination-in'; rg.drawImage(water, 0, 0); rg.globalCompositeOperation = 'source-over';
    g.globalAlpha = 0.5; g.drawImage(refl, 0, 0);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;

    // 벌레 그림자 몇 마리가 큰 화면을 가로지른다
    g.fillStyle = 'rgba(1,8,4,.85)';
    for (let i = 0; i < 3; i++) {
      const x = 150 + ((t * (0.008 + i * 0.003) + i * 77) % 170), y = 92 + i * 24 + Math.round(Math.sin(t / 500 + i * 2) * 3);
      const legs = Math.floor(t / 130 + i) % 2;
      BUG.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === 'x') g.fillRect(Math.floor(x) + c + (legs && (r === 0 || r === 6) ? 1 : 0), y + r, 1, 1); }));
    }
    figure(g);
    // 떠다니는 먼지
    g.fillStyle = 'rgba(158,255,196,.35)';
    for (let i = 0; i < 40; i++) g.fillRect((i * 97 + Math.floor(t / (300 + i * 9))) % W, (i * 53 + Math.floor(t / (500 + i * 13))) % FLOOR, 1, 1);
    // 주사선
    g.fillStyle = 'rgba(0,0,0,.16)';
    for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  }

  function loop(now) {
    const step = Math.floor((now * FPS) / 1000);
    if (step !== last) { last = step; draw(now); }
    raf = requestAnimationFrame(loop);
  }

  return {
    el: view,
    /* 보일 때만 움직인다. still=true 면 한 장면만(스크린샷이 매번 같게) */
    show(on, still = false) {
      view.style.display = on ? 'block' : 'none';
      cancelAnimationFrame(raf); raf = 0;
      if (!on) return;
      if (still) draw(4000);
      else { last = -1; raf = requestAnimationFrame(loop); }
    },
  };
}
