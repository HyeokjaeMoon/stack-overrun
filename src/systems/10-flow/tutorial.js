/* 튜토리얼 8장(docs/튜토리얼_기획.md). 상점·조립판의 상태(ctx.shop)를 정해 놓고, 플레이어가 한 일을 보고 다음으로 넘어간다.
 * 상점에는 shop.script 로 개입한다: 고를 수 있는 카드, 나올 목록, 닫기 잠금. 튜토리얼 중에는 레벨업 상점이 저절로 뜨지 않는다. */
import { compileLine } from '../../rules/stack.js';
import { BY_ID } from '../../blocks/table.js';

const CSS = `
#flow .tb { position: absolute; left: 50%; top: 96px; transform: translateX(-50%); width: 2240px; box-sizing: border-box; padding: 16px 40px 20px; background: rgba(5, 12, 9, .94); border: 4px solid #62e08a; text-align: center; display: none; pointer-events: auto; z-index: 3; }
#flow .tb.on { display: block; }
#flow .tb.low { top: 1440px; }
#flow .tb .ch { display: flex; justify-content: space-between; align-items: center; color: #e8c04a; font-size: 33px; line-height: 45px; }
#flow .tb .main { font: 700 48px/66px MonaS12, sans-serif; white-space: pre-line; }
#flow .tb .tip { white-space: pre-line; }
#flow .tb .ok { color: #62e08a; }
#flow .tb button { font: 700 30px/40px MonaS12, sans-serif; background: #12261c; color: #f4f6f8; border: 3px solid #62e08a; padding: 0 20px; margin-left: 16px; cursor: pointer; }
#ui .node.tutBlink { animation: tutBlink .6s steps(2) infinite; }
#ui .node.tutAnswer, #ui .cut.tutAnswer { outline: 10px solid #62e08a; outline-offset: 6px; opacity: 1; }
@keyframes tutBlink { 50% { filter: brightness(2.2); } }
`;

const TITLES = ['움직이기', '상점', '코드 블록', '스탯', '첫 줄', '순서', '고장 수리', '연계'];

/* 조립판 문제. board: [블록, 앞 블록 번호(-1 = 선 없음), 보관함인가]. done(줄들) 이 참이면 해결 */
const unit = (lines, act) => lines.flatMap((l) => l.units).find((u) => u.act.id === act);
const attached = (lines, id) => lines.some((l) => l.units.some((u) => [...u.mods, ...u.conds].some((m) => m.id === id)));
const clean = (lines) => lines.every((l) => !l.unused.length);

const FIRST = {
  board: [['s01', -1], ['a01', 0], ['a05', -1, true]],
  text: '보관함의 "원형 파동"을 줄에 이어 붙이세요\n보관함 블록을 누른 뒤, 초록으로 켜진 "탄 발사"를 누릅니다',
  tip: '시작 → 동작. 시작에서 선으로 이어진 블록만 작동합니다',
  done: (l) => !!unit(l, 'a05'), answer: ['a01'], blink: ['a05'],
};
const ORDER = {
  board: [['s01', -1], ['a01', 0], ['c04', -1, true], ['m05', -1, true]],
  text: '"위력 +20%"와 "움직이는 중이면"을 탄 발사 앞에 끼우세요\n블록을 누른 뒤, 선 위의 초록 + 를 누릅니다',
  tip: '추천 순서: 시작 → 조건 → 바꾸기 → 동작\n조건과 바꾸기는 "다음에 만나는 동작"에만 붙습니다',
  done: (l) => attached(l, 'c04') && attached(l, 'm05'), answer: ['cut'], blink: ['c04', 'm05'],
};
const FIXES = [
  { board: [['s01', -1], ['a01', -1]], text: '공격이 안 나갑니다. 왜일까요? 고쳐 보세요', tip: '단서: 블록에 적힌 "연결 안 됨"',
    done: (l) => !!unit(l, 'a01'), answer: ['s01'], blink: ['a01'], hint: '기본 시계의 오른쪽 네모를 끌어 탄 발사에 이으세요' },
  { board: [['s01', -1], ['a01', 0], ['m05', 1]], text: '"위력 +20%"가 아무 일도 안 합니다. 고쳐 보세요', tip: '단서: 블록에 적힌 "✕ 안 붙음"',
    done: (l) => attached(l, 'm05') && clean(l), answer: ['cut'], blink: ['m05'], hint: '위력 +20%를 시작과 탄 발사 사이의 선에 끼우세요' },
  { board: [['s01', -1], ['m08', 0], ['a01', 1], ['m05', -1, true]], text: '번개용 바꾸기가 탄 앞에 있습니다. 맞는 것으로 바꾸세요', tip: '단서: 아래 설명 칸의 "탄 발사에는 붙지 않습니다"',
    done: (l) => attached(l, 'm05') && clean(l), answer: ['cut'], blink: ['m08'], hint: '"연쇄 +1"을 보관함으로 끌어 내리고, "위력 +20%"를 선에 끼우세요' },
  { board: [['s01', -1], ['c05', 0], ['a01', 1], ['c04', -1, true]], text: '계속 걷는 중인데 "멈춰 있으면"이라 공격이 건너뛰어집니다. 고치세요', tip: '조건이 거짓이면 뒤의 동작은 실행되지 않습니다',
    done: (l) => attached(l, 'c04') && !attached(l, 'c05'), answer: ['cut'], blink: ['c05'], hint: '"멈춰 있으면"을 보관함으로 끌어 내리고, "움직이는 중이면"을 선에 끼우세요' },
];
const COMBO = {
  board: [['s01', -1], ['a01', 0], ['a02', -1, true], ['a03', -1, true]],
  text: '"쌍발"과 "산탄"을 같은 줄에 이어 "탄막"을 만드세요',
  tip: '한 줄에 탄 동작 3개가 모이면 특수 능력이 생깁니다. 연계 6종은 조립판 아래에 적혀 있습니다',
  done: (l) => l.some((x) => x.combos.some((c) => c.id === 'x1')), answer: ['a01'], blink: ['a02', 'a03'],
};

