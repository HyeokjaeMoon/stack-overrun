/* 로봇 그림. 8방향 중 아래(s), 오른아래(se), 오른쪽(e), 오른위(ne), 위(n) 다섯 방향을 그리고
 * 왼쪽 세 방향은 좌우로 뒤집어 쓴다.
 * 격자 위에 부품(다리, 팔, 몸통, 머리)을 뒤에서 앞 순서로 얹고, 부품마다 1px 외곽선을 두른다.
 * 자세: 0 서기, 1 벌림, 2 지나감(한 발 듦), 3 벌림 반대, 4 지나감 반대. */
import { PAL } from '../01-pixel-render/palette.js';

const KEY = {
  o: PAL.ink, W: PAL.white, s: PAL.steel, d: PAL.steelDk, k: PAL.chip,
  v: PAL.visor, V: PAL.visorDk, y: PAL.yellow, Y: PAL.yellowDk, b: PAL.orange, B: PAL.brown,
};
// 피격 색: 외곽선(o)과 눈 틈(k)은 남겨서 모양이 무너지지 않게 한다
const FLASH = Object.fromEntries(Object.keys(KEY).map((c) => [c, c === 'o' || c === 'k' ? KEY[c] : PAL.white]));
const HURT = {
  o: PAL.ink, k: PAL.ink, W: PAL.red, s: PAL.red, d: PAL.redDk, v: PAL.white, V: PAL.white,
  y: PAL.orange, Y: PAL.redDk, b: PAL.red, B: PAL.redDk,
};

const W = 20, H = 24;
const CX = 10; // 몸 가운데(왼쪽 반 10px, 오른쪽 반 10px)

function canvas() { return Array.from({ length: H }, () => Array(W).fill('.')); }

/* 부품 하나를 외곽선과 함께 얹는다. cells: [[x, y, 색], ...] */
function part(g, cells) {
  const own = new Set(cells.map(([x, y]) => `${x},${y}`));
  for (const [x, y] of cells) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && nx < W && ny >= 0 && ny < H && !own.has(`${nx},${ny}`)) g[ny][nx] = 'o';
    }
  }
  for (const [x, y, c] of cells) if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = c;
}
const box = (x, y, w, h, c) => {
  const out = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push([x + i, y + j, typeof c === 'function' ? c(i, j, w, h) : c]);
  return out;
};
// 밝은 왼쪽 위, 어두운 오른쪽 아래
const shade = (i, j, w, h) => (i >= w - 2 || j === h - 1 ? 's' : 'W');
const round = (cells, x, y, w, h) => cells.filter(([i, j]) => !((i === x || i === x + w - 1) && (j === y || j === y + h - 1)));
/* 덧칠(외곽선 없이 안쪽 무늬) */
const paint = (g, cells) => { for (const [x, y, c] of cells) g[y][x] = c; };

/* 다리: hip → foot 로 기운 3px 기둥 + 주황 신발. lift 만큼 발이 들린다. */
function leg(g, hipX, footX, lift, far, toe = 0) {
  const top = 16, footY = 21 - lift;
  const cells = [];
  const n = footY - top;
  for (let j = 0; j < n; j++) {
    const x = Math.round(hipX + ((footX - hipX) * (j + 1)) / Math.max(1, n));
    cells.push(...box(x - 1, top + j, 3, 1, (i) => (far ? 'd' : i === 2 ? 'd' : 's')));
  }
  const bx = footX - 1 + Math.min(0, toe);
  cells.push(...box(bx, footY, 3 + Math.abs(toe), 2, (i, j) => (j === 1 ? 'B' : 'b')));
  part(g, cells);
}
const arm = (g, x, y, far) => part(g, [...box(x, y, 2, 3, far ? 'd' : 's'), ...box(x, y + 3, 2, 2, 'b')]);

function head(g, up) {
  const y = 4 - up;
  // 안테나: 줄기는 밝은 회색이라 어두운 바닥에서도 머리에 이어져 보인다
  part(g, box(CX - 1, y - 3, 2, 2, 'y'));
  part(g, round(box(CX - 6, y, 12, 9, shade), CX - 6, y, 12, 9));
  paint(g, box(CX - 1, y - 1, 2, 1, 's'));
  return y;
}
function torso(g, x, w, up) {
  const y = 13 - up;
  part(g, box(x, y, w, 4, shade));
  return y;
}

