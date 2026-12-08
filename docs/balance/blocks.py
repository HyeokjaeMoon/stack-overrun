"""Stack Overrun 블록 92개 정의 (1차 설계값).

필드
- id, name, cat(start/action/mod/cond), rar(N/R/E/L), desc(효과 설명), limit(제한/디버프 설명, 조정 단계에서 채움)
- p: 시뮬레이터가 읽는 숫자

숫자는 내부 해상도 480x270 기준. 피해량은 기본 적(처음 체력 12)을 기준으로 잡았다.
"""

RARITY = {
    "N": {"name": "노말", "mem": 1, "weight": 0.04, "price": 1.0},
    "R": {"name": "레어", "mem": 2, "weight": 0.06, "price": 1.6},
    "E": {"name": "에픽", "mem": 3, "weight": 0.10, "price": 2.5},
    "L": {"name": "레전더리", "mem": 6, "weight": 0.16, "price": 4.0},
}
CAT_NAME = {"start": "시작", "action": "동작", "mod": "바꾸기", "cond": "조건"}
BASE_PRICE = {"cond": 20, "mod": 25, "action": 30, "start": 40}

B = []


def blk(id, name, cat, rar, desc, **p):
    B.append({"id": id, "name": name, "cat": cat, "rar": rar, "desc": desc, "limit": "", "p": p})


# ---------------- 시작 블록 16 (N8 R5 E2 L1) ----------------
blk("s01", "기본 시계", "start", "N", "0.8초마다 이 줄을 실행", kind="timer", period=0.8)
blk("s02", "느린 시계", "start", "N", "1.2초마다 실행, 이 줄 피해 +25%", kind="timer", period=1.2, line_dmg=1.25)
blk("s03", "걸음 시계", "start", "N", "움직이는 동안 0.9초마다 실행", kind="timer", period=0.9, active="moving")
blk("s04", "비상 신호", "start", "N", "내가 맞을 때 실행(무적 시간 동안 1번)", kind="hurt", cap=1.6)
blk("s05", "줍기 신호", "start", "N", "데이터 조각을 주울 때 실행(초당 최대 2번)", kind="pickup", cap=2.0)
blk("s06", "처치 신호", "start", "N", "적을 처치할 때 실행(초당 최대 2번)", kind="kill", cap=2.0)
blk("s07", "박자 시계", "start", "N", "1.0초마다 실행, 4번째마다 이 줄 피해 2배", kind="timer", period=1.0, line_dmg=1.25)
blk("s08", "냉각 시계", "start", "N", "0.65초마다 실행, 대신 이 줄 블록 무게 1.5배", kind="timer", period=0.65, weight_mult=1.5)
blk("s09", "정지 시계", "start", "R", "멈춰 있는 동안 0.4초마다 실행", kind="timer", period=0.4, active="still")
blk("s10", "연속 처치 신호", "start", "R", "적을 처치할 때 실행(초당 최대 4번)", kind="kill", cap=4.0)
blk("s11", "명중 신호", "start", "R", "다른 줄 공격이 맞을 때 실행(초당 최대 3번, 연쇄 1단 사용)", kind="hit", cap=3.0)
blk("s12", "위기 시계", "start", "R", "0.8초마다 실행, 내 체력이 절반 이하면 0.4초마다", kind="timer", period=0.8, low_period=0.4)
blk("s13", "파도 시계", "start", "R", "0.8초마다 실행, 주변 적 100마리 이상이면 0.5초마다", kind="timer", period=0.8, crowd_period=0.5)
blk("s14", "반사 신호", "start", "E", "1.5초마다 실행, 내가 맞으면 즉시 3번 실행", kind="timer", period=1.5, hurt_burst=3)
blk("s15", "공명 시계", "start", "E", "다른 줄이 실행될 때 함께 실행(초당 최대 4번)", kind="echo", cap=4.0)
blk("s16", "오버클럭 시계", "start", "L", "0.3초마다 실행. 이 줄에 노말 블록이 2개 미만이면 1.2초마다", kind="timer", period=0.3, overclock=True)

