"""세계 자금 흐름 현황판 수집기. 파이썬 기본 기능만 쓰고 인증키가 필요 없다.
사용법: python collect.py <저장 폴더>
실패한 자료는 이전 값을 그대로 두고 status에 이유를 남긴다."""
import csv, datetime as dt, html.parser, io, json, os, random, re, sys, time, urllib.parse, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import forecast

OUT = sys.argv[1] if len(sys.argv) > 1 else "data"
PATH = os.path.join(OUT, "latest.json")
NOW = dt.datetime.now(dt.timezone.utc)
UA = {"User-Agent": "money-flow-dashboard/1.0 (+https://hitgity.github.io/money/)"}


class Partial(Exception):
    """일부만 받음: 받은 것은 저장하고 나머지는 다음 실행에 다시 받는다."""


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
    """IMF 포트워치: 해협별 하루 통과 선박. 기준은 2025년 평균. 이용자가 몰리면 자주 거절되므로 받은 것부터 저장한다."""
    base = "https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services/Daily_Chokepoints_Data/FeatureServer/0/query?"
    have = {c["id"]: c for c in d.get("choke", [])}; stop = time.time() + 480; today = NOW.strftime("%Y-%m-%d")
    def q(**k):
        while True:
            j = json.loads(get(base + urllib.parse.urlencode({**k, "returnGeometry": "false", "f": "json"})))
            if "features" in j: return [f["attributes"] for f in j["features"]]
            if time.time() > stop: raise Partial(str(j.get("error", ""))[:90])
            time.sleep(random.uniform(20, 50))
    fmt = lambda v: v[:10] if isinstance(v, str) else dt.datetime.fromtimestamp(v / 1000, dt.timezone.utc).date().isoformat()
    try:
        for cid, name in CHOKE.items():
            c = have.get(cid, {})
            if c.get("got") != today:
                rows = sorted(((fmt(r["date"]), r["n_total"] or 0) for r in q(where=f"portid='{cid}'", outFields="date,n_total", orderByFields="date DESC", resultRecordCount=30)), reverse=True)
                if len(rows) < 7: raise RuntimeError(name + " 자료 부족")
                have[cid] = c = {"id": cid, "name": name, "date": rows[0][0], "n7": round(sum(r[1] for r in rows[:7]) / 7, 1), "base": c.get("base"), "got": today, "series": [[a, n] for a, n in reversed(rows)]}
            if not c.get("base"):
                st = json.dumps([{"statisticType": "avg", "onStatisticField": "n_total", "outStatisticFieldName": "a"}])
                c["base"] = round(q(where=f"portid='{cid}' AND year=2025", outStatistics=st)[0]["a"], 1)
    finally:
        d["choke"] = [have[c] for c in CHOKE if c in have]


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
    """미국 금융조사국(OFR): 단기자금펀드 총자산. 월간. 이미 가진 값보다 새로울 때만 바꾼다."""
    r = json.loads(get("https://data.financialresearch.gov/v1/series/timeseries?mnemonic=MMF-MMF_TOT_TOT-M"))
    day, v = [x for x in r if x[1]][-1]; v = round(float(v) / 1e12, 2)
    if not 4 < v < 20: raise RuntimeError(f"값이 이상함({v})")
    if day > MANUAL_MMF["date"]: d["mmf"] = {"value": v, "date": day}
    else: d["mmf"] = MANUAL_MMF


MANUAL_MMF = {"value": 8.08, "date": "2026-12-23"}   # 미국 자산운용협회 발표를 사람이 확인한 값
TOPICS = [("중동·호르무즈", "호르무즈|이란|중동|유조선|유가|이스라엘"), ("쿠바", "쿠바|아바나"), ("관세·무역", "관세|무역|수출|통상"), ("금리·부채", "금리|연준|국채|부채|환율|달러"),
          ("코인", "비트코인|코인|가상자산|이더리움|암호화폐"), ("증시·AI 투자", "증시|코스피|나스닥|뉴욕|반도체|AI|주가")]


def news(d):
    """GDELT: 최근 하루 한국어 기사 제목을 한 번에 받아 제목으로 주제를 나눈다."""
    q = '("Strait of Hormuz" OR tariffs OR "bond yields" OR "interest rates" OR "stock market" OR bitcoin OR Cuba) sourcelang:korean'
    u = "https://api.gdeltproject.org/api/v2/doc/doc?" + urllib.parse.urlencode({"query": q, "mode": "artlist", "maxrecords": 200, "format": "json", "timespan": "1d", "sort": "datedesc"})
    L = json.loads(get(u, tries=5, wait=20) or "{}").get("articles", []); out = {n: [] for n, _ in TOPICS}; seen = set()
    for a in L:
        t = " ".join(a["title"].split()); key = re.sub(r"\W", "", t)[:14]
        if key in seen or not a["url"].startswith("http"): continue
        n = next((n for n, w in TOPICS if re.search(w, t)), None)
        if n and len(out[n]) < 4: seen.add(key); out[n].append({"title": t[:120], "url": a["url"], "src": a.get("domain", ""), "t": a.get("seendate", "")})
    d_ = [{"topic": n, "items": v} for n, v in out.items() if v]
    if not d_: raise RuntimeError("기사 없음")
    d["news"] = d_


