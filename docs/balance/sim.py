"""Stack Overrun 밸런스 시뮬레이터 (수치 모델).

실제 게임의 픽셀 충돌을 돌리지 않고, 15분 한 판을 0.5초 단위 수치 모델로 돈다.
- 버그 5종: 종류마다 체력, 장갑(한 번 맞을 때 깎이는 피해), 위치 상성이 다르다. 시간에 따라 섞이는 비율이 바뀐다.
- 공격: 블록 조합으로 종류별 초당 피해와 단일 대상 피해(보스, 정예)를 계산한다.
  한 번에 주는 피해는 (피해 - 장갑) 이고 최소 15%, 적 체력을 넘는 피해는 버려진다(과잉 피해).
- 경제: 처치 → 경험치/비트, 레벨업·상자 → 상점(종류 2택 → 블록 3택), 보관함 5칸, 스택 최대 3줄, 줄마다 6칸·메모리 12.
목적은 블록끼리, 빌드 방식끼리의 상대 차이를 보는 것이다. 절대 숫자는 실제 게임과 다르다.
"""
import math
import random
from copy import deepcopy

from blocks import B, BY_ID, RARITY, BASE_PRICE

W = dict(
    dt=0.5, length=900,
    screen=480 * 270, clust=4.0,
    spawn0=1.2, spawn_k=1 / 28,
    hp0=12.0, hp_t=110.0, hp_pow=1.25,
    safe=50, touch=0.02, cap=350, ranged=0.03,
    player_hp=100.0,
    bits_per_kill=1.25,
    xp_a=6.0, xp_b=4.0, xp_pow=1.35,
    elite_every=90, elite_mult=40, elite_window=12,
    boss_t=840, boss_hp=25000, boss_armor=4,
    price_growth=1.06, sell_back=0.5, storage=5,
    lines=3, slots=6, mem=12,
    heal_cap=99.0, shield_cap=10.0, armor_floor=0.25, giant_hit=0.0,
    rar_bonus=dict(N=1.0, R=1.0, E=1.0, L=1.0), rar_price=dict(N=1.0, R=1.6, E=2.5, L=4.0),
)

# ---------------- 버그 5종과 상성 ----------------
# hp: 기본 체력 배수, armor: 장갑(시간에 따라 증가), touch: 붙었을 때 위험도, pos: 공격 방식별 위치 상성
ENEMY = {
    "swarm":   dict(name="떼개미", hp=0.45, armor0=0, armor_t=0, touch=0.8,
                    desc="손톱만 한 개미 버그. 약하지만 줄지어 떼로 몰려온다"),
    "armored": dict(name="딱정 버그", hp=1.5, armor0=2, armor_t=1 / 110, touch=1.2,
                    desc="단단한 등딱지가 한 번 맞을 때마다 피해를 깎는다"),
    "giant":   dict(name="왕지네", hp=22.0, armor0=5, armor_t=1 / 90, touch=6.0,
                    desc="마디가 많은 거대 지네. 체력이 매우 많고 느리며, 붙으면 아프다"),
    "fast":    dict(name="날파리 떼", hp=0.7, armor0=0, armor_t=0, touch=1.3,
                    desc="빠르게 지그재그로 파고들어 장판과 지뢰를 피해 간다"),
    "shooter": dict(name="독침 말벌", hp=1.0, armor0=1, armor_t=1 / 200, touch=0.0,
                    desc="멀리 떠서 독침을 쏜다. 내 주변 범위 공격이 닿지 않는다"),
}
# 공격 방식 x 버그 종류: 맞힐 수 있는 정도(위치 상성)
POS = {
    "proj":     dict(swarm=1.0, armored=1.0, giant=1.0, fast=0.7, shooter=1.0),
    "beam":     dict(swarm=1.0, armored=1.0, giant=1.0, fast=0.8, shooter=1.0),
    "chain":    dict(swarm=1.0, armored=1.0, giant=1.0, fast=1.0, shooter=0.8),
    "area":     dict(swarm=1.0, armored=1.0, giant=1.0, fast=0.8, shooter=0.15),
    "zone":     dict(swarm=1.0, armored=1.0, giant=1.0, fast=0.3, shooter=0.15),
    "beamzone": dict(swarm=1.0, armored=1.0, giant=1.0, fast=0.8, shooter=0.6),
    "summon":   dict(swarm=1.0, armored=1.0, giant=1.0, fast=0.8, shooter=1.0),
    "storm":    dict(swarm=1.0, armored=1.0, giant=0.6, fast=0.6, shooter=1.0),
}
# 시간대별 등장 비율(일반 버그), 거대 버그는 따로 초당 등장 수
WAVES = [  # (시작 시각, {종류: 비율}, 거대 버그 초당)
    (0,   dict(swarm=0.70, armored=0.00, fast=0.30, shooter=0.00), 0.0),
    (180, dict(swarm=0.50, armored=0.20, fast=0.20, shooter=0.10), 1 / 20),
    (360, dict(swarm=0.40, armored=0.25, fast=0.15, shooter=0.20), 1 / 10),
    (600, dict(swarm=0.35, armored=0.30, fast=0.15, shooter=0.20), 1 / 6),
]
KINDS = list(ENEMY)

