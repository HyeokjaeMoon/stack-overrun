/* 상점·스택 화면의 CSS. 1920x1080 기준이고 게임 화면과 같은 배율로 줄이거나 늘린다.
 * 게임 화면의 한 픽셀 = 여기의 4px. 크기와 위치는 4의 배수, 글자는 48px(제목)과 36px(본문) 두 가지다(12px 글꼴의 4배·3배).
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
#ui { position: fixed; left: 0; top: 0; width: 3840px; height: 2160px; transform-origin: 0 0; pointer-events: none; will-change: transform;
  color: #f4f6f8; font: 400 30px/40px MonaS12, "Malgun Gothic", system-ui, sans-serif; user-select: none; word-break: keep-all; }
#ui * { box-sizing: border-box; }
#ui .icon { display: inline-block; flex: none; line-height: 0; }
#ui .px { display: inline-block; white-space: nowrap; }
#ui .modal { position: absolute; inset: 0; pointer-events: auto; background-color: #07090d; background-image: linear-gradient(90deg, transparent 92px, #0c1812 92px), linear-gradient(transparent 92px, #0c1812 92px); background-size: 96px 96px; }
@keyframes uiFade { from { opacity: 0; } to { opacity: 1; } }
@keyframes uiRise { from { opacity: 0; transform: translateY(120px); } to { opacity: 1; transform: none; } }
#ui .modal.enter { animation: uiFade .3s steps(5) both; }
#ui .modal.enter .card, #ui .modal.swap .card { animation: uiRise .4s steps(6) both; }
#ui .modal .card:nth-child(2) { animation-delay: .08s; }
#ui .modal .card:nth-child(3) { animation-delay: .16s; }
#ui .stage { position: absolute; left: 960px; top: 540px; width: 1920px; height: 1080px; transform: scale(1.5); }
#ui .stage .title { left: 88px; }
#ui .stage .wallet { right: 88px; }
#ui .stage .status { left: 88px; right: 88px; }
#ui .warnText { color: #ffd24a; }
#ui .badText { color: #ff9a9a; }

/* 금테 판: 제목, 지갑 */
#ui .title, #ui .wallet { position: absolute; top: 16px; height: 80px; background: #1a1d24; border: 4px solid #f2c23a; box-shadow: 0 0 0 4px #0d0f14, inset 0 0 0 4px #9a6a14; white-space: nowrap; display: flex; align-items: center; }
#ui .title { left: 32px; padding: 0 40px; font: 700 45px/50px MonaS12, system-ui; color: #fff2b0; }
#ui .title::before, #ui .title::after { content: ''; position: absolute; top: 30px; width: 12px; height: 12px; background: #f2c23a; }
#ui .title::before { left: 16px; }
#ui .title::after { right: 16px; }
#ui .wallet { right: 32px; padding: 0 24px; gap: 16px; font-size: 45px; line-height: 50px; }
#ui .subtitle { position: absolute; left: 0; right: 0; top: 112px; width: max-content; margin: 0 auto; padding: 0 24px; background: #07090d; text-align: center; color: #c8d2dc; }

#ui .c-start { --cat: #1c6b38; --lite: #5cff7a; }
#ui .c-action { --cat: #8a2733; --lite: #ff9a9a; }
#ui .c-mod { --cat: #0d4a55; --lite: #48e0ff; }
#ui .c-cond { --cat: #6d5a0e; --lite: #ffe14a; }
#ui .c-stat { --cat: #3a4062; --lite: #d8dcff; }
${shapes('.body', 112, 28)}
#ui .r-N { --rar: #aeb6c2; }
#ui .r-R { --rar: #3d8bff; }
#ui .r-E { --rar: #d05cff; }
#ui .r-L { --rar: #ff9a1e; }

