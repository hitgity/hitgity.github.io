"""세계 자금 흐름 현황판 수집기. 파이썬 기본 기능만 쓰고 인증키가 필요 없다.
사용법: python collect.py <저장 폴더>
실패한 자료는 이전 값을 그대로 두고 status에 이유를 남긴다."""
import csv, datetime as dt, html.parser, io, json, os, re, sys, time, urllib.parse, urllib.request

OUT = sys.argv[1] if len(sys.argv) > 1 else "data"
PATH = os.path.join(OUT, "latest.json")
NOW = dt.datetime.now(dt.timezone.utc)
UA = {"User-Agent": "money-flow-dashboard/1.0 (+https://hitgity.github.io/money/)"}


def get(url, tries=3, wait=5):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                return r.read().decode("utf-8", "replace")
        except Exception:
            if i == tries - 1:
                raise
            time.sleep(wait * (i + 1))


def day_ts(s):
    return int(dt.datetime.fromisoformat(s).replace(tzinfo=dt.timezone.utc).timestamp())


def kraken(d):
    """환율·금·코인 1시간 간격 7일치. 달러가 앞에 오는 쌍은 뒤집어 '1단위당 달러'로 맞춘다."""
    fx = {"EUR": ("EURUSD", 0), "GBP": ("GBPUSD", 0), "AUD": ("AUDUSD", 0),
          "JPY": ("USDJPY", 1), "CAD": ("USDCAD", 1), "CHF": ("USDCHF", 1)}
    assets = {"BTC": ("XBTUSD", 0), "ETH": ("ETHUSD", 0), "GOLD": ("PAXGUSD", 0)}
    for group, table in (("fx", fx), ("assets", assets)):
        for k, (pair, inv) in table.items():
            j = json.loads(get(f"https://api.kraken.com/0/public/OHLC?pair={pair}&interval=60"))
            if j.get("error"):
                raise RuntimeError(str(j["error"]))
            rows = next(v for n, v in j["result"].items() if n != "last")[-170:]
            s = [[int(r[0]), float(f"{(1 / float(r[4]) if inv else float(r[4])):.6g}")] for r in rows]
            if len(s) < 30:
                raise RuntimeError(f"{pair} 자료 부족")
            d.setdefault(group, {})[k] = {"src": "kraken", "series": s}
            time.sleep(1.2)


def ecb(d):
    """유럽중앙은행 고시 환율(영업일 하루 1회)"""
    start = (NOW - dt.timedelta(days=16)).date()
    j = json.loads(get(f"https://api.frankfurter.dev/v1/{start}..?base=USD&symbols=KRW,CNY,INR,BRL"))
    for k in ("KRW", "CNY", "INR", "BRL"):
        s = [[day_ts(day), float(f"{1 / r[k]:.6g}")] for day, r in sorted(j["rates"].items()) if k in r]
        if len(s) < 2:
            raise RuntimeError(k + " 자료 부족")
        d.setdefault("fx", {})[k] = {"src": "ecb", "series": s}


