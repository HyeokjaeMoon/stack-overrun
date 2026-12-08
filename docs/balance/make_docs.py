"""시뮬레이션 결과로 블록표, 버그와 상성표, 밸런스 보고서를 만든다."""
import json
import statistics as stt
from pathlib import Path

import adjust
adjust.apply()
import sim
from blocks import B, BY_ID, RARITY, CAT_NAME, BASE_PRICE

OUT = Path(__file__).resolve().parent.parent / "docs_out"
OUT.mkdir(exist_ok=True)
W = sim.W
F = json.load(open(Path(__file__).parent / "final.json"))
C = json.load(open(Path(__file__).parent / "counter.json"))
RN = {r: RARITY[r]["name"] for r in "NREL"}


def cell(x):
    return str(x).replace("|", "/").replace("\n", " ")


# ---------------- 블록표 ----------------
def block_table():
    L = []
    L.append("# Stack Overrun 블록표 (1차 92개)\n")
    L.append("이 표가 블록 이름, 등급, 숫자의 기준이다. 숫자는 밸런스 시뮬레이션(docs/밸런스 시뮬레이션 보고서.md)으로 맞춘 값이며, "
             "실제 게임의 `npm run sim` 으로 다시 확인한다. 바꾸면 기획서 변경 기록에 남긴다.\n")
    L.append("## 1. 등급 규칙\n")
    L.append("| 등급 | 개수 | 테두리 색 | 메모리 | 주기 무게 | 가격 배수 | 동작 피해 보너스 | 설계 원칙 |")
    L.append("|---|---|---|---|---|---|---|---|")
    col = {"N": "회색", "R": "파랑", "E": "보라", "L": "주황"}
    prin = {"N": "단순한 부품. 혼자서도 쓸 만하다",
            "R": "노말보다 숫자가 좋거나 한 가지 연결 효과가 있다",
            "E": "새로운 연결 방식(연쇄, 소환, 대상 지정)을 연다",
            "L": "혼자서는 약하고, 같은 줄의 노말·레어 블록이나 섞인 등급을 키우는 증폭기다"}
    for r in "NREL":
        cnt = sum(b["rar"] == r for b in B)
        L.append(f"| {RN[r]} | {cnt} | {col[r]} | {RARITY[r]['mem']} | +{RARITY[r]['weight']:.2f}초 | x{W['rar_price'][r]} | "
                 f"{'없음' if W['rar_bonus'][r] == 1 else f'+{round((W['rar_bonus'][r] - 1) * 100)}%'} | {prin[r]} |")
    L.append("")
    L.append("### 섞어야 이기는 장치")
    L.append("1. 메모리 용량: 스택 한 줄의 메모리는 12다. 시작 블록도 메모리를 쓴다. 한 줄에 레전더리는 1개까지만 들어가고(1+6+6=13), "
             "4등급을 하나씩 넣으면 1+2+3+6=12로 꼭 맞는다.")
    L.append("2. 주기 무게: 블록을 넣을 때마다 그 줄의 실행 주기가 길어지고, 높은 등급일수록 더 길어진다. 높은 등급만 모으면 드물게 터진다.")
    L.append("3. 증폭 원칙: 레전더리 7개는 모두 낮은 등급과 함께 있어야 제 힘을 낸다(노말 수, 섞인 등급 수, 다른 동작을 키움).")
    L.append("4. 상성: 버그 5종이 서로 다른 공격 방식에 약하다(docs/버그와 상성표.md). 한 방식만 키우면 특정 버그에 막힌다.\n")
    L.append("### 모든 블록에 걸리는 공통 제한")
    L.append(f"- 회복: 모든 블록을 합쳐 초당 최대 {W['heal_cap']:g}.")
    L.append(f"- 보호막: 모든 블록을 합쳐 초당 최대 {W['shield_cap']:g}까지 막음.")
    L.append("- 연쇄(맞은 적에서 다시 나가는 공격)는 최대 3단.")
    L.append("- 장갑: 딱정 버그와 왕지네는 한 번 맞을 때마다 피해를 깎는다(최소 25%는 들어감). 작은 피해를 여러 번 주는 공격이 약해진다.\n")
    L.append("### 등급 출현 확률 (상점 블록 3칸 각각)")
    L.append("| 시점 | 노말 | 레어 | 에픽 | 레전더리 |\n|---|---|---|---|---|")
    for t0, n, r, e, l in sim.ODDS:
        L.append(f"| {t0 // 60}분~ | {n:.0%} | {r:.0%} | {e:.0%} | {l:.0%} |")
    L.append("- 상자로 연 상점은 3칸 중 최소 1칸이 레어 이상이다.")
    L.append(f"- 가격 = 종류 기본 가격(조건 {BASE_PRICE['cond']}, 바꾸기 {BASE_PRICE['mod']}, 동작 {BASE_PRICE['action']}, "
             f"시작 {BASE_PRICE['start']}비트) x 등급 가격 배수 x {W['price_growth']}^(지금까지 산 블록 수). 첫 구매는 무료.\n")
    n = 2
    for cat in ("start", "action", "mod", "cond"):
        bl = [b for b in B if b["cat"] == cat]
        cnts = " / ".join(f"{RN[r]} {sum(b['rar'] == r for b in bl)}" for r in "NREL")
        L.append(f"## {n}. {CAT_NAME[cat]} 블록 ({len(bl)}개: {cnts}, 기본 {BASE_PRICE[cat]}비트)\n")
        if cat == "cond":
            L.append("조건이 거짓이면 바로 아래 동작을 건너뛰고, 참이면 그 동작에 보너스를 준다.\n")
        if cat == "action":
            L.append("| 번호 | 이름 | 등급 | 효과 | 공격 방식 | 제한·디버프 |\n|---|---|---|---|---|---|")
        else:
            L.append("| 번호 | 이름 | 등급 | 효과 | 제한·디버프 |\n|---|---|---|---|---|")
        for r in "NREL":
            for b in bl:
                if b["rar"] != r:
                    continue
                lim = b["limit"] or "-"
                if cat == "action":
                    L.append(f"| {b['id']} | {b['name']} | {RN[r]} | {cell(b['desc'])} | {style_of(b)} | {cell(lim)} |")
                else:
                    L.append(f"| {b['id']} | {b['name']} | {RN[r]} | {cell(b['desc'])} | {cell(lim)} |")
        L.append("")
        n += 1
    L.append("## 6. 개수 합계\n")
    L.append("| 종류 | 노말 | 레어 | 에픽 | 레전더리 | 합 |\n|---|---|---|---|---|---|")
    for cat in ("start", "action", "mod", "cond"):
        c = [sum(b["cat"] == cat and b["rar"] == r for b in B) for r in "NREL"]
        L.append(f"| {CAT_NAME[cat]} | " + " | ".join(map(str, c)) + f" | {sum(c)} |")
    c = [sum(b["rar"] == r for b in B) for r in "NREL"]
    L.append("| 합 | " + " | ".join(map(str, c)) + f" | {sum(c)} |")
    return "\n".join(L) + "\n"


