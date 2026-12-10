/* 영어·일본어 화면을 돌며 번역이 안 된 한글이 남았는지 찾고 화면을 critique/i18n/ 에 저장: node tools/i18n-check.mjs */
import fs from 'node:fs';
import { openGame } from './browser.mjs';
import { BLOCKS } from '../src/blocks/table.js';

fs.mkdirSync('critique/i18n', { recursive: true });
let bad = 0;
for (const lang of ['en', 'ja']) {
  const g = await openGame({ capture: 1, flow: 'menu' });
  const { page } = g;
  const base = new URL(page.url());
  await page.goto(`${base.origin}/${lang}?capture=1&flow=menu`);
  await page.waitForFunction(() => window.__ready || window.__game?.shopState);
  await page.waitForTimeout(500);
  const left = new Set();
  const sim = (n) => page.evaluate((k) => { for (let i = 0; i < k; i++) window.__game.sim(1); }, n);
  const act = (name, ...a) => page.evaluate(([n, args]) => window.__game.shopAct(n, ...args), [name, a]);
  const scan = async (name, shot = true) => {
    await sim(2);
    await page.waitForTimeout(250);
    const found = await page.evaluate(() => {
      const out = [];
      const walk = (n) => {
        if (n.nodeType === 3) { if (/[가-힣]/.test(n.nodeValue) && n.parentElement.offsetParent !== null) out.push(n.nodeValue.trim()); return; }
        if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE' || n.dataset.lang) return;
        for (const c of n.childNodes) walk(c);
      };
      walk(document.body);
      return out;
    });
    for (const t of found) if (!['한국어', '언어 / Language / 言語'].includes(t)) left.add(`${name}: ${t}`);
    if (shot) await page.screenshot({ path: `critique/i18n/${lang}-${name}.png` });
  };
  await scan('menu');
  await page.click('[data-flow=settings]'); await scan('settings');
  await page.click('[data-flow=setback]');
  await page.click('[data-flow=collection]'); await scan('collection');
  await page.click('[data-flow=back]');
  await page.click('[data-flow=tutorial]');
  await scan('tut1');
  for (let ch = 2; ch <= 8; ch++) {
    await page.click('[data-tut=skip]'); await sim(3); await scan(`tut${ch}`);
    if (ch === 3 || ch === 4) { await act('pickCategory', ch === 3 ? 0 : 1); await sim(3); await scan(`tut${ch}-offer`); }
    if (ch === 8) { await page.click('[data-act=guide]'); await scan('guide'); }
  }
  await page.click('[data-tut=skip]'); await scan('tut-end');
  // 블록 93개의 상세 설명·예시 창
  const ids = BLOCKS.map((b) => b.id);
  const rest = await page.evaluate(async ([list]) => {
    const { tr } = await import('/src/i18n/index.js');
    const { BY_ID } = await import('/src/blocks/table.js');
    return list.flatMap((id) => [BY_ID[id].name, BY_ID[id].desc, BY_ID[id].limit].filter(Boolean).map(tr)).filter((t) => /[가-힣]/.test(t));
  }, [ids]);
  for (const t of rest) left.add(`블록: ${t}`);
  const miss = await page.evaluate(async () => (await import('/src/i18n/index.js')).missingText());
  for (const t of miss) left.add(`미번역: ${t}`);
  console.log(`== ${lang}: 남은 한글 ${left.size}개`);
  console.log([...left].join('\n'));
  bad += left.size;
  await g.assertClean();
  await g.close();
}
process.exit(bad ? 1 : 0);
