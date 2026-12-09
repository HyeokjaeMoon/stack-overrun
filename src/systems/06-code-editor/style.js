/* 상점·스택 화면의 CSS. 1920x1080 기준이고 게임 화면과 같은 배율로 줄이거나 늘린다.
 * 게임 화면의 한 픽셀 = 여기의 4px. 크기와 위치는 4의 배수, 글자는 48px(12px 글꼴의 4배) 하나만 쓴다.
 * 빗변은 계단 모양으로 오려 낸다. 종류 = 바탕색 + 모양, 등급 = 테두리 색(안쪽에 검은 선을 두어 바탕과 떼어 놓는다). */

/* 양옆을 계단으로 오려 내는 모양. 한 계단은 세로 약 8px, 가로는 4px 단위라 게임 픽셀 크기를 넘지 않는다.
 * left/right = (t: 위 0 → 아래 1) => 안으로 들어가는 정도(0~1) */
function stair(height, depth, left, right) {
  const n = Math.max(7, Math.round(height / 8)) | 1;
  const y = (i) => `${((i * 100) / n).toFixed(2)}%`;
  const px = (f, i) => Math.round((f((i + 0.5) / n) * depth) / 4) * 4;
  const pts = [];
  for (let i = 0; i < n; i++) { const v = px(right, i), x = v ? `calc(100% - ${v}px)` : '100%'; pts.push(`${x} ${y(i)}`, `${x} ${y(i + 1)}`); }
  for (let i = n - 1; i >= 0; i--) { const v = px(left, i); pts.push(`${v}px ${y(i + 1)}`, `${v}px ${y(i)}`); }
  return `polygon(${pts.join(', ')})`;
}
const POINT = (t) => Math.abs(2 * t - 1);               // 바깥으로 뾰족
const NOTCH = (t) => 1 - Math.abs(2 * t - 1);           // 안으로 파임
const ROUND = (t) => 1 - Math.sqrt(1 - (2 * t - 1) ** 2); // 반원
const FLAT = () => 0;
/* 시작 = 알약(양끝 반원), 동작 = 네모, 바꾸기 = 화살(꼬리 파임), 조건 = 육각 */
const shapes = (sel, h, d) => `
#ui ${sel}.c-start { --shape: ${stair(h, Math.min(h / 2, d * 1.5), ROUND, ROUND)}; }
#ui ${sel}.c-action { --shape: ${stair(h, 0, FLAT, FLAT)}; }
#ui ${sel}.c-mod { --shape: ${stair(h, d, NOTCH, POINT)}; }
#ui ${sel}.c-cond { --shape: ${stair(h, d, POINT, POINT)}; }
#ui ${sel}.c-none { --shape: ${stair(h, 0, FLAT, FLAT)}; }`;

