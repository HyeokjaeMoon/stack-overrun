/* 같은 시드·같은 입력 기록이면 같은 점수가 나오는지 확인한다(10번 시스템).
 * 1) 새 페이지에서 시드 7 로 N 틱 진행하며 움직임 키와 상점 조작(첫 카드, 첫 상품, 닫기)을 하고 기록을 꺼낸다.
 * 2) 또 다른 새 페이지에서 그 기록만 재생하고 점수와 상태를 비교한다.  사용: node tools/replay-check.mjs [--ticks 5400] */
import { openGame, args } from './browser.mjs';

const ticks = Number(args.ticks || 5400);
const seed = String(args.seed || 7);

async function play() {
  const g = await openGame({ capture: 1, seed });
  const out = await g.page.evaluate(async (N) => {
    const G = window.__game;
    const plan = { 300: ['KeyD', true], 700: ['KeyD', false], 900: ['KeyW', true], 1300: ['KeyW', false], 1500: ['KeyA', true], 2100: ['KeyA', false], 2400: ['KeyS', true], 2900: ['KeyS', false] };
    for (let i = 0; i < N; i++) {
      if (plan[i]) G.press(plan[i][0], plan[i][1]);
      const ph = G.shopState().phase;
      if (ph === 'category') G.shopAct('pickCategory', 0);
      else if (ph === 'offer') G.shopAct('buy', 0);
      else if (ph === 'place' || ph === 'stack') G.shopAct('close');
      G.sim(1);
    }
    G.flowEnd(false);
    return { record: G.flowRecord(), probe: G.probe(), state: G.flowState() };
  }, ticks);
  await g.close();
  return out;
}

async function replay(record) {
  const g = await openGame({ capture: 1, seed });
  const out = await g.page.evaluate(async ([rec, N]) => {
    const G = window.__game;
    G.flowReplay(rec);
    for (let i = 0; i < N; i++) G.sim(1);
    G.flowEnd(false);
    return { record: G.flowRecord(), probe: G.probe(), state: G.flowState() };
  }, [record, ticks]);
  await g.close();
  return out;
}

const a = await play();
const b = await replay(a.record);
console.log('기록: 키', a.record.keys.length, '상점 조작', a.record.ops.length, '점수', a.record.score);
console.log('원판 ', JSON.stringify(a.probe));
console.log('재생 ', JSON.stringify(b.probe));
const same = a.record.score === b.record.score && JSON.stringify(a.probe) === JSON.stringify(b.probe);
console.log(same ? `판정: 통과 (점수 ${a.record.score} 같음, 상태 같음)` : `판정: 실패 (점수 ${a.record.score} vs ${b.record.score})`);
process.exit(same ? 0 : 1);
