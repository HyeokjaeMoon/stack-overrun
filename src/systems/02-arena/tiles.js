/* 세 구역의 바닥 타일을 코드로 그린다. 1024x1024 반복 한 장씩.
 * 바닥은 어둡고 대비를 낮게: 플레이어와 적이 먼저 보여야 한다.
 * 모든 그리기는 정수 좌표 fillRect 뿐이고, 가장자리를 넘는 것은 반대쪽으로 감아 이음매가 없다. */
import { PAL as P } from '../01-pixel-render/palette.js';
import { pixelCanvas } from '../01-pixel-render/pixel.js';

export const TILE = 1024;

function painter(g) {
  const rect = (x, y, w, h, c) => {
    g.fillStyle = c;
    x = ((Math.round(x) % TILE) + TILE) % TILE; y = ((Math.round(y) % TILE) + TILE) % TILE;
    g.fillRect(x, y, w, h);
    if (x + w > TILE) g.fillRect(x - TILE, y, w, h);
    if (y + h > TILE) g.fillRect(x, y - TILE, w, h);
    if (x + w > TILE && y + h > TILE) g.fillRect(x - TILE, y - TILE, w, h);
  };
  const disc = (cx, cy, r, c) => {
    for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y)); rect(cx - w, cy + y, w * 2 + 1, 1, c); }
  };
  return { rect, disc };
}

/* 꺾은 배선: 점 목록을 가로·세로·45도로만 잇는다. */
function route(rect, pts, color, width) {
  for (let i = 0; i + 1 < pts.length; i++) {
    let [x, y] = pts[i];
    const [tx, ty] = pts[i + 1];
    while (x !== tx || y !== ty) {
      rect(x, y, width, width, color);
      x += Math.sign(tx - x); y += Math.sign(ty - y);
    }
    rect(x, y, width, width, color);
  }
}

function speckle(rect, r, n, colors) {
  for (let i = 0; i < n; i++) rect(Math.floor(r() * TILE), Math.floor(r() * TILE), 1, 1, colors[(r() * colors.length) | 0]);
}

function via(p, x, y, ring, hole) { p.disc(x, y, 3, ring); p.rect(x - 1, y - 1, 2, 2, hole); }

/* 기판은 128px 칸 8x8 로 나눠 칸마다 한 가지만 놓는다. 칸 안에서 끝나므로 서로 겹치거나 끊기지 않는다.
 * 칸 종류: chips(램 뱅크, 핀에서 배선이 나옴) / bus(배선 다발) / smd(줄 맞춘 작은 부품) / vias / 빈칸 */
const CELL = 128;
const LAYOUT = [
  'chips bus   .     smd   bus   chips vias  bus',
  'bus   smd   chips bus   .     bus   smd   .',
  '.     chips bus   vias  chips smd   bus   chips',
  'smd   bus   .     chips bus   .     chips vias',
  'bus   vias  smd   bus   smd   chips bus   .',
  'chips .     bus   chips vias  bus   .     smd',
  'vias  bus   chips .     bus   smd   chips bus',
  '.     chips smd   bus   chips vias  bus   .',
].map((row) => row.trim().split(/\s+/));

