/* README 에 넣는 화면 사진. node tools/readme-shots.mjs → docs/images/ (실제 게임 화면. 도감·최고 기록만 예시 값을 넣는다) */
import fs from 'node:fs';
import { openGame } from './browser.mjs';

const dir = 'docs/images';
fs.mkdirSync(dir, { recursive: true });

async function open(query, shots) {
  const g = await openGame({ capture: 1, seed: 7, ...query });
  const { page } = g;
  await page.evaluate(async () => {
    localStorage.setItem('stack-overrun.bugs.v1', JSON.stringify({ flea: 120, mite: 14, mitelet: 30, ant: 300, mantis: 6, centipede: 2, wasp: 21, fly: 55 }));
    localStorage.setItem('stack-overrun.scores.v1', JSON.stringify([{ score: 48210, survive: 612, kills: 2100 }, { score: 20110, survive: 388, kills: 900 }, { score: 9050, survive: 201, kills: 400 }]));
  });
  await page.reload(); // 도감·기록은 부팅할 때 읽는다
  await page.waitForFunction(() => window.__gameReady);
  await page.evaluate(() => document.fonts.ready);
  const shot = async (name, ticks = 2) => { await page.evaluate((n) => window.__game.step(n), ticks); await page.waitForTimeout(900); await page.evaluate(() => window.__game.step(1)); await page.screenshot({ path: `${dir}/${name}.png` }); };
  const click = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
  const run = (fn) => page.evaluate(fn);
  await shots({ shot, click, run });
  await g.assertClean();
  await g.close();
}

await open({ flow: 'menu' }, async ({ shot, click }) => {
  await click('[data-flow=settings]'); await shot('settings'); await click('#flow .scr.on [data-flow=setback]');
  await shot('menu');
  await click('[data-flow=start]'); await shot('select'); await click('#flow .scr.on [data-flow=back]');
  await click('[data-flow=collection]'); await click('[data-flow=tab-bugs]'); await shot('codex');
});

for (const [cam, name, ticks] of [['horde', 'combat', 100], ['sector', 'boss', 90]]) {
  await open({ flow: 'play', cam }, async ({ shot, run }) => {
    await run(() => window.__game.god(true));
    await shot(name, ticks);
    if (name === 'combat') { await run(() => window.__game.shopAct('openStack')); await shot('board'); }
  });
}

await open({ flow: 'play' }, async ({ shot, run }) => {
  await run(() => { window.__game.giveBits(60); window.__game.openShop('levelup'); });
  await shot('shop-category');
  await run(() => window.__game.shopAct('pickCategory', 0));
  await shot('shop-offers');
  await run(() => { const G = window.__game; G.shopAct('close'); G.god(true); for (let i = 0; i < 1200; i++) { if (G.shopState().phase) G.shopAct('close'); G.sim(1); } if (G.shopState().phase) G.shopAct('close'); G.god(false); G.flowEnd(false); });
  await shot('result');
});

await open({ flow: 'play' }, async ({ shot, run }) => {
  await run(() => { window.__game.god(true); });
  await shot('first-hint', 240);
});
console.log('완료', dir);