/* ───── 상점 ───── */
#ui .cards { position: absolute; left: 0; right: 0; top: 176px; display: flex; justify-content: center; }
#ui .cards.two { gap: 128px; }
#ui .cards.three { gap: 56px; }
#ui .card { position: relative; height: 624px; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 0 24px 24px; text-align: center;
  background: #161b26; border: 8px solid var(--rar, var(--cat)); box-shadow: 0 0 0 4px #0d0f14, 0 16px 0 4px rgba(0, 0, 0, .5), inset 0 0 0 4px #0d0f14; cursor: pointer; }
#ui .card:hover { background: #222a3a; box-shadow: 0 0 0 4px #fff2b0, 0 16px 0 4px rgba(0, 0, 0, .5), inset 0 0 0 4px #0d0f14; }
#ui .catcard { width: 640px; }
#ui .offer { width: 544px; gap: 8px; }
#ui .card .ribbon { align-self: stretch; max-width: none !important; margin: 0 -24px; background: var(--cat); color: #fff; padding: 8px; font-weight: 700; box-shadow: inset 0 4px 0 rgba(255,255,255,.25), inset 0 -8px 0 rgba(0,0,0,.35); white-space: nowrap; }
#ui .card .portrait { display: flex; align-items: center; justify-content: center; color: var(--lite); background: #0d0f14; border: 4px solid var(--cat); box-shadow: 0 0 0 4px #0d0f14; margin-top: 8px; }
#ui .catcard .portrait { width: 192px; height: 192px; }
#ui .offer .portrait { width: 128px; height: 128px; }
#ui .card .big { font: 700 45px/50px MonaS12, system-ui; }
#ui .card .meta { display: flex; gap: 24px; justify-content: center; color: #48e0ff; }
#ui .card .attack { display: flex; align-items: center; gap: 8px; color: #f4f6f8; }
#ui .card .desc { color: #dde5ee; text-wrap: balance; }
#ui .card > div { flex: none; max-width: 100%; }
#ui .card .cost { margin-top: auto; background: #0d0f14; padding: 4px 32px; font-size: 45px; line-height: 60px; }
#ui .swatch { display: inline-block; width: 24px; height: 24px; border: 4px solid #0d0f14; flex: none; }
#ui .badge { align-self: stretch; padding: 6px 8px; white-space: nowrap; border: 4px solid; }
#ui .badge.ok { color: #5cff7a; background: #0f2c1a; border-color: #1f9a48; }
#ui .badge.warn { color: #ff9a2e; background: #3a2208; border-color: #c0701a; }
#ui .badge.no { color: #ff9a9a; background: #3a1418; border-color: #a02030; }
#ui .offer.poor .desc, #ui .offer.poor .meta { filter: brightness(.7); }
#ui .offer.poor .portrait { filter: saturate(.6) brightness(.8); }
#ui .offer.poor { cursor: not-allowed; }
#ui .status { position: absolute; left: 160px; right: 160px; top: 832px; min-height: 132px; background: #11151e; border: 4px solid #2b303a; padding: 8px 24px; }
#ui .status .statusHead { display: flex; justify-content: space-between; color: #fff2b0; }
#ui .status .rows { display: flex; flex-wrap: wrap; gap: 8px 64px; }
#ui .status .row { display: flex; align-items: center; gap: 8px; color: #c8d2dc; white-space: nowrap; line-height: 36px; }
#ui .status .row .no { color: #fff2b0; margin-right: 8px; }
#ui .status .row .m { height: 44px; display: flex; align-items: center; gap: 8px; padding: 0 16px; background: var(--cat); color: #fff; border: 4px solid var(--rar); }
#ui .status .row .bar { display: flex; gap: 2px; width: 168px; height: 16px; margin-left: 8px; }
#ui .status .row .bar i { flex: 1; background: #343b49; }
#ui .status .row .bar i.on { background: #48e0ff; }
#ui .status .row .memno { color: #48e0ff; }
#ui .status .slots { display: flex; align-items: center; gap: 8px; color: #48e0ff; }
#ui .status .slots i { width: 36px; height: 28px; background: #151a25; border: 4px dashed #4a5264; }
#ui .status .slots i.on { background: var(--cat); border: 4px solid #aeb6c2; }
#ui .status .m.c-start { border-radius: 24px; }
#ui .status .row .m.c-mod { padding: 0 24px; clip-path: polygon(0 0, calc(100% - 16px) 0, 100% 50%, calc(100% - 16px) 100%, 0 100%, 16px 50%); }
#ui .status .row .m.c-cond { padding: 0 24px; clip-path: polygon(16px 0, calc(100% - 16px) 0, 100% 50%, calc(100% - 16px) 100%, 16px 100%, 0 50%); }
#ui .status .row.stats { grid-column: 1 / -1; color: #48e0ff; }