# ---------------- 동작 블록 34 (N14 R11 E6 L3) ----------------
blk("a01", "탄 발사", "action", "N", "가장 가까운 적에게 탄 1발, 피해 10", type="proj", dmg=10, n=1)
blk("a02", "쌍발", "action", "N", "탄 2발, 각 피해 7", type="proj", dmg=7, n=2)
blk("a03", "산탄", "action", "N", "부채꼴로 탄 5발, 각 피해 4", type="proj", dmg=4, n=5, acc=0.55)
blk("a04", "지뢰 놓기", "action", "N", "발밑에 지뢰, 밟으면 반경 16 피해 25", type="area", dmg=25, r=16, eff=0.7)
blk("a05", "원형 파동", "action", "N", "반경 32 파동, 피해 8", type="area", dmg=8, r=32)
blk("a06", "궤도 방패", "action", "N", "탄 2개가 2초 동안 내 주위를 돎, 닿으면 피해 6", type="zone", dps=6, r=24, dur=2, eff=0.5)
blk("a07", "짧은 칼날", "action", "N", "앞쪽 반원 반경 20, 피해 14", type="area", dmg=14, r=20, eff=0.5)
blk("a08", "불씨 장판", "action", "N", "2초 동안 반경 24 장판, 초당 피해 4", type="zone", dps=4, r=24, dur=2)
blk("a09", "전기 펄스", "action", "N", "반경 48 펄스, 피해 5", type="area", dmg=5, r=48)
blk("a10", "직선 탄", "action", "N", "탄 1발, 피해 12, 1마리 관통", type="proj", dmg=12, n=1, pierce=1)
blk("a11", "수리 패치", "action", "N", "체력 1 회복", type="heal", heal=1.0)
blk("a12", "끈끈이", "action", "N", "2초 동안 반경 32 적 이동 -30%", type="slow", r=32, dur=2, slow=0.3)
blk("a13", "정전기", "action", "N", "번개가 적 2마리를 잇는다, 피해 6", type="chain", dmg=6, n=2)
blk("a14", "투척 상자", "action", "N", "느린 상자 1개, 피해 18", type="proj", dmg=18, n=1, acc=0.5)
blk("a15", "번개 잇기", "action", "R", "번개가 적 3마리를 잇는다, 피해 12", type="chain", dmg=12, n=3)
blk("a16", "관통 빔", "action", "R", "한 방향 직선 관통, 피해 15", type="beam", dmg=15)
blk("a17", "감속 장판", "action", "R", "2초 동안 반경 40 적 이동 -40%", type="slow", r=40, dur=2, slow=0.4)
blk("a18", "회전 톱날", "action", "R", "톱날 2개가 2초 동안 돎, 초당 피해 10", type="zone", dps=10, r=28, dur=2, eff=0.5)
blk("a19", "산성 웅덩이", "action", "R", "3초 동안 반경 32, 초당 피해 8", type="zone", dps=8, r=32, dur=3)
blk("a20", "유도 미사일", "action", "R", "적을 따라가는 미사일 1발, 피해 16", type="proj", dmg=16, n=1, acc=1.0)
blk("a21", "냉기 파동", "action", "R", "반경 40 피해 6, 1초 동안 이동 -30%", type="area", dmg=6, r=40, slow=0.3, dur=1)
blk("a22", "화염 분사", "action", "R", "앞쪽 반경 40에 3번, 각 피해 5", type="area", dmg=15, r=40, eff=0.5)
blk("a23", "보호막", "action", "R", "피해 5를 막는 보호막(최대 20까지 쌓임)", type="shield", shield=5, cap=20)
blk("a24", "분열 탄", "action", "R", "탄 1발 피해 9, 맞으면 작은 탄 3개로 갈라짐(각 4, 연쇄 1단 사용)", type="proj", dmg=9, n=1, split=3, split_dmg=4)
blk("a25", "연발 포탑", "action", "R", "4초 동안 초당 피해 6을 쏘는 포탑(최대 2개)", type="summon", dps=6, dur=4, max=2)
blk("a26", "지연 폭탄", "action", "E", "1초 뒤 반경 48 폭발, 피해 40", type="area", dmg=40, r=48, eff=0.85)
blk("a27", "미니 드론", "action", "E", "8초 동안 초당 피해 10을 쏘는 드론(최대 3대)", type="summon", dps=10, dur=8, max=3)
blk("a28", "블랙홀", "action", "E", "2초 동안 반경 48로 적을 끌어모으며 초당 피해 12", type="zone", dps=12, r=48, dur=2, gather=1.3)
blk("a29", "회전 레이저", "action", "E", "1.5초 동안 회전하는 레이저, 초당 피해 20", type="beamzone", dps=20, dur=1.5)
blk("a30", "흡수 장", "action", "E", "반경 56 피해 6, 맞힌 적 10마리당 체력 1", type="area", dmg=6, r=56, lifesteal=0.1)
blk("a31", "번개 폭풍", "action", "E", "번개가 적 6마리를 잇는다, 피해 10", type="chain", dmg=10, n=6)
blk("a32", "데이터 폭풍", "action", "L", "이 줄의 노말 블록 수만큼 화면에 낙뢰, 각 반경 16 피해 30", type="storm", dmg=30, r=16)
blk("a33", "핵심 복제", "action", "L", "이 줄에서 가장 강한 다른 동작을 한 번 더 실행, 크기·피해 1.5배(레전더리는 복제 못 함)", type="copy", mult=1.5)
blk("a34", "붕괴 코어", "action", "L", "반경 80 대폭발, 피해 120", type="area", dmg=120, r=80)

