import * as T from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';

const RAW = 'https://raw.githubusercontent.com/hitgity/hitgity.github.io/money-data/latest.json';
const $ = s => document.querySelector(s), COL = { in: '#e9b44c', out: '#6db3e8', risk: '#f0705a' };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const num = (v, d = 1) => Number(v).toLocaleString('ko-KR', { maximumFractionDigits: d, minimumFractionDigits: d });
const sgn = (v, d) => (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v), d);
const kst = (t, o) => new Date(t).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, ...o });
const md = d => `${+d.slice(5, 7)}월 ${+d.slice(8, 10)}`;
const safe = u => /^https?:\/\//.test(u) ? u : '#';

const US = { n: '미국', lat: 40.7, lon: -74 };
const FX = { EUR: ['유로', '유로존', 50.1, 8.7], JPY: ['엔', '일본', 35.7, 139.7], KRW: ['원', '한국', 37.5, 127], CNY: ['위안', '중국', 31.2, 116], GBP: ['파운드', '영국', 52.5, -2],
  AUD: ['호주달러', '호주', -33.9, 151], CAD: ['캐나다달러', '캐나다', 51, -114], CHF: ['스위스프랑', '스위스', 46, 7.5], INR: ['루피', '인도', 19, 73], BRL: ['헤알', '브라질', -23.5, -46.6] };
const PLACE = { 'Japan': ['일본', 35.7, 139.7], 'United Kingdom': ['영국', 52.5, -2], 'China, Mainland': ['중국', 31.2, 116], 'Belgium': ['벨기에', 50.8, 4.4], 'Cayman Islands': ['케이맨제도', 19.3, -81.3], 'Luxembourg': ['룩셈부르크', 49.6, 6.1],
  'Canada': ['캐나다', 51, -114], 'Ireland': ['아일랜드', 53.3, -7], 'France': ['프랑스', 46.5, 2], 'Switzerland': ['스위스', 46.8, 8.2], 'Taiwan': ['대만', 25, 121.5], 'Singapore': ['싱가포르', 1.3, 103.8], 'Hong Kong': ['홍콩', 22.3, 114.2],
  'Norway': ['노르웨이', 60, 10.7], 'India': ['인도', 19, 73], 'Brazil': ['브라질', -23.5, -46.6], 'Korea, South': ['한국', 37.5, 127], 'Saudi Arabia': ['사우디', 24.7, 46.7], 'Bermuda': ['버뮤다', 32.3, -64.8], 'Israel': ['이스라엘', 32, 34.8] };
const M49 = { 156: ['중국', 31.2, 116], 842: ['미국', 38, -95], 410: ['한국', 37.5, 127], 392: ['일본', 35.7, 139.7], 276: ['독일', 51, 10.5], 699: ['인도', 19, 73], 704: ['베트남', 16, 107.5], 484: ['멕시코', 21, -101], 124: ['캐나다', 51, -114], 826: ['영국', 52.5, -2], 251: ['프랑스', 46.5, 2] };
const CHOKE = { chokepoint6: [26.5, 56.3], chokepoint1: [30.5, 32.3], chokepoint4: [12.6, 43.3], chokepoint2: [9.1, -79.7], chokepoint5: [2.5, 101.5] };

let D, C, layer = 'all', asset = 'BTC', live = {}, at = null, playing = null;