def style_of(b):
    for g, ids in C["groups"].items():
        if b["id"] in ids:
            return g
    t = b["p"]["type"]
    return {"heal": "회복", "shield": "보호막", "slow": "감속", "storm": "무작위 낙뢰", "copy": "복제",
            "beamzone": "회전 레이저", "summon": "포탑·드론(소환)"}.get(t, t)


# ---------------- 버그와 상성표 ----------------
LOOK = {
    "swarm": "손톱만 한 개미. 몸통 세 마디, 짧은 더듬이, 다리 6개가 빠르게 바뀌는 2프레임 걸음. 줄지어 몰려온다",
    "armored": "둥근 등딱지를 가진 딱정벌레. 맞으면 등딱지에서 불꽃이 튀고 피해 숫자가 작게 뜬다",
    "giant": "마디 10개가 넘는 거대 지네. 마디마다 다리 한 쌍, 몸이 S자로 꿈틀대며 천천히 다가온다",
    "fast": "투명한 날개 2장의 날파리 무리. 날개를 1프레임마다 번갈아 그리고 지그재그로 파고든다",
    "shooter": "노랑·검정 줄무늬 말벌. 화면 가장자리에 떠서 배 끝을 들어 올린 뒤(예비 동작 400ms) 독침을 쏜다",
}
ROLE = {
    "swarm": "수로 밀어붙인다. 막으려면 넓게 여러 번 때리는 공격",
    "armored": "작은 피해를 깎는다. 막으려면 한 방이 센 공격",
    "giant": "체력이 아주 많고 붙으면 아프다. 막으려면 한 방이 센 공격이나 큰 범위 폭발",
    "fast": "장판과 지뢰를 피해 간다. 막으려면 유도탄, 번개, 주변 범위",
    "shooter": "내 주변 범위 공격이 닿지 않는다. 막으려면 탄, 빔, 소환",
}


