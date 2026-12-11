/* 버그 그림을 코드로 그린다. 앞 = +x 인 도형 목록을 8방향으로 돌려 픽셀로 찍는다(스프라이트를 화면에서 돌리지 않는다).
 * 순서: 다리·더듬이(선) → 날개(체크 무늬 = 비침) → 몸 마디(마디마다 1px 외곽선) → 눈·무늬.
 * 정예는 1.5배 크기로 다시 그리고 빛나는 테두리 2장(깜빡임용)을 두른다. */

const INK = '#0d0f14';

/* 가시성: 몸은 한 단계 탁하게, 다리·더듬이는 몸보다 밝은 색 2px 로 그려 바닥과 갈라 놓는다.
 * 가장 밝은 색은 로봇, 정예 테두리, 말벌 경고, 독침에 남긴다. */
const PALETTES = {
  ant:    { body: '#d04c32', hi: '#f48458', dk: '#7a2416', leg: '#8c5440', eye: '#f8e0b8' },
  beetle: { body: '#3c66b4', hi: '#7aa4e0', dk: '#1e3060', leg: '#50688c', eye: '#d0e4ff' },
  fly:    { body: '#5c6684', hi: '#98a4c4', dk: '#30384e', leg: '#8c94ac', eye: '#ff3c3c', wing: '#8294b0', vein: '#5c6c88' },
  wasp:   { body: '#d4aa20', hi: '#f0d050', dk: '#8a6600', leg: '#9a8040', eye: '#ff5a30', wing: '#5c7694', dark: '#9a7a2c' },
  pede:   { body: '#b86622', hi: '#d89044', dk: '#6c340e', leg: '#b08650', eye: '#ffe880', head: '#a82e18', headHi: '#e06440' },
  flea:   { body: '#7c5cd0', hi: '#b49cf4', dk: '#3c2a74', leg: '#9684c8', eye: '#ffffff' },
  mite:   { body: '#d4709c', hi: '#f4a8c4', dk: '#6c2840', leg: '#d890ac', eye: '#2a0a18' },
  mantis: { body: '#86b02c', hi: '#c0e060', dk: '#46600c', leg: '#8a9c4c', eye: '#ff5a30', blade: '#e4f4a8' },
  bomber: { body: '#8a8478', hi: '#b8b2a4', dk: '#3c3830', leg: '#b0a48c', eye: '#ffe0a0', wing: '#b8d4e0', red: '#c0382c', lamp: '#ff8a1c', lampHi: '#ffe060' },
  roller: { body: '#c0a070', hi: '#e8d0a0', dk: '#6c5430', leg: '#a08c64', eye: '#2a1c08' },
  queen:  { body: '#b44cd4', hi: '#e8a0fc', dk: '#5c1c78', leg: '#d49ce4', eye: '#ffe14a', egg: '#d8aec0', eggHi: '#f0d8e4', eggDk: '#8a5470', gold: '#ffd426' },
};

/* 도형: ['L', x0,y0, x1,y1, 색]  ['E', cx,cy, rx,ry, 색, 옵션]  ['D', x,y, 색]  ['W', cx,cy, rx,ry, 각, 색] */
const L = (x0, y0, x1, y1, c) => ['L', x0, y0, x1, y1, c];
const T = (x0, y0, x1, y1, c) => ['L', x0, y0, x1, y1, c, 2]; // 두꺼운 선(2px): 다리
const E = (cx, cy, rx, ry, c, o = {}) => ['E', cx, cy, rx, ry, c, o];
const D = (x, y, c) => ['D', x, y, c];
const WING = (cx, cy, rx, ry, ang, c, solid = false) => ['W', cx, cy, rx, ry, ang, c, solid];
const pair = (f) => [...f(1), ...f(-1)];

