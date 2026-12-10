/* 10번 시스템: 한 판의 흐름. 메인 화면 → 부팅 글자 → 플레이 → (일시정지) → 결과 화면, 그리고 컬렉션.
 * 상태가 'play' 가 아니면 세계는 멈춘다(ctx.flowHold). 검사 도구(capture, ?sync, ?cam)는 처음부터 'play' 로 시작한다.
 * 한 판의 입력(움직임 키, 상점 조작)을 틱 번호와 함께 기록해 두고, 같은 시드에서 다시 재생하면 같은 점수가 나온다.
 * 컬렉션은 localStorage 에 저장한다(읽기·쓰기 실패해도 게임은 동작). */
import { BLOCKS, BY_ID, RARITY, CATS } from '../../blocks/table.js';
import { QUEEN_AT } from '../../rules/enemies.js';
import { readCollection, writeCollection } from '../../rules/collection.js';
import { CODEX, codexKind, readCodex, writeCodex } from '../../rules/codex.js';
import { codexCells } from './codex-view.js';
import { characterCards } from './select-view.js';
import { CHARACTERS, readCharacter, saveCharacter } from '../../rules/characters.js';
import { createScore, readRecords, addRecord, SECOND_POINTS } from '../../rules/score.js';
import { createMenuBackground } from './menu-bg.js';
import { LANGS, LANG, setLang, startI18n } from '../../i18n/index.js';
import { createTutorial } from './tutorial.js';
import { loadFont } from '../../fonts/font.js';

const SET_STORE = 'stack-overrun.settings.v1';
const DEFAULTS = { volume: 6, res: 4, music: true, shake: true, nums: true };
const RES = [[640, 360], [960, 540], [1280, 720], [1600, 900], [1920, 1080]]; // 게임 화면 크기
const LAST_STORE = 'stack-overrun.lastRun';
const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const REC_ACTIONS = new Set(['pickCategory', 'buy', 'reroll', 'close', 'edit', 'openStack']);
const BOOT_LINES = ['STACK OVERRUN  BIOS v0.9', '메모리 검사 ........ 640K OK', '버그 스캔 ........ 이상 발견', '스택 실행기 적재 .... OK', '패치 도구 준비 ...... OK', '> 패치를 시작합니다'];
const CAT_COL = { start: '#4aa86a', action: '#d8a838', mod: '#5a8ad8', cond: '#b868d0' };
const RAR_COL = { N: '#aeb6c2', R: '#4aa8e8', E: '#c068e8', L: '#f0c040' };