export function createTutorial({ ctx, root, log, exit, getKills }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const box = document.createElement('div');
  box.className = 'tb';
  root.append(box);

  const tut = { on: false, ch: 0, sub: 0, t: 0, wait: 0, x0: 0, y0: 0, k0: 0, bought: false, statBought: '', task: null };
  let html = '';
  const shop = () => ctx.shop;
  const phase = () => shop().phase;
  const refresh = () => ctx.api.refreshShop();
  const compiled = () => shop().trees().map((t) => compileLine(t.ids, t.up));

  function say(main, tip = '', { next = false, ok = false } = {}) {
    const h = `<div class="ch"><span>${tut.ch}/8 ${TITLES[tut.ch - 1] || '마침'}</span><span><button data-tut="skip">이 장 건너뛰기</button><button data-tut="exit">나가기</button></span></div>`
      + `<div class="main${ok ? ' ok' : ''}">${main}</div>${tip ? `<div class="tip">${tip}</div>` : ''}`
      + (next ? '<div><button data-tut="next">다음 (Enter)</button></div>' : '')
      + (tut.task ? '<div><button data-tut="reset">처음 상태로</button></div>' : '');
    if (h !== html) { html = h; box.innerHTML = h; }
  }

  function closeShop() {
    if (shop().script) shop().script.lock = false;
    shop().queue.length = 0;
    if (phase()) ctx.shopActions.close();
  }

  function loadTask(task) {
    closeShop();
    shop().load(task.board);
    ctx.stack.setStack(shop().lines());
    tut.task = task; tut.t = 0; tut.solved = false;
    ctx.shopActions.openStack();
  }

  function chapter(n) {
    closeShop();
    Object.assign(tut, { ch: n, sub: 0, t: 0, wait: 0, task: null, bought: false, statBought: '', solved: false });
    log('tutorial-step', { step: n });
    if (n === 1) { tut.x0 = ctx.player.x; tut.y0 = ctx.player.y; tut.k0 = getKills(); }
    if (n === 2 || n === 3 || n === 4) {
      shop().script = { cats: ['action', 'stat'], offers: ['a02', 'a05', 'a10'], stats: ['dmg', 'hp', 'speed'], allow: n === 3 ? 'action' : n === 4 ? 'stat' : 'none', lock: true };
      ctx.api.giveBits(300);
      ctx.shopActions.open('levelup');
    } else shop().script = { allow: 'none', lock: false };
    if (n === 5) loadTask(FIRST);
    if (n === 6) loadTask(ORDER);
    if (n === 7) loadTask(FIXES[0]);
    if (n === 8) loadTask(COMBO);
    refresh();
  }

  const finish = () => { closeShop(); tut.on = false; shop().script = null; box.classList.remove('on'); log('tutorial-end', {}); exit(); };

  box.addEventListener('click', (e) => {
    const k = e.target.closest('[data-tut]')?.dataset.tut;
    if (!k) return;
    log('ui-click', { target: `tut:${k}` });
    if (k === 'exit') finish();
    else if (k === 'skip') { if (tut.ch >= 8) end(); else chapter(tut.ch + 1); }
    else if (k === 'next') advance();
    else if (k === 'reset') loadTask(tut.task);
  });

  function end() { closeShop(); Object.assign(tut, { ch: 9, task: null, t: 0 }); log('tutorial-step', { step: 9 }); }
  /* "다음" 이 있는 화면에서만 */
  function advance() {
    if (tut.ch === 2) chapter(3);
    else if (tut.ch === 9) finish();
  }

  /* 힌트: 20초 뒤 문제 블록 깜빡임, 40초 뒤 놓을 곳 표시 */
  function hints(task) {
    if (tut.t < 20 * 60) return;
    const mark = (id, cls) => {
      if (id === 'cut') { for (const c of document.querySelectorAll('#ui .cut')) c.classList.add(cls); return; }
      const n = shop().nodes.find((x) => x.id === id);
      if (n) document.querySelector(`#ui .node[data-key="${n.key}"]`)?.classList.add(cls);
    };
    for (const id of task.blink) mark(id, 'tutBlink');
    if (tut.t >= 40 * 60) for (const id of task.answer) mark(id, 'tutAnswer');
  }

  tut.start = () => { tut.on = true; chapter(1); log('tutorial-start', {}); };

  tut.tick = (playing) => {
    if (!tut.on) return;
    const { player, input } = ctx;
    player.hp = player.maxHp; player.invuln = 30; // 튜토리얼에서는 맞지 않는다
    box.classList.toggle('on', playing);
    box.classList.toggle('low', phase() === 'stack' || phase() === 'place');
    if (!playing) return;
    // 조립판을 닫는 Esc 로는 나가지 않는다
    const wasOpen = tut.wasOpen;
    tut.wasOpen = !!phase();
    if (input.justPressed('Escape') && !phase() && !wasOpen) { finish(); return; }
    if (input.justPressed('Enter')) advance();
    if (!tut.on) return;
    tut.t++;
    switch (tut.ch) {
      case 1: {
        const moved = Math.hypot(player.x - tut.x0, player.y - tut.y0) > 70;
        const k = Math.min(5, getKills() - tut.k0);
        if (!moved && !tut.sub) say('WASD 로 움직여 보세요', '화살표 키도 됩니다. 공격은 자동입니다');
        else { tut.sub = 1; say(`버그를 5마리 잡으세요 (${k}/5)`, '공격은 자동으로 나갑니다. 도망 다니며 지켜보세요'); if (k >= 5) chapter(2); }
        break;
      }
      case 2:
        say('레벨이 오르면 상점이 열리고 게임이 멈춥니다', '왼쪽은 코드 블록(공격을 만듦), 오른쪽은 스탯 강화(로봇을 키움). 하나만 고릅니다.\n비트는 버그를 잡아 법니다. 첫 블록과 스탯 강화는 무료, 마음에 안 들면 다시 뽑기(R), 안 사려면 건너뛰기(Space)', { next: true });
        break;
      case 3:
        if (phase() === 'category') say('왼쪽 "코드 블록" 카드를 누르세요 (1)', '블록은 네 종류: 시작(언제) · 동작(공격) · 바꾸기(모양) · 조건(언제만)');
        else if (phase() === 'offer') say('블록 하나를 사세요', '마우스를 2초 올리면 그 블록이 실제로 싸우는 장면이 나옵니다');
        else if (phase() === 'place') { shop().script.lock = false; say('샀습니다! Space 를 눌러 계속하세요', '지금 이어 붙여도 됩니다. 잇는 법은 5장에서 배웁니다', { ok: true }); }
        else chapter(4);
        break;
      case 4:
        if (phase() === 'category') say('오른쪽 "스탯 강화" 카드를 누르세요 (2)', '스탯은 10종이고, 하나마다 최대 6단계까지 올립니다');
        else if (phase() === 'offer') say('스탯 하나를 고르세요', '카드에 지금 값 → 오를 값이 적혀 있습니다');
        else {
          say('스탯이 올랐습니다', '이번 판 동안 계속 적용됩니다', { ok: true });
          if (++tut.wait > 180) chapter(5);
        }
        break;
      case 5: case 6: case 7: case 8: {
        const task = tut.task;
        if (tut.solved) {
          say(tut.ch === 8 ? '"탄막" 발동! 16방향 사격을 지켜보세요' : '해결! 공격이 나가는 것을 보세요', '', { ok: true });
          if (++tut.wait > (tut.ch === 8 ? 360 : 180)) {
            tut.wait = 0;
            const i = tut.ch === 7 ? FIXES.indexOf(task) : -1;
            if (i >= 0 && i < FIXES.length - 1) loadTask(FIXES[i + 1]);
            else if (tut.ch === 8) end();
            else chapter(tut.ch + 1);
          }
          break;
        }
        const no = tut.ch === 7 ? `고장 ${FIXES.indexOf(task) + 1}/4 · ` : '';
        if (phase() !== 'stack') say(`${no}Tab 을 눌러 조립판을 다시 여세요`);
        else say(`${no}${task.text}`, tut.t > 40 * 60 && task.hint ? `정답: ${task.hint}` : task.tip);
        if (task.done(compiled())) {
          tut.solved = true; tut.wait = 0;
          log('tutorial-solved', { chapter: tut.ch, blocks: task.board.map((b) => BY_ID[b[0]].name) });
          closeShop();
        } else if (phase() === 'stack') hints(task);
        break;
      }
      case 9:
        say('튜토리얼 끝!', '① 시작 → 조건 → 바꾸기 → 동작 순서  ② 시작에서 이어진 블록만 작동\n③ 한 줄에 같은 종류를 모으면 특수 능력  ④ 막히면 조립판의 "배치 추천"을 보세요', { next: true, ok: true });
        break;
    }
  };
  return tut;
}
