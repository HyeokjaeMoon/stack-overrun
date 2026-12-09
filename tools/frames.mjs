/* 입력 재생 + 연속 프레임 캡처 + 이벤트 기록. critic-play 에 넘기는 입력이다.
 *   node tools/frames.mjs --input tools/inputs/walk-forward.json --round r1
 * 입력 파일 형식:
 *   { "camera": "start", "frames": 240, "every": 4,
 *     "keys": [ { "f": 0, "key": "KeyW", "down": true }, { "f": 120, "key": "KeyW", "down": false } ],
 *     "look": [ { "f": 30, "dx": 120, "dy": 0 } ],
 *     (actions 에는 { "f": 30, "click": "[data-cat=\"0\"]" }, { "drag": [a, b] }, { "hover": a }, { "call": ["giveBits", 100] } 도 된다)
 *     "stack": [["s01","a01"]], "actions": [ { "f": 90, "insert": [0, "a34"] }, { "f": 120, "stack": [["s01","m01","a01"]] } ] }
 * 결과: critique/frames/<입력이름>-<round>/
 *   f0000.png ...   every 틱마다 한 장
 *   sheet.png       번호를 붙인 한 장짜리 모아보기(최대 24칸)
 *   events.json     게임이 남긴 이벤트 전체(프레임 번호 포함)
 *   input.json      재생한 입력 사본 */
import fs from 'node:fs';
import path from 'node:path';
import { openGame, args, ROOT } from './browser.mjs';

if (!args.input) { console.error('--input <파일> 이 필요합니다.'); process.exit(1); }
const spec = JSON.parse(fs.readFileSync(path.resolve(ROOT, args.input), 'utf8'));
const every = Number(args.every || spec.every || 4);
const total = Number(args.frames || spec.frames || 240);
const name = path.basename(args.input, '.json');
const outDir = path.join(ROOT, 'critique', 'frames', `${name}-${args.round || 'r0'}`);
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const game = await openGame({ capture: 1, ...(spec.query || {}) });
const { page } = game;
if (spec.camera) await page.evaluate((n) => window.__game.setCamera(n), spec.camera);
await page.evaluate(() => window.__game.events.splice(0));
// 입력 파일의 stack: 시작할 때 끼울 스택. actions: 중간에 스택을 바꾸거나 블록을 끼워 본다.
if (spec.stack) await page.evaluate((s) => window.__game.setStack(s), spec.stack);
// 첫 장에 이전 화면이 남지 않게 진행 없이 한 번 그린다
await page.evaluate(() => window.__game.step(0));
const startFrame = await page.evaluate(() => window.__game.info().frame);

const keys = spec.keys || [], looks = spec.look || [];
const shots = [];
for (let f = 0; f <= total; f++) {
  for (const k of keys.filter((k) => k.f === f)) await page.evaluate(([c, d]) => window.__game.press(c, d), [k.key, k.down]);
  for (const a of (spec.actions || []).filter((a) => a.f === f)) {
    // click / drag / hover 는 화면의 실제 마우스 조작(CSS 선택자), call 은 window.__game 함수
    if (a.click) await page.click(a.click, { timeout: 3000 });
    else if (a.hover) await page.hover(a.hover, { timeout: 3000 });
    else if (a.drag) await page.dragAndDrop(a.drag[0], a.drag[1], { timeout: 3000 });
    else if (a.call) await page.evaluate(([n, ...p]) => window.__game[n](...p), a.call);
    else await page.evaluate((a) => (a.stack ? window.__game.setStack(a.stack) : window.__game.insert(a.insert[0], a.insert[1], a.insert[2])), a);
    // 조작 결과를 바로 그린다
    await page.evaluate(() => window.__game.step(0));
  }
  for (const l of looks.filter((l) => l.f === f)) await page.evaluate(([x, y]) => window.__game.look(x, y), [l.dx, l.dy]);
  if (f % every === 0) {
    const file = `f${String(f).padStart(4, '0')}.png`;
    await page.screenshot({ path: path.join(outDir, file) });
    shots.push({ f, file });
  }
  if (f < total) await page.evaluate(() => window.__game.step(1));
}

const events = await page.evaluate(() => window.__game.events.slice());
fs.writeFileSync(path.join(outDir, 'events.json'),
  JSON.stringify({ startFrame, every, total, events }, null, 1));
fs.writeFileSync(path.join(outDir, 'input.json'), JSON.stringify(spec, null, 2));
await game.assertClean();

// 모아보기: 같은 브라우저에서 이미지를 격자로 놓고 한 장으로 찍는다.
const pick = shots.filter((_, i) => i % Math.ceil(shots.length / 24) === 0).slice(0, 24);
const cells = pick.map((s) => {
  const b64 = fs.readFileSync(path.join(outDir, s.file)).toString('base64');
  return `<figure><img src="data:image/png;base64,${b64}"><figcaption>frame ${s.f}</figcaption></figure>`;
}).join('');
const sheet = await game.browser.newPage();
await sheet.setViewportSize({ width: 1920, height: 1080 });
await sheet.setContent(`<style>body{margin:0;background:#111;display:grid;grid-template-columns:repeat(6,1fr);gap:4px;padding:4px}
figure{margin:0;position:relative}img{width:100%;display:block}
figcaption{position:absolute;left:4px;top:2px;color:#fff;font:600 13px monospace;text-shadow:0 0 3px #000}</style>${cells}`);
await sheet.screenshot({ path: path.join(outDir, 'sheet.png'), fullPage: true });
await game.close();
console.log(`완료: ${path.relative(ROOT, outDir)}  (프레임 ${shots.length}장, 이벤트 ${events.length}건)`);
