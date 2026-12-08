/* 프레임 시간 측정. 카메라마다 일정 시간씩 실제 루프를 돌려 간격을 잰다.
 *   node tools/perf.mjs --seconds 10
 *   node tools/perf.mjs --seconds 20 --tier ultra --cams start
 * 결과: 표 출력 + critique/perf/<시각>.json
 *
 * 읽는 법
 * - browser.mjs 가 vsync 를 끄므로 60fps 상한 없이 나온다. 목표 판정은
 *   "99퍼센타일이 1000/목표fps ms 이하"로 한다(60fps면 16.7ms).
 *   중앙값이 정확히 16.7 근처에 몰려 있으면 vsync가 안 꺼진 것이니 숫자를 믿지 않는다.
 * - 반드시 실제 GPU에서 잰다. browser.mjs 가 소프트웨어 렌더러면 멈춘다.
 * - 노트북은 전원 연결, 최고 성능 모드. 다른 무거운 프로그램은 끈다. */
import fs from 'node:fs';
import path from 'node:path';
import { openGame, args, ROOT, CONFIG, stamp } from './browser.mjs';

const seconds = Number(args.seconds || 10);
const game = await openGame({ sync: 1 }); // 프레임마다 GPU 완료를 기다린다(src/main.js 참고)
const { page } = game;
const names = args.cams ? String(args.cams).split(',') : CONFIG.cameras.map((c) => c.name);
const budget = 1000 / CONFIG.targetFps;
const q = (a, p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
const rows = [];

for (const name of names) {
  await page.evaluate((n) => window.__game.setCamera(n), name);
  await page.waitForTimeout(1500); // 셰이더 컴파일과 스트리밍이 끝나도록
  await page.evaluate(() => window.__game.frameTimes.splice(0));
  await page.waitForTimeout(seconds * 1000);
  const t = (await page.evaluate(() => window.__game.frameTimes.slice())).sort((a, b) => a - b);
  const info = await page.evaluate(() => window.__game.info());
  rows.push({
    camera: name, frames: t.length,
    median: q(t, 0.5), p95: q(t, 0.95), p99: q(t, 0.99), worst: t[t.length - 1] || 0,
    overBudget: t.filter((x) => x > budget).length,
    drawCalls: info.drawCalls, triangles: info.triangles,
  });
}
await game.assertClean();
await game.close();

const f = (x) => x.toFixed(1).padStart(6);
console.log(`\n목표 ${CONFIG.targetFps}fps = ${budget.toFixed(1)}ms, ${seconds}초씩`);
console.log('카메라            프레임  중앙값   p95    p99   최악  초과  draws   tris');
for (const r of rows) {
  console.log(`${r.camera.padEnd(16)} ${String(r.frames).padStart(6)} ${f(r.median)} ${f(r.p95)} ${f(r.p99)} ${f(r.worst)} ${String(r.overBudget).padStart(5)} ${String(r.drawCalls).padStart(6)} ${(r.triangles / 1e6).toFixed(2).padStart(5)}M`);
}
const pass = rows.every((r) => r.p99 <= budget);
console.log(pass ? '\n판정: 통과 (모든 카메라 p99가 예산 안)' : '\n판정: 미달 (p99가 예산을 넘는 카메라가 있음)');

const dir = path.join(ROOT, 'critique', 'perf');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, `${stamp()}.json`),
  JSON.stringify({ gpu: game.info.gpu, tier: game.info.tier, size: game.size, seconds, budget, pass, rows }, null, 2));
process.exit(pass ? 0 : 2);