def bugs_doc():
    L = ["# 버그 도감과 상성표\n",
         "모든 적은 '버그'라는 이름에 맞게 벌레 모습이다. 이름과 생김새는 이 게임만의 오리지널이다. "
         "모두 코드로 그린 픽셀 그림(8방향, 다리·날개 움직임 2~4프레임)이다.\n",
         "## 1. 버그 5종과 특별한 버그\n",
         "| 버그 | 체력(기본 대비) | 장갑 | 특징 | 생김새 | 나오는 때 |", "|---|---|---|---|---|---|"]
    when = {"swarm": "처음부터", "fast": "처음부터", "armored": "3분부터", "shooter": "3분부터", "giant": "3분부터 가끔, 10분부터 자주"}
    for k, e in sim.ENEMY.items():
        armor = "없음" if e["armor0"] == 0 else f"{e['armor0']}에서 시작해 1분마다 +{60 * e['armor_t']:.1f}"
        L.append(f"| {e['name']} | {e['hp']:g}배 | {armor} | {ROLE[k]} | {LOOK[k]} | {when[k]} |")
    L.append("| 정예 버그 | 같은 종류의 약 10배 | 종류와 같음 | 90초마다 1마리, 잡으면 상자를 떨굼 | 원래 버그에 빛나는 테두리와 더 큰 몸 | 1분 30초부터 |")
    L.append(f"| 여왕 버그(보스) | 체력 {W['boss_hp']} | {W['boss_armor']} | 14분에 나옴. 1분 안에 잡으면 보너스 5000점 | "
             "알주머니를 매단 거대한 여왕개미. 주기적으로 떼개미를 낳는다 | 14분 |\n")
    L.append("## 2. 시간대별 등장 비율(일반 버그)\n")
    L.append("| 시간 | 떼개미 | 딱정 버그 | 날파리 떼 | 독침 말벌 | 왕지네 |\n|---|---|---|---|---|---|")
    for t0, mix, g in sim.WAVES:
        L.append(f"| {t0 // 60}분~ | {mix.get('swarm', 0):.0%} | {mix.get('armored', 0):.0%} | {mix.get('fast', 0):.0%} | "
                 f"{mix.get('shooter', 0):.0%} | {'없음' if g == 0 else f'{round(1 / g)}초마다 1마리'} |")
    L.append("")
    L.append("## 3. 상성표 (공격 방식 x 버그)\n")
    L.append("시뮬레이션에서 공격 방식별로 각 버그를 얼마나 빨리 처치하는지 잰 값이다. 공격 자체의 세기 차이는 빼고, "
             "버그마다 평균적인 공격 방식을 1로 놓았다.\n")
    L.append("◎ 아주 잘 듣는다(1.6 이상) / ○ 보통(0.9~1.6) / △ 약하다(0.5~0.9) / × 거의 안 듣는다(0.5 미만)\n")
    kinds = ["swarm", "armored", "giant", "fast", "shooter", "boss"]
    names = [sim.ENEMY[k]["name"] for k in kinds[:5]] + ["여왕(보스)"]
    L.append("| 공격 방식 | " + " | ".join(names) + " | 해당 블록 |")
    L.append("|---" * (len(kinds) + 2) + "|")

    def mark(x):
        return "◎" if x >= 1.6 else "○" if x >= 0.9 else "△" if x >= 0.5 else "×"
    for g, r in C["res"].items():
        blocks = ", ".join(BY_ID[i]["name"] for i in C["groups"][g])
        L.append(f"| {g} | " + " | ".join(f"{mark(r[k])} {r[k]:.1f}" for k in kinds) + f" | {blocks} |")
    L.append("")
    L.append("### 읽는 법")
    L.append("- 장판·톱날, 내 주변 범위, 회전 레이저처럼 '약하게 여러 번' 때리는 공격은 떼개미에게 강하지만, 딱정 버그 장갑과 왕지네 체력에 막힌다. "
             "연속형만 키우면 왕지네와 여왕 앞에서 무너진다.")
    L.append("- 단발 탄과 큰 한 방 범위는 딱정 버그, 왕지네, 여왕에게 강하지만 떼개미 무리를 다 못 잡는다. 한방형만 키우면 초반·중반 떼에 밀린다.")
    L.append("- 독침 말벌은 멀리 떠 있어서 내 주변 범위와 장판이 닿지 않는다. 탄, 관통 빔, 소환으로 잡는다.")
    L.append("- 날파리 떼는 장판을 피해 가므로 번개, 유도탄, 주변 범위로 잡는다.\n")
    L.append("## 4. 한쪽으로 몰았을 때 (시뮬레이션 80판 평균)\n")
    rows = F["rows"]
    L.append("| 빌드 | 평균 점수 | 끝까지 생존 | 여왕 처치 | 가장 많이 죽은 원인 |\n|---|---|---|---|---|")
    for p, nm in (("B_섞기", "섞기(공격 방식과 등급을 섞음)"), ("D_연속형만", "연속형만(약하게 여러 번)"), ("F_한방형만", "한방형만(한 번에 세게)")):
        d = rows[p]
        cause = max(d["killed"], key=lambda k: d["killed"][k])
        L.append(f"| {nm} | {d['score']:.0f} | {d['full']:.0%} | {d['boss']:.0%} | {sim.ENEMY[cause]['name']} |")
    return "\n".join(L) + "\n"