const DESIGNS = {
  ant(f) {
    const P = PALETTES.ant, s = f ? 1.8 : -1.8;
    return [
      ...pair((m) => [
        T(1, m * 1, 3.5 + s * m, m * 4, P.leg), L(3.5 + s * m, m * 4, 5.5 + s * m, m * 7, P.leg),
        T(-0.5, m * 1, -0.5 - s * m, m * 4.5, P.leg), L(-0.5 - s * m, m * 4.5, -1 - s * m, m * 7.5, P.leg),
        T(-2, m * 1, -4 + s * m, m * 4, P.leg), L(-4 + s * m, m * 4, -7 + s * m, m * 6.5, P.leg),
        L(5, m * 1, 7, m * 3.5, P.leg), L(7, m * 3.5, 9.5, m * (f ? 4 : 3), P.leg),
        L(6, m * 0.5, 8, m * 0.5, P.eye),
      ]),
      E(-5.2, 0, 3.8, 3.1, P.body, { hi: P.hi, dk: P.dk }),
      E(-0.2, 0, 1.6, 1.1, P.dk),
      E(3.6, 0, 2.3, 2.2, P.body, { hi: P.hi, dk: P.dk }),
      D(4.4, 1.3, P.eye), D(4.4, -1.3, P.eye),
    ];
  },
  beetle(f) {
    const P = PALETTES.beetle, s = f ? 1.4 : -1.4;
    return [
      ...pair((m) => [
        T(3, m * 3, 5.5 + s * m, m * 7, P.leg), T(5.5 + s * m, m * 7, 8 + s * m, m * 8.5, P.leg),
        T(-0.5, m * 4, -0.5 - s * m, m * 9, P.leg),
        T(-4, m * 3, -6 + s * m, m * 7, P.leg), T(-6 + s * m, m * 7, -9.5 + s * m, m * 8, P.leg),
        L(9, m * 1.5, 11, m * 4, P.leg), L(11, m * 4, 12.5, m * 4, P.leg),
      ]),
      E(7.6, 0, 2.6, 2.4, P.dk, { hi: P.body }),
      E(4.2, 0, 2.6, 4.4, P.dk, { hi: P.body }),
      E(-2.6, 0, 6.6, 5.4, P.body, { hi: P.hi, dk: P.dk }),
      L(-9, 0, 3, 0, INK),
      D(-3, -3, P.hi), D(-4, -3, P.hi), D(-2, -3, P.hi),
      D(8.6, 1.6, P.eye), D(8.6, -1.6, P.eye),
    ];
  },
  fly(f) {
    const P = PALETTES.fly;
    // 몸보다 큰 흰 날개 두 장이 실루엣의 주인공. f 1 = 날개를 뒤로 친 장
    return [
      ...pair((m) => [L(2.5, m * 2, 4.5, m * 4, P.leg), L(4.5, m * 4, 7, m * 4, P.leg), L(-1, m * 2.5, -1.5, m * 6, P.leg), L(4, m * 1, 6.5, m * 1.8, P.leg)]),
      E(-2, 0, 3.8, 3.1, P.body, { hi: P.hi, dk: P.dk }),
      E(3, 0, 2.8, 3, P.dk, { hi: P.body }),
      ...pair((m) => [E(3.8, m * 2, 1.5, 1.5, P.eye)]),
      ...pair((m) => [WING(f ? -4 : -2.5, m * (f ? 4.2 : 5.2), 4.6, 2.8, -m * (f ? 0.55 : 0.95), P.wing, true), L(f ? -1.5 : -0.5, m * 2.5, f ? -6 : -4, m * (f ? 5.5 : 7), P.vein)]),
    ];
  },
  /* 말벌: f 0/1 날갯짓, 2/3 예비 동작(배를 앞으로 말고 침이 빛난다) */
  wasp(f) {
    const P = PALETTES.wasp, wind = f >= 2, flap = f % 2;
    const bx = wind ? -4.6 : -6.6;
    const stripes = (x) => (Math.floor((x - bx + 20) / 1.8) % 2 === 0);
    return [
      ...pair((m) => [
        L(3, m * 2, 6, m * 6, P.leg), L(1, m * 2, 0, m * 6.5, P.leg), L(0, m * 2, -4, m * 6, P.leg),
        L(7, m * 1.2, 10, m * 3.5, P.leg), L(10, m * 3.5, 12.5, m * 3, P.leg),
      ]),
      ...pair((m) => [WING(flap ? -4 : -3, m * (flap ? 6 : 4.8), 7, 1.9, -m * (flap ? 0.55 : 0.38), P.wing)]),
      L(bx - 4, 0, bx - (wind ? 7.5 : 8.5), 0, wind ? '#ffffff' : '#d8d8d8'),
      E(bx, 0, wind ? 4.2 : 5, wind ? 4.4 : 3.6, P.body, { hi: P.hi, dk: P.dk, stripe: [stripes, P.dark] }),
      ...(wind ? [D(bx - 7.5, 0, '#ff4a4a'), D(bx - 8.5, 0, '#ffffff'), D(bx - 7.5, 1, '#ff4a4a'), D(bx - 7.5, -1, '#ff4a4a')] : []),
      E(-0.6, 0, 1, 1, P.dark),
      E(2.4, 0, 2.8, 2.7, P.dark),
      E(6.4, 0, 2.3, 2.8, P.body, { hi: P.hi, dk: P.dk }),
      D(7.2, 2, P.eye), D(7.2, -2, P.eye), D(6.4, 2, P.eye), D(6.4, -2, P.eye),
    ];
  },
  /* 벼룩: 등이 둥글게 솟은 작은 몸과 몸보다 큰 뒷다리 두 개. f 1 = 다리를 뻗고 뛰는 자세 */
  flea(f) {
    const P = PALETTES.flea;
    return [
      ...pair((m) => [
        T(-1, m * 3, f ? -3 : 1, m * (f ? 7.5 : 8.5), P.hi), T(f ? -3 : 1, m * (f ? 7.5 : 8.5), f ? -11 : -9, m * (f ? 6 : 7.5), P.leg),
        L(2, m * 2, 3, m * 6, P.leg), L(3, m * 6, 5, m * 7.5, P.leg),
        L(5, m * 1.5, 8, m * 4, P.leg), L(8, m * 4, 10, m * 4, P.leg),
        L(8, m * 1, 10, m * 2, P.hi), L(10, m * 2, 12, m * 5, P.hi),
      ]),
      E(-4.6, 0, 4.8, 3.9, P.body, { hi: P.hi, dk: P.dk }),
      L(-6, -3, -6, 3, P.dk), L(-4, -3.8, -4, 3.8, P.dk),
      E(1.8, 0, 2.2, 2.7, P.dk, { hi: P.body }),
      E(6.2, 0, 2.5, 2.4, P.body, { hi: P.hi, dk: P.dk }),
      D(7, 1.4, P.eye), D(7, -1.4, P.eye),
    ];
  },
  /* 분열 진드기: 앞뒤가 보이게 — 뒤의 크고 둥근 배(어두운 알 셋), 앞의 따로 선 머리와 집게, 다리는 옆으로 셋씩 */
  mite(f) {
    const P = PALETTES.mite, s = f ? 1.4 : -1.4;
    return [
      ...pair((m) => [-1, 0, 1].flatMap((d) => [T(d * 3 - 1, m * 3.5, d * 5 - 1 + s * m * (d ? 1 : -1), m * 8, P.leg), L(d * 5 - 1 + s * m * (d ? 1 : -1), m * 8, d * 6 - 2 + s * m * (d ? 1 : -1), m * 10, P.leg)])),
      E(-3, 0, 6, 5, P.body, { hi: P.hi, dk: P.dk }),
      E(-5, -1.8, 1.4, 1.4, P.dk), E(-5, 1.8, 1.4, 1.4, P.dk), E(-1.6, 0, 1.4, 1.4, P.dk),
      E(5.4, 0, 3, 2.9, P.dk, { hi: P.body }),
      D(6.4, 1.4, P.hi), D(6.4, -1.4, P.hi),
      ...pair((m) => [T(7.5, m * 1.5, 11, m * 3, P.hi), L(11, m * 3, 12, m * 1, P.hi)]),
    ];
  },
  mitelet(f) {
    const P = PALETTES.mite, s = f ? 1 : -1;
    return [
      ...pair((m) => [L(1.5, m * 2, 3 + s * m, m * 6.5, P.leg), L(-0.5, m * 2, -0.5 - s * m, m * 7, P.leg), L(-2.5, m * 2, -4.5 + s * m, m * 6.5, P.leg)]),
      E(-1.5, 0, 3.6, 3.2, P.body, { hi: P.hi, dk: P.dk }),
      E(3.2, 0, 2, 2, P.dk, { hi: P.body }),
      ...pair((m) => [L(4.5, m, 7, m * 2, P.hi)]),
    ];
  },
  /* 사마귀: 가장 긴 몸. 넓은 배, 가는 가슴, 세모 머리, 머리 앞으로 크게 벌린 밝은 낫 두 개 */
  mantis(f) {
    const P = PALETTES.mantis, s = f ? 1.4 : -1.4;
    return [
      ...pair((m) => [
        T(-2, m * 2, -3 + s * m, m * 7, P.leg), L(-3 + s * m, m * 7, -6 + s * m, m * 9, P.leg),
        T(-6, m * 2, -9 - s * m, m * 6, P.leg), L(-9 - s * m, m * 6, -13, m * 7, P.leg),
        T(4, m * 1.5, 6, m * 8, P.blade), T(6, m * 8, 13 + (f ? 1 : 0), m * 6.5, P.blade), T(13, m * 6.5, 10, m * 3.5, P.blade),
      ]),
      E(-7.5, 0, 5.6, 3.4, P.body, { hi: P.hi, dk: P.dk }),
      L(-1, 0, 6, 0, P.body), L(-1, 1, 6, 1, P.dk), L(-1, -1, 6, -1, P.hi),
      E(7.4, 0, 1.8, 3.6, P.body, { hi: P.hi, dk: P.dk }),
      D(8, 2.8, P.eye), D(8, -2.8, P.eye), D(7, 2.8, P.eye), D(7, -2.8, P.eye),
      L(9, 1, 14, 3, P.leg), L(9, -1, 14, -3, P.leg),
    ];
  },
  /* 폭탄 반딧불: 벌레 몸(머리·가슴·넓은 날개)이 먼저 보이고 꽁무니만 빛난다 */
  bomber(f) {
    const P = PALETTES.bomber;
    return [
      ...pair((m) => [L(3, m * 2, 5, m * 6.5, P.leg), L(1, m * 2, 0, m * 7, P.leg), L(-1, m * 2, -3, m * 6.5, P.leg), L(8, m, 11, m * 4, P.leg), L(11, m * 4, 13, m * 4, P.leg)]),
      ...pair((m) => [WING(f ? -2 : 0, m * 6, 2.4, 6, m * (f ? 0.9 : 0.4), P.wing)]),
      E(-5.4, 0, 3, 2.9, P.lamp, { hi: P.lampHi }),
      E(-0.6, 0, 3.4, 3.4, P.body, { hi: P.hi, dk: P.dk }),
      L(-3, 0, 2, 0, P.dk),
      E(3.8, 0, 2.2, 3, P.red),
      E(6.8, 0, 1.8, 2, P.dk),
      D(7.4, 1.4, P.eye), D(7.4, -1.4, P.eye),
    ];
  },
  /* 공벌레: 마디 갑옷, 머리와 더듬이, 몸 밖으로 보이는 다리 */
  roller(f) {
    const P = PALETTES.roller, s = f ? 1 : -1;
    return [
      ...pair((m) => [
        ...[-1.5, -0.5, 0.5, 1.5].map((d) => T(d * 4, m * 3.5, d * 4.6 + s * m, m * 8.5, P.leg)),
        L(8, m * 1.5, 11, m * 3.5, P.hi), L(11, m * 3.5, 14, m * 3, P.hi),
      ]),
      E(-1.5, 0, 7.6, 4.8, P.body, { hi: P.hi, dk: P.dk }),
      L(-6, -3.8, -6, 3.8, P.dk), L(-3, -4.8, -3, 4.8, P.dk), L(0, -4.8, 0, 4.8, P.dk), L(3, -4.4, 3, 4.4, P.dk),
      E(6.8, 0, 2.2, 3, P.dk, { hi: P.body }),
      D(7.8, 1.5, P.eye), D(7.8, -1.5, P.eye),
    ];
  },
  /* 몸을 만 공벌레: 마디 띠가 돌아가고, 머리와 더듬이가 앞으로 나와 있다 */
  rollball(f) {
    const P = PALETTES.roller;
    return [
      ...pair((m) => [L(6, m * 3, 9, m * 6, P.hi), L(9, m * 6, 11.5, m * 6, P.hi), L(-3, m * 6, -5, m * 9, P.leg), L(2, m * 6, 3, m * 9, P.leg)]),
      E(-0.5, 0, 6.6, 6.6, P.body, { hi: P.hi, dk: P.dk, stripe: [(x) => (Math.floor((x + 20 + f * 1.4) / 1.4) % 3 === 0), P.dk] }),
      E(6.4, 0, 1.8, 2.8, P.dk, { hi: P.body }),
      D(7.2, 1.4, P.eye), D(7.2, -1.4, P.eye),
    ];
  },
  pedeSeg(f) {
    const P = PALETTES.pede, s = f ? 2.2 : -2.2;
    return [
      ...pair((m) => [T(0, m * 3, s * m, m * 8, P.leg), T(s * m, m * 8, s * m - 2, m * 10, P.leg)]),
      E(0, 0, 4.2, 5.2, P.body, { hi: P.hi, dk: P.dk }),
      L(-1, -2, -1, 2, P.dk),
    ];
  },
  pedeHead(f) {
    const P = PALETTES.pede;
    return [
      ...pair((m) => [
        T(3, m * 2.5, 8, m * 6, P.leg), T(8, m * 6, 13, m * (f ? 8 : 6.5), P.leg),
        L(3, m * 4.5, 7.5, m * 5, P.headHi), L(7.5, m * 5, f ? 9.5 : 8.5, m * (f ? 2.5 : 1), P.headHi), L(4, m * 4.5, 8, m * 4, P.headHi),
      ]),
      E(0, 0, 5.2, 5.8, P.head, { hi: P.headHi }),
      D(2.5, 2.5, P.eye), D(2.5, -2.5, P.eye), D(3.5, 2.5, P.eye), D(3.5, -2.5, P.eye),
    ];
  },
  pedeTail(f) {
    const P = PALETTES.pede, s = f ? 1 : -1;
    return [
      ...pair((m) => [L(-2, m * 1.5, -7, m * (3.5 + s * 0.7), P.leg), L(-7, m * (3.5 + s * 0.7), -10.5, m * (3 + s), P.leg), L(0, m * 3, s * m * 1.5, m * 6.5, P.leg)]),
      E(0, 0, 3.4, 3.8, P.body, { hi: P.hi, dk: P.dk }),
    ];
  },
  queen(f) {
    const P = PALETTES.queen, s = f ? 3 : -3;
    const eggs = [[-30, -5, 3.4], [-32, 4, 2.4], [-22, 7, 3.2], [-19, -3, 3.8], [-11, 3, 2.6], [-26, 1, 2.2], [-15, -9, 2.8], [-13, 10, 2], [-26, -11, 1.8]];
    return [
      ...pair((m) => [-1, 0, 1].flatMap((d) => {
        const x0 = 4 + d * 5, kx = x0 + d * 8 + s * m * (d ? 1 : -1), tx = kx + d * 6;
        return [L(x0, m * 5, kx, m * 18, P.leg), L(x0 + 1, m * 5, kx + 1, m * 18, P.leg), L(kx, m * 18, tx, m * 27, P.leg), L(kx + 1, m * 18, tx + 1, m * 27, P.leg)];
      })),
      ...pair((m) => [L(24, m * 4, 31, m * 10, P.leg), L(31, m * 10, 37, m * (f ? 9 : 12), P.leg), L(25, m * 5, 30, m * 5, P.gold), L(30, m * 5, f ? 33 : 32, m * (f ? 1.5 : 0.5), P.gold), L(25, m * 6, 31, m * 6, P.gold)]),
      ...pair((m) => [WING(-1, m * 12, 4, 10, m * 0.9, '#d8c8f0')]),
      E(-21, 0, 17, 13.5, P.egg, { hi: P.eggHi, dk: P.eggDk }),
      ...eggs.map(([x, y, r], i) => E(x, y + (f && i % 2 ? 1 : 0), r, r, P.egg, { hi: P.eggHi, dk: P.eggDk })),
      E(-1, 0, 4, 5, P.dk),
      E(8, 0, 8.5, 7.5, P.body, { hi: P.hi, dk: P.dk }),
      E(20, 0, 7.5, 8, P.body, { hi: P.hi, dk: P.dk }),
      ...pair((m) => [L(15, m * 2, 12, m * 7, P.gold), L(17, m * 2, 16, m * 7, P.gold)]),
      E(17, 0, 2, 3, P.gold),
      ...pair((m) => [E(24, m * 4, 1.8, 1.8, P.eye)]),
    ];
  },
};

