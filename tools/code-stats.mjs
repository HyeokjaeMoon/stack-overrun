/* 저장소의 글 파일 규모를 센다(README 의 '규모' 표). node tools/code-stats.mjs
 * git 이 추적하는 파일만, 글꼴·그림 같은 이진 파일은 뺀다. */
import fs from 'node:fs';
import { execSync } from 'node:child_process';

const GROUPS = [
  ['게임 코드 (src/*.js)', (f) => /^src\/.*\.js$/.test(f)],
  ['검사·측정 도구 (tools/*.mjs)', (f) => /^tools\/.*\.mjs$/.test(f)],
  ['설정·입력·기타 (HTML, JSON, 실행 스크립트)', (f) => f !== 'package-lock.json' && /\.(html|json|bat|sh)$/.test(f) && !f.startsWith('docs/')],
  ['문서 (Markdown)', (f) => /\.md$/.test(f) && !f.startsWith('critique/')],
  ['비평 기록 (critique/*.md)', (f) => /^critique\/.*\.md$/.test(f)],
];
const files = execSync('git -c core.quotepath=false ls-files -z', { encoding: 'utf8' }).split('\0').filter((f) => f && fs.existsSync(f));
const num = (n) => n.toLocaleString('en-US');
const total = [0, 0, 0, 0, 0];
console.log('| 구분 | 파일 | 줄 | 빈 줄 제외 | 글자 | 공백 제외 글자 |\n|---|---:|---:|---:|---:|---:|');
for (const [name, match] of GROUPS) {
  const row = [0, 0, 0, 0, 0];
  for (const f of files.filter(match)) {
    const text = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
    const lines = text.replace(/\n$/, '').split('\n');
    row[0] += 1; row[1] += lines.length; row[2] += lines.filter((l) => l.trim()).length;
    row[3] += [...text].length; row[4] += [...text.replace(/\s/g, '')].length;
  }
  row.forEach((v, i) => { total[i] += v; });
  console.log(`| ${name} | ${row.map(num).join(' | ')} |`);
}
console.log(`| **합계** | ${total.map((v) => `**${num(v)}**`).join(' | ')} |`);