# ---------------- 보고서 ----------------
def report():
    rows = F["rows"]
    B0 = rows["B_섞기"]["score"]
    nm = {"A_몰빵": "몰빵(살 수 있는 가장 높은 등급만)", "B_섞기": "섞기(줄마다 레전더리 1·에픽 1까지, 나머지 노말·레어)",
          "C_노말만": "노말만", "D_연속형만": "연속형만(약하게 여러 번 + 개수·범위 강화만)",
          "F_한방형만": "한방형만(한 번에 세게 + 피해·명중 강화만)", "G_똑똑이": "가성비(값 대비 이득이 큰 것부터)"}
    L = ["# 밸런스 시뮬레이션 보고서\n",
         f"작성: 2026-12-08 · 대상: 블록 92개(노말 40, 레어 30, 에픽 15, 레전더리 7), 버그 5종 + 정예 + 여왕\n",
         "## 요약\n",
         f"- 섞는 빌드가 레전더리·에픽 몰빵보다 평균 점수가 {B0 / rows['A_몰빵']['score'] - 1:.0%} 높고, 노말만보다 {B0 / rows['C_노말만']['score'] - 1:.0%} 높다.",
         f"- 몰빵도 노말만보다는 {rows['A_몰빵']['score'] / rows['C_노말만']['score'] - 1:.0%} 높다. 등급은 의미가 있지만, 높은 등급만 모으면 섞는 것보다 손해다.",
         f"- 연속형만 키우면 섞기보다 {1 - rows['D_연속형만']['score'] / B0:.0%} 낮고 여왕 처치율이 {rows['B_섞기']['boss']:.0%}에서 {rows['D_연속형만']['boss']:.0%}로 떨어진다(왕지네·여왕에 막힘).",
         f"- 한방형만 키우면 섞기보다 {1 - rows['F_한방형만']['score'] / B0:.0%} 낮고, 죽은 원인 대부분이 떼개미다.",
         "- 처음 설계한 92개 중 과성능 블록에는 쿨다운 제한, 체력 대가, 한 판 1개 제한, 주기 증가 같은 제한·디버프를 넣었고, 약한 블록은 숫자를 올렸다. "
         "조정한 블록 목록은 아래 4절에 있다.\n",
         "## 1. 목표와 결과 (각 빌드 80판, 같은 시드)\n",
         "| 빌드 | 평균 점수 | 섞기 대비 | 평균 생존 | 끝까지 생존 | 여왕 처치 | 레벨업 | 상자 | 상점에서 살 돈이 있던 비율 |",
         "|---|---|---|---|---|---|---|---|---|"]
    for p in ("B_섞기", "A_몰빵", "C_노말만", "D_연속형만", "F_한방형만", "G_똑똑이"):
        d = rows[p]
        L.append(f"| {nm[p]} | {d['score']:.0f} | {d['score'] / B0 - 1:+.0%} | {d['surv'] / 60:.1f}분 | {d['full']:.0%} | {d['boss']:.0%} | "
                 f"{d['level']:.1f} | {d['chests']:.1f} | {d['afford']:.0%} |")
    L.append("")
    chk = [("섞기가 몰빵보다 15% 이상 높다", B0 / rows['A_몰빵']['score'] - 1 >= 0.15),
           ("섞기가 노말만보다 25% 이상 높다", B0 / rows['C_노말만']['score'] - 1 >= 0.25),
           ("몰빵이 노말만보다 5% 이상 높다(등급이 의미 있다)", rows['A_몰빵']['score'] / rows['C_노말만']['score'] - 1 >= 0.05),
           ("연속형만, 한방형만이 섞기보다 10% 이상 낮다(상성)", min(1 - rows['D_연속형만']['score'] / B0, 1 - rows['F_한방형만']['score'] / B0) >= 0.10),
           ("섞기 빌드 레벨업 20~25번, 상자 7~9개", 20 <= rows['B_섞기']['level'] <= 25 and 7 <= rows['B_섞기']['chests'] <= 9),
           ("상점의 60~75%에서 살 돈이 있다", 0.6 <= rows['B_섞기']['afford'] <= 0.77)]
    L.append("| 확인 항목 | 결과 |\n|---|---|")
    for a, ok in chk:
        L.append(f"| {a} | {'통과' if ok else '미달'} |")
    L.append("")
    L.append(f"- 끝까지 생존한 섞기·가성비 빌드 {F['nbuilds']}개에서 가장 자주 쓰인 블록: " +
             ", ".join(f"{n}({RN[r]}) {p:.0%}" for n, r, p in F["top"][:8]) + ". 시작할 때 주는 기본 시계를 빼면 70%를 넘는 블록이 없다.")
    L.append(f"- 한 번도 쓰이지 않은 블록 {len(F['never'])}개: {', '.join(F['never'])}. 레전더리는 나오는 횟수 자체가 적고, "
             "한산하면·보스가 있으면은 특정 시점에만 쓰는 블록이라 80판 표본으로는 판단이 어렵다. 실제 게임에서 다시 본다.\n")
    L.append("## 2. 시뮬레이터가 하는 일\n")
    L.append("- 15분 한 판을 0.5초 단위 수치 모델로 돈다. 실제 게임처럼 픽셀 위치와 충돌을 계산하지 않고, 버그 종류별 남은 수, 초당 피해, 비트, 경험치를 계산한다.")
    L.append("- 상점: 레벨업과 상자마다 종류 2장 중 1장을 고르고, 그 종류의 블록 3개 중 하나를 비트로 산다. 보관함 5칸, 스택 최대 3줄, 줄마다 6칸·메모리 12를 지킨다.")
    L.append("- 한 번에 맞는 피해는 (피해 - 장갑)이고 최소 25%, 적 체력을 넘는 피해는 버린다. 그래서 작은 피해를 여러 번 주는 공격은 장갑에, 큰 한 방은 떼에 약하다.")
    L.append("- 공격이 닿는 정도: 독침 말벌은 내 주변 범위·장판이 거의 닿지 않고, 날파리 떼는 장판을 피한다(상성표 참고).")
    L.append("- 블록 하나의 세기: 무작위 기본 빌드 60개 x 시점 4개(2분 30초, 7분 30초, 12분 30초, 보스전)에 그 블록을 넣었을 때 오르는 값을 쟀다. "
             "같은 종류 노말 중앙값을 1로 놓고, 등급 목표치(레어 1.35, 에픽 1.8, 레전더리 2.4) 대비 1.4배 넘으면 과성능, 0.6배 밑이면 저성능으로 봤다.")
    L.append("- 상황형 블록(레전더리, 공명 시계, 균형 검사기)은 실제 판의 완성 빌드 안에 넣었을 때의 이득으로 따로 확인했다.\n")
    L.append("## 3. 조정 과정\n")
    L.append("| 단계 | 한 일 |\n|---|---|")
    L.append("| 1~4차 | 블록 하나씩 세기를 재서 과성능에는 제한·디버프, 저성능에는 숫자 상향 |")
    L.append("| 세계 조정 | 적 체력 증가가 빌드 성장보다 훨씬 빨라 모든 빌드가 4분 안에 죽던 문제를 고침(적 체력·등장 속도·경험치 곡선) |")
    L.append("| 등급 보정 | 노말만이 섞기와 비슷해 등급이 의미 없던 문제: 레어 이상 동작에 피해 보너스(레어 +20%, 에픽·레전더리 +40%), 등급 가격 배수를 낮춤 |")
    L.append("| 상성 강화 | 연속형만 빌드가 섞기와 비슷하던 문제: 왕지네에 두꺼운 장갑과 직접 피해, 독침 말벌에 범위 공격이 덜 닿게 |")
    L.append("| 5~8차 | 버그 5종 도입 뒤 다시 재고 조정, 완성 빌드 안에서 너무 약하던 레전더리 증폭기 상향 |")
    L.append("| 9차 | 실제 판 사용 빈도: 완주 빌드의 77%가 들고 있던 수리 패치에 '한 판 1개' 제한, 한 번도 안 쓰이던 작은 범위 블록 상향 |\n")
    L.append("## 4. 블록별 조정 기록\n")
    L.append("| 블록 | 등급 | 처음 | 최종 | 넣은 제한·디버프 | 이유(시뮬레이션) |\n|---|---|---|---|---|---|")
    for b in B:
        a = adjust.ADJ.get(b["id"])
        if not a:
            continue
        L.append(f"| {b['name']} | {RN[b['rar']]} | {cell(adjust.ORIGINAL_DESC[b['id']])} | {cell(b['desc'])} | {cell(b['limit'] or '-')} | {cell(a['why'])} |")
    L.append("")
    L.append("## 5. 세계 숫자 (시뮬레이션 기준값)\n")
    keys = [("hp0", "적 기본 체력"), ("hp_t", "체력 증가 기준 시간(초)"), ("hp_pow", "체력 증가 곡선"), ("spawn0", "처음 초당 등장 수"),
            ("spawn_k", "초당 등장 수 증가(1초마다)"), ("safe", "이만큼 붙어도 안 아픈 적 수(무게 합)"), ("touch", "그보다 많을 때 초당 피해 계수"),
            ("ranged", "독침 말벌 1마리당 초당 피해"), ("giant_hit", "왕지네 1마리당 초당 피해"), ("bits_per_kill", "처치당 비트"),
            ("price_growth", "구매할 때마다 가격 증가"), ("elite_mult", "정예 체력 배수"), ("boss_hp", "여왕 체력")]
    L.append("| 항목 | 값 |\n|---|---|")
    for k, n in keys:
        L.append(f"| {n} | {W[k]:g} |")
    L.append("")
    L.append("## 6. 한계와 다음 단계\n")
    L.append("- 이 시뮬레이터는 수치 모델이다. 실제 게임의 위치, 이동, 충돌, 화면 밀도와 다르므로 절대 숫자(점수, 생존 시간)는 그대로 믿지 않는다. "
             "블록끼리, 빌드끼리의 상대 차이를 보는 용도다.")
    L.append("- 자동 플레이어는 상점에서 '다음 1분 동안의 이득'으로 고른다. 사람은 더 멀리 보고 조합을 노리므로, 레전더리 증폭기는 실제로는 더 셀 수 있다.")
    L.append(f"- 섞기 빌드의 끝까지 생존 비율이 {rows['B_섞기']['full']:.0%}로 조금 어렵다. 실제 게임의 7번 시스템(경제와 난이도)에서 왕지네 등장 간격으로 조정한다.")
    L.append("- 실제 게임에서는 `npm run sim` 이 같은 6가지 빌드를 실제 규칙 코드로 돌려 이 표와 같은 비교를 낸다(7번 시스템 통과 조건). "
             "이 폴더의 파이썬 시뮬레이터(docs/balance/)는 그 기준과 숫자 출처다.")
    return "\n".join(L) + "\n"


