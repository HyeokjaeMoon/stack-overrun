/* 컬렉션이 새로고침해도 남는지 확인한다(10번 시스템): 블록을 하나 사고 → 새로고침 → 컬렉션에 남아 있는지. */
import { openGame } from './browser.mjs';
const g = await openGame({ capture: 1 });
const { page } = g;
await page.evaluate(() => { localStorage.removeItem('stack-overrun.collection.v1'); });
await page.reload();
await page.waitForFunction(() => window.__gameReady);
await page.evaluate(async () => { await window.__gameReady; });
await page.evaluate(async () => {
  const G = window.__game;
  G.giveBits(500);
  G.openShop('levelup');
  G.shopAct('pickCategory', 0);
  G.shopAct('buy', 0);
  await G.step(1);
});
const before = await page.evaluate(() => window.__game.collection());
await page.reload();
await page.evaluate(async () => { await window.__gameReady; });
const after = await page.evaluate(() => window.__game.collection());
console.log('산 직후', JSON.stringify(before), '새로고침 뒤', JSON.stringify(after));
const ok = before.length === 1 && JSON.stringify(before) === JSON.stringify(after);
console.log(ok ? '판정: 통과 (새로고침해도 컬렉션 유지)' : '판정: 실패');
await g.close();
process.exit(ok ? 0 : 1);