ODDS = [(0, 0.60, 0.28, 0.10, 0.02), (300, 0.48, 0.30, 0.17, 0.05), (600, 0.38, 0.30, 0.22, 0.10)]
CATS = ["start", "action", "mod", "cond"]
POOL = {(c, r): [b for b in B if b["cat"] == c and b["rar"] == r] for c in CATS for r in "NREL"}


def base_hp(t):
    return W["hp0"] * (1 + t / W["hp_t"]) ** W["hp_pow"]


def wave(t):
    return [w for w in WAVES if w[0] <= t][-1]


def enemy_stats(kind, t):
    e = ENEMY[kind]
    return dict(hp=base_hp(t) * e["hp"], armor=e["armor0"] + e["armor_t"] * t)


def spawn(t):
    """종류별 초당 등장 수"""
    _, mix, giant = wave(t)
    total = W["spawn0"] + t * W["spawn_k"]
    out = {k: total * mix.get(k, 0.0) for k in KINDS}
    out["giant"] = giant
    return out


def xp_need(k):
    return W["xp_a"] + W["xp_b"] * k ** W["xp_pow"]


def price(b, bought):
    if bought == 0:
        return 0
    return BASE_PRICE[b["cat"]] * W["rar_price"][b["rar"]] * W["price_growth"] ** bought


def hit(d, E):
    """한 번 맞을 때 실제 피해: 장갑을 빼고(최소 15%), 체력을 넘는 만큼은 버린다."""
    return min(max(W["armor_floor"] * d, d - E["armor"]), E["hp"])


# ---------------- 빌드 구조 ----------------
def line_blocks(line):
    out = [line["start"]] + list(line["lmods"])
    for u in line["units"]:
        out.append(u["act"])
        out.extend(u["mods"])
        if u["cond"]:
            out.append(u["cond"])
    return out


def line_ok(line):
    bl = line_blocks(line)
    return len(bl) <= W["slots"] and sum(RARITY[b["rar"]]["mem"] for b in bl) <= W["mem"]


def applies(mod, act):
    on = mod["p"].get("on")
    return on == "any" or (isinstance(on, tuple) and act["p"]["type"] in on)


def area_hits(n, r, area_mult=1.0):
    if n <= 0:
        return 0.0
    frac = W["clust"] * math.pi * r * r * area_mult / W["screen"]
    return min(n, max(0.5 * min(n, 1.0), n * frac))


def cond_prob(c, S, line):
    p = c["p"]
    src = p["src"]
    n = S["n"]
    if src == "const":
        return p["prob"]
    if src == "crowd":
        return min(1.0, n / p.get("crowd_n", 100))
    if src == "sparse":
        return max(0.0, 1 - n / p.get("sparse_n", 40))
    if src == "fullhp":
        th = p.get("hp_th", 0.95)
        return max(0.0, min(1.0, (S["hpf"] - (th - 0.1)) / 0.1))
    if src == "lowhp":
        return 1.0 if S["hpf"] < 0.5 else 0.0
    if src == "boss":
        return 1.0 if S["boss"] else 0.0
    if src == "bits":
        return 1.0 if S["bits"] >= 100 else 0.0
    if src == "balance":
        rs = {b["rar"] for b in line_blocks(line)}
        return 1.0 if len(rs) >= p.get("need_kinds", 4) else 0.0
    raise ValueError(src)


def target_share(S, focus_big):
    """한 대상씩 노리는 공격이 종류별로 맞는 비율."""
    w = {}
    for k in KINDS:
        n = S["nk"][k]
        if focus_big:
            w[k] = n * S["E"][k]["hp"]
        else:
            w[k] = n * (1.6 if k == "giant" else 1.0)
    tot = sum(w.values()) or 1.0
    return {k: w[k] / tot for k in KINDS}