/* ---------- 3D ---------- */
const V = (lat, lon, r = 1) => { const a = (90 - lat) * Math.PI / 180, b = (lon + 180) * Math.PI / 180; return new T.Vector3(-r * Math.sin(a) * Math.cos(b), r * Math.cos(a), r * Math.sin(a) * Math.sin(b)); };
let G = null;
function initGlobe(land) {
  const box = $('#globe'), ren = new T.WebGLRenderer({ antialias: true, alpha: true });
  ren.setPixelRatio(Math.min(devicePixelRatio, 2)); box.append(ren.domElement);
  ren.domElement.setAttribute('role', 'img'); ren.domElement.setAttribute('aria-label', '자금 흐름이 표시된 회전하는 지구본. 같은 내용이 아래 목록에 있습니다.');
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, .1, 20), ctl = new OrbitControls(cam, ren.domElement);
  ctl.enablePan = ctl.enableZoom = false; ctl.enableDamping = true; ctl.rotateSpeed = .5; ctl.minPolarAngle = .25; ctl.maxPolarAngle = 2.3; ren.domElement.style.touchAction = 'pan-y';
  ctl.autoRotateSpeed = .35;
  const globe = new T.Group(); scene.add(globe);
  globe.add(new T.Mesh(new T.SphereGeometry(.995, 64, 48), new T.MeshBasicMaterial({ color: '#10151e' })));
  globe.add(new T.Mesh(new T.SphereGeometry(1.09, 64, 48), new T.ShaderMaterial({ transparent: true, side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 n;varying vec3 p;void main(){n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=normalize(q.xyz);gl_Position=projectionMatrix*q;}',
    fragmentShader: 'varying vec3 n;varying vec3 p;void main(){float a=pow(clamp(dot(n,p),0.,1.),3.2);gl_FragColor=vec4(.42,.55,.72,a*.9);}' })));
  const N = land.length / 2, dot = new T.InstancedMesh(new T.CircleGeometry(.0068, 6), new T.MeshBasicMaterial({ color: '#4b5870' }), N), o = new T.Object3D();
  for (let i = 0; i < N; i++) { const p = V(land[2 * i + 1], land[2 * i], 1.001); o.position.copy(p); o.lookAt(p.clone().multiplyScalar(2)); o.updateMatrix(); dot.setMatrixAt(i, o.matrix); }
  globe.add(dot);
  G = { ren, globe, scene, cam, ctl, arcs: new Map(), pins: [], group: new T.Group(), want: null }; scene.add(G.group);
  const fit = () => { const w = box.clientWidth, h = box.clientHeight; ren.setSize(w, h, false); cam.aspect = w / h; G.dist = 3.75 * Math.max(1, 1 / cam.aspect); G.lift = () => cam.setViewOffset(w, h, 0, h * (G.z && G.z < 1 ? .045 : -.035), w, h); G.lift(); cam.updateProjectionMatrix(); cam.position.setLength(G.dist * (G.z || 1)); };
  cam.position.copy(V(25, -90, 3.4)); fit(); new ResizeObserver(fit).observe(box);
  ctl.addEventListener('start', () => { G.want = null; G.hold = performance.now(); });
  let last = 0, tick = 0, time = 0;
  ren.setAnimationLoop(now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (!G.stop) time += dt;
    if (G.want) { const L = cam.position.length(); cam.position.lerp(G.want.clone().setLength(L), still ? 1 : 1 - Math.exp(-dt * 3.5)).setLength(L); if (cam.position.angleTo(G.want) < .01) G.want = null; }
    ctl.autoRotate = !G.stop && !still && !G.want && now - (G.hold || 0) > 9000; ctl.update();
    for (const a of G.arcs.values()) { const u = a.mesh.material.uniforms; u.t.value = time; u.w.value += (a.w - u.w.value) * Math.min(1, dt * 5); u.c.value.lerp(a.col, Math.min(1, dt * 5)); u.dir.value = a.dir; }
    for (const p of G.pins) if (p.pulse) { const k = still || G.stop ? .5 : (time * .55 + p.ph) % 1; p.ring.scale.setScalar(1 + k * 3.2); p.ring.material.opacity = (1 - k) * .8; }
    ren.render(scene, cam); if (tick++ % 2 === 0) place();
  });
}
const vs = 'uniform float w;varying float x;void main(){x=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*w,1.);}';
const fs = 'uniform float t,dir,len;uniform vec3 c;varying float x;void main(){float s=dir>0.?x:1.-x;float k=fract(s*len-t*.42);float h=smoothstep(.35,1.,k)*step(k,.995);float tip=smoothstep(.93,1.,k);gl_FragColor=vec4(mix(c,vec3(1.),tip*.7),.2+h*.8);\n#include <colorspace_fragment>\n}';
function setArcs(list) {
  if (!G) return; const keep = new Set(list.map(a => a.id));
  for (const [id, a] of G.arcs) if (!keep.has(id)) { G.group.remove(a.mesh); a.mesh.geometry.dispose(); a.mesh.material.dispose(); G.arcs.delete(id); }
  for (const q of list) {
    let a = G.arcs.get(q.id);
    if (!a) {
      const pts = []; let ang = 1;
      if (q.A) for (let i = 0; i <= 40; i++) { const s = i / 40, v = q.A.clone().lerp(q.B, s); v.y += .22 * Math.sin(Math.PI * s); pts.push(v); }
      else { const A = V(...q.a, 1.004), B = V(...q.b, 1.004), ax = new T.Vector3().crossVectors(A, B).normalize(); ang = A.angleTo(B); const h = .05 + ang * .12 + (q.lift || 0);
        for (let i = 0; i <= 40; i++) { const s = i / 40; pts.push(A.clone().applyAxisAngle(ax, ang * s).setLength(1.004 + h * Math.sin(Math.PI * s))); } }
      const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, .0001, 6), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: vs, fragmentShader: fs,
        uniforms: { t: { value: 0 }, dir: { value: 1 }, w: { value: 0 }, len: { value: Math.max(1, ang * 1.5) }, c: { value: new T.Color(q.col) } } }));
      G.group.add(m); G.arcs.set(q.id, a = { mesh: m });
    }
    a.w = q.w; a.dir = q.dir; a.col = new T.Color(q.col);
  }
}
const BALL = c => new T.ShaderMaterial({ uniforms: { c: { value: new T.Color(c) } }, vertexShader: 'varying vec3 n;void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform vec3 c;varying vec3 n;void main(){float l=.35+.65*max(0.,dot(n,normalize(vec3(-.4,.7,.6))));gl_FragColor=vec4(c*l,1.);\n#include <colorspace_fragment>\n}' });
/* 자금 통: 가운데에서 둘레로 퍼진 공. 크기는 규모(로그), 선은 순유입·순유출 */
function orbit(rows, hub) {
  const mx = Math.max(...rows.map(r => Math.abs(r.f || 0)), 1e-9), n = rows.length, O = new T.Vector3(0, 0, 0);
  const P = rows.map((r, i) => { const a = (i + .5) / n * 2 * Math.PI, R = i % 2 ? 1.02 : .92; return new T.Vector3(Math.cos(a) * R, (i % 2 ? .1 : -.12), Math.sin(a) * R); });
  const col = r => !r.f ? '#7d8796' : r.f > 0 ? COL.in : COL.out;
  return { arcs: rows.map((r, i) => r.f ? { id: hub + r.n, A: O, B: P[i], dir: r.f > 0 ? 1 : -1, w: .003 + .017 * Math.sqrt(Math.abs(r.f) / mx), col: col(r) } : null).filter(Boolean),
    pins: [{ n: hub, pos: O, r: .05, col: '#e8ebf0', pr: 1 }, ...rows.map((r, i) => ({ n: r.n, pos: P[i], r: r.r || .06, col: col(r), v: r.v, cls: !r.f ? 'dim' : r.f > 0 ? 'c-in' : 'c-out', pr: 10 + Math.abs(r.f || 0), go: r.go }))] };
}
const size = x => Math.max(.035, Math.min(.17, .035 + .032 * Math.log10(Math.max(1, x))));   // x: 억 달러
const eok = v => Math.abs(v) >= 1e4 ? num(v / 1e4, 2) + '조 달러' : num(v, Math.abs(v) < 10 ? 2 : 0) + '억 달러';
const seok = v => sgn(v, Math.abs(v) < 10 ? 1 : 0) + '억';
const FED = [[/no change in Fed/i, '연준 1월 금리 동결'], [/Fed decrease .*25 bps/i, '연준 1월 0.25%p 인하'], [/Fed increase .*50\+? bps/i, '연준 1월 0.5%p 이상 인상'], [/Fed increase .*25 bps/i, '연준 1월 0.25%p 인상'],
  [/U\.?S\.? invade Cuba/i, '미국의 쿠바 침공(올해 안)'], [/Cuban regime falls/i, '쿠바 정권 붕괴(올해 안)'], [/Hormuz/i, '호르무즈 관련'], [/recession/i, '미국 경기 침체'], [/Fed decrease .*50\+? bps/i, '연준 1월 0.5%p 이상 인하'], [/D[ií]az-Canel out/i, '쿠바 디아스카넬 퇴진(올해 안)'], [/D[ií]az-Canel in US custody/i, '디아스카넬 미국 구금(올해 안)'], [/China invade Taiwan by end of 2026/i, '중국의 대만 침공(올해 안)'], [/China invade Taiwan by December 31, 2027/i, '중국의 대만 침공(2027년 말까지)'], [/Iranian regime fall before 2027/i, '이란 정권 붕괴(올해 안)'], [/invade Iran before 2027/i, '미국의 이란 침공(올해 안)'], [/Satoshi move/i, '사토시의 비트코인 이동(올해 안)']];
const ko = q => { const m = FED.find(([a]) => a.test(q)); if (m && !/관련/.test(m[1])) return m[1]; const b = q.match(/price of (Bitcoin|Ethereum) be (above|below|between|less than|greater than) ([^?]+?) on (.+)\?/i); return b ? `${b[1] === 'Bitcoin' ? '비트코인' : '이더리움'} ${b[4]}에 ${b[3]} ${/above|greater/.test(b[2]) ? '초과' : /between/.test(b[2]) ? '사이' : '미만'}` : q; };
const hike = () => { const p = k => D.poly?.rows.find(r => FED[k][0].test(r.q) && /January 2027/.test(r.q))?.p, a = p(0), b = p(1), c = p(2); return a == null || b == null || c == null ? null : 1 - a - b - c; };
function setPins(list) {
  const box = $('#labels'); box.replaceChildren();
  if (G) { G.pins.forEach(p => { G.group.remove(p.dot); if (p.ring) G.group.remove(p.ring); }); G.pins = []; }
  if (!G) return;
  list.forEach((q, i) => {
    const pos = q.pos || V(q.lat, q.lon, 1.006), dot = new T.Mesh(q.pos ? new T.SphereGeometry(q.r, 32, 24) : new T.CircleGeometry(q.r || .014, 20), q.pos ? BALL(q.col) : new T.MeshBasicMaterial({ color: q.col || '#e8ebf0' }));
    dot.position.copy(pos); if (!q.pos) dot.lookAt(pos.clone().multiplyScalar(2)); G.group.add(dot); let ring;
    if (q.pulse) { ring = new T.Mesh(new T.RingGeometry(.017, .021, 32), new T.MeshBasicMaterial({ color: q.col, transparent: true, depthWrite: false })); ring.position.copy(pos); ring.quaternion.copy(dot.quaternion); G.group.add(ring); }
    const b = el('button'); b.append(q.n); if (q.v) b.append(el('em', q.cls, q.v)); b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); b.onclick = () => q.go ? q.go() : q.pos || look(q.lat, q.lon); box.append(b);
    G.pins.push({ pos, free: !!q.pos, ball: q.pos ? q.r : 0, dot, ring, pulse: q.pulse, ph: i * .17, b, pr: q.pr || 0 });
  });
  G.pins.sort((a, b) => b.pr - a.pr); G.pins.forEach(p => { p.W = p.b.offsetWidth; p.H = p.b.offsetHeight; });
}
function place() {
  const w = $('#globe').clientWidth, h = $('#globe').clientHeight, used = [], v = new T.Vector3();
  for (const p of G.pins) {
    const face = p.pos.clone().normalize().dot(G.cam.position.clone().normalize()); v.copy(p.pos).project(G.cam);
    const X = (v.x + 1) / 2 * w, Y = (1 - v.y) / 2 * h; let ok = false;
    const o = p.ball * h / 2 / Math.tan(G.cam.fov * Math.PI / 360) / G.cam.position.length() * 1.1; if (p.free || face > .38) for (const [a, b] of p.free ? [[-p.W / 2, o], [-p.W / 2, -p.H - o], [o, -p.H / 2], [-p.W - o, -p.H / 2]] : [[8, -p.H / 2], [-p.W - 8, -p.H / 2], [-p.W / 2, 8], [-p.W / 2, -p.H - 8]]) {
      const r = [X + a, Y + b, X + a + p.W, Y + b + p.H];
      if (r[0] < 2 || r[2] > w - 2 || r[1] < 2 || r[3] > h - 34 || used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])) continue;
      used.push(r); p.b.style.transform = `translate(${r[0]}px,${r[1]}px)`; ok = true; break;
    }
    p.b.style.visibility = ok ? 'visible' : 'hidden';
  }
}
const look = (lat, lon) => { if (G) { G.want = V(Math.max(-40, Math.min(66, lat)), lon, G.dist * (G.z || 1)); G.hold = performance.now(); } };