# ---------------- 바꾸기 블록 26 (N11 R9 E4 L2) ----------------
P = ("proj",)
blk("m01", "3갈래로", "mod", "N", "탄·빔·번개가 3방향으로, 각 피해 -30%", on=("proj", "beam", "chain"), count_mult=3, dmg_mult=0.7)
blk("m02", "크기 2배", "mod", "N", "범위 2배(반지름 1.41배), 피해 -20%", on=("area", "zone", "slow"), area_mult=2.0, dmg_mult=0.8)
blk("m03", "관통 +2", "mod", "N", "탄이 적 2마리를 더 뚫음", on=P, pierce_add=2)
blk("m04", "뒤로도 한 발", "mod", "N", "반대 방향으로 한 번 더", on=("proj", "beam"), count_add=1)
blk("m05", "위력 +20%", "mod", "N", "피해 +20%", on="any", dmg_mult=1.2)
blk("m06", "빠른 탄", "mod", "N", "탄 명중률 +15%", on=P, acc_add=0.15)
blk("m07", "길게", "mod", "N", "지속 시간 1.5배", on=("zone", "summon", "slow", "beamzone"), dur_mult=1.5)
blk("m08", "연쇄 +1", "mod", "N", "번개가 1마리 더 이어짐", on=("chain",), chain_add=1)
blk("m09", "분산", "mod", "N", "탄 1개 추가, 피해 -15%", on=P, count_add=1, dmg_mult=0.85)
blk("m10", "무거운 탄", "mod", "N", "피해 +40%, 이 줄 주기 +0.1초", on="any", dmg_mult=1.4, line_cycle=0.10)
blk("m11", "가벼운 탄", "mod", "N", "피해 -20%, 이 줄 주기 -0.05초", on="any", dmg_mult=0.8, line_cycle=-0.05)
blk("m12", "2번 반복", "mod", "R", "0.1초 간격으로 2번 실행", on="any", exec_mult=2.0)
blk("m13", "튕김", "mod", "R", "맞으면 가까운 적에게 1번 튐(연쇄 1단 사용)", on=P, bounce=1)
blk("m14", "유도", "mod", "R", "탄이 적을 따라감(명중률 100%)", on=P, acc_set=1.0)
blk("m15", "작은 폭발", "mod", "R", "이 공격으로 처치하면 반경 20 피해 8", on="any", on_kill_area=(8, 20))
blk("m16", "독 묻히기", "mod", "R", "3초 동안 원래 피해의 50%를 더 줌", on="any", dmg_mult=1.5)
blk("m17", "치명타", "mod", "R", "20% 확률로 피해 3배", on="any", dmg_mult=1.4)
blk("m18", "8방향", "mod", "R", "탄이 8방향으로, 각 피해 -50%", on=("proj", "beam"), count_set=8, dmg_mult=0.5)
blk("m19", "연쇄 +2", "mod", "R", "번개가 2마리 더 이어짐", on=("chain",), chain_add=2)
blk("m20", "넓은 장판", "mod", "R", "장판과 지속 범위 반지름 1.5배", on=("zone", "slow", "beamzone"), area_mult=2.25)
blk("m21", "강적 조준", "mod", "E", "체력이 가장 많은 적을 노리고 피해 +50%(보스 2배)", on="any", dmg_mult=1.5, boss_mult=2.0)
blk("m22", "처치 폭발", "mod", "E", "이 공격으로 처치하면 반경 24 피해 20(연쇄 1단 사용)", on="any", on_kill_area=(20, 24))
blk("m23", "시간 늘이기", "mod", "E", "지속 시간 2배, 소환 최대 수 +1", on=("zone", "summon", "slow", "beamzone"), dur_mult=2.0, max_add=1)
blk("m24", "동시 실행", "mod", "E", "두 번째로 가까운 적에게도 똑같이 실행", on="any", exec_mult=1.8)
blk("m25", "최적화 컴파일러", "mod", "L", "이 줄의 노말·레어 동작 효과 +60%(에픽·레전더리에는 적용 안 됨)", on="line", compiler=1.6)
blk("m26", "무한 재귀", "mod", "L", "이 줄의 모든 동작을 한 번 더 실행. 노말 블록이 3개 이상일 때만 작동", on="line", recursion=2.0, need_normals=3)