function board(g, r, M) {
  const p = painter(g), { rect } = p;
  rect(0, 0, TILE, TILE, M.base);
  // 기판 직조: 고른 점 격자(큰 얼룩 없이 질감만)
  for (let y = 0; y < TILE; y += 4) for (let x = (y / 4 % 2) * 4; x < TILE; x += 8) rect(x, y, 1, 1, M.deep);
  speckle(rect, r, 2400, [M.lite]);
  const pad = (x, y) => { rect(x - 2, y - 1, 5, 3, M.pad); rect(x - 1, y - 2, 3, 5, M.pad); rect(x - 1, y - 2, 3, 1, M.padHi); rect(x, y, 1, 1, M.deep); };
  const wire = (pts) => { route(rect, pts, M.traceHi, 1); route(rect, pts.map(([x, y]) => [x, y + 1]), M.trace, 1); };

  const body = (cx, cy, w, h) => {
    rect(cx + 3, cy + 3, w, h, M.deep);
    rect(cx, cy, w, h, M.chip);
    rect(cx + 1, cy + 1, w - 2, h - 3, M.chipTop);
    rect(cx + 1, cy + 1, w - 2, 1, M.chipHi); rect(cx + 1, cy + 1, 1, h - 3, M.chipHi);
    rect(cx + 3, cy + 3, 2, 2, M.pin);
  };
  const chips = (x, y, v) => {
    const kind = v % 3;
    if (kind === 0) { // 세로 램 칩 줄
      const n = 3 + (v % 2), w = 16, h = 40, x0 = x + (CELL - n * 24) / 2 + 4, y0 = y + 30 + (v % 3) * 6;
      for (let i = 0; i < n; i++) {
        const cx = x0 + i * 24;
        wire([[cx + 4, y0], [cx + 4, y0 - 8], [cx - 4, y0 - 16], [cx - 4, y0 - 20]]); pad(cx - 4, y0 - 21);
        wire([[cx + 11, y0 + h], [cx + 11, y0 + h + 8], [cx + 19, y0 + h + 16], [cx + 19, y0 + h + 20]]); pad(cx + 19, y0 + h + 22);
        for (let j = 0; j < 3; j++) { rect(cx + 2 + j * 5, y0 - 3, 2, 3, M.pin); rect(cx + 2 + j * 5, y0 + h, 2, 3, M.pin); }
        body(cx, y0, w, h);
        rect(cx + 4, y0 + 12, 8, 2, M.silk); rect(cx + 4, y0 + 16, 5, 2, M.silk);
      }
    } else if (kind === 1) { // 네모 칩 하나, 네 변의 핀에서 배선
      const cx = x + 44, cy = y + 44, S = 40;
      for (let i = 0; i < 5; i++) {
        const o = 4 + i * 8, e = (i - 2) * 5;
        wire([[cx + o, cy - 4], [cx + o, cy - 12], [cx + o + e, cy - 22], [cx + o + e, cy - 30]]); pad(cx + o + e, cy - 31);
        wire([[cx + o, cy + S + 3], [cx + o, cy + S + 12], [cx + o + e, cy + S + 22], [cx + o + e, cy + S + 30]]); pad(cx + o + e, cy + S + 31);
        rect(cx + o, cy - 3, 3, 3, M.pin); rect(cx + o, cy + S, 3, 3, M.pin); rect(cx - 3, cy + o, 3, 3, M.pin); rect(cx + S, cy + o, 3, 3, M.pin);
      }
      body(cx, cy, S, S);
      rect(cx + 10, cy + 18, 20, 2, M.silk); rect(cx + 10, cy + 23, 14, 2, M.silk);
    } else { // 가로로 누운 칩 두 개
      for (let k = 0; k < 2; k++) {
        const cx = x + 36 + k * 6, cy = y + 34 + k * 36, w = 52, h = 20;
        for (let j = 0; j < 6; j++) { rect(cx + 4 + j * 8, cy - 3, 3, 3, M.pin); rect(cx + 4 + j * 8, cy + h, 3, 3, M.pin); }
        wire([[cx - 18, cy + 8], [cx - 1, cy + 8]]); pad(cx - 19, cy + 8);
        wire([[cx + w, cy + 12], [cx + w + 16, cy + 12]]); pad(cx + w + 18, cy + 12);
        body(cx, cy, w, h);
        rect(cx + 12, cy + 9, 24, 2, M.silk);
      }
    }
  };
  const bus = (x, y, v) => {
    const n = 3 + (v % 3), len = CELL - 20, drop = [24, -24, 32, -32][v % 4], vert = v % 5 < 2;
    const y0 = y + 64 - (drop >> 1) - n * 4, x0 = x + 10;
    for (let k = 0; k < n; k++) {
      const oy = k * 8, bend = 36 + (drop > 0 ? -k * 6 : k * 6), ad = Math.abs(drop);
      let pts = [[x0, y0 + oy], [x0 + bend, y0 + oy], [x0 + bend + ad, y0 + oy + drop], [x0 + len, y0 + oy + drop]];
      if (vert) pts = pts.map(([a, b]) => [x + (b - y), y + (a - x)]);
      wire(pts);
      pad(pts[0][0], pts[0][1]); pad(pts[3][0], pts[3][1]);
    }
  };
  const smd = (x, y, v) => {
    const vert = v % 2, x0 = x + 34, y0 = y + 38;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
      if ((i + j * 3 + v) % 7 === 0) continue;
      const cx = x0 + i * 16, cy = y0 + j * 18;
      if (vert) { rect(cx, cy, 4, 2, M.pad); rect(cx, cy + 2, 4, 6, M.chipTop); rect(cx, cy + 8, 4, 2, M.pad); }
      else { rect(cx, cy, 2, 4, M.pad); rect(cx + 2, cy, 6, 4, M.chipTop); rect(cx + 8, cy, 2, 4, M.pad); }
    }
    wire([[x0 - 14, y0 + 22], [x0 - 2, y0 + 22]]); pad(x0 - 16, y0 + 22);
    wire([[x0 + 62, y0 + 22], [x0 + 74, y0 + 22]]); pad(x0 + 76, y0 + 22);
  };
  // 축전기 두 줄과 거기서 나가는 배선
  const vias = (x, y, v) => {
    for (let i = 0; i < 4; i++) {
      const cx = x + 34 + i * 18, cy = y + 40 + (v % 2) * 20;
      rect(cx + 2, cy + 2, 9, 11, M.deep); rect(cx, cy, 9, 11, M.chipTop); rect(cx, cy, 9, 2, M.pin); rect(cx + 2, cy + 4, 2, 5, M.chipHi);
      wire([[cx + 4, cy + 11], [cx + 4, cy + 30], [cx + 12, cy + 38]]); pad(cx + 12, cy + 39);
    }
  };
  const kinds = { chips, bus, smd, vias };
  LAYOUT.forEach((row, j) => row.forEach((k, i) => kinds[k]?.(i * CELL, j * CELL, i * 7 + j * 3)));
}