const CSS = `
#flow { position: fixed; left: 0; top: 0; width: 3840px; height: 2160px; transform-origin: 0 0; pointer-events: none; will-change: transform;
  color: #f4f6f8; font: 400 36px/48px MonaS12, "Malgun Gothic", system-ui, sans-serif; user-select: none; word-break: keep-all; z-index: 5; }
#flow .scr { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; pointer-events: auto; }
#flow .scr.on { display: flex; }
#flow .menu { background: rgba(5, 12, 9, .78); }
#flow .boot { position: absolute; inset: 0; box-sizing: border-box; background: #000; justify-content: flex-start; align-items: flex-start; padding: 360px 480px; color: #62e08a; font-size: 84px; line-height: 132px; white-space: pre; display: none; }
#flow .boot.on { display: block; }
#flow .boot .cur { display: inline-block; width: 48px; height: 84px; background: #62e08a; vertical-align: -8px; }
#flow .boot .cur.off { opacity: 0; }
#flow .panel { zoom: 1.5; width: 1200px; border: 4px solid #e8c04a; background: #0b1410; box-shadow: 0 0 0 4px #000; padding: 48px 64px; display: flex; flex-direction: column; gap: 24px; align-items: center; }
#flow .panel.wide { width: 2400px; zoom: 1; padding: 24px 40px; gap: 12px; }
#flow .cell { font-size: 24px; line-height: 27px; }
#flow .cell b { font-size: 24px; line-height: 27px; }
#flow .cell.nope { line-height: 132px; }
#flow h1 { margin: 0; font: 700 96px/108px MonaS12, sans-serif; color: #62e08a; letter-spacing: 6px; text-shadow: 6px 6px 0 #000; }
#flow h2 { margin: 0; font: 700 60px/72px MonaS12, sans-serif; color: #e8c04a; }
#flow .sub { color: #aeb6c2; font-size: 36px; }
#flow .btn.on { background: #62e08a; color: #05100b; }
#flow .btn { min-width: 720px; padding: 12px 36px; text-align: center; border: 4px solid #62e08a; background: #12261c; color: #f4f6f8; cursor: pointer; font: 700 48px/60px MonaS12, sans-serif; }
#flow .btn:active { transform: translate(4px, 4px); background: #2a5a3a; }
#flow .btn:hover { background: #1c3a2a; border-color: #e8c04a; }
#flow .btn.off { border-color: #4a5260; color: #6e7684; cursor: default; background: #12161c; }
#flow .btn small { display: block; font: 400 30px/36px MonaS12, sans-serif; color: #8a93a2; }
#flow .btn.small { min-width: 120px; } #flow .btn.wide2 { min-width: 600px; cursor: default; letter-spacing: 2px; font-size: 42px; }
#flow .row { display: flex; gap: 24px; align-items: center; justify-content: center; flex-wrap: wrap; }
#flow .stat { display: grid; grid-template-columns: auto auto; gap: 6px 48px; font-size: 42px; line-height: 54px; }
#flow .stat b { color: #e8c04a; text-align: right; }
#flow .chip { display: inline-block; padding: 0 16px; border: 3px solid #000; color: #0b1410; font-weight: 700; font-size: 33px; line-height: 45px; }
#flow .line { font-size: 33px; line-height: 54px; }
#flow .line i { color: #6e7684; font-style: normal; margin: 0 8px; }
#flow .grid { display: grid; grid-template-columns: repeat(12, 1fr); gap: 12px; width: 100%; }
#flow .cell { height: 156px; border: 4px solid #2c3640; padding: 6px 8px; font-size: 24px; line-height: 30px; overflow: hidden; background: #10181d; }
#flow .cell.have { background: #16241c; }
#flow .cell.nope { color: #5a6270; text-align: center; font-size: 42px; line-height: 108px; }
#flow .cell b { display: block; font-size: 27px; line-height: 33px; }
#flow .tip { color: #8a93a2; font-size: 30px; line-height: 36px; }
#flow .new { color: #62e08a; }
#flow .home .corners { position: absolute; right: 56px; top: 56px; display: flex; gap: 48px; }
#flow .home .btn.corner { min-width: 0; min-height: 0; height: auto; padding: 12px 48px; font-size: 42px; line-height: 60px; }
#flow .home .btn.corner::before, #flow .home .btn.corner::after { display: none; }
#flow .credits { display: grid; grid-template-columns: auto auto; gap: 24px 72px; text-align: left; font-size: 42px; line-height: 60px; }
#flow .credits span { color: #8a93a2; }
#flow .credits b { font-weight: 400; color: #f2f4f8; }
#flow .scr.select { background: rgba(1, 8, 5, .85); word-break: keep-all; flex-direction: column; gap: 72px; }
#flow .select h2 { font-size: 108px; line-height: 132px; color: #62e08a; margin: 0; text-shadow: 8px 8px 0 #000; }
#flow .chars { display: flex; gap: 64px; }
#flow .char { width: 720px; height: 960px; box-sizing: border-box; padding: 48px; display: flex; flex-direction: column; align-items: center; gap: 36px; text-align: center; background: #07140e; border: 8px solid #2c9c60; box-shadow: 0 0 0 8px #000; cursor: pointer; }
#flow .char.on { border-color: #e8c04a; box-shadow: 0 0 0 8px #000, 0 0 72px rgba(232, 192, 74, .55); }
#flow .char .pic { width: 100%; height: 520px; display: flex; align-items: center; justify-content: center; background: #020a06; image-rendering: pixelated; font-size: 240px; color: #2c3640; }
#flow .char .pic img { image-rendering: pixelated; }
#flow .char b { font-size: 66px; line-height: 78px; color: #f2f4f8; font-weight: 400; }
#flow .char span { font-size: 36px; line-height: 48px; color: #8a93a2; }
#flow .char.locked { border-color: #2c3640; cursor: default; }
#flow .char.locked b { color: #6b7482; }
#flow .select .row { gap: 48px; }
#flow .select .btn { min-width: 640px; }
#ui .stat .score, #ui .stat .combo { display: flex; justify-content: space-between; gap: 16px; white-space: nowrap; }
#ui .stat .score b { color: #fff2b0; font-weight: 400; }
#ui .stat .combo { color: #ff8a5c; visibility: hidden; }
#ui .stat .combo.on { visibility: visible; }
#flow .ranks { display: grid; grid-template-columns: auto auto auto auto; gap: 4px 48px; font-size: 33px; line-height: 45px; color: #8a93a2; text-align: right; }
#flow .ranks .me { color: #62e08a; }
#flow .homebg { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; display: none; }
#flow .scr.home { background: none; flex-direction: column; justify-content: space-between; padding: 110px 0 90px; box-sizing: border-box; }
#flow .home .head { display: flex; flex-direction: column; align-items: center; gap: 28px; }
#flow .home h1 { font-size: 216px; line-height: 240px; letter-spacing: 12px; text-shadow: 12px 12px 0 #000, 0 0 60px rgba(98, 224, 138, .55); }
#flow .home .sub { font-size: 60px; line-height: 72px; color: #c8ffd8; text-shadow: 4px 4px 0 #000; }
#flow .home .menu-grid { display: grid; grid-template-columns: repeat(4, 667px); gap: 32px; }
#flow .home .btn.start { grid-column: 1 / -1; justify-self: center; width: 1500px; padding-top: 40px; padding-bottom: 40px; font-size: 120px; line-height: 144px; border-color: #e8c04a; background: #1c3a2a; }
#flow .home .btn.start small { font-size: 42px; line-height: 54px; }
#flow .home .btn { min-width: 0; height: 196px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 0; font-size: 66px; line-height: 84px; background: rgba(4, 18, 11, .86); }
#flow .home .btn small { font-size: 39px; line-height: 48px; }
#flow .home .btn:hover { background: #1c3a2a; }
/* 버튼 장식: 두 겹 테두리, 모서리 꺾쇠, 위쪽 단자, 올리면 양옆 화살표 */
#flow .home .btn { position: relative; box-shadow: 0 0 0 4px #000, inset 0 0 0 6px rgba(4, 18, 11, .9), inset 0 0 0 10px #1f6e42; }
#flow .home .btn::before { content: ''; position: absolute; inset: -16px; pointer-events: none;
  background: linear-gradient(#9effc4, #9effc4) left top / 56px 8px, linear-gradient(#9effc4, #9effc4) left top / 8px 56px,
    linear-gradient(#9effc4, #9effc4) right top / 56px 8px, linear-gradient(#9effc4, #9effc4) right top / 8px 56px,
    linear-gradient(#9effc4, #9effc4) left bottom / 56px 8px, linear-gradient(#9effc4, #9effc4) left bottom / 8px 56px,
    linear-gradient(#9effc4, #9effc4) right bottom / 56px 8px, linear-gradient(#9effc4, #9effc4) right bottom / 8px 56px; background-repeat: no-repeat; }
#flow .home .btn::after { content: ''; position: absolute; left: 50%; top: -12px; width: 120px; height: 12px; margin-left: -60px; background: repeating-linear-gradient(90deg, #62e08a 0 16px, transparent 16px 26px); }
#flow .home .btn:hover { border-color: #e8c04a; box-shadow: 0 0 0 4px #000, inset 0 0 0 10px #e8c04a55, 0 0 48px rgba(232, 192, 74, .5); }
#flow .home .btn.off { box-shadow: 0 0 0 4px #000, inset 0 0 0 6px rgba(4, 18, 11, .9), inset 0 0 0 10px #2c3640; }
#flow .home .btn.off::before, #flow .home .btn.off::after { opacity: .25; }
#flow .home .sub { display: flex; align-items: center; gap: 36px; }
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
#flow .bug.nope b, #flow .bug.nope span { color: #5a6270; }
#flow .tut { position: absolute; left: 50%; top: 96px; transform: translateX(-50%); max-width: 2600px; padding: 20px 48px; background: rgba(5, 12, 9, .9); border: 4px solid #62e08a; font: 700 54px/72px MonaS12, sans-serif; text-align: center; pointer-events: none; display: none; white-space: pre-line; }
#flow .tut.on { display: block; }
#flow .tut.sim { font-size: 42px; line-height: 54px; top: 72px; padding: 8px 40px; }
#flow .tut small { display: block; font: 400 33px/42px MonaS12, sans-serif; color: #8a93a2; }
#flow .flash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; }
#flow .clock { position: absolute; left: 0; right: 0; top: 24px; text-align: center; font: 700 48px/60px MonaS12, sans-serif; color: #f4f6f8; text-shadow: 3px 3px 0 #000; pointer-events: none; display: none; }
#flow .clock.on { display: block; }
`;