def llama(d):
    """디파이라마: 스테이블코인 발행량과 체인별 이동, 탈중앙 거래소 거래액"""
    L = [c for c in json.loads(get("https://stablecoins.llama.fi/stablecoins?includePrices=false"))["peggedAssets"] if c.get("pegType") == "peggedUSD"]
    g = lambda c, k: float((c.get(k) or {}).get("peggedUSD") or 0)
    K = ("circulating", "circulatingPrevDay", "circulatingPrevWeek", "circulatingPrevMonth")
    tot = [sum(g(c, k) for c in L) for k in K]
    if not 5e10 < tot[0] < 5e12: raise RuntimeError("발행량 합계가 이상함")
    ch = {}
    for c in L:
        for n, v in (c.get("chainCirculating") or {}).items():
            a = ch.setdefault(n, [0, 0, 0])
            for i, k in enumerate(("current", "circulatingPrevWeek", "circulatingPrevMonth")): a[i] += g(v, k)
    m = lambda v: [round(x / 1e6, 1) for x in v]
    d["stable"] = {"total": m(tot), "coins": [[c["symbol"], *m([g(c, k) for k in K])] for c in sorted(L, key=lambda c: -g(c, K[0]))[:8]],
                   "chains": [[n, *m(v)] for n, v in sorted(ch.items(), key=lambda t: -t[1][0])[:12]]}
    x = json.loads(get("https://api.llama.fi/overview/dexs?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true"))
    d["dex"] = {"d7": round(x["total7d"] / 1e6), "chg7": x.get("change_7d"), "d30": round(x["total30d"] / 1e6), "chg30": x.get("change_1m")}


TERMS = r"fed\b|interest rate|bitcoin|ethereum|recession|inflation|iran|hormuz|cuba|tariff|taiwan|crude|oil|gold|s&p|china|ceasefire|shutdown"


def poly(d):
    """폴리마켓 공개 자료: 거래가 많은 경제·지정학 시장의 확률(읽기만 함)"""
    L = json.loads(get("https://gamma-api.polymarket.com/markets?active=true&closed=false&order=volume24hr&ascending=false&limit=100"))
    out, vol = [], 0
    for m in L:
        vol += float(m.get("volume24hr") or 0)
        if not re.search(TERMS, m["question"], re.I) or re.search(r"\bvs\b|up or down", m["question"], re.I): continue
        try: p = float(json.loads(m["outcomePrices"])[0])
        except (KeyError, ValueError, IndexError, TypeError): continue
        out.append({"q": m["question"], "p": p, "wk": m.get("oneWeekPriceChange"), "v": round(float(m.get("volume24hr") or 0)), "end": (m.get("endDate") or "")[:10]})
    if not L: raise RuntimeError("시장 없음")
    d["poly"] = {"top100": round(vol), "rows": out[:14]}


COT = {"13874A": "S&P 500", "043602": "미국 10년 국채", "097741": "엔", "099741": "유로", "133741": "비트코인", "098662": "달러지수"}


def cot(d):
    """미국 선물위원회 주간 보고서: 자산운용사와 헤지펀드의 순포지션(계약 수)"""
    q = urllib.parse.urlencode({"$select": "report_date_as_yyyy_mm_dd,cftc_contract_market_code,open_interest_all,asset_mgr_positions_long,asset_mgr_positions_short,lev_money_positions_long,lev_money_positions_short",
        "$where": "cftc_contract_market_code in(" + ",".join(f"'{c}'" for c in COT) + ")", "$order": "report_date_as_yyyy_mm_dd DESC", "$limit": 60})
    by = {}
    for r in json.loads(get("https://publicreporting.cftc.gov/resource/gpe5-46if.json?" + q)):
        n = lambda k: int(float(r.get(k) or 0))
        by.setdefault(r["cftc_contract_market_code"].strip(), []).append([r["report_date_as_yyyy_mm_dd"][:10], n("open_interest_all"),
            n("asset_mgr_positions_long") - n("asset_mgr_positions_short"), n("lev_money_positions_long") - n("lev_money_positions_short")])
    rows = [[COT[c], *v[0], v[0][2] - v[1][2], v[0][3] - v[1][3]] for c, v in by.items() if len(v) > 1 and c in COT]
    if len(rows) < 3: raise RuntimeError("보고서 자료 부족")
    d["cot"] = rows