/* ---------- 1. 메모리 구역: 초록 기판, 금색 배선, 줄지은 작은 칩 ---------- */
const MEM = { base: '#0c2a1f', deep: '#08211a', lite: '#123527', trace: '#6a5414', traceHi: '#a8862a', pad: '#8a6e24', padHi: '#c8a63a', chip: '#0d1316', chipTop: '#1a2428', chipHi: '#2c3a40', pin: '#56625c', silk: '#2c5a46' };
function memory(g, r) { board(g, r, MEM); }

/* ---------- 2. CPU 코어: 큰 정사각 칩, 달아오른 배선(빛 마스크), 맥박 ----------
 * 바닥이 적보다 튀지 않게 명도를 낮게 두고, 밝은 열은 칩 가까이의 가는 선에만 낸다. */
const CORE = { base: '#22100f', deep: '#1a0b0c', lite: '#2b1411', trace: '#4a1c10', mid: '#6a2812', hot: '#963a14', pad: '#6e3016', die: '#141018', edge: '#6a4a22', pin: '#8a6a2c', cellA: '#241c2c', cellB: '#1b2630', cellC: '#2c1f1e', cellD: '#292617', line: '#35303f' };

function core(g, r, glow) {
  const p = painter(g), { rect } = p, gp = painter(glow);
  rect(0, 0, TILE, TILE, CORE.base);
  for (let y = 0; y < TILE; y += 4) for (let x = (y / 4 % 2) * 4; x < TILE; x += 8) rect(x, y, 1, 1, CORE.deep);
  speckle(rect, r, 2400, [CORE.lite]);
  const via = (x, y) => { rect(x - 2, y - 1, 5, 3, CORE.pad); rect(x - 1, y - 2, 3, 5, CORE.pad); rect(x, y, 1, 1, CORE.deep); };
  const S = 200;
  const dies = [[60, 56], [572, 56], [316, 568], [828, 568]];
  for (const [x, y] of dies) {
    for (let i = 0; i < 11; i++) {
      const o = 20 + i * 16, e = (5 - Math.abs(i - 5)) * 5, side = Math.sign(i - 5) * 22;
      const paths = [
        [[x + o, y - 6], [x + o, y - 14 - e], [x + o + side, y - 36 - e], [x + o + side, y - 46 - e]],
        [[x + o, y + S + 5], [x + o, y + S + 14 + e], [x + o + side, y + S + 36 + e], [x + o + side, y + S + 46 + e]],
        [[x - 6, y + o], [x - 14 - e, y + o], [x - 36 - e, y + o + side], [x - 44 - e, y + o + side]],
        [[x + S + 5, y + o], [x + S + 14 + e, y + o], [x + S + 36 + e, y + o + side], [x + S + 44 + e, y + o + side]],
      ];
      for (const path of paths) {
        const bright = i % 3 === 1;
        route(rect, path, bright ? CORE.mid : CORE.trace, 2);
        route(rect, path.slice(0, 2), bright ? CORE.hot : CORE.mid, 2);
        via(path[3][0], path[3][1]);
        if (bright) route(gp.rect, path.slice(0, 3), '#ffffff', 2);
      }
    }
    rect(x + 6, y + 6, S, S, CORE.deep);
    for (let i = 0; i < 11; i++) {
      const o = 18 + i * 16;
      rect(x + o, y - 7, 5, 7, CORE.pin); rect(x + o, y + S, 5, 7, CORE.pin);
      rect(x - 7, y + o, 7, 5, CORE.pin); rect(x + S, y + o, 7, 5, CORE.pin);
    }
    rect(x, y, S, S, CORE.edge);
    rect(x + 3, y + 3, S - 6, S - 6, CORE.die);
    // 다이 평면도: 크기와 색이 다른 연산 블록(캐시 격자, 레지스터 줄, 로직 얼룩)
    const blocks = [
      [12, 12, 52, 40, 'cellA', 'grid'], [68, 12, 44, 40, 'cellC', 'noise'], [116, 12, 72, 24, 'cellB', 'rows'], [116, 40, 72, 44, 'cellD', 'grid'],
      [12, 56, 28, 68, 'cellB', 'cols'], [44, 56, 68, 30, 'cellC', 'rows'], [44, 90, 34, 34, 'cellA', 'noise'], [82, 90, 30, 34, 'cellD', 'cols'],
      [12, 128, 100, 60, 'cellA', 'grid'], [116, 88, 34, 100, 'cellC', 'noise'], [154, 88, 34, 48, 'cellB', 'grid'], [154, 140, 34, 48, 'cellD', 'rows'],
    ];
    const n = dies.findIndex((d) => d[0] === x && d[1] === y);
    for (const [bx0, by0, w0, h0, tone0, k0] of blocks) {
      // 다이 번호에 따라: 그대로, 좌우 뒤집기, 가로세로 바꾸기, 둘 다
      let bx = bx0, by = by0, w = w0, h = h0;
      if (n & 2) [bx, by, w, h] = [by0, bx0, h0, w0];
      if (n & 1) bx = S - bx - w;
      const tone = n & 1 ? tone0 === 'cellA' ? 'cellB' : tone0 === 'cellB' ? 'cellA' : tone0 : tone0, k = k0;
      rect(x + bx, y + by, w, h, CORE[tone]);
      if (k === 'rows') for (let j = 3; j < h - 2; j += 4) rect(x + bx + 2, y + by + j, w - 4, 1, CORE.line);
      if (k === 'cols') for (let j = 3; j < w - 2; j += 4) rect(x + bx + j, y + by + 2, 1, h - 4, CORE.line);
      if (k === 'grid') for (let j = 3; j < h - 3; j += 6) for (let i = 3; i < w - 3; i += 6) rect(x + bx + i, y + by + j, 3, 3, CORE.line);
      if (k === 'noise') for (let n = 0; n < w * h / 14; n++) rect(x + bx + 2 + ((r() * (w - 5)) | 0), y + by + 2 + ((r() * (h - 5)) | 0), 2, 1, CORE.line);
    }
    // 달아오른 자리: 블록 경계를 따라 흐르는 열선(맥박에 맞춰 함께 밝아진다)
    for (let [lx, ly, lw, lh] of [[12, 124, 100, 2], [113, 12, 2, 176], [12, 53, 100, 1]]) {
      if (n & 2) [lx, ly, lw, lh] = [ly, lx, lh, lw];
      if (n & 1) lx = S - lx - lw; rect(x + lx, y + ly, lw, lh, CORE.mid); gp.rect(x + lx, y + ly, lw, lh, '#ffffff'); }
  }
  // 다이 사이 바닥: 방열 비아 묶음과 작은 부품
  for (let cy = 0; cy < TILE; cy += 64) for (let cx = 0; cx < TILE; cx += 64) {
    const near = dies.some(([x, y]) => cx + 56 > x - 56 && cx < x + S + 56 && cy + 56 > y - 56 && cy < y + S + 56);
    if (near) continue;
    const x = cx + 16 + ((r() * 24) | 0), y = cy + 16 + ((r() * 24) | 0), v = r();
    if (v < 0.4) { for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { rect(x + i * 5, y + j * 5, 3, 3, CORE.trace); rect(x + i * 5 + 1, y + j * 5 + 1, 1, 1, CORE.deep); } }
    else if (v < 0.75) { rect(x + 2, y + 2, 14, 8, CORE.deep); rect(x, y, 14, 8, CORE.die); rect(x, y, 3, 8, CORE.pad); rect(x + 11, y, 3, 8, CORE.pad); }
    else { for (let k = 0; k < 3; k++) rect(x, y + k * 4, 20, 1, CORE.trace); }
  }
  // 칩 사이를 잇는 굵은 전원 배선: 가로 → 45도 → 가로로 꺾어 화면을 가르지 않게
  const bus = (pts) => { for (const d of [0, 6, 12]) { const q = pts.map(([x, y]) => [x, y + d]); route(rect, q, d === 6 ? CORE.mid : CORE.trace, 2); if (d === 6) route(gp.rect, q, '#ffffff', 1); } via(pts[0][0], pts[0][1] + 6); via(pts[pts.length - 1][0], pts[pts.length - 1][1] + 6); };
  bus([[330, 330], [420, 330], [500, 410], [600, 410]]);
  bus([[860, 330], [920, 330], [1000, 410], [1090, 410]]);
  bus([[70, 470], [160, 470], [220, 410], [300, 410]]);
}

