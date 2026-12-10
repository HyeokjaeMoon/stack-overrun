/* 블록 예시 화면 검사: 92개 모두 오류 없이 뜨는지, 몇 개는 화면을 저장: node tools/demo-check.mjs */
import fs from 'node:fs';
import { openGame } from './browser.mjs';
const g = await openGame({ capture: 1, flow: 'play' });
const { page } = g;
const bad = await page.evaluate(async () => {
  const { createDemo } = await import('/src/systems/06-code-editor/demo.js');
  const { BLOCKS } = await import('/src/blocks/table.js');
  window.__game.shopAct('openStack');
  const demo = window.__demo = createDemo(document.getElementById('ui'));
  const bad = [];
  for (const b of BLOCKS) { try { demo.show(b.id, 900, 300, 3840, 2160); for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); } catch (e) { bad.push(`${b.id}: ${e.message}`); } demo.hide(); }
  return bad;
});
console.log(`오류 ${bad.length}개`, bad.slice(0, 10).join('\n'));
fs.mkdirSync('critique/demo', { recursive: true });
for (const id of ['a01', 'a28', 'a31', 'c05', 's06']) {
  await page.evaluate((n) => window.__demo.show(n, 900, 300, 3840, 2160), id);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `critique/demo/${id}.png` });
  await page.evaluate(() => window.__demo.hide());
}
await g.assertClean();
await g.close();
process.exit(bad.length ? 1 : 0);