/* 도형 목록을 각도 a, 배율 k 로 n x n 격자에 찍는다. 반환: 색 문자열(없으면 null) 2차원 배열 */
function raster(shapes, a, k, n) {
  const g = Array.from({ length: n }, () => Array(n).fill(null));
  const c = n / 2, cos = Math.cos(a), sin = Math.sin(a);
  const toScreen = (x, y) => [c + (x * cos - y * sin) * k, c + (x * sin + y * cos) * k];
  const set = (x, y, col) => { if (x >= 0 && y >= 0 && x < n && y < n) g[y][x] = col; };
  const body = Array.from({ length: n }, () => Array(n).fill(null)); // 몸 마디만(정예 테두리용)

  const ellipse = (cx, cy, rx, ry, extra = 0) => {
    const cells = [];
    const [sx, sy] = toScreen(cx, cy);
    const R = Math.max(rx, ry) * k + 2;
    const ct = Math.cos(a + extra), st = Math.sin(a + extra);
    for (let y = Math.floor(sy - R); y <= sy + R; y++) {
      for (let x = Math.floor(sx - R); x <= sx + R; x++) {
        const dx = x + 0.5 - sx, dy = y + 0.5 - sy;
        const u = (dx * ct + dy * st) / (rx * k), v = (-dx * st + dy * ct) / (ry * k);
        if (u * u + v * v <= 1.08) {
          // 몸 기준 좌표(줄무늬용)
          const lx = (dx * cos + dy * sin) / k + cx, ly = (-dx * sin + dy * cos) / k + cy;
          cells.push([x, y, dx / (rx * k), dy / (ry * k), lx, ly]);
        }
      }
    }
    return cells;
  };

  const limb = (s) => s[0] === 'L' && s[5] !== INK;
  for (const s of [...shapes.filter((s) => !limb(s)), ...shapes.filter(limb)]) {
    if (s[0] === 'L') {
      const put = (x, y, col) => { if (!limb(s) || !g[y]?.[x] || g[y][x] === INK) set(x, y, col); };
      let [x0, y0] = toScreen(s[1], s[2]).map(Math.floor);
      const [x1, y1] = toScreen(s[3], s[4]).map(Math.floor);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      // 두꺼운 선은 진행 방향에 수직으로 1px 더 찍는다
      const ox = s[6] === 2 && dx < -dy ? 1 : 0, oy = s[6] === 2 && dx >= -dy ? 1 : 0;
      for (let i = 0; i < 200; i++) {
        put(x0, y0, s[5]);
        if (ox || oy) put(x0 + ox, y0 + oy, s[5]);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    } else if (s[0] === 'W') {
      // 날개: 속은 체크 무늬, 가장자리는 이어진 선
      const cells = ellipse(s[1], s[2], s[3], s[4], s[5]);
      const own = new Set(cells.map(([x, y]) => `${x},${y}`));
      for (const [x, y] of cells) {
        const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => !own.has(`${x + i},${y + j}`));
        if (s[7]) set(x, y, edge ? INK : s[6]); // 꽉 찬 날개는 어두운 테두리로 몸과 떼어 놓는다
        else if (edge || (x + y) % 2 === 0) set(x, y, s[6]);
      }
    } else if (s[0] === 'E') {
      const o = s[6];
      const cells = ellipse(s[1], s[2], s[3], s[4]);
      const own = new Set(cells.map(([x, y]) => `${x},${y}`));
      for (const [x, y] of cells) {
        for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!own.has(`${x + i},${y + j}`)) set(x + i, y + j, INK);
      }
      for (const [x, y, u, v, lx] of cells) {
        let col = s[5];
        const light = -(u + v);
        if (o.hi && light > 0.7) col = o.hi;
        else if (o.dk && light < -0.7) col = o.dk;
        if (o.stripe && o.stripe[0](lx)) col = o.stripe[1];
        set(x, y, col);
        if (x >= 0 && y >= 0 && x < n && y < n) body[y][x] = col;
      }
    } else {
      const [x, y] = toScreen(s[1], s[2]);
      const size = k >= 1.4 ? 2 : 1;
      for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) set(Math.floor(x) + i, Math.floor(y) + j, s[3]);
    }
  }
  g.body = body;
  return g;
}