/* ---------- 3. 손상된 섹터: 같은 기판이 깨지고 어긋난 모습 + 검은 구멍 + 글자 깨짐 ---------- */
const SEC = { base: '#1a132c', deep: '#130e22', lite: '#231b3a', trace: '#2d2650', traceHi: '#3a3162', pad: '#463a72', padHi: '#5a4a8a', chip: '#0b0814', chipTop: '#2a2244', chipHi: '#524478', pin: '#6e6296', silk: '#352d56', hole: '#050309', hole2: '#0b0814', lip: '#55407e', rim: '#2e2348', a: '#6a2a72', b: '#1f5a66', c: '#7a3a8a' };

const GLYPH = ['111101101101111', '010110010010111', '111001111100111', '111100111001001', '101101111001001', '111100111101111', '010101111101101', '110101110101110', '111100100100111', '111100111100100'];

/* 들쭉날쭉한 덩어리: 각도마다 반지름이 다른 별 모양 */
function blobMask(r, R) {
  const k = 11, rad = Array.from({ length: k }, () => R * (0.55 + r() * 0.65));
  const C = 6; // 부서지는 조각 크기: 6px 칸 단위로 떨어진다
  return (dx0, dy0) => {
    const dx = Math.floor(dx0 / C) * C + C / 2, dy = Math.floor(dy0 / C) * C + C / 2;
    const i = ((Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1 * k) | 0;
    return Math.abs(dx) + Math.abs(dy) * 0.4 < rad[i % k] && Math.abs(dy) < rad[(i + 3) % k] * 0.75;
  };
}

function sector(g, r, glow) {
  board(g, r, SEC);
  const p = painter(g), { rect } = p, gp = painter(glow);
  const hole = new Uint8Array(TILE * TILE);
  const at = (x, y) => hole[((y + TILE) % TILE) * TILE + ((x + TILE) % TILE)];
  for (let i = 0; i < 34; i++) {
    const cx = (r() * TILE) | 0, cy = (r() * TILE) | 0, R = 12 + ((r() * 18) | 0);
    for (let k = 0; k < 2; k++) {
      const ox = cx + ((r() * R) | 0) - (R >> 1), oy = cy + ((r() * R) | 0) - (R >> 1);
      const inside = blobMask(r, R * (k ? 0.65 : 1));
      const M = Math.ceil(R * 1.4);
      for (let dy = -M; dy <= M; dy++) for (let dx = -M; dx <= M; dx++) if (inside(dx, dy)) hole[((oy + dy + TILE) % TILE) * TILE + ((ox + dx + TILE) % TILE)] = 1;
    }
  }
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    if (at(x, y)) {
      // 위쪽 안벽만 얇게 보여 파인 깊이를 낸다
      const c = !at(x, y - 3) ? SEC.rim : !at(x, y - 6) || !at(x - 2, y) ? SEC.hole2 : SEC.hole;
      rect(x, y, 1, 1, c);
    } else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) rect(x, y, 1, 1, SEC.lip);
    else if ((at(x - 3, y) || at(x + 3, y) || at(x, y - 3) || at(x, y + 3)) && ((x ^ y) & 1)) rect(x, y, 1, 1, SEC.deep);
  }
  // 손상: 기판의 가로 띠가 어긋나 밀린 자국. 밀린 쪽 끝에 색 번짐 한 줄
  const src = g.getImageData(0, 0, TILE, TILE);
  for (let i = 0; i < 46; i++) {
    const x = (r() * (TILE - 120)) | 0, y = (r() * (TILE - 12)) | 0, w = 40 + ((r() * 70) | 0), h = 2 + 2 * ((r() * 4) | 0);
    const shift = (r() < 0.5 ? -1 : 1) * (6 + ((r() * 14) | 0));
    const sx = Math.max(0, Math.min(TILE - w, x + shift));
    g.putImageData(src, x - sx, 0, sx, y, w, h);
    const col = [SEC.a, SEC.b, SEC.c][(r() * 3) | 0];
    rect(x, y, w, 1, col);
    if (i % 4 === 0) gp.rect(x, y, w, 1, '#ffffff');
  }
}

