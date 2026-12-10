/* 버그 도감 확인(10번 시스템): 한 판에서 잡고 → 새로고침해도 남는지, 컬렉션의 버그 칸이 뜨는지.
 *   node tools/codex-check.mjs [--shot 폴더] */
import fs from 'node:fs';
import { openGame, args } from './browser.mjs';
const g = await openGame({ capture: 1 });
const { page } = g;
const reload = async () => { await page.reload(); await page.waitForFunction(() => window.__gameReady); await page.evaluate(async () => { await window.__gameReady; }); };
await page.evaluate(() => localStorage.removeItem('stack-overrun.bugs.v1'));
await reload();
await page.evaluate(async () => { const G = window.__game; G.god(true); await G.step(2400); });
const before = await page.evaluate(() => window.__game.codex());
await page.evaluate(async () => { await window.__game.step(240); });
const saved = await page.evaluate(() => window.__game.codex());
await reload();
const after = await page.evaluate(() => window.__game.codex());
console.log('40초 뒤', JSON.stringify(before), '새로고침 뒤', JSON.stringify(after));
const ok = Object.keys(before).length > 0 && JSON.stringify(saved) === JSON.stringify(after);
if (args.shot) {
  fs.mkdirSync(args.shot, { recursive: true });
  await page.evaluate(async () => { window.__game.flowShow('collection'); document.querySelector('[data-flow=tab-bugs]').click(); await document.fonts.ready; await window.__game.step(1); });
  await page.screenshot({ path: `${args.shot}/bugs.png` });
  await page.evaluate(() => document.querySelector('[data-flow=tab-blocks]').click());
  await page.screenshot({ path: `${args.shot}/blocks.png` });
}
console.log(ok ? '판정: 통과 (새로고침해도 도감 유지)' : '판정: 실패');
await g.assertClean();
await g.close();
process.exit(ok ? 0 : 1);
