#!/usr/bin/env bash
# 맥/리눅스용 첫 실행: 터미널에서  bash start-mac.sh
set -e
cd "$(dirname "$0")"
echo "[0/4] 비평 에이전트 설치(.claude/agents)"; mkdir -p .claude/agents && cp -f setup/agents/*.md .claude/agents/
echo "[1/4] npm 패키지 설치";      npm install
echo "[2/4] 캡처용 브라우저 설치"; npm run setup
echo "[3/4] 환경 점검";            npm run doctor || true
echo "[4/4] 게임 열기: http://localhost:8099/  (멈추려면 Ctrl+C)"
( sleep 1; (open http://localhost:8099/ 2>/dev/null || xdg-open http://localhost:8099/ 2>/dev/null) ) &
npm run serve