function draw(dir, pose) {
  const g = canvas();
  // 자세 5 = 착지(몸이 2px 내려앉고 두 발이 벌어진다)
  const up = pose === 2 || pose === 4 ? 1 : pose === 5 ? -2 : 0;

  if (dir === 'e') {
    // 옆: 뒤쪽 다리는 어둡게, 앞뒤로 크게 벌어진다
    const near = [2, 4, 2, -4, -2, 4][pose], far = [-3, -4, -2, 4, 2, -4][pose];
    const nearLift = pose === 4 ? 2 : 0, farLift = pose === 2 ? 2 : 0;
    leg(g, CX - 1, CX + far, farLift, true, 1);
    leg(g, CX + 1, CX + near, nearLift, false, 1);
    const ty = 13 - up;
    part(g, [...box(CX - 4, ty, 9, 4, shade), ...box(CX - 6, ty, 2, 3, 'd')]); // 몸통 + 등짐(한 덩어리)
    paint(g, box(CX + 3, ty + 1, 1, 2, 'y'));
    // 팔: 걸음 반대로 흔든다
    const hx = CX - 1 - Math.sign(near) * (pose === 1 || pose === 3 ? 2 : 0);
    paint(g, [...box(CX - 1, ty, 2, 2, 'd'), ...box(hx, ty + 2, 2, 1, 'd'), ...box(hx, ty + 3, 2, 1, 'b')]);
    const y = head(g, up);
    paint(g, box(CX, y + 2, 6, 5, 'k'));
    paint(g, box(CX + 1, y + 3, 5, 3, (i, j) => (i === 1 && j === 0 ? 'W' : j === 2 ? 'V' : 'v')));
    part(g, box(CX - 3, y + 3, 2, 3, 'd')); // 귀 원판
    return g;
  }

  // 정면·뒷면 계열: 한 발씩 크게 들고 팔은 반대로 흔든다
  const liftL = [0, 0, 3, 2, 0, 0][pose], liftR = [0, 2, 0, 0, 3, 0][pose];
  const spread = pose === 5 ? 2 : pose === 1 || pose === 3 ? 1 : 0;
  const swing = [0, 2, 0, -2, 0, 0][pose];
  const diag = dir === 'se' || dir === 'ne';
  const back = dir === 'n' || dir === 'ne';
  leg(g, CX - 3, CX - 3 - spread + (diag ? 1 : 0), liftL, false, diag ? 1 : -0);
  leg(g, CX + 2, CX + 2 + spread + (diag ? 1 : 0), liftR, diag, diag ? 1 : 0);
  const farArm = diag;
  arm(g, CX + (diag ? 4 : 5), 13 - up - swing, farArm);
  const tx = diag ? CX - 4 : CX - 4;
  const ty = torso(g, tx, 8, up);
  if (!back) paint(g, box(diag ? CX : CX - 2, ty + 1, diag ? 3 : 4, 2, (i) => (i >= 2 ? 'Y' : 'y')));
  arm(g, CX - (diag ? 6 : 7), 13 - up + swing, false);
  const y = head(g, up);

  if (dir === 's') {
    paint(g, box(CX - 5, y + 2, 10, 5, 'k'));
    paint(g, box(CX - 4, y + 3, 8, 3, (i, j) => (i === 1 && j === 0 ? 'W' : j === 2 ? 'V' : 'v')));
  } else if (dir === 'se') {
    paint(g, box(CX - 2, y + 2, 8, 5, 'k'));
    paint(g, box(CX - 1, y + 3, 7, 3, (i, j) => (i === 1 && j === 0 ? 'W' : j === 2 ? 'V' : 'v')));
    part(g, box(CX - 6, y + 3, 2, 3, 'd'));
  } else {
    // 뒷면: 큰 등짐(환풍 줄과 표시등)과 뒤통수 덮개
    const bx = dir === 'ne' ? CX - 6 : CX - 4;
    const px0 = CX - 4 + (dir === 'ne' ? -1 : 0);
    paint(g, box(px0, y + 2, 8, 6, (i, j, w) => (j === 0 || i === 0 ? 'd' : i === w - 1 || j === 5 ? 'W' : 's')));
    paint(g, box(px0 + 2, y + 4, 4, 1, 'd'));
    paint(g, box(px0 + 2, y + 6, 4, 1, 'd'));
    part(g, box(bx, ty - 1, 8, 5, (i, j) => (j === 0 ? 's' : 'd')));
    paint(g, [[bx + 2, ty + 1, 'v'], [bx + 3, ty + 1, 'v'], [bx + 5, ty + 1, 'y'], [bx + 2, ty + 3, 'k'], [bx + 3, ty + 3, 'k'], [bx + 4, ty + 3, 'k'], [bx + 5, ty + 3, 'k']]);
    if (dir === 'ne') {
      paint(g, box(CX + 3, y + 2, 3, 5, 'k'));
      paint(g, box(CX + 4, y + 3, 2, 3, 'v'));
    }
  }
  return g;
}

/* 몸 둘레의 밝은 테두리(청록 1px + 검정 1px). 버그가 빽빽해도 로봇이 먼저 보이게 몸 뒤에 깐다. */
function halo(rows) {
  const pad = 2, h = rows.length + pad * 2, w = rows[0].length + pad * 2;
  let g = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
    const c = rows[y - pad]?.[x - pad];
    return c && c !== '.' ? 'f' : '.';
  }));
  for (const ch of ['c', 'o']) {
    g = g.map((r, y) => r.map((v, x) => (v === '.' && [g[y - 1]?.[x], g[y + 1]?.[x], g[y][x - 1], g[y][x + 1]].some((n) => n && n !== '.') ? ch : v)));
  }
  return g.map((r) => r.map((v) => (v === 'f' ? '.' : v)).join(''));
}

export const DIRS = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']; // atan2(y, x) 45도 순서
export const FACE = {
  e: ['e', false], se: ['se', false], s: ['s', false], sw: ['se', true],
  w: ['e', true], nw: ['ne', true], n: ['n', false], ne: ['ne', false],
};

export function robotSprites() {
  const list = [];
  for (const dir of ['s', 'se', 'e', 'ne', 'n']) {
    for (let i = 0; i < 6; i++) {
      const rows = draw(dir, i).map((r) => r.join(''));
      list.push({ name: `bot-${dir}-${i}`, rows, key: KEY });
      list.push({ name: `bot-${dir}-${i}-halo`, rows: halo(rows), key: { c: PAL.visor, o: PAL.ink } });
      list.push({ name: `bot-${dir}-${i}-w`, rows, key: FLASH });
      list.push({ name: `bot-${dir}-${i}-r`, rows, key: HURT });
    }
  }
  list.push({
    name: 'bot-shadow',
    rows: ['..oooooooo..', 'oooooooooooo', '..oooooooo..'],
    key: { o: PAL.ink },
  });
  list.push({ name: 'shard', rows: ['rr..', 'orr.', '.orr', '..o.'], key: { r: PAL.red, o: PAL.orange } });
  return list;
}
