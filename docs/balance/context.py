"""실제 판의 완성 빌드 안에서 블록을 넣었을 때 이득(상황형 블록 확인용)."""
import statistics as stt, sys
from multiprocessing import Pool
import sim, adjust; adjust.apply()
from blocks import B, BY_ID

def final_build(seed):
    import random
    # run 을 돌리되 마지막 빌드를 꺼내기 위해 shop 을 감싼다
    holder = {}
    orig = sim.shop
    def sh(st, rng, P, t, chest=False):
        orig(st, rng, P, t, chest); holder["b"] = st["build"]
    sim.shop = sh
    r = sim.run("G_똑똑이", seed)
    sim.shop = orig
    return holder.get("b"), r["surv"]

def gains(seed):
    b, surv = final_build(seed)
    if not b or surv < 700:
        return None
    st = dict(nk={k: 0.0 for k in sim.KINDS}, hp=70, bits=200, kills_ps=20, hits_ps=60)
    S = sim.ref_state(st, 700)
    out = {}
    for blk in B:
        gg = sim.best_insert(b, blk, S, 5, lambda nb: True)[0]
        out[blk["id"]] = gg
    return out

if __name__ == "__main__":
    with Pool(2) as P:
        res = [r for r in P.map(gains, range(int(sys.argv[1]) if len(sys.argv) > 1 else 16)) if r]
    avg = {i: stt.mean(r[i] for r in res) for i in res[0]}
    import json; json.dump(avg, open("context_gain.json", "w"), ensure_ascii=False)
    by = {}
    for b in B:
        by.setdefault((b["cat"], b["rar"]), []).append(avg[b["id"]])
    print("완성 빌드", len(res), "개 기준")
    for c in ("start", "action", "mod", "cond"):
        print(c, " ".join(f"{r}:{stt.mean(by[(c,r)]):.3f}" for r in "NREL" if (c, r) in by))
    for i in sys.argv[2:] if len(sys.argv) > 2 else ["s15","s16","c16","a32","a33","a34","m25","m26","c13","c10"]:
        print(i, BY_ID[i]["name"], round(avg[i], 3))
