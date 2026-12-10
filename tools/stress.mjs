/* 버그 700마리 상황의 프레임 시간: node tools/stress.mjs [--seconds 10] */
import { openGame, args } from './browser.mjs';
const g = await openGame({ sync: 1 });
const { page } = g;
await page.evaluate(() => {
  const G = window.__game;
  G.setCamera('start');
  G.god(true);
  G.flowJump(1700);
  G.setStack([['s01', 'a01', 'a28', 'a09'], ['s07', 'a13', 'a05'], ['s06', 'a03', 'a08']]);
  G.sandbox(true); // 상점이 뜨지 않게
  G.sim(2400);
});
await page.waitForTimeout(1500);
await page.evaluate(() => window.__game.frameTimes.splice(0));
await page.waitForTimeout(Number(args.seconds || 10) * 1000);
const r = await page.evaluate(() => ({ t: window.__game.frameTimes.slice().sort((a, b) => a - b), p: window.__game.probe() }));
const q = (p) => r.t[Math.min(r.t.length - 1, Math.floor(p * r.t.length))]?.toFixed(1);
console.log(`bugs ${r.p.bugs} frames ${r.t.length} median ${q(0.5)} p95 ${q(0.95)} p99 ${q(0.99)}`);
await g.assertClean();
await g.close();
