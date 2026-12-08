import sys, json, statistics as stt
from multiprocessing import Pool
import sim
import adjust
adjust.apply()

def one(args):
    pol, seed, wo = args
    sim.W.update(wo)
    r = sim.run(pol, seed)
    return pol, r

def batch(pols, seeds, wo=None, procs=8):
    wo = wo or {}
    jobs = [(p, s, wo) for p in pols for s in seeds]
    with Pool(procs) as P:
        res = P.map(one, jobs)
    out = {}
    for p, r in res:
        out.setdefault(p, []).append(r)
    return out

def summary(out):
    rows = {}
    for p, rs in out.items():
        rows[p] = dict(score=stt.mean(r["score"] for r in rs), surv=stt.mean(r["surv"] for r in rs),
                       full=sum(r["surv"] >= 900 for r in rs) / len(rs), boss=sum(r["boss"] for r in rs) / len(rs),
                       level=stt.mean(r["level"] for r in rs), chests=stt.mean(r["chests"] for r in rs),
                       afford=stt.mean(r["afford"] for r in rs),
                       L=stt.mean(r["rars"]["L"] for r in rs), E=stt.mean(r["rars"]["E"] for r in rs),
                       killed={k: sum(r["killed_by"] == k for r in rs) for k in sim.KINDS})
    return rows

def show(rows):
    for p, d in rows.items():
        print(f"{p:8s} 점수 {d['score']:7.0f} 생존 {d['surv']:5.0f}s 완주 {d['full']:.0%} 보스 {d['boss']:.0%} Lv {d['level']:4.1f} 상자 {d['chests']:3.1f} 살돈 {d['afford']:.0%} L {d['L']:.1f} E {d['E']:.1f} 사망원인 { {k:v for k,v in d['killed'].items() if v} }")

if __name__ == "__main__":
    import os
    os.environ.setdefault("X", "1")
    pols = sys.argv[1].split(",") if len(sys.argv) > 1 else list(sim.POLICIES)
    n = int(sys.argv[2]) if len(sys.argv) > 2 else 16
    wo = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
    show(summary(batch(pols, range(n), wo)))
