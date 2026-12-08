/* 고정 카메라 스크린샷. critic-visual 에 넘기는 입력이다.
 *   node tools/shoot.mjs --system 01-terrain --round r1
 *   node tools/shoot.mjs --system 01-terrain --round r2 --cams start,overlook --warm 90
 * 결과: critique/shots/<system>-<round>/<카메라>.png + meta.json
 * 같은 시드, 같은 카메라, 같은 틱 수로 찍으므로 라운드끼리 그대로 비교할 수 있다. */
import fs from 'node:fs';
import path from 'node:path';
import { openGame, args, ROOT, CONFIG } from './browser.mjs';

const system = args.system || 'scene';
const round = args.round || 'r0';
const warm = Number(args.warm || 60);
const outDir = path.join(ROOT, 'critique', 'shots', `${system}-${round}`);
fs.mkdirSync(outDir, { recursive: true });

const game = await openGame({ capture: 1 });
const names = args.cams ? String(args.cams).split(',') : CONFIG.cameras.map((c) => c.name);
const meta = { system, round, warm, seed: CONFIG.seed, gpu: game.info.gpu, tier: game.info.tier, size: game.size, shots: [] };

for (const name of names) {
  await game.page.evaluate((n) => window.__game.setCamera(n), name);
  const frame = await game.page.evaluate((k) => window.__game.step(k), warm);
  const file = path.join(outDir, `${name}.png`);
  await game.page.screenshot({ path: file });
  const info = await game.page.evaluate(() => window.__game.info());
  meta.shots.push({ camera: name, frame, drawCalls: info.drawCalls, triangles: info.triangles });
  console.log(`  ${name}.png  (frame ${frame}, draws ${info.drawCalls})`);
}
fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify(meta, null, 2));
await game.assertClean();
await game.close();
console.log(`완료: ${path.relative(ROOT, outDir)}`);
