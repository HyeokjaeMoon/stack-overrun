# 밸런스 시뮬레이터 (파이썬, 기준용)

실제 게임 코드가 아니라 숫자와 판정 방식의 기준이다. 실제 게임은 `npm run sim` 으로 같은 비교를 한다.

- blocks.py: 블록 92개 처음 설계값
- adjust.py: 시뮬레이션으로 바꾼 숫자, 제한·디버프, 세계 숫자(최종값은 여기)
- sim.py: 15분 한 판 수치 모델(버그 5종, 장갑, 상성, 상점, 보관함, 스택)
- power.py: 블록 하나의 세기 측정 / context.py: 완성 빌드 안에서의 이득
- batch.py: 빌드 방식별 여러 판 / final.py: 최종 80판 비교 / make_docs.py: 블록표·상성표·보고서 생성

실행(파이썬 3.10+, matplotlib 은 그래프에만 필요):
```
python3 final.py        # 약 2분, final.json 생성
python3 counter.py      # 상성표 counter.json 생성
python3 make_docs.py    # docs_out/ 에 문서 생성
```
