/* 마우스 이동, 배속, 보급 상자, 자동 정렬, 첫 판 안내를 실제 루프에서 확인한다: node tools/feature-check.mjs
 * 화면은 critique/feature/ 에 남긴다. */
import fs from 'node:fs';
import { openGame } from './browser.mjs';

fs.mkdirSync('critique/feature', { recursive: true });
const g = await openGame({ flow: 'play', seed: 7 });
const { page } = g;
const probe = () => page.evaluate(() => window.__game.probe());
const shot = (n) => page.screenshot({ path: `critique/feature/${n}.png` });
const fail = [];
const check = (name, ok, info = '') => { console.log(`${ok ? '통과' : '실패'} ${name} ${info}`); if (!ok) fail.push(name); };
await page.evaluate(() => { const G = window.__game; G.god(true); window.__skip = setInterval(() => { if (G.shopState().phase) G.shopAct('close'); }, 30); });
await page.waitForTimeout(1500);
check('첫 판 안내', await page.locator('#flow .tut.hint.on').count() === 1);
await shot('1-hint');

const a = await probe();
await page.mouse.move(1500, 540); await page.mouse.down();
await page.waitForTimeout(1000);
await page.mouse.up();
const b = await probe();
check('마우스 이동', b.px - a.px > 25 && Math.abs(b.py - a.py) < 10, `dx=${(b.px - a.px).toFixed(1)} dy=${(b.py - a.py).toFixed(1)}`);
await page.waitForTimeout(300);
const c = await probe();
await page.waitForTimeout(500);
check('버튼을 떼면 멈춤', Math.abs((await probe()).px - c.px) < 1);

const rate = async () => { const s = await probe(); await page.waitForTimeout(1500); return ((await probe()).t - s.t) / 1.5; };
const one = await rate();
await page.click('#flow .speed'); await page.click('#flow .speed');
const three = await rate();
check('배속 3×', three / one > 2.4, `1×=${one.toFixed(2)} 3×=${three.toFixed(2)}`);
await page.keyboard.press('f');
await page.waitForTimeout(300);
check('F 키로 1×', (await page.textContent('#flow .speed')).includes('1×'));

await page.evaluate(() => window.__game.flowJump(19.5));
await page.waitForTimeout(1500);
const crate = await page.evaluate(() => window.__game.events.find((e) => e.type === 'supply-spawn'));
check('보급 상자 생성', !!crate, JSON.stringify(crate));
await shot('2-supply');
// 상자 쪽으로 마우스를 누른 채 걸어간다
await page.mouse.move(960, 800);
await page.mouse.down();
for (let i = 0; i < 200; i++) {
  const p = await probe();
  if (await page.evaluate(() => window.__game.events.some((e) => e.type === 'supply-open'))) break;
  await page.mouse.move(960 + (crate.data?.x ?? crate.x) * 3 - p.px * 3, 540 + (crate.data?.y ?? crate.y) * 3 - p.py * 3);
  await page.waitForTimeout(100);
}
await page.mouse.up();
const got = await page.evaluate(() => window.__game.events.find((e) => e.type === 'supply-open'));
check('보급 상자 열기', !!got, JSON.stringify(got));
await shot('3-opened');

await page.evaluate(() => { const G = window.__game; clearInterval(window.__skip); while (G.shopState().phase) G.shopAct('close'); G.setStack([['s01', 'm05', 'a01', 'a05'], ['s02', 'a09']]); G.shopAct('openStack'); });
await page.waitForTimeout(600);
const before = await page.evaluate(() => JSON.stringify(window.__game.shopState().lines));
await page.evaluate(() => { const n = document.querySelector('#ui .node'); n.dataset.test = '1'; });
await page.click('[data-act=arrange]');
await page.waitForTimeout(600);
const after = await page.evaluate(() => JSON.stringify(window.__game.shopState().lines));
check('자동 정렬(실행 순서 유지)', before === after, after);
await shot('4-arranged');
await g.assertClean();
await g.close();
process.exit(fail.length ? 1 : 0);