export const CSS = `
#ui { position: fixed; left: 0; top: 0; width: 1920px; height: 1080px; transform-origin: 0 0; pointer-events: none; will-change: transform;
  color: #f4f6f8; font: 400 48px/48px MonaS12, "Malgun Gothic", system-ui, sans-serif; user-select: none; word-break: keep-all; }
#ui * { box-sizing: border-box; }
#ui .modal { position: absolute; inset: 0; pointer-events: auto; background: #0b0d12 linear-gradient(#161b26 0 0) 0 0 / 4px 4px; background-image: linear-gradient(90deg, transparent 28px, #151a25 28px), linear-gradient(transparent 28px, #151a25 28px); background-size: 32px 32px; }
#ui .px { display: inline-block; white-space: nowrap; }
#ui .title { position: absolute; left: 24px; top: 24px; font-weight: 700; white-space: nowrap; }
#ui .wallet { position: absolute; right: 24px; top: 16px; background: #1a1d24; border: 4px solid #f2c23a; padding: 4px 16px; display: flex; gap: 24px; white-space: nowrap; }

#ui .c-start { --cat: #1c6b38; }
#ui .c-action { --cat: #8a2733; }
#ui .c-mod { --cat: #0d4a55; }
#ui .c-cond { --cat: #6d5a0e; }
#ui .c-none { --cat: #262b36; }
${shapes('.chip', 60, 24)}
${shapes('.lg', 72, 28)}
${shapes('.m', 60, 24)}
${shapes('.offer', 148, 48)}
${shapes('.catcard', 308, 64)}
#ui .r-N { --rar: #aeb6c2; }
#ui .r-R { --rar: #3d8bff; }
#ui .r-E { --rar: #d05cff; }
#ui .r-L { --rar: #ff9a1e; }
#ui .r-none { --rar: #454c5c; }
#ui .blk { position: relative; padding: 8px; background: var(--rar); clip-path: var(--shape); cursor: pointer; }
#ui .blk > .in { background: var(--cat); clip-path: var(--shape); height: 100%; box-shadow: inset 0 4px 0 rgba(255, 255, 255, .22), inset 0 -4px 0 rgba(0, 0, 0, .35); }

/* 스택·보관함의 블록 */
#ui .chip { width: 456px; height: 60px; padding: 4px 8px; flex: none; }
#ui .chip > .in { display: flex; align-items: center; gap: 8px; padding: 0 20px 0 32px; }
#ui .chip .nm { flex: 1; white-space: nowrap; overflow: hidden; line-height: 52px; }
#ui .chip .ico { color: #ff9a9a; }
#ui .chip .band { width: 28px; height: 28px; border: 4px solid #0d0f14; flex: none; }
#ui .chip .mem { background: #0d0f14; color: #48e0ff; width: 36px; height: 48px; line-height: 48px; text-align: center; flex: none; }
#ui .chip.unused > .in { filter: brightness(.6) saturate(.7); }
#ui .chip.unused .nm { color: #8d97a8; }
#ui .chip.link { margin-left: 32px; width: 424px; }

#ui .col { position: absolute; top: 596px; width: 456px; }
#ui .col h3 { margin: 0; font: 700 48px/48px MonaS12, system-ui; display: flex; justify-content: space-between; white-space: nowrap; }
#ui .col h3 small { font: 400 48px/48px MonaS12, system-ui; color: #48e0ff; }
#ui .col.locked h3, #ui .col.locked .membar { opacity: .3; }
#ui .col.locked .empty { background: #12151d; color: #6a7486; }
#ui .membar { display: flex; gap: 4px; height: 16px; margin: 4px 0; }
#ui .membar i { flex: 1; background: #343b49; }
#ui .membar i.on { background: #48e0ff; }
#ui .slot { height: 64px; display: flex; align-items: center; }
#ui .empty { width: 456px; height: 60px; background: #202634; box-shadow: inset 0 4px 0 #11141c; display: flex; align-items: center; justify-content: center; color: #8d97a8; white-space: nowrap; }
#ui .store .empty { background: #2a3142; }
#ui .slot.can, #ui .slot.picked, #ui .slot.over { position: relative; z-index: 3; }
#ui .slot.can { box-shadow: 0 0 0 4px #5cff7a; }
#ui .slot.can > .empty { color: #5cff7a; background: #123a20; cursor: pointer; }
#ui .slot.picked { box-shadow: 0 0 0 4px #fff2b0; }
#ui .slot.over { box-shadow: 0 0 0 4px #fff; }
#ui .store { background: #1a1f2a; box-shadow: 0 0 0 8px #1a1f2a; }
#ui .sell { height: 60px; background: #3a1418; color: #ff9a9a; display: flex; align-items: center; justify-content: center; cursor: pointer; white-space: nowrap; margin-top: 4px; }
#ui .sell.over { background: #7a2430; }

/* 상점 위쪽 */
#ui .cats { position: absolute; left: 0; right: 0; top: 100px; display: flex; gap: 64px; justify-content: center; }
#ui .catcard { width: 872px; height: 308px; }
#ui .catcard > .in { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 32px; text-align: center; padding: 0 96px; }
#ui .catcard .nm { font-weight: 700; }
#ui .offers { position: absolute; left: 24px; top: 92px; width: 1872px; display: flex; flex-direction: column; gap: 8px; }
#ui .offer { width: 1872px; min-height: 148px; display: flex; }
#ui .offer > .in { flex: 1; height: auto; padding: 8px 80px; display: flex; flex-direction: column; justify-content: center; gap: 16px; }
#ui .offer .head { display: flex; gap: 32px; align-items: center; white-space: nowrap; }
#ui .offer .head .nm { font-weight: 700; }
#ui .offer .head .price { margin-left: auto; background: #0d0f14; padding: 4px 24px; }
#ui .offer .attack { display: flex; align-items: center; gap: 12px; }
#ui .offer .attack i { width: 40px; height: 40px; border: 4px solid #fff; }
#ui .offer .limit { color: #ffd24a; }
#ui .offer .idle { color: #ffd24a; }
#ui .offer.poor > .in { filter: grayscale(1) brightness(.6); }
#ui .offer.poor { cursor: not-allowed; }
#ui .legend { position: absolute; left: 24px; right: 24px; display: flex; gap: 16px; align-items: center; justify-content: center; white-space: nowrap; }
#ui .legend > span { color: #9aa3b0; }
#ui .blk.lg { height: 72px; cursor: default; }
#ui .blk.lg > .in { display: flex; align-items: center; justify-content: center; padding: 0 32px; }
#ui .btns { position: absolute; right: 520px; top: 16px; display: flex; gap: 24px; z-index: 2; }
#ui .btn { background: #454c5c; border: 0; border-bottom: 8px solid #20242e; color: #fff; font: 400 48px/48px MonaS12, system-ui; padding: 4px 24px; cursor: pointer; pointer-events: auto; white-space: nowrap; }
#ui .btn:disabled { color: #8d97a8; background: #262b36; cursor: not-allowed; }
#ui .btn.go { background: #1d7a3c; border-bottom-color: #0f3f20; font-weight: 700; }
#ui .msg { position: absolute; left: 24px; right: 24px; top: 548px; color: #ff9a9a; white-space: nowrap; z-index: 2; text-align: center; }
#ui .detail { position: absolute; left: 24px; top: 108px; width: 1872px; height: 260px; }
#ui .detail .head { display: flex; gap: 32px; align-items: center; margin-bottom: 24px; }
#ui .detail p { margin: 0 0 16px; }
#ui .guide { position: absolute; left: 24px; right: 24px; top: 324px; display: flex; justify-content: center; gap: 48px; color: #c8d2dc; white-space: nowrap; }
#ui .guide i { display: inline-block; width: 32px; height: 32px; background: #ffe14a; border: 4px solid #0d0f14; margin-right: 12px; }
#ui .guide b { font-weight: 400; background: #0d0f14; color: #48e0ff; padding: 0 12px; margin-right: 12px; }
#ui .ghost { position: absolute; pointer-events: none; z-index: 10; }

/* 플레이 중 화면 */
#ui .mini { position: absolute; left: 16px; top: 16px; display: flex; gap: 8px; align-items: flex-start; }
#ui .mini .ln { display: flex; flex-direction: column; gap: 4px; }
#ui .mini .m { width: 424px; height: 60px; padding: 4px 8px; }
#ui .mini .m > .in { display: flex; align-items: center; padding-left: 36px; gap: 12px; white-space: nowrap; overflow: hidden; }
#ui .mini .band { width: 28px; height: 28px; border: 4px solid #0d0f14; }
#ui .mini .m.unused > .in { filter: brightness(.55) saturate(.6); }
#ui .mini .ico { color: #ff9a9a; }
#ui .mini .kept { background: #0d0f14; color: #fff2b0; padding: 4px 16px; white-space: nowrap; }
#ui.open .mini, #ui.open .hint, #ui.open .stat { display: none; }
#ui .stat { position: absolute; right: 16px; top: 16px; width: 360px; background: #0d0f14; padding: 8px 16px; }
#ui .stat .bits { text-align: right; color: #f2c23a; }
#ui .stat .lv { display: flex; align-items: center; gap: 16px; white-space: nowrap; }
#ui .stat .lv i { flex: 1; height: 16px; background: #343b49; }
#ui .stat .lv b { display: block; height: 100%; background: #5cff7a; }
#ui .hint { position: absolute; left: 16px; bottom: 16px; background: #0d0f14; padding: 4px 16px; white-space: nowrap; }
#ui .dead { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 32px; background: rgba(7, 9, 13, .9); pointer-events: auto; }
`;