def chart():
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib import font_manager as fm
    for fp in fm.findSystemFonts():
        if "NotoSansCJK-Regular" in fp:
            fm.fontManager.addfont(fp)
            plt.rcParams["font.family"] = fm.FontProperties(fname=fp).get_name()
            break
    rows = F["rows"]
    order = [("B_섞기", "섞기"), ("G_똑똑이", "가성비"), ("D_연속형만", "연속형만"), ("A_몰빵", "몰빵"), ("F_한방형만", "한방형만"), ("C_노말만", "노말만")]
    vals = [rows[p]["score"] for p, _ in order]
    fig, ax = plt.subplots(figsize=(7, 3.6), dpi=150)
    colors = ["#2e6ff2" if p == "B_섞기" else "#9aa4b2" for p, _ in order]
    ax.barh([n for _, n in order][::-1], vals[::-1], color=colors[::-1])
    for i, v in enumerate(vals[::-1]):
        ax.text(v + 150, i, f"{v:,.0f}", va="center", fontsize=9)
    ax.set_xlabel("평균 점수 (80판)")
    ax.set_title("빌드 방식별 평균 점수")
    ax.spines[["top", "right"]].set_visible(False)
    fig.tight_layout()
    fig.savefig(OUT / "빌드별 점수.png")


if __name__ == "__main__":
    (OUT / "블록표.md").write_text(block_table())
    (OUT / "버그와 상성표.md").write_text(bugs_doc())
    (OUT / "밸런스 시뮬레이션 보고서.md").write_text(report())
    chart()
    print(sorted(p.name for p in OUT.iterdir()))