def unit_value(u, S, line, rate, normals):
    """한 번 실행했을 때 값(소환은 초당). crowd 는 종류별 피해 dict."""
    a = u["act"]
    p = a["p"]
    t = p["type"]
    n = S["n"]
    dens = min(1.0, n / 150)
    mods = [m for m in u["mods"] if applies(m, a)]

    def g(k):
        return [m["p"][k] for m in mods if k in m["p"]]

    dm = (math.prod(g("dmg_mult")) if g("dmg_mult") else 1.0) * W["rar_bonus"][a["rar"]]
    am = math.prod(g("area_mult")) if g("area_mult") else 1.0
    durm = math.prod(g("dur_mult")) if g("dur_mult") else 1.0
    ex = math.prod(g("exec_mult")) if g("exec_mult") else 1.0
    bossm = math.prod(g("boss_mult")) if g("boss_mult") else 1.0
    focus_big = bool(g("boss_mult"))
    chain_add = sum(g("chain_add"))
    out = dict(crowd={k: 0.0 for k in KINDS}, boss=0.0, hits=0.0, heal=0.0, shield=0.0, slow=0.0, self=0.0, sustained=False)

    c = u["cond"]
    cf, pf = 1.0, 1.0
    if c:
        pr = cond_prob(c, S, line)
        b = c["p"]["bonus"]
        if c["p"].get("no_skip"):
            cf = (1 - pr) + pr * b
        else:
            cf, pf = pr * b, pr
        chain_add += pr * c["p"].get("chain_add", 0)

    E = S["E"]
    BOSS = dict(hp=1e9, armor=W["boss_armor"])

    def single(hits_total, dmg_one, prop):
        sh = target_share(S, focus_big)
        for k in KINDS:
            out["crowd"][k] += hits_total * sh[k] * POS[prop][k] * hit(dmg_one, E[k])
        out["hits"] += hits_total

    if t in ("proj", "beam", "chain"):
        cnt = p.get("n", 1) if t == "proj" else 1.0
        if g("count_set"):
            cnt = g("count_set")[0]
        for x in g("count_mult"):
            cnt *= x
        cnt += sum(g("count_add"))
        dmg = p["dmg"] * dm
        if t == "proj":
            acc = p.get("acc", 0.75)
            homing = bool(g("acc_set"))
            if homing:
                acc = max(acc, max(g("acc_set")))
            acc = min(1.0, acc + sum(g("acc_add")))
            for x in g("acc_mult"):
                acc *= x
            pierce = p.get("pierce", 0) + sum(g("pierce_add"))
            bounce = sum(g("bounce"))
            hits_total = cnt * acc * (1 + pierce * dens * 0.8 + bounce * dens * 0.9)
            prop = "proj"
            if homing:  # 유도탄은 날쌘 버그도 맞힌다
                sh = target_share(S, focus_big)
                for k in KINDS:
                    out["crowd"][k] += hits_total * sh[k] * hit(dmg, E[k])
                out["hits"] += hits_total
            else:
                single(hits_total, dmg, prop)
            if p.get("split"):
                sh_hits = cnt * acc * p["split"] * dens * 0.6
                single(sh_hits, p["split_dmg"] * dm, "proj")
            out["boss"] = cnt * acc * hit(dmg, BOSS) * bossm
        elif t == "beam":
            single(cnt * (1 + 4 * dens), dmg, "beam")
            out["boss"] = cnt * hit(dmg, BOSS) * bossm
        else:
            links = p["n"] + chain_add
            single(cnt * (1 + (links - 1) * min(1.0, n / 40)), dmg, "chain")
            out["boss"] = hit(dmg, BOSS) * bossm
    elif t == "area":
        eff = p.get("eff", 1.0)
        dmg = p["dmg"] * dm
        for k in KINDS:
            h = area_hits(S["nk"][k], p["r"], am) * eff * POS["area"][k]
            out["crowd"][k] += h * hit(dmg, E[k])
            out["hits"] += h
        out["boss"] = hit(dmg, BOSS) * bossm * eff
        if p.get("slow"):
            out["slow"] = p["slow"] * p["dur"] * durm
        if p.get("lifesteal"):
            out["heal"] = out["hits"] * p["lifesteal"]
    elif t in ("zone", "beamzone"):
        dur = p["dur"] * durm
        tick = p["dps"] * dm * 0.25
        for k in KINDS:
            if t == "zone":
                h = area_hits(S["nk"][k], p["r"], am) * p.get("eff", 0.6) * p.get("gather", 1.0) * POS["zone"][k]
            else:
                h = (1 + 4 * dens) * math.sqrt(am) * (S["nk"][k] / max(n, 1)) * POS["beamzone"][k]
            out["crowd"][k] += h * dur * 4 * hit(tick, E[k])
            out["hits"] += h * dur
        out["boss"] = dur * 4 * hit(tick, BOSS) * (0.8 if t == "zone" else 0.5) * bossm
        if p.get("slow"):
            cov = min(1.0, p["r"] ** 2 * am / 40 ** 2) * 0.8
            out["slow"] = p["slow"] * dur * cov
    elif t == "slow":
        cov = min(1.0, p["r"] ** 2 * am / 40 ** 2) * 0.8
        out["slow"] = p["slow"] * p["dur"] * durm * cov
    elif t == "heal":
        out["heal"] = p["heal"] * dm
    elif t == "shield":
        out["shield"] = p["shield"] * dm
    elif t == "summon":
        mx = p["max"] + sum(g("max_add"))
        active = min(mx, rate * pf * ex * p["dur"] * durm)
        shot = p["dps"] * dm * 0.5
        mult = cf / max(pf, 1e-9) if pf > 0 else 0.0
        single(active * 2 * 0.9 * mult, shot, "summon")
        out["boss"] = active * 2 * 0.9 * hit(shot, BOSS) * bossm * mult
        out["sustained"] = True
        return out
    elif t == "storm":
        dmg = p["dmg"] * dm
        for k in KINDS:
            h = normals * area_hits(S["nk"][k], p["r"]) * POS["storm"][k]
            out["crowd"][k] += h * hit(dmg, E[k])
            out["hits"] += h
        out["boss"] = normals * 0.3 * hit(dmg, BOSS) * bossm
    elif t == "copy":
        return out
    else:
        raise ValueError(t)

    for dmgk, rad in g("on_kill_area"):
        tot = sum(out["crowd"].values())
        for k in KINDS:
            kills = out["crowd"][k] / E[k]["hp"]
            extra = kills * area_hits(S["nk"][k], rad) * 0.5
            out["crowd"][k] += extra * hit(dmgk, E[k])
            out["hits"] += extra

    for k in KINDS:
        out["crowd"][k] *= ex * cf
    for k in ("boss", "heal", "shield"):
        out[k] *= ex * cf
    for k in ("hits", "slow"):
        out[k] *= ex * pf
    out["self"] = p.get("self_dmg", 0) * ex * pf
    return out


