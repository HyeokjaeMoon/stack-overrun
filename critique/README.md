# critique/

비평 루프의 기록이 쌓이는 곳.

- `NN-시스템-rK.md`: 비평 에이전트가 낸 결과(점수, 주요 문제, 사소한 문제, 지난 라운드 대비). 지우지 않는다.
- `shots/`: `tools/shoot.mjs` 결과. 커밋하지 않는다.
- `frames/`: `tools/frames.mjs` 결과(연속 프레임, sheet.png, events.json). 커밋하지 않는다.
- `perf/`: `tools/perf.mjs` 결과. 커밋하지 않는다.

비평 결과 파일 머리에는 항상 이 네 줄을 둔다.

```
시스템: 01-terrain
라운드: r2
입력: critique/shots/01-terrain-r2/ (meta.json의 gpu, tier)
점수: N/10
```
