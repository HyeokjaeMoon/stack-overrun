/* 디자인 비평용: 주요 화면을 한 폴더에 찍는다. node tools/design-shots.mjs r1 → critique/design/r1/ */
import fs from 'node:fs';
import { openGame } from './browser.mjs';

const dir = `critique/design/${process.argv[2] || 'r1'}`;
fs.mkdirSync(dir, { recursive: true });

async function open(query, shots) {
  const g = await openGame({ capture: 1, seed: 7, ...query });
  const { page } = g;
  await page.evaluate(async () => {
    localStorage.setItem('stack-overrun.bugs.v1', JSON.stringify({ flea: 120, mite: 14, ant: 300, mantis: 6, centipede: 2 }));
    localStorage.setItem('stack-overrun.scores.v1', JSON.stringify([{ score: 48210, survive: 612, kills: 2100 }, { score: 20110, survive: 388, kills: 900 }, { score: 9050, survive: 201, kills: 400 }]));
    await document.fonts.ready;
  });
  const shot = async (name) => { await page.evaluate(() => window.__game.step(2)); await page.waitForTimeout(900); await page.evaluate(() => window.__game.step(1)); await page.screenshot({ path: `${dir}/${name}.png` }); };
  const click = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
  const run = (fn) => page.evaluate(fn);
  await shots({ shot, click, run });
  await g.assertClean();
  await g.close();
}

await open({ flow: 'menu' }, async ({ shot, click }) => {
  await click('[data-flow=credits]'); await shot('07-credits'); await click('#flow .scr.on [data-flow=back]');
  await shot('01-menu'); // 최고 기록이 반영되도록 다시 그린 뒤에 찍는다
  await click('[data-flow=start]'); await shot('02-select'); await click('#flow .scr.on [data-flow=back]');
  await click('[data-flow=collection]'); await shot('03-collection-blocks');
  await click('[data-flow=tab-bugs]'); await shot('04-collection-bugs'); await click('#flow .scr.on [data-flow=back]');
  await click('[data-flow=settings]'); await shot('05-settings');
});

await open({ flow: 'play' }, async ({ shot, click, run }) => {
  await run(() => { const G = window.__game; G.god(true); for (let i = 0; i < 1500; i++) { if (G.shopState().phase) G.shopAct('close'); G.sim(1); } if (G.shopState().phase) G.shopAct('close'); });
  await shot('08-play-hud');
  await run(() => { window.__game.giveBits(60); window.__game.openShop('levelup'); });
  await shot('09-shop-category');
  await run(() => window.__game.shopAct('pickCategory', 0));
  await shot('10-shop-offers');
  await run(() => { window.__game.shopAct('buy', 0); });
  await shot('11-board');
  await run(() => { const G = window.__game; G.shopAct('close'); G.flowEnd(false); });
  await shot('12-result');
});
console.log('완료', dir);