def line_rate(line, S, W_line, other_rates=0.0):
    st = line["start"]["p"]
    kind = st["kind"]
    normals = sum(1 for b in line_blocks(line) if b["rar"] == "N")
    cyc = 1.0
    for u in line["units"]:
        c = u["cond"]
        if c and c["p"]["src"] == "balance" and cond_prob(c, S, line) > 0:
            cyc *= c["p"]["cycle_mult"]
    for m in line["lmods"]:
        cyc *= m["p"].get("cycle_mult_line", 1.0)
    floor = 1 / (0.15 + W_line)
    if kind == "timer":
        P = st["period"]
        if st.get("overclock") and normals < st.get("need_normals", 2):
            P = st.get("slow_period", 1.2)
        if st.get("low_period") and S["hpf"] < 0.5:
            P = st["low_period"]
        if st.get("crowd_period"):
            f = min(1.0, S["n"] / 100)
            P = P * (1 - f) + st["crowd_period"] * f
        act = {"moving": 0.7, "still": 0.3}.get(st.get("active"), 1.0)
        r = act / ((P + W_line) * cyc)
        if st.get("hurt_burst"):
            r += min(floor, st["hurt_burst"] * S["hurt_ps"])
        return min(r, st.get("max_rate", 99))
    if kind == "kill":
        return min(st["cap"], S["kills_ps"], floor)
    if kind == "hurt":
        return min(st["cap"], S["hurt_ps"], floor)
    if kind == "pickup":
        return min(st["cap"], S["kills_ps"] * 0.9, floor)
    if kind == "hit":
        return min(st["cap"], S["hits_ps"] * 0.5, floor)
    if kind == "echo":
        return min(st["cap"], other_rates * st.get("echo", 0.6), floor)
    raise ValueError(kind)