/* 정예 테두리: 다리 끝까지 그대로 따라가는 1px 분홍 선 + 검정. 두껍게 두르면 다리 사이가 메워져 종류가 안 보인다 */
function eliteRing(g, color) {
  return ring(ring(g, color), INK);
}
/* 마디 벌레용: 마디 뒤에 까는 꽉 찬 분홍 실루엣(겹치면 몸 전체를 두른 한 줄 테가 된다) */
function eliteBack(g, color) {
  return ring(ring(ring(ring(g, color), color), color), INK).map((row) => row.map((c) => (c && c !== INK ? color : c)));
}

/* 바깥으로 1px 테두리 */
function ring(g, color) {
  const n = g.length, out = g.map((r) => r.slice());
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (g[y][x]) continue;
      if (g[y - 1]?.[x] || g[y + 1]?.[x] || g[y][x - 1] || g[y][x + 1]) out[y][x] = color;
    }
  }
  return out;
}

function toSprite(name, g) {
  const key = {}, rev = new Map();
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const rows = g.map((r) => r.map((col) => {
    if (!col) return '.';
    let ch = rev.get(col);
    if (!ch) { ch = chars[rev.size]; rev.set(col, ch); key[ch] = col; }
    return ch;
  }).join(''));
  return { name, rows, key };
}

