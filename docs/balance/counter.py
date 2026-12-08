"""final.json 의 버그별 처치 속도로 상성표(counter.json)를 만든다."""
import json, statistics as stt
d = json.load(open("final.json")); prof = d["prof"]
G = {"단발 탄(한 발씩 세게)": ["a01", "a10", "a14", "a20", "a24"], "여러 발 탄(약하게 많이)": ["a02", "a03"], "관통 빔": ["a16"],
     "번개 연쇄": ["a13", "a15", "a31"], "내 주변 범위(작은 피해)": ["a05", "a09", "a12", "a21", "a30"], "큰 한 방 범위": ["a04", "a26", "a34"],
     "장판·톱날(지속)": ["a06", "a08", "a17", "a18", "a19", "a28"], "회전 레이저": ["a29"], "포탑·드론(소환)": ["a25", "a27"]}
kinds = ["swarm", "armored", "giant", "fast", "shooter"]
raw = {g: {k: stt.mean(prof[i][k] for i in ids) for k in kinds + ["boss"]} for g, ids in G.items()}
rown = {g: {k: raw[g][k] / (stt.mean(raw[g][x] for x in kinds) or 1) for k in kinds} for g in G}
col = {k: stt.mean(rown[g][k] for g in G) for k in kinds}
res = {g: {k: rown[g][k] / col[k] for k in kinds} for g in G}
bm = stt.mean(raw[g]["boss"] for g in G)
for g in G:
    res[g]["boss"] = raw[g]["boss"] / bm
json.dump(dict(res=res, groups=G), open("counter.json", "w"), ensure_ascii=False)