def eval_build(build, S):
    R = dict(crowd={k: 0.0 for k in KINDS}, boss=0.0, heal=0.0, shield=0.0, slowv=[], self=0.0, hits=0.0)
    order = sorted(range(len(build)), key=lambda i: build[i]["start"]["p"]["kind"] == "echo")
    rates_done = 0.0
    for i in order:
        line = build[i]
        bl = line_blocks(line)
        normals = sum(1 for b in bl if b["rar"] == "N")
        wm = line["start"]["p"].get("weight_mult", 1.0)
        W_line = sum(RARITY[b["rar"]]["weight"] for b in bl[1:]) * wm + sum(b["p"].get("line_cycle", 0.0) for b in bl)
        W_line = max(0.0, W_line)
        rate = line_rate(line, S, W_line, rates_done)
        rates_done += rate
        ldm = line["start"]["p"].get("line_dmg", 1.0)
        comp, rec = 1.0, 1.0
        for m in line["lmods"]:
            if "compiler" in m["p"]:
                comp *= m["p"]["compiler"]
            if "recursion" in m["p"] and normals >= m["p"]["need_normals"]:
                rec *= m["p"]["recursion"]
        focus = [u for u in line["units"] if u["cond"] and u["cond"]["p"].get("others")]
        vals = []
        for u in line["units"]:
            v = unit_value(u, S, line, rate, normals)
            f = ldm * rec
            if u["act"]["rar"] in "NR":
                f *= comp
            for fu in focus:
                if fu is not u:
                    f *= fu["cond"]["p"]["others"]
            for k in KINDS:
                v["crowd"][k] *= f
            for k in ("boss", "heal", "shield"):
                v[k] *= f
            vals.append((u, v))
        for u, v in vals:
            if u["act"]["p"]["type"] == "copy":
                cands = [(uu, vv) for uu, vv in vals if uu is not u and uu["act"]["rar"] != "L"]
                if cands:
                    uu, vv = max(cands, key=lambda x: sum(x[1]["crowd"].values()))
                    m = u["act"]["p"]["mult"]
                    v["crowd"] = {k: vv["crowd"][k] * m for k in KINDS}
                    v["boss"], v["hits"], v["sustained"] = vv["boss"] * m, vv["hits"] * m, vv["sustained"]
        for u, v in vals:
            mr = u["act"]["p"].get("max_rate")
            mul = 1.0 if v["sustained"] else (min(rate, mr) if mr else rate)
            for k in KINDS:
                R["crowd"][k] += v["crowd"][k] * mul
            for k in ("boss", "heal", "shield", "hits", "self"):
                R[k] += v[k] * mul
            if v["slow"]:
                R["slowv"].append(min(0.9, v["slow"] * rate))
    s = 1.0
    for x in R["slowv"]:
        s *= (1 - x)
    R["slow"] = 1 - s
    R["shield"] = min(R["shield"], W["shield_cap"])
    R["heal"] = min(R["heal"], W["heal_cap"])
    return R


def intake_of(nk, slow):
    melee = sum(nk[k] * ENEMY[k]["touch"] for k in KINDS if k != "giant")
    return (W["touch"] * max(0.0, melee - W["safe"]) * (1 - slow * 0.6) + W["ranged"] * nk["shooter"]
            + W["giant_hit"] * nk["giant"] * (1 - slow * 0.4))


def value(build, S):
    R = eval_build(build, S)
    sp = spawn(S["t"])
    kills = 0.0
    for k in KINDS:
        need = sp[k] * 1.3 + S["nk"][k] / 20 + (0.05 if k == "giant" else 0.0)
        kr = R["crowd"][k] / S["E"][k]["hp"]
        # 필요한 만큼까지는 온전히, 넘치는 처치 속도는 10%만 쳐준다(과잉 화력)
        kills += (min(kr, need) + 0.1 * max(0.0, kr - need)) / max(need, 0.05) * S["danger"][k]
    intake = intake_of(S["nk"], R["slow"])
    net = intake + R["self"] - R["heal"] - min(R["shield"], intake)
    return kills - 1.5 * net + 0.02 * R["boss"] / base_hp(S["t"])