/* [디자인, 격자 크기, 장 수, 정예 여부] */
const SET = [
  ['ant', 20, 2, true], ['beetle', 26, 2, true], ['fly', 24, 2, true], ['wasp', 32, 4, true],
  ['flea', 26, 2, true], ['mite', 28, 2, true], ['mitelet', 18, 2, false], ['mantis', 34, 2, true],
  ['bomber', 30, 2, true], ['roller', 32, 2, true], ['rollball', 26, 2, true],
  ['pedeSeg', 24, 2, true], ['pedeHead', 30, 2, true], ['pedeTail', 26, 2, true], ['queen', 80, 2, false],
];
export const ELITE_SCALE = 1.8;
export const ELITE_RING = ['#ff2cc4', '#ff6cd8']; // 분홍만 써서 말벌 경고(흰·빨강)와 구별

/* 개미와 딱정 버그는 다리 끝(옆으로 4px 밖)을 안쪽으로 당겨 이웃과 얽히지 않게 한다 */
const tuck = (shapes) => shapes.map((s) => {
  if (s[0] !== 'L' || s[5] === INK) return s;
  const f = (y) => (Math.abs(y) > 4 ? Math.sign(y) * (4 + (Math.abs(y) - 4) * 0.7) : y);
  return ['L', s[1], f(s[2]), s[3], f(s[4]), s[5], s[6]];
});

