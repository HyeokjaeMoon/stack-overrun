/* 플레이 페이지 올리기: 이 저장소(HyeokjaeMoon/stack-overrun, 공개)의 GitHub Pages 가 main 의 루트를 그대로 보여 준다.
 * 이 스크립트는 언어 주소용 페이지(ko·en·ja.html)를 index.html 과 맞추고, 바뀌었으면 그 파일만 커밋한 뒤 main 을 푸시한다.
 * 사용: npm run deploy   → https://hyeokjaemoon.github.io/stack-overrun/  (반영까지 1~2분) */
import { execFileSync } from 'node:child_process';
import { copyFileSync, writeFileSync } from 'node:fs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
if (git('branch', '--show-current') !== 'main') throw new Error('main 브랜치에서만 올립니다.');

// GitHub Pages 는 en.html 을 /en 으로 연다
const pages = ['ko.html', 'en.html', 'ja.html'];
for (const p of pages) copyFileSync('index.html', p);
writeFileSync('.nojekyll', '');
const files = [...pages, '.nojekyll'];
git('add', '--', ...files);
if (git('status', '--porcelain', '--', ...files)) git('commit', '-m', '언어 주소 페이지 갱신', '--', ...files);
git('push', 'origin', 'main');
if (git('status', '--porcelain')) console.log('주의: 커밋하지 않은 변경은 올라가지 않았습니다.');
console.log(`올림: ${git('rev-parse', '--short', 'HEAD')} → https://hyeokjaemoon.github.io/stack-overrun/`);