# ---------------- 배치 ----------------
def placements(build, b, storage_room, pool=()):
    out = []
    cat = b["cat"]
    if cat == "start":
        for i, line in enumerate(build):
            nb = deepcopy(build)
            old = nb[i]["start"]
            nb[i]["start"] = b
            if line_ok(nb[i]) and storage_room >= 1:
                out.append((nb, [old]))
        if len(build) < W["lines"] and build:
            for j in range(len(build)):
                nu = len(build[j]["units"])
                for k in range(1, nu):
                    for idx in (list(range(nu - k, nu)), list(range(k))):
                        nb = deepcopy(build)
                        moved = [nb[j]["units"][x] for x in idx]
                        nb[j]["units"] = [u for x, u in enumerate(nb[j]["units"]) if x not in idx]
                        nb.append({"start": b, "units": moved, "lmods": []})
                        if line_ok(nb[-1]) and line_ok(nb[j]):
                            out.append((nb, []))
            for a in pool:
                if a["cat"] == "action":
                    nb = deepcopy(build)
                    nb.append({"start": b, "units": [{"act": a, "mods": [], "cond": None}], "lmods": []})
                    out.append((nb, [], a))
        return out
    for i in range(len(build)):
        if cat == "action":
            nb = deepcopy(build)
            nb[i]["units"].append({"act": b, "mods": [], "cond": None})
            if line_ok(nb[i]):
                out.append((nb, []))
        elif cat == "mod" and b["p"].get("on") == "line":
            if any(m["id"] == b["id"] for m in build[i]["lmods"]):
                continue
            nb = deepcopy(build)
            nb[i]["lmods"].append(b)
            if line_ok(nb[i]):
                out.append((nb, []))
        else:
            for j, u in enumerate(build[i]["units"]):
                if cat == "mod" and not applies(b, u["act"]):
                    continue
                if cat == "cond" and u["cond"] is not None:
                    continue
                nb = deepcopy(build)
                if cat == "mod":
                    nb[i]["units"][j]["mods"].append(b)
                else:
                    nb[i]["units"][j]["cond"] = b
                if line_ok(nb[i]):
                    out.append((nb, []))
    return out


def removals(build):
    out = []
    for i, line in enumerate(build):
        for j, m in enumerate(line["lmods"]):
            nb = deepcopy(build)
            nb[i]["lmods"].pop(j)
            out.append((nb, [m]))
        for j, u in enumerate(line["units"]):
            if len(build) == 1 and len(line["units"]) == 1:
                continue
            nb = deepcopy(build)
            nu = nb[i]["units"].pop(j)
            out.append((nb, [nu["act"]] + nu["mods"] + ([nu["cond"]] if nu["cond"] else [])))
            for k, m in enumerate(u["mods"]):
                nb = deepcopy(build)
                nb[i]["units"][j]["mods"].pop(k)
                out.append((nb, [m]))
            if u["cond"]:
                nb = deepcopy(build)
                nb[i]["units"][j]["cond"] = None
                out.append((nb, [u["cond"]]))
    return out


def unique_ok(build):
    ids = [b["id"] for l in build for b in line_blocks(l) if b["p"].get("unique")]
    return len(ids) == len(set(ids))


def best_insert(build, b, S, storage_free, allow0, pool=()):
    """반환: (이득, 새 빌드, 보관함으로 나가는 블록들, 보관함에서 꺼내 쓴 블록)"""
    allow = lambda nb: allow0(nb) and unique_ok(nb)
    base = value(build, S)
    best = (0.0, None, None, None)
    for pl in placements(build, b, storage_free, pool):
        nb, out = pl[0], pl[1]
        used = pl[2] if len(pl) > 2 else None
        if allow(nb):
            gg = value(nb, S) - base
            if gg > best[0] + 1e-9:
                best = (gg, nb, out, used)
    for rb, outs in removals(build):
        if len(outs) > storage_free:
            continue
        for pl in placements(rb, b, storage_free - len(outs)):
            nb, out2 = pl[0], pl[1]
            if allow(nb):
                gg = value(nb, S) - base
                if gg > best[0] + 1e-9:
                    best = (gg, nb, outs + out2, None)
    return best


# ---------------- 정책 ----------------
def act_tag(b):
    """동작 블록 성격: wide(여러 번 약하게), focus(한 번 세게), util(회복·감속·방어)"""
    p = b["p"]
    t = p["type"]
    if t in ("heal", "shield", "slow"):
        return "util"
    if t in ("area", "zone", "chain", "beamzone", "storm"):
        return "focus" if t == "area" and p["dmg"] >= 40 else "wide"
    if t == "proj":
        return "wide" if p["n"] >= 2 or p["dmg"] <= 8 else "focus"
    if t in ("beam", "summon", "copy"):
        return "focus"
    return "wide"


def rule_mixed(build):
    for line in build:
        bl = line_blocks(line)
        if sum(b["rar"] == "L" for b in bl) > 1 or sum(b["rar"] == "E" for b in bl) > 1:
            return False
    return True


def mod_tag(m):
    p = m["p"]
    if p.get("on") == "line":
        return "neutral"
    if any(k in p for k in ("count_mult", "count_add", "count_set", "area_mult", "chain_add", "bounce", "exec_mult",
                             "dur_mult", "on_kill_area", "max_add")):
        return "wide"
    if p.get("dmg_mult", 1) > 1 or any(k in p for k in ("boss_mult", "acc_set", "acc_add", "pierce_add")):
        return "focus"
    return "neutral"