#ui .btns { position: absolute; display: flex; gap: 32px; z-index: 5; }
#ui .btns.bottom { left: 0; right: 0; top: 1016px; justify-content: center; }
#ui .btns.top { right: 520px; top: 24px; }
#ui .btns.top .btn { min-width: 320px; text-align: center; }
#ui .btn { background: #12261c; border: 4px solid #62e08a; border-bottom-width: 8px; box-shadow: 0 0 0 4px #0d0f14; color: #fff; font: 400 30px/40px MonaS12, system-ui; padding: 8px 40px; cursor: pointer; pointer-events: auto; white-space: nowrap; }
#ui .btn:disabled { color: #8d97a8; background: #262b36; cursor: not-allowed; }
#ui .btn.go { background: #3a2e0c; border-color: #e8c04a; color: #fff2b0; font-weight: 700; }

/* ───── 조립판 ───── */
#ui .howto { position: absolute; left: 40px; right: 40px; top: 92px; display: flex; gap: 96px; white-space: nowrap; color: #c8d2dc; }
#ui .howto b { display: inline-block; width: 44px; text-align: center; margin-right: 12px; background: #48e0ff; color: #0d0f14; }
#ui .viewport { position: absolute; left: 40px; right: 40px; top: 156px; bottom: 332px; overflow: hidden; background: #08100c; cursor: grab;
  box-shadow: 0 0 0 4px #0d0f14, 0 0 0 12px #9a6a14, 0 0 0 16px #f2c23a, 0 0 0 20px #0d0f14; }
