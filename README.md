# Stack Overrun

버그 무리가 쏟아지는 낡은 컴퓨터 속 회로판에서, 레벨업마다 받은 코드 블록을 쌓아 나만의 무기를 짜며 15분을 버티고, 구글 로그인으로 리더보드에 기록을 올리는 탑다운 픽셀 생존 게임을 만든다.

> 처음이라면 [시작하기.md](시작하기.md)부터 보세요.
>
> 이 README는 시작용 뼈대다. 완성되면 만드는 에이전트가 실행법, 조작법, 측정 성능, 시스템별 최종 점수,
> 남은 문제를 채운다. 기획은 [docs/기획서.md](docs/기획서.md), 처음 지시문은 [PROMPT.md](PROMPT.md).

## 실행

```
npm run serve        # http://localhost:8099/
```

최신 데스크톱 브라우저에서 열린다(WebGL2).

## 측정과 캡처 도구 (처음 한 번: npm install && npm run setup)

| 명령 | 하는 일 |
|---|---|
| `npm run shoot -- --system 01-terrain --round r1` | 고정 카메라 스크린샷 → critique/shots/ |
| `npm run frames -- --input tools/inputs/walk-forward.json --round r1` | 입력 재생 연속 프레임 + 이벤트 기록 → critique/frames/ |
| `npm run perf -- --seconds 10` | 카메라별 프레임 시간(중앙값, p95, p99, 최악) |
| `npm run check` | src/ 에 금지된 에셋 불러오기가 없는지 검사 |

URL 옵션: `?cam=<카메라>` `?tier=low|medium|high|ultra` `?seed=<숫자>` `?capture=1`(도구 전용)

## 조작 (임시)

| 입력 | 동작 |
|---|---|
| 클릭 | 마우스 잠금 |
| 마우스 | 둘러보기 |
| W A S D / Shift | 이동 / 빠르게 |
| 1 ~ 9 | 카메라 프리셋으로 이동 |
| F3 | 디버그 표시 |

## 상태

[STATUS.md](STATUS.md)

## 라이선스

(정해서 적는다. 참고 이미지는 refs/SOURCES.md 에 출처가 있고 저장소에 포함되지 않는다.)