def fred(d):
    start = (NOW - dt.timedelta(days=60)).date()
    for k, sid in {"us10": "DGS10", "us2": "DGS2", "brent": "DCOILBRENTEU", "dollar": "DTWEXBGS"}.items():
        rows = list(csv.reader(io.StringIO(get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={sid}&cosd={start}"))))
        s = [[r[0], float(r[1])] for r in rows[1:] if len(r) > 1 and r[1] not in ("", ".")]
        if len(s) < 2:
            raise RuntimeError(sid + " 자료 부족")
        d.setdefault("macro", {})[k] = s[-40:]
        time.sleep(1)


class Table(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(); self.rows = []; self.cell = None
    def handle_starttag(self, t, a):
        if t == "tr": self.rows.append([])
        elif t in ("td", "th"): self.cell = ""
    def handle_endtag(self, t):
        if t in ("td", "th") and self.cell is not None:
            if self.rows: self.rows[-1].append(" ".join(self.cell.split()))
            self.cell = None
    def handle_data(self, x):
        if self.cell is not None: self.cell += x


def tic(d):
    """미 재무부: 나라별 미국 국채 보유액(10억 달러)"""
    p = Table(); p.feed(get("https://ticdata.treasury.gov/resource-center/data-chart-center/tic/Documents/slt_table5.html"))
    head = next(r for r in p.rows if sum(bool(re.fullmatch(r"\d{4}-\d{2}", c)) for c in r) >= 2)
    cols = [i for i, c in enumerate(head) if re.fullmatch(r"\d{4}-\d{2}", c)][:2]
    rows, total = [], None
    for r in p.rows:
        if len(r) != len(head) or r is head: continue
        try: v = [float(r[i].replace(",", "")) for i in cols]
        except ValueError: continue
        if r[0].startswith("Grand Total"): total = v
        elif not r[0].startswith(("All Other", "Of Which", "Foreign")): rows.append([r[0], *v])
    if len(rows) < 10 or not total or not 5000 < total[0] < 20000:
        raise RuntimeError("표 모양이 바뀐 듯함")
    d["tic"] = {"month": head[cols[0]], "prev": head[cols[1]], "total": total, "rows": rows}


CHOKE = {"chokepoint6": "호르무즈", "chokepoint1": "수에즈", "chokepoint4": "바브엘만데브", "chokepoint2": "파나마", "chokepoint5": "말라카"}


def portwatch(d):
    """IMF 포트워치: 해협별 하루 통과 선박. 기준은 2025년 평균."""
    base = "https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services/Daily_Chokepoints_Data/FeatureServer/0/query?"
    old = {c["id"]: c for c in d.get("choke", [])}
    def q(**k):
        for i in range(4):
            j = json.loads(get(base + urllib.parse.urlencode({**k, "f": "json"})))
            if "features" in j: return [f["attributes"] for f in j["features"]]
            time.sleep(65)
        raise RuntimeError(str(j.get("error", ""))[:120])
    out = []
    for cid, name in CHOKE.items():
        rows = q(where=f"portid='{cid}'", outFields="date,n_total", orderByFields="date DESC", resultRecordCount=30)
        if len(rows) < 7: raise RuntimeError(name + " 자료 부족")
        fmt = lambda v: v[:10] if isinstance(v, str) else dt.datetime.fromtimestamp(v / 1000, dt.timezone.utc).date().isoformat()
        rows = sorted(((fmt(r["date"]), r["n_total"] or 0) for r in rows), reverse=True)
        b = old.get(cid, {}).get("base")
        if not b:
            st = json.dumps([{"statisticType": "avg", "onStatisticField": "n_total", "outStatisticFieldName": "a"}])
            b = round(q(where=f"portid='{cid}' AND year=2025", outStatistics=st)[0]["a"], 1)
        out.append({"id": cid, "name": name, "date": rows[0][0], "n7": round(sum(r[1] for r in rows[:7]) / 7, 1), "base": b,
                    "series": [[a, n] for a, n in reversed(rows)]})
        time.sleep(8)
    d["choke"] = out


TRADE = {156: [842, 392, 410, 276, 699, 704], 842: [156, 392, 410, 276, 484, 124], 410: [156, 392, 842, 704], 276: [156, 842, 826, 251],
         392: [156, 842, 410], 484: [842], 124: [842], 704: [842]}


def comtrade(d):
    """유엔 무역 통계: 나라 사이 수출액(연간, 달러)"""
    last = None
    for year in (NOW.year - 1, NOW.year - 2):
        rows = []
        for rep, ps in TRADE.items():
            u = ("https://comtradeapi.un.org/public/v1/preview/C/A/HS?" + urllib.parse.urlencode(
                {"reporterCode": rep, "period": year, "cmdCode": "TOTAL", "flowCode": "X", "partnerCode": ",".join(map(str, ps))}))
            best = {}
            for r in json.loads(get(u)).get("data", []):
                best[r["partnerCode"]] = max(best.get(r["partnerCode"], 0), r.get("primaryValue") or 0)
            rows += [[rep, p, round(v / 1e9, 1)] for p, v in best.items() if v]
            time.sleep(3)
        if len({r[0] for r in rows}) >= 5:
            d["trade"] = {"year": year, "rows": rows}; return
        last = len(rows)
    raise RuntimeError(f"보고한 나라가 적음({last})")


def mmf(d):
    t = re.sub(r"<[^>]+>", " ", get("https://www.ici.org/research/stats/mmf")); t = " ".join(t.split())
    m = re.search(r"to \$([\d.]+) trillion for the (?:week|[\w-]+ period) ended \w+, (\w+ \d+)", t)
    if not m: raise RuntimeError("문장 모양이 바뀐 듯함")
    d["mmf"] = {"value": float(m[1]), "date": m[2]}


TOPICS = [("중동·호르무즈", '"Strait of Hormuz"'), ("쿠바", '(Cuba strike OR Havana)'), ("관세·무역", '(tariffs OR "export controls")'),
          ("금리·부채", '("bond yields" OR "sovereign debt")'), ("AI 투자", '("AI bubble" OR "AI bonds" OR "chip stocks")')]


def news(d):
    """GDELT: 주제별 최근 하루 한국어 기사 제목"""
    out = []
    for name, q in TOPICS:
        u = "https://api.gdeltproject.org/api/v2/doc/doc?" + urllib.parse.urlencode(
            {"query": q + " sourcelang:korean", "mode": "artlist", "maxrecords": 12, "format": "json", "timespan": "1d", "sort": "hybridrel"})
        time.sleep(6)
        items, seen = [], set()
        for a in json.loads(get(u, wait=15) or "{}").get("articles", []):
            key = a["title"][:18]
            if key in seen or not a["url"].startswith("http"): continue
            seen.add(key); items.append({"title": a["title"][:120], "url": a["url"], "src": a.get("domain", ""), "t": a.get("seendate", "")})
        if items: out.append({"topic": name, "items": items[:4]})
    if not out: raise RuntimeError("기사 없음")
    d["news"] = out


JOBS = [("kraken", kraken, 0), ("news", news, 0.9), ("ecb", ecb, 5), ("fred", fred, 11), ("mmf", mmf, 20), ("tic", tic, 20),
        ("portwatch", portwatch, 20), ("comtrade", comtrade, 24 * 7)]


def main():
    os.makedirs(OUT, exist_ok=True)
    d = json.load(open(PATH, encoding="utf-8")) if os.path.exists(PATH) else {}
    st = d.setdefault("status", {})
    iso = NOW.strftime("%Y-%m-%dT%H:%M:%SZ")
    for name, fn, hours in JOBS:
        s = st.setdefault(name, {})
        age = (NOW - dt.datetime.fromisoformat(s["at"].replace("Z", "+00:00"))).total_seconds() / 3600 if s.get("at") else 1e9
        tried = (NOW - dt.datetime.fromisoformat(s["tried"].replace("Z", "+00:00"))).total_seconds() / 3600 if s.get("tried") else 1e9
        if age < hours or (not s.get("ok", True) and tried < min(hours, 3)): continue
        trial = json.loads(json.dumps(d)); s["tried"] = iso
        try:
            fn(trial)
            for k in trial:
                if k != "status": d[k] = trial[k]
            s.update(ok=True, at=iso, msg="")
        except Exception as e:
            s.update(ok=False, msg=f"{type(e).__name__}: {e}"[:160])
        print(name, s.get("ok"), s.get("msg", ""))
    d["updated"] = iso
    with open(PATH + ".tmp", "w", encoding="utf-8") as f: json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(PATH + ".tmp", PATH)
    # 누적 기록: 달마다 파일 하나, 실행마다 한 줄
    line = {"t": iso, "fx": {k: v["series"][-1][1] for k, v in d.get("fx", {}).items()},
            "assets": {k: v["series"][-1][1] for k, v in d.get("assets", {}).items() if v.get("series")},
            "macro": {k: v[-1] for k, v in d.get("macro", {}).items()}, "choke": {c["name"]: [c["date"], c["n7"]] for c in d.get("choke", [])}}
    os.makedirs(os.path.join(OUT, "history"), exist_ok=True)
    with open(os.path.join(OUT, "history", NOW.strftime("%Y-%m") + ".jsonl"), "a", encoding="utf-8") as f:
        f.write(json.dumps(line, ensure_ascii=False, separators=(",", ":")) + "\n")
    if not st["kraken"].get("ok"): print("::warning::실시간 시세 수집 실패")


if __name__ == "__main__":
    main()