#ui .viewport.panning { cursor: grabbing; }
#ui .board { position: absolute; left: 0; top: 0; width: 4400px; height: 2400px; transform-origin: 0 0; background-color: #0c1812; background-size: 4096px 4096px; image-rendering: pixelated; }
#ui .hero { position: absolute; width: 232px; height: 112px; display: flex; align-items: center; gap: 16px; padding: 0 16px; background: #1a1d24; border: 4px solid #48e0ff; box-shadow: 0 0 0 4px #0d0f14; color: #48e0ff; pointer-events: none; }
#ui .hero b { color: #f4f6f8; }
#ui .wire.ghostwire { stroke: #2f6a3f; stroke-dasharray: 16 8; }
#ui .board > svg { position: absolute; left: 0; top: 0; pointer-events: none; overflow: visible; }
#ui .board > svg { shape-rendering: crispEdges; }
#ui .wireBack { fill: none; stroke: #0d0f14; stroke-width: 16; }
#ui .wire { fill: none; stroke: #f2c23a; stroke-width: 8; }
#ui .wire.dead { stroke: #5a6270; stroke-dasharray: 16 8; }
#ui .wire.live { stroke: #5cff7a; stroke-dasharray: 16 8; }
#ui .node { position: absolute; width: 232px; height: 112px; cursor: grab; }
#ui .stored { position: static; }
#ui .blk { position: relative; padding: 4px; background: var(--rar); clip-path: var(--shape); }
#ui .body { width: 232px; height: 112px; }
#ui .body > .in { height: 100%; background: var(--cat); clip-path: var(--shape); display: flex; flex-direction: column; box-shadow: inset 0 4px 0 rgba(255,255,255,.22), inset 0 -4px 0 rgba(0,0,0,.35); }
#ui .body .head { height: 48px; display: flex; align-items: center; gap: 8px; padding: 0 24px; background: rgba(0,0,0,.4); color: var(--lite); white-space: nowrap; }
#ui .body .head .cat { flex: 1; overflow: hidden; line-height: 55px; }
#ui .body .mem { background: #0d0f14; color: #48e0ff; min-width: 28px; text-align: center; line-height: 45px; }
#ui .body .nm.long { font-size: 35px; }
#ui .body .nm { flex: 1; display: flex; align-items: center; justify-content: center; font-weight: 700; white-space: nowrap; overflow: hidden; }
/* 영어·일본어는 이름이 길다: 작게, 두 줄까지 */
html:not([lang=ko]) #ui .body .head { padding: 0 12px; gap: 4px; }
html:not([lang=ko]) #ui .body .head .cat { font-size: 24px; }
html:not([lang=ko]) #ui .body .nm, html:not([lang=ko]) #ui .body .nm.long { font-size: 24px; white-space: normal; line-height: 28px; text-align: center; padding: 0 8px; }
#ui .body.off > .in { filter: brightness(.55) saturate(.6); }
#ui .body.off .mem { display: none; } /* '✕ 안 붙음' 글이 다 보이게 */
#ui .membar { position: absolute; left: 4px; right: 4px; top: 116px; height: 12px; display: flex; gap: 2px; pointer-events: none; }
#ui .membar i { flex: 1; background: #343b49; }
#ui .membar i.on { background: #48e0ff; }
#ui .memtxt { position: absolute; left: 4px; top: 132px; color: #48e0ff; white-space: nowrap; pointer-events: none; }
#ui .msg.nextHint { color: #fff2b0; border: 4px solid #e8c04a; font-size: 33px; line-height: 45px; padding: 8px 24px; white-space: nowrap; z-index: 7; bottom: auto; right: auto; width: max-content; }
#ui .port { position: absolute; top: 42px; width: 28px; height: 28px; background: #f2c23a; border: 4px solid #0d0f14; box-shadow: inset 0 0 0 4px #9a6a14; z-index: 2; }
#ui .port.in { left: -8px; top: 46px; width: 20px; height: 20px; box-shadow: none; }
#ui .port.out { right: -14px; cursor: crosshair; }
#ui .port.out::after { content: ''; position: absolute; inset: -16px; }
#ui .port.out:hover { background: #5cff7a; }
#ui .node.can { filter: drop-shadow(0 0 0 #5cff7a) drop-shadow(6px 0 0 #5cff7a) drop-shadow(-6px 0 0 #5cff7a) drop-shadow(0 6px 0 #5cff7a) drop-shadow(0 -6px 0 #5cff7a); cursor: pointer; z-index: 3; }
#ui .node.picked { filter: drop-shadow(6px 0 0 #fff2b0) drop-shadow(-6px 0 0 #fff2b0) drop-shadow(0 6px 0 #fff2b0) drop-shadow(0 -6px 0 #fff2b0); z-index: 3; }
#ui .node.over { filter: drop-shadow(6px 0 0 #fff) drop-shadow(-6px 0 0 #fff) drop-shadow(0 6px 0 #fff) drop-shadow(0 -6px 0 #fff); }
#ui .palette { position: absolute; right: 48px; top: 168px; width: 800px; height: 1400px; background: rgba(8, 11, 16, .96); border: 4px solid #f2c23a; z-index: 6; display: flex; flex-direction: column; pointer-events: auto; }
#ui .palTitle { padding: 8px 24px; font: 700 42px/56px MonaS12, system-ui; color: #fff2b0; }
#ui .palTitle small { display: block; font: 400 27px/36px MonaS12, system-ui; color: #9aa3b0; }
#ui .palTabs { display: flex; gap: 8px; padding: 0 16px 8px; }
#ui .palTab { flex: 1; text-align: center; padding: 4px 0; background: var(--cat); color: #fff; cursor: pointer; opacity: .55; border: 4px solid #0d0f14; }
#ui .palTab.on { opacity: 1; border-color: var(--lite); }
#ui .palList { flex: 1; overflow-y: auto; padding: 0 16px 16px; pointer-events: auto; }
#ui .palEmpty { padding: 48px 24px; text-align: center; color: #c8d2dc; font-size: 33px; line-height: 48px; }
#ui .palEmpty small { display: block; color: #9aa3b0; font-size: 27px; line-height: 36px; }
#ui .palRow { padding: 6px 16px; margin-bottom: 8px; background: #161b26; border-left: 12px solid var(--cat); cursor: pointer; line-height: 40px; }
#ui .palRow:hover { background: #222a3a; }
#ui .palRow b { color: var(--lite); margin-right: 16px; font-size: 33px; }
#ui .palRow i { font-style: normal; color: #48e0ff; margin-right: 16px; font-size: 27px; }
#ui .palRow span { display: block; color: #c8d2dc; font-size: 27px; line-height: 36px; }
#ui .wirehit { fill: none; stroke: transparent; stroke-width: 44px; pointer-events: stroke; cursor: pointer; }
#ui .wirehit:hover { stroke: rgba(255, 154, 154, .25); }
#ui .cut:not(.show):not(.can):not(.over):not(:hover) { opacity: 0; pointer-events: none; }
#ui .cut { position: absolute; width: 56px; height: 56px; display: flex; align-items: center; justify-content: center; background: #1a1d24; border: 4px solid #f2c23a; color: #ff9a9a; cursor: pointer; z-index: 4; line-height: 48px; font-size: 33px; }
#ui .cut:hover { opacity: 1; }
#ui .cut.can { opacity: 1; background: #1d7a3c; border-color: #5cff7a; color: #fff; font-size: 45px; font-weight: 700; }
#ui .cut.over { opacity: 1; background: #fff; color: #0d0f14; }
#ui .slotGhost { position: absolute; width: 232px; height: 112px; border: 4px dashed #3f8a54; color: #5aa06c; display: flex; align-items: center; justify-content: center; gap: 12px; pointer-events: none; white-space: nowrap; }
#ui .boardHint { position: absolute; right: 16px; bottom: 8px; z-index: 6; color: #9db8a8; background: #0c1812; white-space: nowrap; pointer-events: none; }
#ui .msg { position: absolute; left: 16px; bottom: 8px; max-width: 2400px; z-index: 5; background: #0d0f14; color: #ff9a9a; padding: 4px 16px; white-space: nowrap; pointer-events: none; }
#ui .msg.hintMsg { color: #5cff7a; }
#ui .viewport:has(.nextHint) .msg.hintMsg { display: none; }
#ui .msg.shopMsg { left: 0; right: 0; margin: 0 auto; width: max-content; bottom: auto; top: 972px; background: none; padding: 0; }
#ui .tray { position: absolute; left: 40px; bottom: 188px; width: 1840px; height: 120px; }
#ui .trayName { position: absolute; left: 0; top: 0; width: 208px; height: 112px; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #1a1d24; border: 4px solid #f2c23a; color: #fff2b0; }
#ui .cell { position: absolute; width: 232px; height: 112px; }
#ui .cell .empty { width: 232px; height: 112px; display: flex; align-items: center; justify-content: center; background: #151a25; border: 4px dashed #343b49; color: #6a7486; }
#ui .sell { position: absolute; left: 1612px; top: 0; width: 228px; height: 112px; display: flex; align-items: center; justify-content: center; text-align: center; padding: 0 8px; background: #3a1418; border: 4px solid #a02030; color: #ff9a9a; cursor: pointer; }
#ui .sell.over { background: #7a2430; color: #fff; }
#ui .detail { position: absolute; left: 40px; right: 40px; bottom: 16px; height: 148px; background: #11151e; border: 4px solid #2b303a; padding: 4px 24px; overflow: hidden; }
#ui .detail .line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 42px; }
#ui .detail .head { display: flex; align-items: center; gap: 16px; color: #fff2b0; }
#ui .detail .head .meta { color: #48e0ff; }
#ui .detail .how { color: #9aa3b0; }
#ui .guide { position: absolute; right: 64px; top: 168px; width: 1500px; padding: 20px 32px; background: #0d0f14; border: 4px solid #f2c23a; z-index: 20; line-height: 52px; }
#ui .guide b { color: #fff2b0; } #ui .guide .how { color: #9aa3b0; }
#ui .detail .line.combo { font-size: 24px; line-height: 28px; }
#ui .demo { position: absolute; z-index: 30; width: 1072px; padding: 16px; background: #0d0f14; border: 4px solid #f2c23a; box-shadow: 0 0 0 4px #0d0f14, 0 16px 0 4px rgba(0, 0, 0, .5); pointer-events: none; }
#ui .demo canvas { display: block; width: 1024px; height: 640px; image-rendering: pixelated; border: 4px solid #2b303a; margin: 8px 0; }
#ui .demoTitle { font: 700 45px/50px MonaS12, system-ui; color: #fff2b0; }
#ui .demoCap { color: #c8d2dc; white-space: normal; }
#ui .ghost { position: absolute; pointer-events: none; z-index: 10; opacity: .9; }

