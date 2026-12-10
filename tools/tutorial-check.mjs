/* 튜토리얼 8장을 정답대로 끝까지 눌러 본다. 장마다 화면을 critique/tutorial/ 에 저장: node tools/tutorial-check.mjs */
import fs from 'node:fs';
import { openGame } from './browser.mjs';
const g = await openGame({ capture: 1, flow: 'menu' });
const { page } = g;
fs.mkdirSync('critique/tutorial', { recursive: true });
const sim = (n) => page.evaluate((k) => { for (let i = 0; i < k; i++) window.__game.sim(1); }, n);
const shot = async (name) => { await sim(2); await page.waitForTimeout(700); await page.screenshot({ path: `critique/tutorial/${name}.png` }); };
const info = () => page.evaluate(() => ({ text: document.querySelector('#flow .tb .ch span')?.textContent, phase: window.__game.shopState().phase }));
const expect = async (ch) => { const i = await info(); console.log(i.text, i.phase); if (!i.text?.startsWith(`${ch}/8`)) throw new Error(`${ch}장이 아님: ${i.text}`); };
const act = (name, ...a) => page.evaluate(([n, args]) => window.__game.shopAct(n, ...args), [name, a]);
/* 조립판 조작: [동작, 블록 id, 대상 블록 id] */
const edit = (type, id, other) => page.evaluate(([type, id, other]) => {
  const G = window.__game, nodes = G.tutorialNodes();
  const key = (x) => nodes.find((n) => n.id === x).key;
  const op = { type, key: key(id) };
  if (type === 'link') op.parent = key(other);
  if (type === 'insert') op.child = key(other);
  G.shopAct('edit', op);
}, [type, id, other]);

await page.click('[data-flow=tutorial]');
await sim(5); await expect(1); await shot('1');
await page.evaluate(() => window.__game.press('KeyD', true)); await sim(150); await page.evaluate(() => window.__game.press('KeyD', false));
await page.evaluate(() => window.__game.fakeKills(5)); await sim(3);
await expect(2); await shot('2');
await page.click('[data-tut=next]'); await sim(3);
await expect(3); await act('pickCategory', 0); await sim(3); await shot('3'); await act('buy', 0); await sim(3); await act('close'); await sim(3);
await expect(4); await act('pickCategory', 1); await sim(3); await shot('4'); await act('buy', 0); await sim(200);
await expect(5); await shot('5'); await edit('link', 'a05', 'a01'); await sim(200);
await expect(6); await edit('insert', 'm05', 'a01'); await sim(3); await edit('insert', 'c04', 'm05'); await sim(200);
await expect(7); await shot('7-1'); await edit('link', 'a01', 's01'); await sim(200);
await expect(7); await page.evaluate(() => 0); await sim(2500); await shot('7-2-hint'); await edit('insert', 'm05', 'a01'); await sim(200);
await expect(7); await edit('stash', 'm08'); await sim(3); await edit('insert', 'm05', 'a01'); await sim(200);
await expect(7); await edit('stash', 'c05'); await sim(3); await edit('insert', 'c04', 'a01'); await sim(200);
await expect(8); await page.click('[data-act=guide]'); await shot('8-guide'); await edit('link', 'a02', 'a01'); await sim(3); await edit('link', 'a03', 'a02'); await sim(380);
const i = await info(); console.log(i.text); await shot('9');
await g.assertClean();
await g.close();