export const ZONES = [
  { id: 'memory', name: '메모리 구역', paint: memory, hot: '#8a8440' },
  { id: 'core', name: 'CPU 코어', paint: core, hot: '#c9561f' },
  { id: 'sector', name: '손상된 섹터', paint: sector, hot: '#8a3aa0' },
];

const BG_SAT = 0.75, BG_LIGHT = 0.85; // 채도 25%·명도 15% 낮춤(너무 낮추면 구역 색 구별이 약해짐)

export function paintZone(zone, rand) {
  const base = pixelCanvas(TILE, TILE), glow = pixelCanvas(TILE, TILE);
  glow.g.fillStyle = '#000000'; glow.g.fillRect(0, 0, TILE, TILE);
  zone.paint(base.g, rand, glow.g);
  // 가시성 리포트 1순위: 배경 선·칩의 채도와 명도를 낮춰 벌레·탄·로봇과 시선을 다투지 않게 한다.
  const img = base.g.getImageData(0, 0, TILE, TILE), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const gray = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    d[i] = (gray + (d[i] - gray) * BG_SAT) * BG_LIGHT;
    d[i + 1] = (gray + (d[i + 1] - gray) * BG_SAT) * BG_LIGHT;
    d[i + 2] = (gray + (d[i + 2] - gray) * BG_SAT) * BG_LIGHT;
  }
  base.g.putImageData(img, 0, 0);
  return { base: base.canvas, glow: glow.canvas };
}

export { P };