function readSettings() {
  try { const o = JSON.parse(localStorage.getItem(SET_STORE) || '{}'); return { ...DEFAULTS, ...Object.fromEntries(Object.entries(o).filter(([k, v]) => k in DEFAULTS && typeof v === typeof DEFAULTS[k])) }; } catch { return { ...DEFAULTS }; }
}
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default {
  name: '10-flow',

  async init(ctx) {
    await loadFont();
    startI18n(); // 주소 끝에 /ko /en /ja, 영어·일본어면 화면 글자를 바꾼다
    const params = new URLSearchParams(location.search);
    const forced = params.get('flow'); // 'menu' | 'play'
    const direct = ctx.capture || params.has('sync') || params.has('cam');
    const flow = ctx.flow = { state: 'play', score: 0, record: null };
    const run = ctx.run, { events, input, time, player } = ctx;
    this.flow = flow;

    const settings = ctx.settings = readSettings();
    let settingsFrom = 'menu';
    const applySettings = () => {
      try { localStorage.setItem(SET_STORE, JSON.stringify(settings)); } catch { /* 무시 */ }
      ctx.gfx.setMaxWidth(flow.state === 'play' ? RES[settings.res]?.[0] ?? 1920 : 0);
      ctx.synth?.setVolume(settings.volume * 0.056);
      ctx.synth?.music(settings.music);
    };
    let collection = readCollection();
    const boughtNow = new Set();   // 이번 판에 처음 산 블록
    const codex = readCodex();     // 잡아 본 버그: 종류 → 잡은 수
    let codexDirty = false, codexSavedAt = 0, tab = 'blocks';
    const saveCodex = () => { if (codexDirty) { writeCodex(codex); codexDirty = false; } };
    const score = createScore();
    let recorded = null;           // 이번 판의 기록(한 번만 저장)
    // 오른쪽 위 비트 상자 아래: 점수와 콤보
    let scoreEls = null, scoreSig = '';
    const drawScore = () => {
      const box = document.querySelector('#ui .stat');
      if (!box) return;
      if (!scoreEls) {
        box.insertAdjacentHTML('beforeend', '<div class="score"><span>점수</span><b></b></div><div class="combo"><span>콤보</span><b></b></div>');
        scoreEls = { row: box.querySelector('.score'), total: box.querySelector('.score b'), combo: box.querySelector('.combo'), n: box.querySelector('.combo b') };
      }
      const practice = !!(tut?.on || sim.on);
      const total = score.total(ctx.enemies.t), combo = score.combo;
      const sig = `${practice},${total},${combo}`;
      if (sig === scoreSig) return;
      scoreSig = sig;
      scoreEls.row.style.display = practice ? 'none' : '';
      scoreEls.total.textContent = total.toLocaleString('en-US');
      scoreEls.combo.classList.toggle('on', !practice && combo >= 5);
      scoreEls.n.textContent = `${combo} · ×${score.multiplier().toFixed(2)}`;
    };
    this.drawScore = drawScore; this.score = score;
    let kills = 0, playTicks = 0, bootT = 0, endT = -1, endKind = '', recKeys = [], recOps = [], prevKeys = {};
    let replay = null;
    let tut = null;

    // ── 화면 만들기 ──
    const style = document.createElement('style');
    style.textContent = CSS;
    const root = document.createElement('div');
    root.id = 'flow';
    document.head.append(style);
    document.body.append(root);
    const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
    const sett = el('scr menu'), clear = el('scr menu'), menu = el('scr home'), boot = el('boot'), result = el('scr menu'), coll = el('scr menu'), pause = el('scr menu'), flash = el('flash'), sel = el('scr select'), cred = el('scr menu'), tutEl = el('tut'), clock = el('clock');
    const homeBg = createMenuBackground();
    root.append(homeBg.el, sett, clear, menu, sel, cred, boot, result, coll, pause, flash, tutEl, clock);
    const screens = { menu, credits: cred, select: sel, result, collection: coll, pause, settings: sett, clear };

    const origLogSafe = (t, d) => events.log(t, d);
    const open = (name) => { for (const [k, v] of Object.entries(screens)) v.classList.toggle('on', k === name); boot.classList.toggle('on', name === 'boot'); };
    const setState = (s) => {
      flow.state = s; ctx.flowHold = s !== 'play'; origLogSafe('flow-screen', { screen: s });
      homeBg.show(s === 'menu' || s === 'select' || s === 'credits' || s === 'collection' || (s === 'settings' && settingsFrom === 'menu'), ctx.capture);
      open(s); clock.classList.toggle('on', s === 'play');
      ctx.gfx.setMaxWidth(s === 'play' ? RES[settings.res]?.[0] ?? 1920 : 0); // 메뉴 화면은 늘 꽉 차게, 화면 크기는 플레이 중에만
      if (typeof sim !== 'undefined') tutEl.classList.toggle('on', sim.on && s === 'play');
      const hud = document.getElementById('ui'); if (hud) hud.style.visibility = s === 'play' ? '' : 'hidden'; // 메인·결과 화면 뒤에 게임 HUD 를 숨김
      ctx.gfx.markHud?.();
    };
    const go = (url) => { location.href = url; };
    const base = () => `${location.pathname}?`;
    const newSeed = () => String((Date.now() >>> 0) % 1000000);

    // ── 크레딧 ──
    const showCredits = () => {
      const rows = [['기획', 'HyeokjaeMoon'], ['코드·그림·소리', 'Claude (Claude Code)'], ['글꼴', 'Mona S · SIL OFL 1.1'], ['라이브러리', 'three.js · MIT']];
      cred.innerHTML = `<div class="panel"><h2>크레딧</h2><div class="credits">${rows.map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('')}</div>
        <div class="tip">그림과 소리는 모두 코드로 만들었습니다</div><div class="row"><div class="btn" data-flow="back">돌아가기 <small>(Esc)</small></div></div></div>`;
      setState('credits');
    };
    this.showCredits = showCredits;
    // ── 캐릭터 선택 ──
    let character = readCharacter().id;
    const buildSelect = () => {
      sel.innerHTML = `<h2>캐릭터 선택</h2><div class="chars">${characterCards(character)}</div>
        <div class="row"><div class="btn" data-flow="back">돌아가기 <small>(Esc)</small></div><div class="btn" data-flow="go">출동 <small>(Enter)</small></div></div>`;
    };
    const showSelect = () => { buildSelect(); setState('select'); };
    const pick = (id) => { character = id; saveCharacter(id); buildSelect(); };
    this.showSelect = showSelect;
    this.stepCharacter = (d) => { const i = CHARACTERS.findIndex((c) => c.id === character); pick(CHARACTERS[(i + d + CHARACTERS.length) % CHARACTERS.length].id); };
    const buildMenu = () => {
      const top = readRecords()[0];
      const best = top ? ` · <span>최고 점수</span> <span>${top.score.toLocaleString('en-US')}</span>` : '';
      menu.innerHTML = `<div class="head"><h1>STACK OVERRUN</h1><div class="sub">낡은 컴퓨터 속, 버그 소탕 대작전</div></div>
        <div class="menu-grid">
        <div class="btn start" data-flow="start">시작 <small><span>(Enter)</span>${best}</small></div>
        <div class="btn" data-flow="sim">시뮬레이션 <small>모든 블록으로 덱 짜 보기</small></div>
        <div class="btn" data-flow="tutorial">튜토리얼 <small>해 보면서 배우기</small></div>
        <div class="btn" data-flow="collection">컬렉션 <small>${collection.size} / ${BLOCKS.length}</small></div>
        <div class="btn off" data-flow="board">리더보드 <small>준비 중</small></div></div>
        <div class="corners"><div class="btn corner" data-flow="settings">환경설정</div><div class="btn corner" data-flow="credits">크레딧</div></div>`;
    };
    const buildCollection = () => {
      const head = `<h2>컬렉션</h2><div class="row"><div class="btn tab${tab === 'blocks' ? ' on' : ''}" data-flow="tab-blocks">블록 ${collection.size} / ${BLOCKS.length}</div><div class="btn tab${tab === 'bugs' ? ' on' : ''}" data-flow="tab-bugs">버그 ${codex.size} / ${CODEX.length}</div></div>`;
      const body = tab === 'bugs' ? `<div class="bugs">${codexCells(codex)}</div>` : `<div class="grid">${BLOCKS.map((b) => {
        const have = collection.has(b.id), c = CAT_COL[b.cat];
        if (!have) return `<div class="cell nope" style="border-color:${c}55;color:${c}99">???</div>`;
        return `<div class="cell have" style="border-color:${RAR_COL[b.rar]}"><b style="color:${c}">${b.name}</b>${RARITY[b.rar].name} · ${b.desc}</div>`;
      }).join('')}</div>`;
      coll.innerHTML = `<div class="panel wide">${head}${body}
        <div class="row"><div class="btn" data-flow="back">돌아가기 <small>(Esc)</small></div></div></div>`;
    };
    const buildPause = () => {
      pause.innerHTML = `<div class="panel"><h2>일시정지</h2><div class="btn" data-flow="resume">계속 <small>(Esc)</small></div><div class="btn" data-flow="settings">환경설정</div><div class="btn" data-flow="home">메인 화면으로</div></div>`;
    };
    const chips = (ids) => ids.map((id) => `<span class="chip" style="background:${CAT_COL[BY_ID[id].cat]};border-color:${RAR_COL[BY_ID[id].rar]}">${BY_ID[id].name}</span>`).join('<i>→</i>');
    const buildResult = (win) => {
      const title = win ? (flow.endless ? '패치 완료 · 엔드레스' : '패치 완료') : '시스템 종료';
      const t = Math.floor(ctx.enemies.t);
      const total = score.total(ctx.enemies.t);
      flow.score = total;
      if (!recorded) {
        const rec = { score: total, survive: t, kills, win };
        recorded = replay ? { list: readRecords(), rank: -1 } : addRecord(rec);
      }
      const { list, rank } = recorded;
      const ranks = list.map((r, i) => { const me = i === rank ? ' class="me"' : ''; return `<span${me}>${i + 1}</span><span${me}>${r.score.toLocaleString('en-US')}</span><span${me}>${mmss(r.survive)}</span><span${me}>${r.win ? '★' : ''}</span>`; }).join('');
      const lines = ctx.stack.stackLines().filter((l) => l.ids.length).map((l) => `<div class="line">${chips(l.ids)}</div>`).join('') || '<div class="line">(비어 있음)</div>';
      const fresh = [...boughtNow].map((id) => BY_ID[id].name);
      result.innerHTML = `<div class="panel wide"><h2>${title}</h2>
        <div class="stat"><span>생존 시간</span><b>${mmss(t)}</b><span>처치 수</span><b>${kills}</b><span>거대 버그</span><b>${win ? '처치' : '-'}</b><span>처치 점수</span><b>${score.kill.toLocaleString('en-US')}</b><span>생존 점수</span><b>${(t * SECOND_POINTS).toLocaleString('en-US')}</b><span>가장 긴 콤보</span><b>${score.best}</b><span>점수</span><b>${total.toLocaleString('en-US')}</b></div>
        ${rank === 0 ? '<div class="new">최고 기록!</div>' : ''}${ranks ? `<div class="sub">최고 기록</div><div class="ranks">${ranks}</div>` : ''}
        <div class="sub">마지막 스택</div>${lines}
        ${fresh.length ? `<div class="new">새 코드 발견 · ${fresh.join(', ')}</div>` : '<div class="sub">새로 발견한 코드 없음</div>'}
        <div class="row"><div class="btn" data-flow="again">다시 하기</div><div class="btn" data-flow="home">메인 화면</div></div>
        <div class="row"><div class="btn off">구글 로그인 <small>준비 중</small></div><div class="btn off">리더보드 <small>준비 중</small></div></div></div>`;
      flow.record = { v: 1, seed: ctx.config.seed, score: total, survive: t, kills, win, keys: recKeys, ops: recOps, endless: !!flow.endless };
      try { localStorage.setItem(LAST_STORE, JSON.stringify(flow.record)); } catch { /* 무시 */ }
    };
    const buildSettings = () => {
      const onoff = (v) => (v ? '켜짐' : '꺼짐');
      sett.innerHTML = `<div class="panel"><h2>환경설정</h2>
        <div class="row"><div class="btn small" data-set="vol-">−</div><div class="btn wide2" data-set="none">음량 ${'■'.repeat(settings.volume)}${'□'.repeat(10 - settings.volume)}</div><div class="btn small" data-set="vol+">+</div></div>
        <div class="row"><div class="btn small" data-set="size-">−</div><div class="btn wide2" data-set="none">화면 크기 ${(RES[settings.res] || RES[4]).join('×')}</div><div class="btn small" data-set="size+">+</div></div>
        <div class="btn" data-set="music">배경음 ${onoff(settings.music)}</div>
        <div class="btn" data-set="shake">화면 흔들림 ${onoff(settings.shake)}</div>
        <div class="btn" data-set="nums">피해 숫자 ${onoff(settings.nums)}</div>
        ${settingsFrom === 'menu' ? `<div class="tip">언어 / Language / 言語</div><div class="row">${LANGS.map(([id, label]) => `<div class="btn${id === LANG ? ' on' : ''}" data-lang="${id}">${label}</div>`).join('')}</div>` : ''}
        <div class="tip">화면 크기는 플레이 중에 적용됩니다(창이 더 작으면 창에 맞춤)</div>
        <div class="btn" data-flow="setback">돌아가기 <small>(Esc)</small></div></div>`;
    };
    buildMenu(); buildCollection(); buildPause(); buildSettings();

    // ── 이벤트 관찰: 처치 수, 산 블록 기록 ──
    ctx.enemies.onKill((e) => {
      if (flow.state !== 'play') return;
      kills++;
      if (tut?.on || sim.on) return; // 연습 화면에서 잡은 것은 도감·점수에 넣지 않는다
      score.onKill(e.kind, e.elite, ctx.enemies.t);
      const kind = codexKind(e.kind), first = !codex.has(kind);
      codex.set(kind, (codex.get(kind) || 0) + 1);
      codexDirty = true;
      if (first) saveCodex(); // 처음 잡은 종류는 바로, 잡은 수는 몇 초마다 저장한다
    });
    addEventListener('pagehide', saveCodex);
    ctx.enemies.onSegment(() => { if (flow.state === 'play' && !tut?.on && !sim.on) score.onSegment(); });
    const origLog = events.log.bind(events);
    events.log = (type, data) => {
      const r = origLog(type, data);
      if (type === 'buy' && !tut?.on && data && BY_ID[data.block] && flow.state === 'play') {
        if (!collection.has(data.block)) { collection.add(data.block); boughtNow.add(data.block); origLog('unlock', { block: data.block, name: BY_ID[data.block].name }); writeCollection(collection); buildCollection(); }
      }
      return r;
    };

    const endRun = (win) => {
      if (flow.state === 'result') return;
      flash.style.opacity = '0';
      saveCodex();
      buildResult(win);
      origLog('run-end', { win, score: flow.score, survive: Math.floor(ctx.enemies.t), kills, stack: ctx.stack.stackLines().map((l) => l.ids.join('>')), fresh: [...boughtNow] });
      setState('result');
    };

    /* 보스를 잡았을 때: 엔드레스로 이어 갈지, 여기서 끝낼지 고른다 */
    const showClear = () => {
      flash.style.opacity = '0';
      if (replay) { if (replay.endless) goEndless(); else endRun(true); return; }
      const t = Math.floor(ctx.enemies.t);
      clear.innerHTML = `<div class="panel"><h1>패치 완료</h1><div class="sub">거대 버그를 잡았습니다!</div>
        <div class="stat"><span>생존 시간</span><b>${mmss(t)}</b><span>처치 수</span><b>${kills}</b><span>점수</span><b>${score.total(ctx.enemies.t).toLocaleString('en-US')}</b></div>
        <div class="btn" data-flow="endless">엔드레스 모드 <small>쓰러질 때까지 계속 (1)</small></div>
        <div class="btn" data-flow="finish">메인 화면으로 <small>여기서 끝내기 (2)</small></div></div>`;
      setState('clear');
    };
    const goEndless = () => {
      flow.endless = true; ctx.enemies.endless = true; this.setEnd(-1, '');
      setState('play'); origLog('endless-start', { t: Math.floor(ctx.enemies.t) });
    };
    const finish = () => { buildResult(true); go(`${base()}flow=menu`); };
    this.showClear = showClear; this.goEndless = goEndless; this.finish = finish;

    const startPlay = () => { playTicks = 0; setState('play'); origLog('flow-play', {}); };
    const startBoot = () => { bootT = 0; setState('boot'); origLog('flow-boot', {}); };

    root.addEventListener('click', (e) => {
      const lang = e.target.closest('[data-lang]')?.dataset.lang;
      if (lang) { origLog('ui-click', { target: `lang:${lang}` }); if (lang !== LANG) setLang(lang); return; }
      const sb = e.target.closest('[data-set]');
      if (sb) { origLog('ui-click', { target: sb.dataset.set }); this.setOpt(sb.dataset.set); return; }
      const b = e.target.closest('[data-flow]'); if (!b || b.classList.contains('off')) return;
      origLog('ui-click', { target: b.dataset.flow });
      const k = b.dataset.flow;
      if (k === 'settings') { settingsFrom = flow.state; buildSettings(); setState('settings'); return; }
      if (k === 'setback') { this.leaveSettings(); return; }
      if (k === 'endless') goEndless();
      else if (k === 'finish') finish();
      else if (k === 'start') showSelect();
      else if (k === 'pick') pick(b.dataset.char);
      else if (k === 'credits') showCredits();
      else if (k === 'go') startBoot();
      else if (k === 'tutorial') startTutorial();
      else if (k === 'sim') startSim();
      else if (k === 'collection') { buildCollection(); setState('collection'); }
      else if (k === 'tab-blocks' || k === 'tab-bugs') { tab = k.slice(4); buildCollection(); }
      else if (k === 'back') { buildMenu(); setState('menu'); }
      else if (k === 'resume') setState('play');
      else if (k === 'home') go(`${base()}flow=menu`);
      else if (k === 'again') go(`${base()}autostart=1&seed=${newSeed()}`);
    });

    // ── 튜토리얼(tutorial.js) · 시뮬레이션 ──
    const sim = { on: false };
    const startSim = () => {
      sim.on = true; player.god = true; ctx.api.sandbox(true); setState('play');
      ctx.enemies.only = [...readCodex().keys()]; // 아직 만나지 못한 버그는 나오지 않는다
      tutEl.innerHTML = '시뮬레이션 · Tab 으로 조립판, 오른쪽 블록 창고에서 담기<small>쓰러지지 않습니다 · Esc 로 메인 화면</small>'; tutEl.classList.add('on', 'sim');
      origLog('sim-start', {});
    };
    tut = createTutorial({
      ctx, root, log: (t, d) => origLog(t, d), getKills: () => kills,
      exit: () => { if (ctx.capture) this.showMenu(); else go(`${base()}flow=menu`); },
    });
    const startTutorial = () => { player.god = true; kills = 0; setState('play'); tut.start(); };
    this.tut = tut; this.sim = sim;
    this.tutTick = () => {
      if (sim.on) tutEl.style.display = ctx.api.shopState?.().phase ? 'none' : ''; // 조립판이 열리면 안내를 가린다
      tut.tick(flow.state === 'play');
    };

    // ── 시작 상태 ──
    if (params.has('sim')) startSim();
    else if (params.has('tutorial')) startTutorial();
    else if (params.has('autostart')) startBoot();
    else if (forced === 'menu' || (!direct && forced !== 'play')) { setState('menu'); }
    else setState('play');

    // ── 틱마다(모든 시스템 갱신보다 먼저): 입력 기록·재생 ──
    ctx.preTick = () => {
      if (flow.state !== 'play') return;
      if (replay) {
        for (const k of replay.keys) if (k.c === playTicks) input.press(k.code, k.down);
        for (const o of replay.ops) if (o.c === playTicks) this.apply(o.name, o.args);
      } else {
        for (const code of MOVE_KEYS) {
          const d = input.down(code);
          if (!!prevKeys[code] !== d) { prevKeys[code] = d; recKeys.push({ c: playTicks, code, down: d }); }
        }
      }
      playTicks++;
      if (codexDirty && playTicks - codexSavedAt >= 180) { codexSavedAt = playTicks; saveCodex(); }
    };
    this.apply = (name, args) => ctx.shopActions?.[name]?.(...args);
    ctx.flowRecord = (name, args) => { if (!replay && flow.state === 'play' && REC_ACTIONS.has(name)) recOps.push({ c: playTicks, name, args: JSON.parse(JSON.stringify(args)) }); };

    ctx.api = Object.assign(ctx.api || {}, {
      flowState: () => ({ state: flow.state, score: flow.score, kills, playTicks }),
      flowStart: () => { if (flow.state === 'menu' || flow.state === 'select') startBoot(); },
      flowSkipBoot: () => { if (flow.state === 'boot') startPlay(); },
      flowEnd: (win = false) => { if (flow.state === 'play') endRun(win); },
      flowRecord: () => flow.record,
      clearChoose: (k) => { if (flow.state === 'clear') { if (k === 'endless') goEndless(); else finish(); } },
      setOpt: (k) => this.setOpt(k),
      settings: () => ({ ...settings }),
      setHp: (n) => { player.hp = n; }, // 검사용
      kill: () => player.damage(99999, 'test'),
      flowShow: (n) => { if (n === 'collection') this.showCollection(); else this.showMenu(); },
      flowJump: (sec) => { ctx.enemies.t = sec; }, // 검사용: 여왕 버그 직전으로
      hitQueen: () => { const q = ctx.enemies.queen; if (q) ctx.enemies.hit(q, 1e9, 'test', true); return !!q; },
      fakeKills: (n) => { kills += n; }, // 검사용
      god: (on) => { player.god = on; }, // 검사용: 쓰러지지 않게
      shopAct: (name, ...args) => ctx.shopActions[name](...args),
      probe: () => ({ t: +ctx.enemies.t.toFixed(3), kills, px: +player.x.toFixed(3), py: +player.y.toFixed(3), bits: Math.floor(run.bits), level: run.level, bugs: ctx.enemies.list.length, hp: player.hp }),
      flowReplay: (rec) => { replay = rec; if (flow.state !== 'play') startPlay(); },
      collection: () => [...collection],
      codex: () => Object.fromEntries(codex),
    });

    this.setOpt = (k) => {
      if (k === 'vol-') settings.volume = Math.max(0, settings.volume - 1);
      else if (k === 'vol+') settings.volume = Math.min(10, settings.volume + 1);
      else if (k === 'size-') settings.res = Math.max(0, settings.res - 1);
      else if (k === 'size+') settings.res = Math.min(RES.length - 1, settings.res + 1);
      else if (k in settings) settings[k] = !settings[k];
      else return;
      applySettings(); buildSettings(); origLog('settings', { ...settings });
    };
    this.leaveSettings = () => { if (settingsFrom === 'pause') { buildPause(); setState('pause'); } else { buildMenu(); setState('menu'); } };
    applySettings();
    this.endRun = endRun; this.startBoot = startBoot; this.startPlay = startPlay; this.setState = setState;
    this.bootDraw = () => {
      const shown = Math.min(BOOT_LINES.length, 1 + Math.floor(bootT / 22));
      boot.innerHTML = `${BOOT_LINES.slice(0, shown).join('\n')}${shown < BOOT_LINES.length ? '\n' : ''}<span class="cur${(bootT >> 3) & 1 ? ' off' : ''}"></span>`;
      boot.innerHTML += '<br><br><span style="font-size:48px;color:#3a8a58">Enter / Space: 건너뛰기</span>';
    };
    this.getBootT = () => bootT; this.incBoot = () => ++bootT;
    flow.endless = false;
    this.getEnd = () => ({ endT, endKind }); this.setEnd = (t, k) => { endT = t; endKind = k; };
    this.flash = flash; this.clock = clock; this.pauseOn = () => { buildPause(); setState('pause'); };
    this.getCollection = () => collection; this.showMenu = () => { buildMenu(); setState('menu'); };
    this.showCollection = () => { buildCollection(); setState('collection'); };

    // 화면 배율에 맞춰 HTML 층을 게임 화면 위에 놓는다
    let placed = '';
    this.place = () => {
      const s = Math.min(innerWidth / 3840, innerHeight / 2160), x = (innerWidth - 3840 * s) / 2, y = (innerHeight - 2160 * s) / 2, v = ctx.gfx.view, key = `${x},${y},${s},${v.y}`;
      if (key === placed) return; placed = key;
      clock.style.top = `${Math.max(0, (v.y / v.dpr - y) / s) + 24}px`; // 화면 크기를 줄여도 시계는 게임 화면 안에
      root.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    };
    // 가운데 정렬용 무대
    for (const s of [result, coll, pause, clear, cred]) s.style.padding = '0';
  },

  update(ctx) {
    const { input, enemies, player } = ctx;
    this.tutTick();
    if (this.flow.state !== 'play') return;
    this.score.tick(enemies.t);
    this.clock.textContent = `${this.flow.endless ? '엔드레스 ' : ''}${mmss(enemies.t)}`;
    if (this.sim.on) { player.hp = player.maxHp; player.invuln = 30; return; } // 시뮬레이션에는 끝 조건이 없다
    if (this.tut.on) return; // 튜토리얼에는 끝 조건이 없다
    if (!enemies.spawning) return; // 비평용 고정 장면에서는 끝 조건을 보지 않는다
    if (input.justPressed('Escape') && !ctx.capture) { this.pauseOn(); return; }
    const { endT, endKind } = this.getEnd();
    if (endT >= 0) {
      const left = endT - 1;
      this.setEnd(left, endKind);
      this.flash.style.opacity = endKind === 'win' ? String(Math.max(0, Math.min(1, (60 - left) / 40))) : '0';
      if (left <= 0) {
        if (endKind === 'win') this.showClear();
        else this.endRun(this.flow.endless); // 엔드레스 중에 쓰러져도 보스를 잡은 판이다
      }
    } else if (player.dead) this.setEnd(70, 'lose');
    else if (!this.flow.endless && enemies.queenSpawned && !enemies.queen) this.setEnd(110, 'win');
  },

  /* 메뉴·부팅·결과·일시정지 중(세계는 멈춤) 키 입력 */
  updatePaused(ctx) {
    const { input } = ctx, f = this.flow;
    this.tutTick();
    if (f.state === 'menu') { if (input.justPressed('Enter')) this.showSelect(); }
    else if (f.state === 'credits') { if (input.justPressed('Escape')) this.showMenu(); }
    else if (f.state === 'select') {
      if (input.justPressed('Escape')) this.showMenu();
      else if (input.justPressed('Enter')) this.startBoot();
      else if (input.justPressed('ArrowLeft') || input.justPressed('KeyA')) this.stepCharacter(-1);
      else if (input.justPressed('ArrowRight') || input.justPressed('KeyD')) this.stepCharacter(1);
    }
    else if (f.state === 'boot') {
      const t = this.incBoot(); this.bootDraw();
      if (t > 150 || (t > 30 && (input.justPressed('Enter') || input.justPressed('Space')))) this.startPlay();
    } else if (f.state === 'collection') { if (input.justPressed('Escape')) this.showMenu(); }
    else if (f.state === 'settings') { if (input.justPressed('Escape')) this.leaveSettings(); }
    else if (f.state === 'pause') { if (input.justPressed('Escape')) this.setState('play'); }
    else if (f.state === 'clear') { if (input.justPressed('Digit1')) this.goEndless(); else if (input.justPressed('Digit2')) this.finish(); }
    else if (f.state === 'result') { if (input.justPressed('Enter') && !ctx.capture) location.href = `${location.pathname}?autostart=1&seed=${(Date.now() >>> 0) % 1000000}`; }
  },

  beforeRender() { this.place(); this.drawScore(); },
};
