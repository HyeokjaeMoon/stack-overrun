/* 첫 화면(로딩) 확인: 캡처가 아닌 보통 접속으로 열어 중간 화면을 찍고, 끝나면 사라지고 메뉴가 뜨는지 본다.
 *   node tools/boot-check.mjs [--shot 폴더] */
import fs from 'node:fs';
import { chromium } from 'playwright';
import { args } from './browser.mjs';
import { startServer } from './serve.mjs';
const { server, port } = await startServer(0);
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
let ok = true;
for (const [path, tag] of [['', 'ko'], ['en', 'en']]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('favicon.ico')) errors.push(`${m.text()} ${m.location().url}`); });
  await page.goto(`http://127.0.0.1:${port}/${path}`);
  for (const ms of [500, 1300, 2300]) {
    await page.waitForTimeout(ms - (ms === 500 ? 0 : ms === 1300 ? 500 : 1300));
    if (args.shot) { fs.mkdirSync(args.shot, { recursive: true }); await page.screenshot({ path: `${args.shot}/${tag}-${ms}.png` }); }
  }
  await page.waitForSelector('#boot.done', { state: 'attached', timeout: 15000 });
  const menu = await page.locator('[data-flow=start]').isVisible();
  console.log(tag, '로딩 끝, 메뉴', menu ? '보임' : '안 보임', '오류', errors.length, errors.join(' | '));
  ok &&= menu && !errors.length;
  await page.close();
}
await browser.close();
server.close();
console.log(ok ? '판정: 통과' : '판정: 실패');
process.exit(ok ? 0 : 1);
