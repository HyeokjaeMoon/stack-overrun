/* 부팅 → 30분 → 여왕 버그 처치 → 선택 화면까지 한 판을 자동으로 돌려 본다(10번 시스템 검사).
 * 사람이 아니라 검사용이라 로봇은 죽지 않게(god) 하고 강한 스택을 끼운다. 콘솔 에러가 있으면 실패. */
import { openGame, args } from './browser.mjs';
const g = await openGame({ capture: 1, flow: 'menu' });
const { page } = g;
const out = await page.evaluate(async (maxTicks) => {
  const G = window.__game;
  const log = [];
  G.flowStart();
  for (let i = 0; i < 200; i++) G.sim(1);          // 부팅 글자
  log.push(['boot→', G.flowState().state]);
  G.god(true);
  G.setStack([['s01', 'a01', 'a02', 'a09'], ['s07', 'a13', 'a05'], ['s06', 'a03', 'a04'], ['s02', 'a06', 'a07']]);
  let queen = -1;
  for (let i = 0; i < maxTicks; i++) {
    const ph = G.shopState().phase;
    if (ph === 'category') G.shopAct('pickCategory', i % 2);
    else if (ph === 'offer') { if (i % 2) G.shopAct('buy', 0); else G.shopAct('close'); }
    else if (ph === 'place' || ph === 'stack') G.shopAct('close');
    G.sim(1);
    const st = G.flowState();
    if (queen < 0 && G.probe().t >= 1800) queen = i;
    if (st.state === 'clear' || st.state === 'result') { log.push(['result at tick', i, G.probe()]); break; }
  }
  return { log, queen, state: G.flowState(), record: G.flowRecord() && { score: G.flowRecord().score, win: G.flowRecord().win, survive: G.flowRecord().survive, kills: G.flowRecord().kills } };
}, Number(args.ticks || 140000));
console.log(JSON.stringify(out, null, 1));
await g.assertClean?.();
await g.close();
process.exit(['clear', 'result'].includes(out.state.state) ? 0 : 1);
