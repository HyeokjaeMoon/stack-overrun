@echo off
chcp 65001 > nul
cd /d "%~dp0"
echo [0/4] 비평 에이전트 설치(.claude\agents)
if not exist ".claude\agents" mkdir ".claude\agents"
copy /Y "setup\agents\*.md" ".claude\agents\" > nul
echo [1/4] npm 패키지 설치
call npm install || goto :fail
echo [2/4] 캡처용 브라우저 설치
call npm run setup || goto :fail
echo [3/4] 환경 점검
call npm run doctor
echo [4/4] 게임 열기: http://localhost:8099/  (멈추려면 Ctrl+C)
start "" http://localhost:8099/
call npm run serve
goto :eof
:fail
echo.
echo 설치 중 문제가 생겼습니다. 위 메시지를 확인하고 시작하기.md 의 "막혔을 때"를 보세요.
pause
