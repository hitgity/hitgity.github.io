"""2주·4주 예측. 원칙: 가격의 방향은 맞힐 수 있다고 가정하지 않고, 움직임의 폭을 예측한다.
스테이블코인 공급처럼 추세가 이어지는 자료만 과거에서 배운 만큼 추세를 반영한다. 모든 예측은 과거 시험과 실전 채점을 거친다."""
import math

LAM, HOR = 0.97, (14, 28)
Q = {"lo80": .10, "lo50": .25, "mid": .5, "hi50": .75, "hi80": .90}


def quant(s, q):
    s = sorted(s); i = q * (len(s) - 1); a = int(i); b = min(a + 1, len(s) - 1)
    return s[a] + (s[b] - s[a]) * (i - a)


def daily(series):
    """[[초, 값]] → 하루 하나, 빈 날은 직전 값"""
    d = {}
    for t, v in series: d[int(t) // 86400] = v
    out, last = [], None
    for k in range(min(d), max(d) + 1):
        last = d.get(k, last); out.append((k, last))
    return out


def fit(x, h, trend):
    """x: 로그값 목록. (중심 변화, 80% 등 분위)"""
    r = [b - a for a, b in zip(x, x[1:])]
    var = sum(v * v for v in r[:30]) / max(1, len(r[:30])); vol = []
    for v in r: vol.append(math.sqrt(var)); var = LAM * var + (1 - LAM) * v * v
    now = math.sqrt(var) or 1e-9; drift = 0.0; phi = 0.0
    idx = range(max(30, h), len(x) - h)
    if trend and len(idx) >= 60:
        sxy = sum((x[i] - x[i - h]) * (x[i + h] - x[i]) for i in idx); sxx = sum((x[i] - x[i - h]) ** 2 for i in idx)
        phi = max(0.0, min(1.0, sxy / sxx if sxx else 0)); drift = phi * (x[-1] - x[-1 - h])
    z = [((x[i + h] - x[i]) - (phi * (x[i] - x[i - h]) if trend else 0)) / ((vol[i] or 1e-9) * math.sqrt(h)) for i in idx]
    if len(z) >= 120:
        m = quant(z, .5); zq = {k: quant([a - m for a in z], q) for k, q in Q.items()}
    else:
        zq = {"lo80": -1.2816, "lo50": -.6745, "mid": 0, "hi50": .6745, "hi80": 1.2816}
    return drift, {k: drift + v * now * math.sqrt(h) for k, v in zq.items()}, phi


def backtest(x, h, trend):
    """그 시점까지의 자료만 쓰는 과거 시험. 7일 간격."""
    n = inb = hit = tot = 0
    for e in range(260, len(x) - h, 7):
        dr, q, _ = fit(x[:e + 1], h, trend); real = x[e + h] - x[e]
        n += 1; inb += q["lo80"] <= real <= q["hi80"]
        sig = dr if trend else x[e] - x[e - h]
        if sig and real: tot += 1; hit += (sig > 0) == (real > 0)
    return {"n": n, "in80": round(inb / n, 3), "dir": round(hit / tot, 3) if tot else None, "eff": max(1, n * 7 // h)} if n >= 20 else None


def make(name, series, trend=False):
    d = daily(series); x = [math.log(v) for _, v in d]
    if len(x) < 45: return None
    out = {"last": d[-1][1], "day": d[-1][0] * 86400, "trend": trend, "n": len(x), "h": {}}
    for h in HOR:
        dr, q, phi = fit(x, h, trend); bt = backtest(x, h, trend); edge = False
        if bt and bt["dir"]: edge = bt["dir"] - .5 > 1.64 * .5 / math.sqrt(bt["eff"])
        out["h"][str(h)] = {**{k: float(f"{math.exp(x[-1] + v):.6g}") for k, v in q.items()}, "phi": round(phi, 2), "bt": bt, "edge": edge}
    out["hist"] = [[a * 86400, float(f"{b:.6g}")] for a, b in d[-75:]]
    return out


def score(log, prices):
    """만기가 지난 실전 예측 채점. prices: 이름 → {날짜번호: 값}"""
    r = {}
    for f in log:
        for h, q in f["h"].items():
            v = prices.get(f["k"], {}).get(f["day"] // 86400 + int(h))
            if v is None: continue
            s = r.setdefault(h, {"n": 0, "in80": 0}); s["n"] += 1; s["in80"] += q[0] <= v <= q[1]
    return r