def only_tag(tags):
    def f(build):
        for l in build:
            for u in l["units"]:
                if act_tag(u["act"]) not in tags and u["act"]["id"] != "a01":
                    return False
                if any(mod_tag(m) not in tags | {"neutral"} for m in u["mods"]):
                    return False
        return True
    return f


POLICIES = {
    "A_몰빵": dict(pick="highest", allow=lambda nb: True, rars="NREL"),
    "B_섞기": dict(pick="gain", allow=rule_mixed, rars="NREL"),
    "C_노말만": dict(pick="gain", allow=lambda nb: True, rars="N"),
    "G_똑똑이": dict(pick="gain_per_cost", allow=lambda nb: True, rars="NREL"),
    "D_연속형만": dict(pick="gain", allow=only_tag({"wide", "util"}), rars="NREL"),
    "F_한방형만": dict(pick="gain", allow=only_tag({"focus", "util"}), rars="NREL"),
}


def choose_category(rng, cats, build):
    units = sum(len(l["units"]) for l in build)
    need = {
        "action": 2.0 if units < 2 * max(1, len(build)) else 1.0,
        "mod": 1.3 if units else 0.2,
        "cond": 0.8 if units else 0.1,
        "start": 1.6 if len(build) < W["lines"] and units >= 2 * len(build) else 0.4,
    }
    return max(cats, key=lambda c: need[c] * (0.75 + 0.5 * rng.random()))


def draw_blocks(rng, cat, t):
    od = [o for o in ODDS if o[0] <= t][-1][1:]
    return [rng.choice(POOL[(cat, rng.choices("NREL", weights=od)[0])]) for _ in range(3)]


def ref_state(st, t):
    tt = min(W["length"], t + 60)
    E = {k: enemy_stats(k, tt) for k in KINDS}
    sp = spawn(tt)
    nk = {}
    for k in KINDS:
        nk[k] = max(st["nk"][k], sp[k] * 6 + (2 if k == "giant" and sp[k] > 0 else 0))
    n = sum(nk.values())
    danger = {k: 1.0 + ENEMY[k]["touch"] * 0.2 + (1.5 if k == "shooter" else 0) for k in KINDS}
    return dict(n=n, nk=nk, E=E, danger=danger, hpf=st["hp"] / W["player_hp"], boss=t >= W["boss_t"],
                bits=st["bits"], kills_ps=max(st["kills_ps"], 1.0), hurt_ps=0.3, hits_ps=max(st["hits_ps"], 2.0), t=tt)


def shop(st, rng, P, t, chest=False):
    cats = rng.sample(CATS, 2)
    cat = choose_category(rng, cats, st["build"])
    offer = draw_blocks(rng, cat, t)
    if chest and all(b["rar"] == "N" for b in offer):
        offer[0] = rng.choice(POOL[(cat, "R")])
    st["seen"].update(b["id"] for b in offer)
    S = ref_state(st, t)
    opts = []
    for b in offer:
        if b["rar"] not in P["rars"]:
            continue
        pr = price(b, st["bought"])
        if pr > st["bits"]:
            continue
        free = W["storage"] - len(st["storage"])
        gg, nb, outs, used = best_insert(st["build"], b, S, free, P["allow"], st["storage"])
        opts.append((b, pr, gg, nb, outs, used))
    st["shops"] += 1
    if not opts:
        return
    st["affordable"] += 1
    if P["pick"] == "highest":
        top = max("NREL".index(o[0]["rar"]) for o in opts)
        o = max([o for o in opts if "NREL".index(o[0]["rar"]) == top], key=lambda o: o[2])
    elif P["pick"] == "gain_per_cost":
        o = max(opts, key=lambda o: o[2] / (o[1] + 20))
    else:
        o = max(opts, key=lambda o: o[2])
    b, pr, gg, nb, outs, used = o
    if gg <= 0 and P["pick"] != "highest" and b["cat"] != "start":
        return
    st["bits"] -= pr
    st["bought"] += 1
    st["log"].append((round(t), b["id"]))
    if nb is not None and gg > 0:
        st["build"] = nb
        st["storage"].extend(outs)
        if used is not None and used in st["storage"]:
            st["storage"].remove(used)
    else:
        st["storage"].append(b)
    for _ in range(2):
        for sb in list(st["storage"]):
            if sb not in st["storage"]:
                continue
            free = W["storage"] - len(st["storage"]) + 1
            rest = [x for x in st["storage"] if x is not sb]
            g2, nb2, outs2, used2 = best_insert(st["build"], sb, S, free, P["allow"], rest)
            if g2 > 0:
                st["storage"].remove(sb)
                if used2 is not None and used2 in st["storage"]:
                    st["storage"].remove(used2)
                st["build"] = nb2
                st["storage"].extend(outs2)
    while len(st["storage"]) > W["storage"]:
        sold = st["storage"].pop(0)
        st["bits"] += W["sell_back"] * BASE_PRICE[sold["cat"]] * RARITY[sold["rar"]]["price"]