# ---------------- 조건 블록 16 (N7 R5 E3 L1) ----------------
# 조건이 거짓이면 바로 아래 동작을 건너뛰고, 참이면 그 동작에 보너스.
blk("c01", "약한 적 있으면", "cond", "N", "반경 80 안에 체력 절반 이하 적이 있으면 참, 참이면 아래 동작 피해 +40%", src="const", prob=0.75, bonus=1.4)
blk("c02", "붐비면", "cond", "N", "주변 적 10마리 이상이면 참, 참이면 아래 동작 피해 +60%", src="crowd", bonus=1.6)
blk("c03", "한산하면", "cond", "N", "주변 적 5마리 이하면 참, 참이면 아래 동작 피해 +80%", src="sparse", bonus=1.8)
blk("c04", "움직이는 중이면", "cond", "N", "움직이는 중이면 참, 참이면 아래 동작 피해 +30%", src="const", prob=0.7, bonus=1.3)
blk("c05", "멈춰 있으면", "cond", "N", "멈춰 있으면 참, 참이면 아래 동작 피해 2배", src="const", prob=0.3, bonus=2.0)
blk("c06", "체력이 가득하면", "cond", "N", "내 체력이 95% 이상이면 참, 참이면 아래 동작 피해 +60%", src="fullhp", bonus=1.6)
blk("c07", "2번째마다", "cond", "N", "이 줄이 2번 실행될 때마다 참, 참이면 아래 동작 피해 2.1배", src="const", prob=0.5, bonus=2.1)
blk("c08", "위기면", "cond", "R", "내 체력이 절반 이하면 참, 참이면 아래 동작 피해 2배", src="lowhp", bonus=2.0)
blk("c09", "3번째마다", "cond", "R", "이 줄이 3번 실행될 때마다 참, 참이면 아래 동작 피해 3.5배", src="const", prob=1 / 3, bonus=3.5)
blk("c10", "보스가 있으면", "cond", "R", "보스가 있으면 참, 참이면 아래 동작 피해 2.5배", src="boss", bonus=2.5)
blk("c11", "명중했으면", "cond", "R", "바로 위 동작이 맞혔으면 참, 참이면 아래 동작 피해 +60%", src="const", prob=0.8, bonus=1.6)
blk("c12", "비트 많으면", "cond", "R", "비트 100 이상이면 참, 참이면 아래 동작 피해 +50%", src="bits", bonus=1.5)
blk("c13", "정예가 있으면", "cond", "E", "정예 버그가 화면에 있으면 참, 참이면 아래 동작 피해 3배", src="const", prob=0.2, bonus=3.0, no_skip=True)
blk("c14", "연쇄 감지", "cond", "E", "이번 실행에 연쇄가 일어났으면 참, 참이면 아래 동작 피해 +50%·연쇄 +1", src="const", prob=0.6, bonus=1.5, chain_add=1)
blk("c15", "전력 집중", "cond", "E", "항상 참, 아래 동작 피해 +80%, 대신 이 줄 다른 동작 피해 -20%", src="const", prob=1.0, bonus=1.8, others=0.8)
blk("c16", "균형 검사기", "cond", "L", "이 줄에 4등급이 모두 있으면 참, 참이면 아래 동작 피해 2배·이 줄 주기 -20%", src="balance", bonus=2.0, cycle_mult=0.8)

BY_ID = {b["id"]: b for b in B}


def check():
    from collections import Counter
    c = Counter(b["rar"] for b in B)
    assert c == {"N": 40, "R": 30, "E": 15, "L": 7}, c
    assert len(BY_ID) == len(B) == 92
    return Counter((b["cat"], b["rar"]) for b in B)


if __name__ == "__main__":
    print(check())
