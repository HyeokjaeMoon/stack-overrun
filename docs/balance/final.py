import json, statistics as stt
from collections import Counter
import sim, adjust; adjust.apply()
from batch import batch, summary, show
from blocks import B, BY_ID
import power

if __name__ == "__main__":
    pols = ["A_몰빵", "B_섞기", "C_노말만", "D_연속형만", "F_한방형만", "G_똑똑이"]
    out = batch(pols, list(range(0, 40)) + list(range(100, 140)))
    rows = summary(out); show(rows)
    freq = Counter(); nb = 0
    for p in ("B_섞기", "G_똑똑이"):
        for r in out[p]:
            if r["surv"] >= 900:
                nb += 1
                freq.update(set(r["build"]))
    top = [(BY_ID[i]["name"], BY_ID[i]["rar"], round(c / nb, 2)) for i, c in freq.most_common(12)]
    never = [BY_ID[b["id"]]["name"] for b in B if freq[b["id"]] == 0]
    print("완주 빌드", nb, "개, 자주 쓰인 블록", top)
    print("한 번도 안 쓰인 블록", len(never), never)
    # 상성표 재료
    prof = power.counter_profile()
    json.dump(dict(rows=rows, top=top, never=never, nbuilds=nb, prof=prof,
                   scores={p: [r["score"] for r in out[p]] for p in pols}), open("final.json", "w"), ensure_ascii=False, default=str)
