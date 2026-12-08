/* 에셋 규칙 검사. src/ 안에서 금지된 불러오기 코드를 찾는다.
 *   node tools/check-assets.mjs
 * 금지 목록과 허용 파일은 game.config.json 의 assets 항목에서 온다.
 *   assets.policy = "zero"  → 외장 이미지, 모델, 소리 불러오기 전부 금지
 *   assets.policy = "mixed" → assets.allowFiles 에 적은 파일 안에서만 GLTFLoader 허용 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, CONFIG } from './serve.mjs';

const forbid = CONFIG.assets.forbid.map((s) => new RegExp(s));
const allowFiles = new Set((CONFIG.assets.allowFiles || []).map((f) => path.normalize(f)));
const hits = [];

function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    if (!/\.(js|mjs|ts|html|glsl|wgsl)$/.test(e.name)) continue;
    const rel = path.normalize(path.relative(ROOT, p));
    const lines = fs.readFileSync(p, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (/^\s*(\/\/|\*)/.test(line)) return; // 주석 줄은 건너뛴다
      for (const re of forbid) {
        if (!re.test(line)) continue;
        if (allowFiles.has(rel) && /GLTFLoader|\.glb/.test(line)) continue;
        hits.push(`${rel}:${i + 1}  ${line.trim()}`);
      }
    });
  }
}
walk(path.join(ROOT, 'src'));

if (hits.length) {
  console.error(`[실패] 에셋 규칙(${CONFIG.assets.policy}) 위반 ${hits.length}건:\n` + hits.map((h) => '  ' + h).join('\n'));
  process.exit(1);
}
console.log(`통과: src/ 에 금지된 불러오기 없음 (규칙: ${CONFIG.assets.policy})`);