def liquidity(d):
    """연준 순유동성 = 연준 자산 - 재무부 계좌 - 역레포 (10억 달러)"""
    start = (NOW - dt.timedelta(days=150)).date(); S = {}
    for k, div in (("WALCL", 1000), ("WTREGEN", 1000), ("RRPONTSYD", 1)):
        S[k] = {r[0]: float(r[1]) / div for r in list(csv.reader(io.StringIO(get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={k}&cosd={start}"))))[1:] if len(r) > 1 and r[1] not in ("", ".")}
        time.sleep(1)
    out = []
    for day, v in S["WALCL"].items():
        t = S["WTREGEN"].get(day); rr = [S["RRPONTSYD"][x] for x in sorted(S["RRPONTSYD"]) if x <= day]
        if t is not None and rr: out.append([day, round(v - t - rr[-1], 1)])
    if len(out) < 6: raise RuntimeError("자료 부족")
    d["liq"] = out[-20:]


def dvol(d):
    a, b = int((NOW - dt.timedelta(days=3)).timestamp() * 1000), int(NOW.timestamp() * 1000); d["dvol"] = {}
    for c in ("BTC", "ETH"):
        d["dvol"][c] = json.loads(get(f"https://www.deribit.com/api/v2/public/get_volatility_index_data?currency={c}&start_timestamp={a}&end_timestamp={b}&resolution=3600"))["result"]["data"][-1][4]


def predict(d):
    """하루 한 번 2주·4주 예측을 만들고 기록한다."""
    S = {}
    for k, (pair, inv) in {"BTC": ("XBTUSD", 0), "ETH": ("ETHUSD", 0), "GOLD": ("PAXGUSD", 0), "EUR": ("EURUSD", 0), "JPY": ("USDJPY", 0)}.items():
        j = json.loads(get(f"https://api.kraken.com/0/public/OHLC?pair={pair}&interval=1440"))
        rows = next(v for n, v in j["result"].items() if n != "last")[:-1]
        S[k] = [[int(r[0]), float(r[4])] for r in rows]; time.sleep(1.2)
    j = json.loads(get(f"https://api.frankfurter.dev/v1/{(NOW - dt.timedelta(days=720)).date()}..?base=USD&symbols=KRW"))
    S["KRW"] = [[day_ts(x), r["KRW"]] for x, r in sorted(j["rates"].items())]
    S["STABLE"] = [[int(r["date"]), float(r["totalCirculatingUSD"]["peggedUSD"]) / 1e9] for r in json.loads(get("https://stablecoins.llama.fi/stablecoincharts/all")) if (r.get("totalCirculatingUSD") or {}).get("peggedUSD")][-730:]
    F = {k: forecast.make(k, v, k == "STABLE") for k, v in S.items()}; F = {k: v for k, v in F.items() if v}
    if "BTC" not in F: raise RuntimeError("예측할 자료 부족")
    p = os.path.join(OUT, "forecasts.jsonl"); log = [json.loads(x) for x in open(p, encoding="utf-8")] if os.path.exists(p) else []
    prices = {k: dict(forecast.daily(v)) for k, v in S.items()}
    d["forecast"] = {"ver": forecast.VER, "at": NOW.strftime("%Y-%m-%d"), "f": F, "live": forecast.score(log, prices)}
    seen = {(x["k"], x["day"]) for x in log if x.get("ver", 1) == forecast.VER}
    with open(p, "a", encoding="utf-8") as f:
        for k, v in F.items():
            if (k, v["day"]) not in seen:
                f.write(json.dumps({"ver": forecast.VER, "k": k, "day": v["day"], "last": v["last"], "h": {h: [q["lo80"], q["hi80"], q["mid"]] for h, q in v["h"].items()}}) + "\n")


JOBS = [("kraken", kraken, 0), ("poly", poly, 0.4), ("llama", llama, 5), ("dvol", dvol, 5), ("cot", cot, 20), ("liquidity", liquidity, 20), ("predict", predict, 22), ("news", news, 0.9), ("ecb", ecb, 5), ("fred", fred, 11), ("mmf", mmf, 40), ("tic", tic, 20),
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
        if os.environ.get("RETRY_NOW"): tried = 1e9   # 손으로 실행하면 실패했던 자료를 바로 다시 받는다
        if name == "predict" and d.get("forecast", {}).get("ver") != forecast.VER: age = tried = 1e9
        if age < hours or (not s.get("ok", True) and tried < min(hours, 0.9)): continue
        trial = json.loads(json.dumps(d)); s["tried"] = iso
        try:
            fn(trial)
            for k in trial:
                if k != "status": d[k] = trial[k]
            s.update(ok=True, at=iso, msg="")
        except Exception as e:
            if isinstance(e, Partial):
                for k in trial:
                    if k != "status": d[k] = trial[k]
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