export function bugSprites() {
  const list = [];
  for (const [name, n, frames, elite] of SET) {
    for (let f = 0; f < frames; f++) {
      const shapes = name === 'ant' || name === 'beetle' ? tuck(DESIGNS[name](f)) : DESIGNS[name](f);
      for (let d = 0; d < 8; d++) {
        const a = d * Math.PI / 4;
        if (name === 'queen') list.push(toSprite(`${name}-${d}-${f}`, ring(raster(shapes, a, 1.25, 100), INK)));
        else list.push(toSprite(`${name}-${d}-${f}`, raster(shapes, a, 1, n)));
        if (elite) {
          const big = raster(shapes, a, ELITE_SCALE, Math.ceil(n * ELITE_SCALE) + 10);
          if (name.startsWith('pede')) {
            ELITE_RING.forEach((col, i) => {
              list.push(toSprite(`${name}-${d}-${f}-e${i}`, big));
              list.push(toSprite(`${name}-${d}-${f}-b${i}`, eliteBack(big, col)));
            });
          } else ELITE_RING.forEach((col, i) => list.push(toSprite(`${name}-${d}-${f}-e${i}`, eliteRing(big, col))));
        }
      }
    }
  }
  // 날것 그림자(체크 무늬)
  list.push({ name: 'fly-shadow', rows: ['.o.o.o.', 'o.o.o.o', '.o.o.o.'], key: { o: INK } });
  // 독침(8방향): 흰 촉과 붉은 꼬리
  for (let d = 0; d < 8; d++) {
    // 화살 모양: 가는 붉은 꼬리, 굵은 흰 세모 촉
    const shapes = [L(-7, 0, 0, 0, '#ff4a6a'), L(0, 0, 5, 0, '#ffffff'), L(1, 2, 4, 0, '#ffffff'), L(1, -2, 4, 0, '#ffffff'), L(1, 1, 3, 0, '#ffffff'), L(1, -1, 3, 0, '#ffffff')];
    list.push(toSprite(`sting-${d}`, ring(raster(shapes, d * Math.PI / 4, 1.4, 20), INK)));
  }
  // 예비 동작 경고 고리(2장): 검정 테를 두른 1px 주황 고리. 정예 표시보다 약하게, 두 크기를 번갈아 맥박처럼.
  for (let f = 0; f < 2; f++) {
    const n = 40, r = f ? 18 : 16.5;
    const g = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => {
      const d = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2);
      const dx = Math.abs(x + 0.5 - n / 2), dy = Math.abs(y + 0.5 - n / 2);
      return Math.abs(d - r) <= 1.05 && Math.min(dx, dy) > r * 0.35 ? '#ffb020' : null;
    }));
    list.push(toSprite(`warn-${f}`, ring(g, INK)));
  }
  list.push({ name: 'aim', rows: ['.kk.', 'kook', 'kook', '.kk.'], key: { k: INK, o: '#ffb020' } });
  // 정예 머리 위 왕관 표식과 발밑 분홍 원(2장)
  const crown = ['k...k...k', 'kk.kyk.kk', 'kykkyykyk', 'kyykyykyk', 'kyyyyyyyk', 'kpppppppk', 'kkkkkkkkk'];
  list.push({
    name: 'crown',
    rows: crown.flatMap((r) => { const wide = [...r].map((c) => c + c).join(''); return [wide, wide]; }),
    key: { k: INK, y: '#ffd426', p: '#ff2cc4' },
  });
  for (let f = 0; f < 3; f++) {
    const n = 88, r = [20, 32, 40][f];
    const g = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => {
      const d = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2);
      if (d > r) return null;
      if (d > r - 3) return f === 2 ? '#c4481c' : '#ff8a1c';
      if (f === 0) return d < 10 ? '#ffffff' : '#ffe060';
      return f === 1 && (x + y) % 2 === 0 && d > r - 10 ? '#ffe060' : null;
    }));
    list.push(toSprite(`blast-${f}`, g));
  }
  list.push({ name: 'fuse', rows: ['.kkkk.', 'krrrrk', 'krwwrk', 'krwwrk', 'krrrrk', '.kkkk.'], key: { k: INK, r: '#ff3c3c', w: '#ffd0a0' } });
  list.push({ name: 'pop-0', rows: ['w...w', '.w.w.', '..r..', '.w.w.', 'w...w'], key: { w: '#ffffff', r: '#ff4a6a' } });
  list.push({ name: 'pop-1', rows: ['r.....r', '.......', '.......', '.......', 'r.....r'], key: { r: '#ff4a6a' } });
  // 가시성 리포트 3순위: 몸 스프라이트마다 1px 어두운 테두리(효과 그림은 제외)
  for (const s of list) if (/^(ant|beetle|fly|wasp|pede|flea|mite|mantis|bomber|roller|rollball)/.test(s.name) && !s.name.includes('-b')) s.outline = INK;
  return list;
}
