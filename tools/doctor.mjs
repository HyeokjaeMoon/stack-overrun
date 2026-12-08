/* 실행 환경 점검: npm run doctor
 * Node.js 버전, 설치된 도구, 비평 에이전트 파일, 기획 문서가 다 있는지 보고 빠진 것을 알려 준다. */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let bad = 0;
const ok = (m) => console.log(`  [통과] ${m}`);
const no = (m, fix) => { bad++; console.log(`  [필요] ${m}\n         → ${fix}`); };
const opt = (m, fix) => console.log(`  [선택] ${m}\n         → ${fix}`);
const has = (cmd) => { try { return execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return null; } };

console.log('\nStack Overrun 실행 환경 점검\n');

const major = Number(process.versions.node.split('.')[0]);
major >= 18 ? ok(`Node.js ${process.versions.node}`) : no(`Node.js ${process.versions.node} (18 이상 필요)`, 'https://nodejs.org 에서 LTS 버전 설치');

fs.existsSync(path.join(ROOT, 'node_modules', 'playwright'))
  ? ok('npm 패키지(playwright) 설치됨')
  : no('npm 패키지가 아직 없음', '이 폴더에서 npm install');

let chromium = false;
try {
  const { chromium: c } = await import('playwright');
  chromium = fs.existsSync(c.executablePath());
} catch { /* 패키지 없음 */ }
chromium ? ok('캡처용 브라우저(Chromium) 설치됨') : no('캡처용 브라우저가 아직 없음', 'npm run setup');

const claude = has('claude --version');
claude ? ok(`Claude Code ${claude}`) : no('Claude Code 를 찾지 못함', 'https://code.claude.com/docs/en/quickstart 의 설치 방법을 따른 뒤 새 터미널에서 claude --version 확인');

for (const f of ['.claude/agents/critic-visual.md', '.claude/agents/critic-play.md', 'PROMPT.md', 'CLAUDE.md',
  'docs/기획서.md', 'docs/블록표.md', 'docs/버그와 상성표.md', 'docs/밸런스 시뮬레이션 보고서.md']) {
  fs.existsSync(path.join(ROOT, f)) ? ok(f) : no(`${f} 없음`, f.startsWith('.claude') ? 'start-windows.bat(또는 start-mac.sh)를 실행하면 setup/agents 에서 복사됨' : '시작 세트 zip 을 다시 풀기');
}

const py = has('python3 --version') || has('python --version');
py ? ok(`${py} (기준 시뮬레이터 docs/balance/ 용)`) : opt('파이썬 없음', '기준 시뮬레이터를 직접 돌릴 때만 필요. 게임 개발에는 필요 없음');

opt('그래픽카드', '비평 루프는 실제 GPU 가 있어야 한다. npm run serve 로 연 뒤 F3 을 눌러 GPU 이름이 실제 그래픽카드인지 확인');

console.log(bad ? `\n필요한 항목 ${bad}개를 먼저 해결하세요.\n` : '\n모두 준비됐습니다. 시작하기.md 의 3단계로 넘어가세요.\n');
process.exit(bad ? 1 : 0);
