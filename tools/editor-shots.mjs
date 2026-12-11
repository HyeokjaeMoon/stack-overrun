/* 6번 비평용: 상점과 조립판 화면을 찍는다. node tools/editor-shots.mjs r1 → critique/shots/06-code-editor-r1/ */
import fs from 'node:fs';
import { openGame } from './browser.mjs';

const dir = `critique/shots/06-code-editor-${process.argv[2] || 'r1'}`;
fs.mkdirSync(dir, { recursive: true });

const g = await openGame({ capture: 1, seed: 7, flow: 'play' });
const { page } = g;
await page.evaluate(() => document.fonts.ready);
const shot = async (name) => { await page.evaluate(() => window.__game.step(2)); await page.waitForTimeout(900); await page.evaluate(() => window.__game.step(1)); await page.screenshot({ path: `${dir}/${name}.png` }); };
const run = (fn, arg) => page.evaluate(fn, arg);

// 전투 중 왼쪽 위 요약
await run(() => { const G = window.__game; G.god(true); for (let i = 0; i < 1500; i++) { if (G.shopState().phase) G.shopAct('close'); G.sim(1); } if (G.shopState().phase) G.shopAct('close'); });
await shot('1-play');
await run(() => { window.__game.giveBits(60); window.__game.openShop('levelup'); });
await shot('2-shop-category');
await run(() => window.__game.shopAct('pickCategory', 0));
await shot('3-shop-offers');
await run(() => window.__game.shopAct('buy', 0));
await shot('4-board-just-bought');
await run(() => { const G = window.__game; G.shopAct('close'); for (const id of ['s07', 'a13', 'a05', 'm01']) G.giveBlock(id); G.shopAct('openStack'); });
await shot('5-board-before');
// 두 번째 줄을 놓고, 첫 줄에서 갈라 잇는다
await run(() => {
  const act = window.__game.shopAct;
  const key = (name, where = '.node[data-key]') => +[...document.querySelectorAll(`#ui ${where}`)].find((n) => n.querySelector('.nm')?.textContent === name).dataset.key;
  act('edit', { type: 'place', key: key('박자 시계'), x: 0, y: 0 });
  act('edit', { type: 'link', key: key('정전기'), parent: key('박자 시계') });
  act('edit', { type: 'link', key: key('원형 파동'), parent: key('기본 시계') });
  act('edit', { type: 'link', key: key('3갈래로'), parent: key('원형 파동') });
});
await shot('6-board-built');
await g.assertClean();
await g.close();
console.log('완료', dir);
