/* 테스트용 공개 페이지 올리기: 게임 파일(index.html, src/, game.config.json, .nojekyll)만
 * 공개 저장소 HyeokjaeMoon/stack-overrun-play 의 main 에 올린다. 개발 저장소(비공개)의 다른 내용은 올라가지 않는다.
 * 사용: npm run deploy   → https://hyeokjaemoon.github.io/stack-overrun-play/  (반영까지 1~2분) */
import { execSync } from 'node:child_process';
import { mkdtempSync, cpSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const REPO = 'https://github.com/HyeokjaeMoon/stack-overrun-play.git';
const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'pipe', encoding: 'utf8' }).trim();
const src = process.cwd();
const dir = mkdtempSync(path.join(tmpdir(), 'so-play-'));
try {
  run(`git clone --depth 1 ${REPO} .`, dir);
  for (const f of ['src']) rmSync(path.join(dir, f), { recursive: true, force: true });
  for (const f of ['index.html', 'src', 'game.config.json']) if (existsSync(path.join(src, f))) cpSync(path.join(src, f), path.join(dir, f), { recursive: true });
  // 언어 주소: GitHub Pages 는 en.html 을 /en 으로 연다
  for (const lang of ['ko', 'en', 'ja']) cpSync(path.join(src, 'index.html'), path.join(dir, `${lang}.html`));
  writeFileSync(path.join(dir, '.nojekyll'), '');
  const sha = run('git rev-parse --short HEAD', src);
  run('git add -A', dir);
  if (!run('git status --porcelain', dir)) { console.log('바뀐 것 없음'); process.exit(0); }
  run(`git -c user.name=HyeokjaeMoon -c user.email=HyeokjaeMoon@users.noreply.github.com commit -m "개발 ${sha} 반영"`, dir);
  run('git push origin HEAD:main', dir);
  console.log(`올림: 개발 ${sha} → https://hyeokjaemoon.github.io/stack-overrun-play/`);
} finally { rmSync(dir, { recursive: true, force: true }); }
