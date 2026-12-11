/* 10번 시스템(흐름 화면)의 CSS. 3840x2160 기준이고 창 크기에 맞춰 통째로 줄이거나 늘린다.
 * 맨 끝의 #ui .stat 은 플레이 중 상태 상자(점수, 콤보, 체력)를 덧칠한다. */
export const CSS = `
#flow { position: fixed; left: 0; top: 0; width: 3840px; height: 2160px; transform-origin: 0 0; pointer-events: none; will-change: transform;
  color: #f4f6f8; font: 400 36px/48px MonaS12, "Malgun Gothic", system-ui, sans-serif; user-select: none; word-break: keep-all; z-index: 5; }
#flow .scr { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; pointer-events: auto; }
#flow .scr.on { display: flex; }
#flow .menu { background: rgba(5, 12, 9, .92); }
#flow .boot { position: absolute; inset: 0; box-sizing: border-box; background: #000; justify-content: flex-start; align-items: flex-start; padding: 360px 480px; color: #62e08a; font-size: 84px; line-height: 132px; white-space: pre; display: none; }
#flow .boot.on { display: block; }
#flow .boot .cur { display: inline-block; width: 48px; height: 84px; background: #62e08a; vertical-align: -8px; }
#flow .boot .cur.off { opacity: 0; }
#flow .panel { zoom: 1.5; width: 1200px; border: 4px solid #e8c04a; background: #0b1410; box-shadow: 0 0 0 4px #000; padding: 48px 64px; display: flex; flex-direction: column; gap: 24px; align-items: center; }
#flow .panel.wide { width: 2400px; height: 1960px; box-sizing: border-box; zoom: 1; padding: 24px 40px; gap: 12px; justify-content: flex-start; }
#flow h1 { margin: 0; font: 700 96px/108px MonaS12, sans-serif; color: #62e08a; letter-spacing: 6px; text-shadow: 6px 6px 0 #000; }
#flow h2 { margin: 0; font: 700 60px/72px MonaS12, sans-serif; color: #e8c04a; }
#flow .sub { color: #dde5ee; font-size: 42px; }
#flow .btn.on { background: #62e08a; color: #05100b; }
#flow .btn { min-width: 720px; padding: 12px 36px; text-align: center; border: 4px solid #62e08a; background: #12261c; color: #f4f6f8; cursor: pointer; font: 700 48px/60px MonaS12, sans-serif; }
#flow .btn:active { transform: translate(4px, 4px); background: #2a5a3a; }
#flow .btn:hover { background: #1c3a2a; border-color: #e8c04a; }
#flow .btn.off { border-color: #4a5260; color: #6e7684; cursor: default; background: #12161c; }
#flow .btn small { display: block; font: 400 36px/45px MonaS12, sans-serif; color: #b4c0cc; }
#flow .btn.small { min-width: 120px; font-size: 66px; } #flow .btn.wide2 { min-width: 600px; cursor: default; letter-spacing: 2px; font-size: 42px; }
#flow .row.toggles { flex-wrap: nowrap; } #flow .row.toggles .btn { min-width: 0; padding: 12px 20px; font-size: 36px; white-space: nowrap; }
#flow [data-set="none"] { border-color: transparent; background: none; box-shadow: none; cursor: default; }
#flow [data-lang] { min-width: 0; flex: 1; white-space: nowrap; }
#flow .row:has([data-lang]) { width: 100%; flex-wrap: nowrap; }
#flow .row { display: flex; gap: 24px; align-items: center; justify-content: center; flex-wrap: wrap; }
#flow .stat { display: grid; grid-template-columns: auto auto; gap: 6px 48px; font-size: 42px; line-height: 54px; }
#flow .stat b { color: #e8c04a; text-align: right; }
#flow .chip { display: inline-block; padding: 0 16px; border: 3px solid #000; color: #fff; font-weight: 700; font-size: 33px; line-height: 45px; }
#flow .line { font-size: 33px; line-height: 54px; }
#flow .line i { color: #6e7684; font-style: normal; margin: 0 8px; }
#flow .grid { display: grid; grid-template-columns: repeat(12, 1fr); gap: 12px; width: 100%; }
#flow .cell { height: 148px; border: 4px solid #2c3640; padding: 6px 8px; font-size: 24px; line-height: 30px; overflow: hidden; background: #10181d; }
#flow .cell.have { background: #16241c; }
#flow .cell.nope { color: #7d8794; text-align: center; font-size: 42px; line-height: 128px; }
#flow .cell b { display: block; font-size: 27px; line-height: 33px; }
#flow .tip { color: #b4c0cc; font-size: 33px; line-height: 42px; }
#flow .btn.primary { background: #3a2e0c; border-color: #e8c04a; color: #fff2b0; }
#flow .bug.nope span { color: #aeb6c2; }
#flow .new { color: #62e08a; }
#flow .home .corners { position: absolute; right: 56px; top: 56px; display: flex; gap: 48px; }
#flow .home .btn.corner { min-width: 0; min-height: 0; height: auto; padding: 12px 48px; font-size: 42px; line-height: 60px; }
#flow .home .btn.corner::before, #flow .home .btn.corner::after { display: none; }
#flow .credits { display: grid; justify-content: center; grid-template-columns: auto auto; gap: 24px 72px; text-align: left; font-size: 42px; line-height: 60px; }
#flow .credits span { color: #8a93a2; }
#flow .credits b { font-weight: 400; color: #f2f4f8; }
#flow .scr.select { background: rgba(1, 8, 5, .96); word-break: keep-all; flex-direction: column; gap: 72px; }
#flow .select h2 { font-size: 108px; line-height: 132px; color: #e8c04a; margin: 0; text-shadow: 8px 8px 0 #000; }
#flow .chars { display: flex; gap: 64px; }
#flow .char { width: 720px; height: 880px; box-sizing: border-box; padding: 48px; display: flex; flex-direction: column; align-items: center; gap: 36px; text-align: center; background: #07140e; border: 8px solid #2c9c60; box-shadow: 0 0 0 8px #000; cursor: pointer; }
#flow .char.on { border-color: #e8c04a; box-shadow: 0 0 0 8px #000, 0 0 72px rgba(232, 192, 74, .55); }
#flow .char .pic { width: 100%; height: 520px; display: flex; align-items: center; justify-content: center; background: #020a06; image-rendering: pixelated; font-size: 240px; color: #2c3640; }
#flow .char .pic img { image-rendering: pixelated; }
#flow .char b { font-size: 66px; line-height: 78px; color: #f2f4f8; font-weight: 400; }
#flow .char span { font-size: 45px; line-height: 60px; color: #c8d2dc; }
#flow .char.locked { border-color: #2c3640; cursor: default; }
#flow .char.locked b { color: #6b7482; }
#flow .select .row { gap: 48px; }
#flow .select .btn { min-width: 640px; }
#ui .stat .score, #ui .stat .combo { display: flex; justify-content: space-between; gap: 16px; white-space: nowrap; }
#ui .stat .score b { color: #fff2b0; font-weight: 400; }
#ui .stat .combo { color: #ff8a5c; display: none; }
#ui .stat .combo.on { display: flex; }
#ui .stat .hp { display: flex; justify-content: space-between; align-items: center; gap: 16px; white-space: nowrap; color: #8ff0a8; }
#ui .stat .hp.low { color: #ff5a4a; }
#ui .stat .hp i { flex: 1; height: 16px; background: #343b49; }
#ui .stat .hp u { display: block; height: 100%; background: #4ade6a; }
#ui .stat .hp.low u { background: #ff5a4a; }
#ui .stat .hp b { font-weight: 400; }
#ui .stat { width: 380px; }
#ui .stat .lv b { background: #48e0ff; }
#ui .stat, #ui .mini { zoom: 1.35; }
#flow .ranks { display: grid; grid-template-columns: auto auto auto auto; gap: 12px 56px; font-size: 48px; line-height: 60px; color: #c8d2dc; text-align: right; }
#flow .res .total { display: flex; align-items: baseline; gap: 48px; font-size: 54px; }
#flow .res .total b { font-weight: 700; font-size: 180px; line-height: 216px; color: #fff2b0; text-shadow: 8px 8px 0 #000; }
#flow .res .total em { font-style: normal; color: #62e08a; }
#flow .res .cols { display: flex; gap: 240px; align-items: flex-start; }
#flow .res .col { display: flex; flex-direction: column; align-items: center; gap: 20px; }
#flow .res .stat { font-size: 48px; line-height: 66px; }
#flow .panel.wide > .row:last-child { margin-top: auto; }
#flow .legend { display: flex; gap: 48px; font-size: 30px; line-height: 36px; }
#flow .panel.wide.res { height: auto; gap: 48px; padding: 48px 80px; }
#flow .ranks .me { color: #62e08a; }
#flow .homebg { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; display: none; }
#flow .scr.home { background: none; flex-direction: column; justify-content: space-between; padding: 110px 0 90px; box-sizing: border-box; }
#flow .home .head { display: flex; flex-direction: column; align-items: center; gap: 28px; }
#flow .home h1 { font-size: 216px; line-height: 240px; letter-spacing: 12px; text-shadow: 12px 12px 0 #000, 0 0 60px rgba(98, 224, 138, .55); }
#flow .home .sub { display: flex; align-items: center; gap: 36px; font-size: 60px; line-height: 72px; color: #c8ffd8; text-shadow: 4px 4px 0 #000; }
#flow .home .menu-grid { display: grid; grid-template-columns: repeat(3, 640px); gap: 72px 40px; }
#flow .home .btn small { color: #c2d2c8; font-size: 39px; line-height: 48px; }
#flow .home .btn.off small { color: #6e7684; }
#flow .home .btn.start { grid-column: 1 / -1; justify-self: center; width: 1100px; padding-top: 22px; padding-bottom: 22px; font-size: 84px; line-height: 102px; border-color: #fff2b0; background: #e8c04a; color: #1a1204; }
#flow .home .btn.start:hover { background: #ffd966; }
#flow .home .btn.start small { color: #3a2c08 !important; font-size: 33px; line-height: 42px; }
#flow .home .btn { position: relative; min-width: 0; height: 196px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 0; font-size: 66px; line-height: 84px; background: rgba(4, 18, 11, .86); box-shadow: 0 0 0 4px #000, inset 0 0 0 6px rgba(4, 18, 11, .9), inset 0 0 0 10px #1f6e42; }
/* 버튼 장식: 두 겹 테두리, 모서리 꺾쇠, 위쪽 단자, 올리면 양옆 화살표 */
#flow .home .btn::before { content: ''; position: absolute; inset: -16px; pointer-events: none;
  background: linear-gradient(#9effc4, #9effc4) left top / 56px 8px, linear-gradient(#9effc4, #9effc4) left top / 8px 56px,
    linear-gradient(#9effc4, #9effc4) right top / 56px 8px, linear-gradient(#9effc4, #9effc4) right top / 8px 56px,
    linear-gradient(#9effc4, #9effc4) left bottom / 56px 8px, linear-gradient(#9effc4, #9effc4) left bottom / 8px 56px,
    linear-gradient(#9effc4, #9effc4) right bottom / 56px 8px, linear-gradient(#9effc4, #9effc4) right bottom / 8px 56px; background-repeat: no-repeat; }
#flow .home .btn::after { content: ''; position: absolute; left: 50%; top: -12px; width: 120px; height: 12px; margin-left: -60px; background: repeating-linear-gradient(90deg, #62e08a 0 16px, transparent 16px 26px); }
#flow .home .btn:hover { background: #1c3a2a; border-color: #e8c04a; box-shadow: 0 0 0 4px #000, inset 0 0 0 10px #e8c04a55, 0 0 48px rgba(232, 192, 74, .5); }
#flow .home .btn.off { box-shadow: 0 0 0 4px #000, inset 0 0 0 6px rgba(4, 18, 11, .9), inset 0 0 0 10px #2c3640; }
#flow .home .btn.off::before, #flow .home .btn.off::after { opacity: .25; }
#flow .home .sub::before, #flow .home .sub::after { content: ''; width: 240px; height: 12px; background: linear-gradient(#62e08a, #62e08a) left center / 100% 4px no-repeat, repeating-linear-gradient(90deg, #62e08a 0 12px, transparent 12px 36px); }
#flow .btn.tab { min-width: 480px; font-size: 42px; line-height: 54px; }
#flow .bugs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; width: 100%; }
#flow .bug { height: 396px; border: 4px solid #3c8a5c; background: #16241c; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 12px 16px; text-align: center; }
#flow .bug .pic { height: 192px; display: flex; align-items: center; justify-content: center; }
#flow .bug img { image-rendering: pixelated; }
#flow .bug b { color: #fff2b0; font-size: 42px; line-height: 51px; }
#flow .bug span { font-size: 30px; line-height: 36px; }
#flow .bug small { color: #62e08a; font-size: 30px; line-height: 36px; }
#flow .bug.nope { border-color: #2c3640; background: #10181d; }
#flow .bug.nope b { color: #7d8794; }
#flow .tut { position: absolute; left: 50%; top: 96px; transform: translateX(-50%); max-width: 2600px; padding: 20px 48px; background: rgba(5, 12, 9, .9); border: 4px solid #62e08a; font: 700 54px/72px MonaS12, sans-serif; text-align: center; pointer-events: none; display: none; white-space: pre-line; }
#flow .tut.on { display: block; }
#flow .tut.hint { top: auto; bottom: 24px; font-size: 48px; line-height: 66px; border-color: #e8c04a; width: max-content; }
#flow .tut.hint small { color: #dde5ee; }
#flow .tut.hint.low { top: auto; bottom: 24px; }
#flow .tut.sim { font-size: 42px; line-height: 54px; top: 72px; padding: 8px 40px; }
#flow .tut.sim small { font-size: 24px; line-height: 36px; }
#flow .tut small { display: block; font: 700 48px/64px MonaS12, sans-serif; color: #8a93a2; }
#flow .flash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; }
#flow .clock { position: absolute; left: 0; right: 0; top: 24px; text-align: center; font: 700 48px/60px MonaS12, sans-serif; color: #f4f6f8; text-shadow: 3px 3px 0 #000; pointer-events: none; display: none; }
#flow .clock.on { display: block; }
#flow .speed { position: absolute; left: 2080px; top: 24px; display: none; padding: 4px 32px; font-size: 48px; line-height: 48px; background: rgba(5, 12, 9, .9); border: 4px solid #62e08a; color: #f4f6f8; cursor: pointer; pointer-events: auto; }
#flow .speed.on { display: block; }
#flow .speed:hover { border-color: #e8c04a; }
`;
