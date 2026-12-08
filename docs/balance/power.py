"""블록 하나하나의 한계 기여도(넣었을 때 value 가 얼마나 오르는지) 측정."""
import random
import statistics as stt
from copy import deepcopy
import sim
import adjust
adjust.apply()
from blocks import B, BY_ID, RARITY

STATES = ((150, 0.9), (450, 0.7), (750, 0.45), (870, 0.8))


def fake_state(t, hp=0.8):
    st = dict(nk={k: 0.0 for k in sim.KINDS}, hp=hp * sim.W["player_hp"], bits=60 + t / 5, kills_ps=2 + t / 60, hits_ps=5 + t / 20)
    S = sim.ref_state(st, t - 60)
    S["boss"] = t >= sim.W["boss_t"]
    return S


def baseline(rng):
    acts = [b for b in B if b["cat"] == "action" and b["rar"] in "NR" and b["p"]["type"] not in ("heal", "shield", "slow")]
    starts = [BY_ID[i] for i in ("s01", "s02", "s07", "s03")]
    build = []
    for _ in range(rng.choice((1, 2))):
        line = {"start": rng.choice(starts), "units": [], "lmods": []}
        for _ in range(2):
            a = rng.choice(acts)
            u = {"act": a, "mods": [], "cond": None}
            mods = [m for m in B if m["cat"] == "mod" and m["rar"] in "NR" and m["p"].get("on") != "line" and sim.applies(m, a)]
            if mods and rng.random() < 0.5:
                u["mods"].append(rng.choice(mods))
            line["units"].append(u)
        while not (len(sim.line_blocks(line)) <= 4 and sum(RARITY[b["rar"]]["mem"] for b in sim.line_blocks(line)) <= 6):
            u = line["units"][-1]
            if u["mods"]:
                u["mods"].pop()
            else:
                line["units"].pop()
        build.append(line)
    return build


def gain(build, b, S):
    base = sim.value(build, S)
    best = 0.0
    if b["cat"] == "start":
        # 줄 하나를 이 시작 블록으로 돌렸을 때와, 그 줄이 거의 안 돌 때의 차이
        dead = dict(id="dead", rar="N", cat="start", p=dict(kind="timer", period=1e6))
        nb = deepcopy(build); nb[0]["start"] = b
        nd = deepcopy(build); nd[0]["start"] = dead
        return sim.value(nb, S) - sim.value(nd, S)
    for nb, _ in sim.placements(build, b, 0):
        best = max(best, sim.value(nb, S) - base)
    return best


def measure(nbase=60, seed=7, blocks=None):
    rng = random.Random(seed)
    bases = [baseline(rng) for _ in range(nbase)]
    states = [fake_state(t, h) for t, h in STATES]
    out = {}
    for b in (blocks or B):
        gs = []
        for S in states:
            for bl in bases:
                gs.append(gain(bl, b, S))
        out[b["id"]] = stt.mean(gs)
    return out


TARGET = {"N": 1.0, "R": 1.35, "E": 1.8, "L": 2.4}


def table(power):
    """같은 종류 노말 중앙값 x 등급 목표 배수 대비 비율."""
    rows = []
    for c in ("start", "action", "mod", "cond"):
        nmed = stt.median(power[b["id"]] for b in B if b["cat"] == c and b["rar"] == "N")
        for b in B:
            if b["cat"] != c:
                continue
            ref = nmed * TARGET[b["rar"]]
            rows.append((b["rar"], b["id"], b["name"], c, power[b["id"]], power[b["id"]] / ref if ref else 0, ref))
    return rows


def counter_profile():
    """동작 블록 하나만 넣은 줄의 버그 종류별 초당 피해 비율(상성표 재료)."""
    S = fake_state(600)
    prof = {}
    for b in B:
        if b["cat"] != "action" or b["p"]["type"] in ("heal", "shield", "slow", "copy", "storm"):
            continue
        line = {"start": BY_ID["s01"], "units": [{"act": b, "mods": [], "cond": None}], "lmods": []}
        R = sim.eval_build([line], S)
        # 종류별 "처치 속도": 초당 피해 / 그 종류 체력 / 그 종류 수
        prof[b["id"]] = {k: R["crowd"][k] / S["E"][k]["hp"] / max(S["nk"][k], 1) for k in sim.KINDS}
        prof[b["id"]]["boss"] = R["boss"]
    return prof


if __name__ == "__main__":
    import sys
    p = measure()
    for r, i, name, cat, v, ratio, med in table(p):
        flag = "과성능" if ratio > 1.4 else ("저성능" if ratio < 0.6 else "")
        print(f"{r} {i} {name:10s} {cat:6s} {v:7.3f} x{ratio:4.2f} {flag}")
