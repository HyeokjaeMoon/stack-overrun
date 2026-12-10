/* 메인 화면에서 '시작'을 눌러 실제로 버그가 등장하고 시간이 가는지 본다(고정 카메라 장면이 기본이 되는 실수를 잡는다). */
import { openGame } from './browser.mjs';
const g = await openGame({ capture: 1, flow: 'menu' });
const { page } = g;
const r = await page.evaluate(async () => {
  const G = window.__game;
  document.querySelector('[data-flow=start]').click();
  await G.step(5); document.querySelector('[data-flow=go]').click();
  await G.step(5); G.flowSkipBoot(); G.god(false);
  await G.step(900);
  return G.probe();
});
console.log(JSON.stringify(r));
const ok = r.t > 5 && (r.bugs > 0 || r.kills > 0);
console.log(ok ? '판정: 통과 (버그가 등장한다)' : '판정: 실패');
await g.assertClean();
await g.close();
process.exit(ok ? 0 : 1);