/* ───── 플레이 중 ───── */
#ui .mini { position: absolute; left: 16px; top: 16px; display: flex; gap: 12px; align-items: flex-start; }
#ui .mini .ln { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
#ui .mini .m { height: 52px; display: flex; align-items: center; gap: 8px; padding: 0 16px; background: var(--cat); color: #fff; border: 4px solid var(--rar); box-shadow: 0 0 0 4px #0d0f14; white-space: nowrap; }
/* 이름표의 종류 모양: 시작 = 알약, 동작 = 네모, 바꾸기 = 화살, 조건 = 육각(바탕색은 조립판과 같다) */
#ui .mini .m.c-start { border-radius: 28px; }
#ui .mini .m.c-mod { padding: 0 28px; clip-path: polygon(0 0, calc(100% - 20px) 0, 100% 50%, calc(100% - 20px) 100%, 0 100%, 20px 50%); }
#ui .mini .m.c-cond { padding: 0 28px; clip-path: polygon(20px 0, calc(100% - 20px) 0, 100% 50%, calc(100% - 20px) 100%, 20px 100%, 0 50%); }
#ui .mini .m.off { filter: brightness(.55) saturate(.6); }
#ui .mini .kept { background: #0d0f14; color: #fff2b0; padding: 4px 16px; white-space: nowrap; }
#ui.open .mini, #ui.open .hint, #ui.open .stat { display: none; }
#ui .stat { position: absolute; right: 16px; top: 16px; width: 320px; background: #0d0f14; border: 4px solid #f2c23a; box-shadow: inset 0 0 0 4px #9a6a14, 0 0 0 4px #0d0f14; padding: 8px 20px; }
#ui .stat .bits { display: flex; justify-content: space-between; align-items: center; color: #f2c23a; }
#ui .stat .lv { display: flex; align-items: center; gap: 16px; white-space: nowrap; }
#ui .stat .lv i { flex: 1; height: 16px; background: #343b49; }
#ui .stat .lv b { display: block; height: 100%; background: #5cff7a; }
#ui .hint { position: absolute; left: 16px; bottom: 16px; background: #0d0f14; border: 4px solid #2b303a; padding: 4px 16px; white-space: nowrap; }
#ui .newbug { position: absolute; left: 24px; bottom: 24px; width: max-content; display: flex; flex-direction: column; align-items: center; background: #0d0f14; border: 4px solid #ff5a30; padding: 8px 40px; pointer-events: none; white-space: nowrap; animation: newbug 5s steps(50) forwards; }
#ui .newbug small { color: #ff8a5c; font-size: 48px; line-height: 60px; }
#ui .newbug span { font-size: 48px; line-height: 60px; }
#ui .newbug b { color: #fff2b0; font-size: 48px; line-height: 60px; font-weight: 400; }
#ui.open .newbug { display: none; }
@keyframes newbug { 0% { opacity: 0; } 6% { opacity: 1; } 88% { opacity: 1; } 100% { opacity: 0; } }
#ui .dead { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 32px; background: rgba(7, 9, 13, .9); pointer-events: auto; font-size: 45px; line-height: 60px; }
`;