/* ---------- 층별 내용 ---------- */
function fxAt(k, t) {
  const s = D.fx?.[k]; if (!s?.series?.length) return null; const r = s.series;
  if (t == null && live[k]) return { c: live[k].chg, v: live[k].last, how: '24시간' };
  let i = r.length - 1; if (t != null) while (i > 0 && r[i][0] > t) i--;
  let j = i - 1; if (s.src === 'kraken') { j = i; while (j > 0 && r[j][0] > r[i][0] - 86400) j--; }
  if (j < 0 || j === i) return null;
  return { c: (r[i][1] / r[j][1] - 1) * 100, v: r[i][1], how: s.src === 'kraken' ? '24시간' : '직전 고시', t: r[i][0] };
}
const pair = (k, v) => k === 'JPY' || k === 'KRW' || k === 'INR' ? `1달러 ${num(1 / v, k === 'JPY' ? 2 : 1)}${FX[k][0]}` : k === 'EUR' || k === 'GBP' || k === 'AUD' ? `1${FX[k][0]} ${num(v, 4)}달러` : `1달러 ${num(1 / v, 4)}${FX[k][0]}`;
const LAYERS = {
  all() {
    const S = D.stable, F = Object.fromEntries(C.funds.rows), go = l => () => pick(l), sw = S ? (S.total[0] - S.total[2]) / 100 : 0;
    const R = [{ n: '주식펀드', f: F['전체 주식'], s: 830700, sn: '미국 시가총액', t: C.funds.week, src: 1 }, { n: '금 펀드', f: F['금·귀금속'], s: 0, t: C.funds.week }, { n: '스테이블코인', f: sw, s: S ? S.total[0] / 100 : 0, sn: '발행량', t: '최근 1주 발행량 변화', go: go('coin') },
      { n: '비트코인 ETF', f: C.crypto.etf.week, s: 0, t: `${C.crypto.etf.asof} 1주. 올해 누계 ${seok(C.crypto.etf.year)} 달러` , go: go('coin') }, { n: '신흥국 주식', f: F['신흥국 주식'], s: 0, t: C.funds.week }, { n: '채권펀드', f: F['전체 채권'], s: 0, t: C.funds.week },
      { n: '단기자금(MMF)', f: F['단기자금(MMF)'], s: (C.mmf?.value || 8.08) * 1e4, sn: '미국 잔액', t: C.funds.week }, { n: 'NFT', f: 0, s: C.crypto.nft.week, sn: '주간 거래액', v: num(C.crypto.nft.week * 1e4, 0) + '만 달러', t: `${C.crypto.nft.asof}. 거래액 ${sgn(C.crypto.nft.chg, 1)}%, 거래 건수 ${sgn(C.crypto.nft.tx, 1)}%`, go: go('coin') },
      ...(D.poly?.top100 ? [{ n: '예측시장', f: 0, s: D.poly.top100 / 1e8, sn: '하루 거래액', v: num(D.poly.top100 / 1e4, 0) + '만 달러', t: '폴리마켓 거래 상위 100개 시장, 24시간', go: go('coin') }] : [])];
    R.forEach(r => { r.r = r.s ? size(r.s) : .06; r.v ??= seok(r.f); }); const o = orbit(R, '자금 이동'), mx = Math.max(...R.map(r => Math.abs(r.f)));
    const srt = R.slice().sort((a, b) => b.f - a.f), top = srt[0], bot = srt.at(-1), L = D.liq, lq = L?.length > 4 ? L.at(-1)[1] - L.at(-5)[1] : null;
    return { cons: true, legend: [['in', '들어온 돈'], ['out', '빠져나간 돈']], head: `가장 많이 들어온 곳은 ${top.n}, 빠진 곳은 ${bot.n}입니다`, sub: `${C.funds.week} 기준 ${top.n} ${seok(top.f)} 달러, ${bot.n} ${seok(bot.f)} 달러입니다. 스테이블코인은 ${seok(sw)} 달러입니다.`, ...o,
      note: '각 통에 들어오고 나간 순액입니다. 어느 통에서 어느 통으로 직접 옮겨 갔는지는 공개 자료로 알 수 없습니다. 공 크기는 규모를 줄여 그린 것이고, NFT와 예측시장은 순유입 자료가 없어 거래액만 표시합니다. 연말은 계절 요인으로 크게 흔들립니다.',
      rows: [...R.slice().sort((a, b) => Math.abs(b.f) - Math.abs(a.f)).map(r => ({ n: r.n, v: r.f ? seok(r.f) + ' 달러' : r.v, t: [r.sn && r.f && r.s ? `${r.sn} ${eok(r.s)}` : '', r.t].filter(Boolean).join(' · '), f: Math.abs(r.f) / mx, cls: r.f >= 0 ? 'in' : 'out', act: r.go })),
        ...(lq != null ? [{ n: '연준 순유동성', v: sgn(lq * 10, 0) + '억 달러', t: `${L.at(-1)[0]} 기준 4주 변화. 연준 자산에서 재무부 계좌와 역레포를 뺀 값`, f: 0, cls: lq >= 0 ? 'in' : 'out' }] : []),
        ...(D.cot || []).map(c => ({ n: `선물 포지션: ${c[0]}`, v: sgn(c[6], 0) + '계약', t: `헤지펀드 순포지션 ${sgn(c[4], 0)}계약, 한 주 변화는 오른쪽 · ${c[1]} · 미국 선물위원회`, f: 0, cls: c[6] >= 0 ? 'in' : 'out' }))] };
  },
  coin() {
    const S = D.stable; if (!S) return { cons: true, legend: [], head: '코인 자료를 불러오지 못했습니다', sub: '', note: '', arcs: [], pins: [], rows: [] };
    const nm = { 'Ethereum': '이더리움', 'Tron': '트론', 'BSC': 'BNB체인', 'Solana': '솔라나', 'Hyperliquid L1': '하이퍼리퀴드', 'Base': '베이스', 'Arbitrum': '아비트럼', 'Polygon': '폴리곤', 'Arc': '아크', 'Avalanche': '아발란체', 'X Layer': 'X레이어', 'Tempo': '템포' };
    const R = S.chains.slice(0, 9).map(([n, a, w, m]) => ({ n: nm[n] || n, f: (a - w) / 100, m: (a - m) / 100, s: a / 100, r: size(a / 100) * 1.05, v: seok((a - w) / 100) })), mx = Math.max(...R.map(r => Math.abs(r.f)), .01);
    const T4 = (S.total[0] - S.total[3]) / 100, pc = (S.total[0] / S.total[3] - 1) * 100, E = C.crypto.etf, N = C.crypto.nft, P = D.poly?.rows || [], hk = hike();
    return { cons: true, legend: [['in', '달러 코인이 들어온 체인'], ['out', '빠져나간 체인']], head: `코인 안의 달러가 한 달 새 ${num(Math.abs(T4), 0)}억 달러 ${T4 < 0 ? '줄었습니다' : '늘었습니다'}`, sub: `스테이블코인${S.part ? ' 상위 8종' : ''} 발행량은 ${eok(S.total[0] / 100)}, 한 달 변화 ${sgn(pc, 1)}%입니다.`, ...orbit(R, '스테이블코인'),
      note: `체인별 값은 ${S.part ? 'USDT와 USDC를 더한' : '달러 스테이블코인'} 1주 변화입니다. 발행사가 체인을 옮긴 몫도 섞여 있습니다. 예측시장 값은 참가자들의 돈으로 정해진 확률이며 참고용으로 읽기만 합니다. ETF와 NFT는 ${C.checked}에 보도로 확인한 값입니다.`,
      rows: [...R.map(r => ({ n: r.n, v: seok(r.f) + ' 달러', t: `보유 ${eok(r.s)} · 한 달 ${seok(r.m)}`, f: Math.abs(r.f) / mx, cls: r.f >= 0 ? 'in' : 'out' })),
        ...S.coins.slice(0, 6).map(c => ({ h: c === S.coins[0] ? '코인별 발행량 1주 변화' : '', n: c[0], v: seok((c[1] - c[3]) / 100) + ' 달러', t: `발행량 ${eok(c[1] / 100)} · 한 달 ${seok((c[1] - c[4]) / 100)}`, f: 0, cls: c[1] >= c[3] ? 'in' : 'out' })),
        { h: '투자 상품과 거래', n: '비트코인 ETF', v: seok(E.week) + ' 달러', t: `${E.asof} 1주 · 12월 ${seok(E.month)} · 올해 ${seok(E.year)}`, f: 0, cls: E.week >= 0 ? 'in' : 'out', url: E.url },
        D.dex && { n: '탈중앙 거래소 거래액', v: eok(D.dex.d7 / 100), t: `최근 7일 · 전주 대비 ${sgn(D.dex.chg7, 1)}% · 30일은 ${sgn(D.dex.chg30, 1)}%`, f: 0, cls: D.dex.chg7 >= 0 ? 'in' : 'out' },
        { n: 'NFT 거래액', v: num(N.week * 1e4, 0) + '만 달러', t: `${N.asof} · 금액 ${sgn(N.chg, 1)}%, 건수 ${sgn(N.tx, 1)}%`, f: 0, cls: N.chg >= 0 ? 'in' : 'out', url: N.url },
        hk != null && { h: '예측시장(폴리마켓)이 보는 확률', n: '연준 1월 0.25%p 인상', v: num(hk * 100, 0) + '%', t: '나머지 선택지의 확률을 뺀 값', f: hk, cls: 'in' },
        ...P.filter(p => !/Fed increase .*25 bps/i.test(p.q) || hk == null).map((p, i) => ({ h: hk == null && !i ? '예측시장(폴리마켓)이 보는 확률' : '', n: ko(p.q), v: num(p.p * 100, p.p < .1 ? 1 : 0) + '%', t: `1주 ${p.wk == null ? '변화 자료 없음' : sgn(p.wk * 100, 1) + '%p'} · 하루 거래 ${num(p.v / 1e4, 0)}만 달러 · ${p.end} 마감`, f: p.p, cls: 'in' }))].filter(Boolean) };
  },
  now() {
    const R = Object.keys(FX).map(k => ({ k, ...fxAt(k, at) })).filter(r => r.c != null).sort((a, b) => b.c - a.c), mx = Math.max(.3, ...R.map(r => Math.abs(r.c)));
    const up = R.filter(r => r.c > .005), dn = R.filter(r => r.c < -.005), top = up[0], bot = dn.at(-1);
    return { view: [50, -72], legend: [['in', '달러보다 강해진 통화로'], ['out', '달러 쪽으로']], replay: true,
      head: dn.length > up.length ? '지금은 달러 쪽으로 쏠립니다' : up.length > dn.length ? '지금은 달러에서 빠져나갑니다' : '방향이 엇갈립니다',
      sub: [top && `가장 강한 통화는 ${FX[top.k][0]}(${sgn(top.c, 2)}%)`, bot && `가장 약한 통화는 ${FX[bot.k][0]}(${sgn(bot.c, 2)}%)`].filter(Boolean).join(', ') + '입니다.',
      note: '달러 대비 가격 변화로 본 방향이며 실제로 옮겨 간 금액은 아닙니다. 유로·엔·파운드·호주·캐나다·스위스는 크라켄 거래소 시세(24시간), 원·위안·루피·헤알은 유럽중앙은행 고시(직전 고시 대비)입니다.',
      arcs: R.map(r => ({ id: 'fx' + r.k, a: [US.lat, US.lon], b: FX[r.k].slice(2), dir: r.c >= 0 ? 1 : -1, w: .0016 + .0095 * Math.abs(r.c) / mx, col: r.c >= 0 ? COL.in : COL.out })),
      pins: [{ ...US, n: '미국 달러', pr: 99, r: .02 }, ...R.map(r => ({ n: FX[r.k][1], lat: FX[r.k][2], lon: FX[r.k][3], v: sgn(r.c, 2) + '%', cls: r.c >= 0 ? 'c-in' : 'c-out', col: r.c >= 0 ? COL.in : COL.out, pr: r.k === 'KRW' ? 50 : Math.abs(r.c) }))],
      rows: R.map(r => ({ n: FX[r.k][0].startsWith(FX[r.k][1]) ? FX[r.k][0] : `${FX[r.k][1]} ${FX[r.k][0]}`, v: sgn(r.c, 2) + '%', t: `${pair(r.k, r.v)} · ${r.how} 대비`, f: Math.abs(r.c) / mx, cls: r.c >= 0 ? 'in' : 'out', go: FX[r.k].slice(2) })) };
  },
  bond() {
    const b = D.tic, R = (b?.rows || []).filter(r => PLACE[r[0]]).map(([k, a, p]) => ({ p: PLACE[k], d: (a - p) * 10, a })).filter(r => Math.abs(r.d) >= 1).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 14), mx = Math.max(1, ...R.map(r => Math.abs(r.d)));
    const tot = b ? (b.total[0] - b.total[1]) * 10 : 0, m = b ? `${+b.month.slice(5)}월` : '';
    return { view: [52, -48], legend: [['in', '미국 국채를 늘린 나라'], ['out', '줄인 나라']], head: `${m} 외국인 보유액은 ${num(Math.abs(tot), 0)}억 달러 ${tot >= 0 ? '늘었습니다' : '줄었습니다'}`,
      sub: b ? `외국인이 가진 미국 국채는 모두 ${num(b.total[0] / 1000, 2)}조 달러입니다.` : '자료를 불러오지 못했습니다.',
      note: '보유액 변화에는 국채 가격 변동이 섞여 있어 실제 매매와 다를 수 있습니다. 벨기에·룩셈부르크·케이맨은 다른 나라 돈을 대신 보관한 몫이 큽니다. 미 재무부가 매달 중순 발표합니다.',
      arcs: R.map(r => ({ id: 'b' + r.p[0], a: r.p.slice(1), b: [US.lat, US.lon], dir: r.d > 0 ? 1 : -1, w: .0016 + .0105 * Math.abs(r.d) / mx, col: r.d > 0 ? COL.in : COL.out })),
      pins: [{ ...US, pr: 9999, r: .02 }, ...R.map(r => ({ n: r.p[0], lat: r.p[1], lon: r.p[2], v: sgn(r.d, 0) + '억', cls: r.d > 0 ? 'c-in' : 'c-out', col: r.d > 0 ? COL.in : COL.out, pr: Math.abs(r.d) }))],
      rows: R.map(r => ({ n: r.d > 0 ? `${r.p[0]} → 미국` : `미국 → ${r.p[0]}`, v: sgn(r.d, 0) + '억 달러', t: `보유액 ${num(r.a * 10, 0)}억 달러`, f: Math.abs(r.d) / mx, cls: r.d > 0 ? 'in' : 'out', go: r.p.slice(1) })) };
  },
  trade() {
    const R = (D.trade?.rows || []).filter(r => M49[r[0]] && M49[r[1]]).sort((a, b) => b[2] - a[2]).slice(0, 18), mx = R[0]?.[2] || 1, ends = new Map();
    R.forEach(r => [r[0], r[1]].forEach((c, i) => ends.set(c, (ends.get(c) || 0) + (i ? 0 : r[2]))));
    const f = R[0];
    return { view: [56, 178], legend: [['in', '상품이 가는 방향, 굵을수록 큰 금액']], head: f ? `가장 굵은 길은 ${M49[f[0]][0]}에서 ${M49[f[1]][0]}으로 갑니다` : '무역 자료를 불러오지 못했습니다',
      sub: f ? `${D.trade.year}년 상품 수출 ${num(f[2] * 10, 0)}억 달러입니다.` : '', note: '주요 8개국이 유엔에 신고한 상품 수출액이며 세계 전체 무역은 아닙니다. 돈은 상품과 반대 방향으로 움직입니다. 연간 자료라 1년에 한 번 크게 바뀝니다.',
      arcs: R.map(r => ({ id: `t${r[0]}-${r[1]}`, a: M49[r[0]].slice(1), b: M49[r[1]].slice(1), dir: 1, lift: r[0] < r[1] ? .05 : 0, w: .0014 + .011 * r[2] / mx, col: COL.in })),
      pins: [...ends].map(([c, v]) => ({ n: M49[c][0], lat: M49[c][1], lon: M49[c][2], pr: c == 410 ? 9999 : v })),
      rows: R.map(r => ({ n: `${M49[r[0]][0]} → ${M49[r[1]][0]}`, v: num(r[2] * 10, 0) + '억 달러', f: r[2] / mx, cls: 'in', go: M49[r[0]].slice(1) })) };
  },
  cast() {
    const N = { BTC: ['비트코인', '달러', 0], ETH: ['이더리움', '달러', 0], GOLD: ['금(온스)', '달러', 0], KRW: ['원/달러', '원', 1], JPY: ['엔/달러', '엔', 1], EUR: ['유로', '달러', 4], STABLE: ['스테이블코인 발행량', '십억 달러', 1] };
    const F = D.forecast?.f || {}, K = Object.keys(N).filter(k => F[k]); if (!F[asset]) asset = K[0]; const f = F[asset], n = N[asset], q = f?.h['28'], q2 = f?.h['14'], L = D.forecast?.live || {}, dv = D.dvol?.[asset];
    const rd = (k, v) => v >= 1e4 ? num(Math.round(v / 100) * 100, 0) : v >= 2e3 ? num(Math.round(v / 10) * 10, 0) : num(v, N[k][2]), fm = (k, v) => rd(k, v) + N[k][1], bt = b => b ? `과거 ${b.n}번 시험에서 80% 범위 적중 ${num(b.in80 * 100, 0)}%` : '과거 시험은 첫 자동 수집 뒤 표시';
    return { chart: f && { f, n }, arcs: [], pins: [], legend: [], head: f ? `${n[0]}, 4주 뒤 ${rd(asset, q.lo80)}~${fm(asset, q.hi80)}` : '예측은 첫 자동 수집 뒤 나타납니다', sub: f ? `${q.bt && q.bt.in80 < .75 ? `80% 확률을 목표로 한 범위지만 과거 시험에서는 ${num(q.bt.in80 * 100, 0)}%만 들어왔습니다.` : '열 번 중 여덟 번은 이 범위에 들어올 것으로 봅니다.'} 2주 뒤는 ${rd(asset, q2.lo80)}~${fm(asset, q2.hi80)}입니다.` + (dv ? ` 옵션 시장의 4주 범위는 ${[-1, 1].map(s => rd(asset, f.last * Math.exp(s * 1.2816 * dv / 100 * Math.sqrt(28 / 365)))).join('~')}달러입니다.` : '') : '',
      note: '진한 띠는 절반의 확률, 옅은 띠는 80% 확률로 들어올 범위입니다. 범위는 최근 변동 폭으로 계산하고, 과거 시험에서 벗어난 만큼 넓혀 보정합니다. 가격의 방향은 과거 자료로 맞힌다는 근거가 약해 가운데 값을 지금 가격으로 둡니다. 시나리오와 확률은 ' + md(C.scenarios.made) + '일에 정리한 판단이며 자동으로 바뀌지 않습니다. 투자 권유가 아닙니다.',
      rows: [...C.scenarios.rows.map((s, i) => ({ h: i ? '' : `시나리오 (${md(C.scenarios.until)}일까지)`, n: s.name, v: s.p + '%', t: s.text, t2: '확인할 신호: ' + s.watch, f: s.p / 100, cls: s.cls })),
        ...K.map((k, i) => { const x = F[k], h = x.h['28']; return { h: i ? '' : '4주 뒤 80% 범위', n: N[k][0], v: `${rd(k, h.lo80)}~${rd(k, h.hi80)}`, t: `지금 ${fm(k, x.last)} · ${bt(h.bt)}` + (h.bt?.dir != null ? ` · 방향 적중 ${num(h.bt.dir * 100, 0)}%${h.edge ? '' : '(동전 던지기와 구별 안 됨)'}` : ''), f: 0, cls: k === asset ? 'in' : 'dim', act: () => { asset = k; show(); $('.stage').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }; }),
        { h: '실전 성적', n: '발표한 예측 채점', v: L['14'] ? `${L['14'].in80}/${L['14'].n}` : '대기 중', t: L['14'] ? '2주 예측 가운데 80% 범위에 들어온 수' : '첫 예측이 2주 지난 뒤부터 매일 채점합니다.', f: 0, cls: 'dim' },
        ...C.events.map((e, i) => ({ h: i ? '' : '큰 일정(미국 날짜)', n: e[1], v: e[0].slice(5).replace('-', '/'), t: e[0] > C.scenarios.until ? '4주 범위 바로 바깥이지만 그 전에 미리 가격에 반영됩니다.' : '', f: 0, cls: 'dim' }))] };
  },
  risk() {
    const lv = { 3: '높음', 2: '주의', 1: '관찰' }, h = (D.choke || []).find(c => c.id === 'chokepoint6');
    const ch = (D.choke || []).filter(c => CHOKE[c.id]).map(c => ({ ...c, pc: c.base ? (c.n7 / c.base - 1) * 100 : null }));
    return { view: [28, 48], legend: [['risk', '위험 지점'], ['out', '주요 해협 하루 통과 선박']], head: h ? `호르무즈를 지나는 배는 하루 ${num(h.n7, 1)}척입니다` : '지금 위험한 곳',
      sub: h ? `${md(h.date)}일까지 7일 평균${h.base ? `이며, 2025년 평균은 ${num(h.base, 0)}척이었습니다` : '입니다'}. 위치 신호를 끈 배는 빠져 실제보다 적습니다.` : '',
      note: `위험 등급과 설명은 ${md(C.checked)}일에 보도를 보고 정리한 것이라 자동으로 바뀌지 않습니다. 선박 수는 IMF 포트워치 자료입니다.`, arcs: [],
      pins: [...C.risks.map(r => ({ n: r.name, lat: r.lat, lon: r.lon, v: lv[r.lv], cls: 'c-risk', col: COL.risk, pulse: r.lv > 1, r: .01 + r.lv * .005, pr: r.lv * 10 })), ...ch.filter(c => c.id !== 'chokepoint6').map(c => ({ n: c.name, lat: CHOKE[c.id][0], lon: CHOKE[c.id][1], v: num(c.n7, 0) + '척', cls: 'c-out', col: COL.out, pr: 1 }))],
      rows: [...C.risks.map(r => ({ n: r.name, v: lv[r.lv], t: r.text, url: r.url, f: r.lv / 3, cls: 'risk', go: [r.lat, r.lon] })), ...ch.map(c => ({ n: `${c.name} 통과 선박`, v: num(c.n7, 1) + '척', t: `하루 평균${c.pc != null ? `, 2025년 평균 대비 ${sgn(c.pc, 0)}%` : ''}`, f: c.base ? Math.min(1, c.n7 / c.base) : .02, cls: 'out', go: CHOKE[c.id] }))] };
  }
};
function fan({ f, n }) {
  const box = $('#chart'), W = box.clientWidth, H = box.clientHeight, m = { l: 12, r: 62, t: 24, b: 56 }, d0 = f.day, hist = f.hist.slice(-45), end = d0 + 28 * 86400, x = t => m.l + (t - hist[0][0]) / (end - hist[0][0]) * (W - m.l - m.r);
  const a = f.h['14'], b = f.h['28'], all = [...hist.map(h => h[1]), b.lo80, b.hi80, a.lo80, a.hi80], lo = Math.min(...all), hi = Math.max(...all), y = v => m.t + (hi - v) / (hi - lo) * (H - m.t - m.b);
  const S = (t, at, x) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in at) e.setAttribute(k, at[k]); if (x != null) e.textContent = x; return e; };
  const s = S('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${n[0]} 최근 추이와 4주 예측 범위` });
  const band = (l, h, op) => { const P = [], Q = []; for (let i = 0; i <= 28; i++) { const g = i <= 14 ? Math.sqrt(i / 14) : 0, w = i <= 14 ? 0 : (Math.sqrt(i) - Math.sqrt(14)) / (Math.sqrt(28) - Math.sqrt(14)), at = k => i <= 14 ? f.last + (a[k] - f.last) * g : a[k] + (b[k] - a[k]) * w, X = x(d0 + i * 86400); P.push(`${X} ${y(at(h))}`); Q.unshift(`${X} ${y(at(l))}`); } s.append(S('path', { d: 'M' + P.concat(Q).join('L') + 'Z', fill: COL.in, 'fill-opacity': op, class: 'cone' })); };
  for (const e of C.events) { const t = Date.parse(e[0]) / 1000; if (t < d0 || t > end + 86400) continue; const X = x(Math.min(t, end)); s.append(S('line', { x1: X, x2: X, y1: m.t, y2: H - m.b, stroke: '#3a4454', 'stroke-dasharray': '3 4' })); s.append(S('text', { x: X, y: H - m.b + (C.events.indexOf(e) % 2 ? 32 : 16), 'text-anchor': X > W - 80 ? 'end' : 'middle', class: 'ax' }, e[1].replace('미국 ', '').replace('연준 12월 ', '').replace('연준 ', ''))); }
  band('lo80', 'hi80', .16); band('lo50', 'hi50', .24);
  s.append(S('line', { x1: x(d0), x2: W - m.r, y1: y(f.last), y2: y(f.last), stroke: COL.in, 'stroke-dasharray': '2 4', 'stroke-opacity': .7 }));
  s.append(S('path', { d: 'M' + hist.map(h => `${x(h[0])} ${y(h[1])}`).join('L'), fill: 'none', stroke: '#e8ebf0', 'stroke-width': 2, 'stroke-linejoin': 'round' })); s.append(S('circle', { cx: x(d0), cy: y(f.last), r: 4, fill: '#e8ebf0' }));
  [['hi80', '80%'], ['hi50', '50%'], ['lo50', '50%'], ['lo80', '80%']].forEach(([k]) => s.append(S('text', { x: W - m.r + 6, y: y(b[k]) + 4, class: 'ax' + (k.endsWith('80') ? ' hot' : '') }, b[k] >= 1e4 ? num(Math.round(b[k] / 100) * 100, 0) : num(b[k], n[2]))));
  s.append(S('text', { x: m.l, y: 14, class: 'ax' }, '최근 45일')); s.append(S('text', { x: x(d0) + 6, y: 14, class: 'ax' }, '앞으로 4주')); box.replaceChildren(s);
}
/* 3D를 못 그리는 기기: 같은 내용을 평면으로 */
function flat(L) {
  const box = $('#chart'), W = box.clientWidth, H = box.clientHeight, S = (t, at, x) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in at) e.setAttribute(k, at[k]); if (x != null) e.textContent = x; return e; };
  const mid = L.view ? L.view[1] : 0, wrap = o => ((o - mid + 540) % 360) - 180, P = q => L.cons ? [W / 2 + q.x * W * .37, H * .46 + q.z * H * .34] : [W / 2 + wrap(q[1]) / 360 * W * .98, H * .52 - q[0] / 180 * H * .98];
  const s = S('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '자금 흐름 평면 지도. 같은 내용이 아래 목록에 있습니다.' });
  if (!L.cons && LAND) { const g = S('g', { fill: '#4b5870' }); for (let i = 0; i < LAND.length; i += 6) { const [x, y] = P([LAND[i + 1], LAND[i]]); g.append(S('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 1 })); } s.append(g); }
  for (const a of L.arcs) { let [x1, y1] = P(a.A || a.a), [x2, y2] = P(a.B || a.b); if (a.dir < 0) [x1, y1, x2, y2] = [x2, y2, x1, y1]; const d = `M${x1} ${y1}Q${(x1 + x2) / 2} ${Math.min(y1, y2) - Math.abs(x1 - x2) * .22 - 8} ${x2} ${y2}`, w = Math.max(1.2, a.w * 420);
    s.append(S('path', { d, fill: 'none', stroke: a.col, 'stroke-width': w, 'stroke-opacity': .3 }), S('path', { d, fill: 'none', stroke: a.col, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-dasharray': '14 60', class: 'flow' })); }
  const used = []; for (const p of L.pins.slice().sort((a, b) => b.pr - a.pr)) { const [x, y] = P(p.pos || [p.lat, p.lon]), r = p.pos ? p.r * W * .3 : 4; s.append(S('circle', { cx: x, cy: y, r, fill: p.col || '#e8ebf0' }));
    const t = p.n + (p.v ? ' ' + p.v : ''), w = t.length * 9, X = Math.max(w / 2, Math.min(W - w / 2, x)), b = [X - w / 2, y + r + 2, X + w / 2, y + r + 18]; if (used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1])) continue; used.push(b); s.append(S('text', { x: X, y: y + r + 15, 'text-anchor': 'middle', class: 'ax lab' }, t)); }
  box.replaceChildren(s);
}
let LAND = null;
function pick(l) { stopPlay(); at = null; $('#time').value = $('#time').max; stamp(); layer = l; history.replaceState(null, '', '#' + layer); show(true); document.querySelector(`[data-l=${l}]`).scrollIntoView({ inline: 'center', block: 'nearest' }); }
let consWas = null;
function show(move) {
  const L = LAYERS[layer](), ch = layer === 'cast';
  $('#chart').hidden = !ch && !!G; $('#globe').style.visibility = $('#labels').style.visibility = ch ? 'hidden' : ''; $('#pause').hidden = ch || !G; if (ch) L.chart ? fan(L.chart) : $('#chart').replaceChildren(); else if (!G) flat(L);
  if (G) { G.globe.visible = !L.cons; G.z = L.cons ? .92 : 1; G.cam.position.setLength(G.dist * G.z); G.lift(); if (consWas !== !!L.cons) { consWas = !!L.cons; G.arcs.forEach(a => a.mesh.visible = false); } }
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.l === layer));
  $('#head').textContent = L.head; $('#sub').textContent = L.sub; $('#note').textContent = L.note; $('#replay').hidden = !L.replay;
  $('#legend').replaceChildren(...L.legend.flatMap(([c, t], i) => { const s = el('i'); s.style.background = COL[c]; return [i ? el('br') : '', s, t]; }));
  $('#list').replaceChildren(...L.rows.map(r => { const li = el('li'), b = el('button'), bar = el('span', 'bar'); if (r.h) li.append(el('h3', '', r.h)); if (!r.go && !r.act) b.disabled = true; b.append(el('strong', '', r.n), el('span', 'v c-' + r.cls, r.v)); if (r.t) b.append(el('span', 'txt', r.t)); if (r.t2) b.append(el('span', 'txt', r.t2));
    if (r.f > 0) { bar.style.cssText = `width:${Math.max(1, r.f * 100)}%;background:${COL[r.cls]}`; b.append(bar); } b.onclick = () => r.act ? r.act() : r.go && look(...r.go); li.append(b);
    if (r.url) { const a = el('a', 'small dim', '근거 보기'); a.href = safe(r.url); a.target = '_blank'; a.rel = 'noopener'; li.append(a); } return li; }));
  setArcs(L.arcs); setPins(L.pins); if (move && !ch) L.cons ? look(62, -90) : look(...L.view);
}

/* ---------- 아래쪽 ---------- */
function spark(v, col) {
  if (!v || v.length < 3) return null; const a = Math.min(...v), b = Math.max(...v), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
  s.setAttribute('viewBox', '0 0 100 28'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', v.map((y, i) => `${i ? 'L' : 'M'}${(i / (v.length - 1) * 100).toFixed(1)} ${(25 - (y - a) / (b - a || 1) * 22).toFixed(1)}`).join('')); p.setAttribute('fill', 'none'); p.setAttribute('stroke', col); p.setAttribute('stroke-width', '1.5'); p.setAttribute('vector-effect', 'non-scaling-stroke'); s.append(p); return s;
}
function strip() {
  const A = (k, n, d) => { const a = D.assets?.[k] || {}, s = a.series, l = live[k]; let v = l?.last ?? (s ? s.at(-1)[1] : a.last), c = l?.chg ?? a.chg;
    if (!l && s) { let j = s.length - 1; while (j > 0 && s[j][0] > s.at(-1)[0] - 86400) j--; c = (v / s[j][1] - 1) * 100; }
    return v == null ? null : [n, num(v, d) + '달러', c, l ? '실시간' : a.asof ? a.asof + ' 기준' : '24시간 대비', s?.map(x => x[1])]; };
  const M = (k, n, u, d) => { const s = D.macro?.[k]; return s?.length > 1 ? [n, num(s.at(-1)[1], d) + u, null, `${s.at(-1)[0].slice(5).replace('-', '/')} 종가, 직전 ${sgn(s.at(-1)[1] - s.at(-2)[1], d)}`, s.map(x => x[1])] : null; };
  const krw = D.fx?.KRW?.series;
  $('#strip').replaceChildren(...[krw && ['원/달러', num(1 / krw.at(-1)[1], 1) + '원', null, new Date(krw.at(-1)[0] * 1000).toISOString().slice(5, 10).replace('-', '/') + ' 유럽중앙은행 고시', krw.map(x => 1 / x[1])], A('GOLD', '금(온스, 팍소스 골드)', 0), A('BTC', '비트코인', 0), M('us10', '미국 10년 금리', '%', 2), M('brent', '브렌트유 현물', '달러', 1), M('dollar', '달러 가치(연준 지수)', '', 1),
    C.mmf && ['미국 단기 대기자금(MMF)', num(C.mmf.value, 2) + '조 달러', null, `${C.mmf.date} 기준`]].filter(Boolean).map(([n, v, c, t, s]) => { const d = el('div'); d.append(el('span', 'dim small', n), el('b', '', v)); const p = el('span', 'small dim', t); if (c != null) { p.prepend(el('span', c >= 0 ? 'c-in' : 'c-out', sgn(c, 2) + '% ')); } d.append(p); const g = spark(s, '#97a1b0'); if (g) d.append(g); return d; }));
}
function bars(id, rows, div, d) {
  const mx = Math.max(...rows.map(r => r[1])), mn = div ? Math.min(0, ...rows.map(r => r[1])) : 0, x = v => (v - mn) / (mx - mn) * 100;
  $(id).replaceChildren(...rows.map(([n, v]) => { const r = el('div', 'row'), t = el('span', 'trk'), i = el('i'); i.style.cssText = `left:${x(Math.min(0, v))}%;width:${Math.abs(x(v) - x(0))}%;background:${v >= 0 ? COL.in : COL.out}`; t.append(i); r.append(el('span', '', n), t, el('span', '', div ? sgn(v, 1) : num(v, 1))); return r; }));
}
function rest() {
  $('#fundsub').textContent = `${C.funds.week}, 억 달러. 금색은 들어온 돈, 파란색은 나간 돈`; bars('#funds', C.funds.rows, true); bars('#caps', C.caps);
  $('#newssub').textContent = D.news?.length ? '주제별 한국어 기사, 1시간마다 확인' : '첫 자동 수집이 끝나면 여기에 기사가 나타납니다.';
  $('#news').replaceChildren(...(D.news || []).map(g => { const s = el('section'); s.append(el('h3', '', g.topic), ...g.items.map(i => { const a = el('a', '', i.title); a.href = safe(i.url); a.target = '_blank'; a.rel = 'noopener'; a.append(' ', el('small', '', i.src)); return a; })); return s; }));
  const S = { kraken: ['환율·금·코인', '30분, 화면이 열려 있으면 실시간', '크라켄'], news: ['뉴스', '1시간', 'GDELT'], ecb: ['원·위안 등 환율', '영업일 1회', '유럽중앙은행'], fred: ['금리·유가·달러 가치', '영업일 1회, 며칠 늦음', '세인트루이스 연준'], llama: ['스테이블코인·탈중앙 거래소', '6시간', '디파이라마'], poly: ['예측시장 확률', '30분', '폴리마켓'], cot: ['선물 포지션', '주 1회', '미국 선물위원회'], liquidity: ['연준 순유동성', '주 1회', '세인트루이스 연준'], dvol: ['코인 옵션 변동성', '6시간', '데리비트'], predict: ['2주·4주 예측', '하루 1회', '자체 계산'], tic: ['국채 보유', '월 1회', '미 재무부'], portwatch: ['해협 통행', '매일 확인, 1~2주 늦음', 'IMF 포트워치'], comtrade: ['무역', '주 1회 확인, 연간 자료', '유엔 컴트레이드'] };
  $('#status').replaceChildren(...Object.entries(S).map(([k, [n, f, src]]) => { const s = D.status?.[k] || {}, d = el('div'); d.append(el('span', '', n), el('span', 'dim', `${f} · ${src} · ` + (s.at ? `${kst(s.at)} 수집` : '아직 자동 수집 전') + (s.ok === false ? ' · 최근 수집 실패, 이전 값 표시' : ''))); return d; }),
    (() => { const d = el('div'); d.append(el('span', '', '펀드·MMF·ETF·NFT·시가총액, 위험 등급, 시나리오'), el('span', 'dim', `자동 아님 · ${C.checked} 확인 · 로이터·LSEG, 위키백과, 각 보도`)); return d; })());
}
let sock = 'off';
function fresh() {
  const old = (Date.now() - new Date(D.updated)) / 36e5, f = $('#fresh'); f.className = sock === 'on' ? 'on' : '';
  f.replaceChildren(el('b'), (sock === 'on' ? '실시간 연결됨 · ' : '저장된 값 표시 · ') + `수집 ${kst(D.updated)}` + (old > 3 ? ' · 수집이 늦어지고 있음' : ''));
}

/* ---------- 데이터 ---------- */
async function load(first) {
  let j = null; try { const r = await fetch(RAW + '?' + Math.floor(Date.now() / 3e5), { signal: AbortSignal.timeout(8000) }); if (r.ok) j = await r.json(); } catch { }
  if (!j && first) j = await (await fetch('data/latest.json')).json();
  if (j) { D = j; if (!first) { slider(); if (at == null) show(); strip(); rest(); fresh(); } }
}
const WS = { 'EUR/USD': 'EUR', 'GBP/USD': 'GBP', 'AUD/USD': 'AUD', 'USD/JPY': '-JPY', 'USD/CAD': '-CAD', 'USD/CHF': '-CHF', 'BTC/USD': 'BTC', 'PAXG/USD': 'GOLD' };
let dirty = false, wait = 2000;
function connect() {
  let w; try { w = new WebSocket('wss://ws.kraken.com/v2'); } catch { return; }
  w.onopen = () => w.send(JSON.stringify({ method: 'subscribe', params: { channel: 'ticker', symbol: Object.keys(WS) } }));
  w.onmessage = e => { const m = JSON.parse(e.data); if (m.channel !== 'ticker' || !m.data) return; wait = 2000; if (sock !== 'on') { sock = 'on'; fresh(); }
    for (const q of m.data) { let k = WS[q.symbol]; if (!k || !(q.last > 0)) continue; const inv = k[0] === '-'; if (inv) k = k.slice(1); live[k] = { last: inv ? 1 / q.last : q.last, chg: inv ? (1 / (1 + q.change_pct / 100) - 1) * 100 : q.change_pct }; } dirty = true; };
  w.onclose = () => { sock = 'off'; live = {}; dirty = true; fresh(); setTimeout(connect, wait); wait = Math.min(wait * 2, 6e4); };
}
setInterval(() => { if (!dirty || document.hidden) return; dirty = false; strip(); if (layer === 'now' && at == null) show(); }, 3000);

let steps = [];
function slider() { const s = Object.values(D.fx || {}).find(f => f.src === 'kraken') || Object.values(D.fx || {})[0]; steps = (s?.series || []).map(x => x[0]); if (s?.src === 'kraken') steps = steps.slice(24); else steps = steps.slice(1); const r = $('#time'); r.max = steps.length - 1; if (at == null) r.value = r.max; stamp(); }
const stamp = () => $('#when').textContent = at == null ? '지금' : kst(at * 1000, { minute: undefined });
function seek(i) { at = i >= steps.length - 1 ? null : steps[i]; $('#time').value = i; stamp(); show(); }
const stopPlay = () => { clearInterval(playing); playing = null; $('#play').textContent = '7일 돌려보기'; };
$('#time').oninput = e => { stopPlay(); seek(+e.target.value); };
$('#play').onclick = () => { if (playing) return stopPlay(); let i = 0; $('#play').textContent = '그만'; seek(0); const hop = Math.max(1, Math.round(steps.length / 70)); playing = setInterval(() => { i = Math.min(steps.length - 1, i + hop); seek(i); if (i >= steps.length - 1) stopPlay(); }, steps.length < 20 ? 900 : 220); };
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => pick(b.dataset.l));
$('#pause').onclick = e => { if (!G) return; G.stop = !G.stop; e.target.textContent = G.stop ? '움직이기' : '멈춤'; e.target.setAttribute('aria-pressed', G.stop); };

function tv() {
  const s = document.createElement('script'); s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js'; s.async = true;
  s.textContent = JSON.stringify({ symbols: [['FOREXCOM:SPXUSD', '미국 S&P 500'], ['FOREXCOM:NSXUSD', '미국 나스닥 100'], ['AMEX:EWY', '한국'], ['AMEX:EWJ', '일본'], ['AMEX:FXI', '중국'], ['AMEX:VGK', '유럽'], ['AMEX:EEM', '신흥국'], ['NASDAQ:TLT', '미국 장기국채']].map(([proName, title]) => ({ proName, title })), colorTheme: 'dark', isTransparent: true, showSymbolLogo: false, displayMode: 'regular', locale: 'kr' });
  const w = el('div', 'tradingview-widget-container'); w.append(el('div', 'tradingview-widget-container__widget'), s); s.onerror = () => $('#tv').textContent = '트레이딩뷰를 불러오지 못했습니다.'; $('#tv').append(w);
}
(async () => {
  try { [C] = await Promise.all([fetch('data/curated.json').then(r => r.json()), load(true)]); } catch { $('#fresh').textContent = '자료를 불러오지 못했습니다. 새로고침해 주세요.'; return; }
  if (LAYERS[location.hash.slice(1)]) layer = location.hash.slice(1);
  try { LAND = await (await fetch('vendor/land.json')).json(); initGlobe(LAND); } catch (e) { G = null; console.error(e); $('#globe').textContent = ''; $('#pause').hidden = true; }
  slider(); show(true); strip(); rest(); fresh(); connect(); new ResizeObserver(() => (layer === 'cast' || !G) && show()).observe($('.stage')); setInterval(() => load(false), 3e5); setInterval(fresh, 6e4);
  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); tv(); } }, { rootMargin: '300px' }).observe($('#tv'));
})();