def run(policy, seed, P=None):
    rng = random.Random(seed)
    P = P or POLICIES[policy]
    st = dict(build=[{"start": BY_ID["s01"], "units": [{"act": BY_ID["a01"], "mods": [], "cond": None}], "lmods": []}],
              storage=[], bits=0.0, bought=0, nk={k: 0.0 for k in KINDS}, hp=W["player_hp"], xp=0.0, level=0,
              kills=0.0, kills_ps=0.0, hits_ps=0.0, shops=0, affordable=0, log=[], chests=0, seen=set(),
              killed_by=None)
    t, dt = 0.0, W["dt"]
    boss_hp, boss_dead = W["boss_hp"], False
    elites = list(range(W["elite_every"], W["length"], W["elite_every"]))
    pending = None
    R, dirty, last = None, True, -99
    while t < W["length"]:
        Ek = {k: enemy_stats(k, t) for k in KINDS}
        n = sum(st["nk"].values())
        intake0 = intake_of(st["nk"], 0.0)
        S = dict(n=n, nk=st["nk"], E=Ek, hpf=st["hp"] / W["player_hp"], boss=t >= W["boss_t"] and not boss_dead,
                 bits=st["bits"], kills_ps=st["kills_ps"], hurt_ps=min(1.6, intake0 / 4), hits_ps=st["hits_ps"], t=t)
        if dirty or t - last >= 2.0:
            R = eval_build(st["build"], S)
            last, dirty = t, False
        sp = spawn(t)
        kills_t = 0.0
        for k in KINDS:
            add = sp[k] * dt
            kk = min(st["nk"][k] + add, R["crowd"][k] * dt / Ek[k]["hp"])
            st["nk"][k] = st["nk"][k] + add - kk
            kills_t += kk
        tot = sum(st["nk"].values())
        if tot > W["cap"]:
            f = W["cap"] / tot
            for k in KINDS:
                st["nk"][k] *= f
        st["kills"] += kills_t
        st["kills_ps"] = kills_t / dt
        st["hits_ps"] = R["hits"]
        intake = intake_of(st["nk"], R["slow"])
        absorb = min(R["shield"], intake)
        st["hp"] = min(W["player_hp"], st["hp"] + (R["heal"] + absorb - intake - R["self"]) * dt)
        if st["hp"] <= 0:
            big = max(KINDS, key=lambda k: st["nk"][k] * (ENEMY[k]["touch"] + (2 if k == "shooter" else 0)))
            st["killed_by"] = big
            break
        st["bits"] += kills_t * W["bits_per_kill"]
        st["xp"] += kills_t
        if elites and t >= elites[0]:
            pending = [elites.pop(0), 0.0]
        if pending:
            pending[1] += R["boss"] * dt
            if pending[1] >= W["elite_mult"] * base_hp(t):
                st["chests"] += 1
                st["bits"] += 10
                pending = None
                shop(st, rng, P, t, chest=True)
                dirty = True
            elif t - pending[0] > W["elite_window"]:
                pending = None
        if t >= W["boss_t"] and not boss_dead:
            boss_hp -= R["boss"] * dt
            if boss_hp <= 0:
                boss_dead = True
        while st["xp"] >= xp_need(st["level"] + 1):
            st["xp"] -= xp_need(st["level"] + 1)
            st["level"] += 1
            shop(st, rng, P, t)
            dirty = True
        t += dt
    surv = min(t, W["length"])
    owned = [b["id"] for l in st["build"] for b in line_blocks(l)]
    return dict(score=int(surv) * 10 + int(st["kills"]) + (5000 if boss_dead else 0), surv=surv, kills=st["kills"],
                boss=boss_dead, level=st["level"], chests=st["chests"], shops=st["shops"],
                afford=st["affordable"] / max(1, st["shops"]), build=owned, storage=[b["id"] for b in st["storage"]],
                log=st["log"], killed_by=st["killed_by"], seen=sorted(st["seen"]),
                rars={r: sum(BY_ID[i]["rar"] == r for i in owned) for r in "NREL"})
