import * as T from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';

const RAW = 'https://raw.githubusercontent.com/hitgity/hitgity.github.io/money-data/latest.json';
const $ = s => document.querySelector(s), COL = { in: '#e9b44c', out: '#6db3e8', risk: '#f0705a' };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const num = (v, d = 1) => Number(v).toLocaleString('ko-KR', { maximumFractionDigits: d, minimumFractionDigits: d });
const sgn = (v, d) => (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v), d);
const kst = (t, o) => new Date(t).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, ...o });
const safe = u => /^https?:\/\//.test(u) ? u : '#';

const US = { n: '미국', lat: 40.7, lon: -74 };
const FX = { EUR: ['유로', '유로존', 50.1, 8.7], JPY: ['엔', '일본', 35.7, 139.7], KRW: ['원', '한국', 37.5, 127], CNY: ['위안', '중국', 31.2, 116], GBP: ['파운드', '영국', 52.5, -2],
  AUD: ['호주달러', '호주', -33.9, 151], CAD: ['캐나다달러', '캐나다', 51, -114], CHF: ['스위스프랑', '스위스', 46, 7.5], INR: ['루피', '인도', 19, 73], BRL: ['헤알', '브라질', -23.5, -46.6] };
const PLACE = { 'Japan': ['일본', 35.7, 139.7], 'United Kingdom': ['영국', 52.5, -2], 'China, Mainland': ['중국', 31.2, 116], 'Belgium': ['벨기에', 50.8, 4.4], 'Cayman Islands': ['케이맨제도', 19.3, -81.3], 'Luxembourg': ['룩셈부르크', 49.6, 6.1],
  'Canada': ['캐나다', 51, -114], 'Ireland': ['아일랜드', 53.3, -7], 'France': ['프랑스', 46.5, 2], 'Switzerland': ['스위스', 46.8, 8.2], 'Taiwan': ['대만', 25, 121.5], 'Singapore': ['싱가포르', 1.3, 103.8], 'Hong Kong': ['홍콩', 22.3, 114.2],
  'Norway': ['노르웨이', 60, 10.7], 'India': ['인도', 19, 73], 'Brazil': ['브라질', -23.5, -46.6], 'Korea, South': ['한국', 37.5, 127], 'Saudi Arabia': ['사우디', 24.7, 46.7], 'Bermuda': ['버뮤다', 32.3, -64.8], 'Israel': ['이스라엘', 32, 34.8] };
const M49 = { 156: ['중국', 31.2, 116], 842: ['미국', 38, -95], 410: ['한국', 37.5, 127], 392: ['일본', 35.7, 139.7], 276: ['독일', 51, 10.5], 699: ['인도', 19, 73], 704: ['베트남', 16, 107.5], 484: ['멕시코', 21, -101], 124: ['캐나다', 51, -114], 826: ['영국', 52.5, -2], 251: ['프랑스', 46.5, 2] };
const CHOKE = { chokepoint6: [26.5, 56.3], chokepoint1: [30.5, 32.3], chokepoint4: [12.6, 43.3], chokepoint2: [9.1, -79.7], chokepoint5: [2.5, 101.5] };

let D, C, layer = 'now', live = {}, at = null, playing = null;

/* ---------- 3D ---------- */
const V = (lat, lon, r = 1) => { const a = (90 - lat) * Math.PI / 180, b = (lon + 180) * Math.PI / 180; return new T.Vector3(-r * Math.sin(a) * Math.cos(b), r * Math.cos(a), r * Math.sin(a) * Math.sin(b)); };
let G = null;
function initGlobe(land) {
  const box = $('#globe'), ren = new T.WebGLRenderer({ antialias: true, alpha: true });
  ren.setPixelRatio(Math.min(devicePixelRatio, 2)); box.append(ren.domElement);
  ren.domElement.setAttribute('role', 'img'); ren.domElement.setAttribute('aria-label', '자금 흐름이 표시된 회전하는 지구본. 같은 내용이 아래 목록에 있습니다.');
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, .1, 20), ctl = new OrbitControls(cam, ren.domElement);
  ctl.enablePan = ctl.enableZoom = false; ctl.enableDamping = true; ctl.rotateSpeed = .5; ctl.minPolarAngle = .3; ctl.maxPolarAngle = 2.3; ren.domElement.style.touchAction = 'pan-y';
  ctl.autoRotateSpeed = .35;
  scene.add(new T.Mesh(new T.SphereGeometry(.995, 64, 48), new T.MeshBasicMaterial({ color: '#10151e' })));
  scene.add(new T.Mesh(new T.SphereGeometry(1.09, 64, 48), new T.ShaderMaterial({ transparent: true, side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 n;varying vec3 p;void main(){n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=normalize(q.xyz);gl_Position=projectionMatrix*q;}',
    fragmentShader: 'varying vec3 n;varying vec3 p;void main(){float a=pow(clamp(dot(n,p),0.,1.),3.2);gl_FragColor=vec4(.42,.55,.72,a*.9);}' })));
  const N = land.length / 2, dot = new T.InstancedMesh(new T.CircleGeometry(.0068, 6), new T.MeshBasicMaterial({ color: '#4b5870' }), N), o = new T.Object3D();
  for (let i = 0; i < N; i++) { const p = V(land[2 * i + 1], land[2 * i], 1.001); o.position.copy(p); o.lookAt(p.clone().multiplyScalar(2)); o.updateMatrix(); dot.setMatrixAt(i, o.matrix); }
  scene.add(dot);
  G = { ren, scene, cam, ctl, arcs: new Map(), pins: [], group: new T.Group(), want: null }; scene.add(G.group);
  const fit = () => { const w = box.clientWidth, h = box.clientHeight; ren.setSize(w, h, false); cam.aspect = w / h; G.dist = 3.75 * Math.max(1, 1 / cam.aspect); cam.setViewOffset(w, h, 0, -h * .035, w, h); cam.updateProjectionMatrix(); cam.position.setLength(G.dist); };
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
      const A = V(...q.a, 1.004), B = V(...q.b, 1.004), ang = A.angleTo(B), pts = [], ax = new T.Vector3().crossVectors(A, B).normalize(), h = .05 + ang * .12 + (q.lift || 0);
      for (let i = 0; i <= 40; i++) { const s = i / 40; pts.push(A.clone().applyAxisAngle(ax, ang * s).setLength(1.004 + h * Math.sin(Math.PI * s))); }
      const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, .0001, 6), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: vs, fragmentShader: fs,
        uniforms: { t: { value: 0 }, dir: { value: 1 }, w: { value: 0 }, len: { value: Math.max(1, ang * 1.5) }, c: { value: new T.Color(q.col) } } }));
      G.group.add(m); G.arcs.set(q.id, a = { mesh: m });
    }
    a.w = q.w; a.dir = q.dir; a.col = new T.Color(q.col);
  }
}
function setPins(list) {
  const box = $('#labels'); box.replaceChildren();
  if (G) { G.pins.forEach(p => { G.group.remove(p.dot); if (p.ring) G.group.remove(p.ring); }); G.pins = []; }
  if (!G) return;
  list.forEach((q, i) => {
    const pos = V(q.lat, q.lon, 1.006), dot = new T.Mesh(new T.CircleGeometry(q.r || .014, 20), new T.MeshBasicMaterial({ color: q.col || '#e8ebf0' }));
    dot.position.copy(pos); dot.lookAt(pos.clone().multiplyScalar(2)); G.group.add(dot); let ring;
    if (q.pulse) { ring = new T.Mesh(new T.RingGeometry(.017, .021, 32), new T.MeshBasicMaterial({ color: q.col, transparent: true, depthWrite: false })); ring.position.copy(pos); ring.quaternion.copy(dot.quaternion); G.group.add(ring); }
    const b = el('button'); b.append(q.n); if (q.v) b.append(el('em', q.cls, q.v)); b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); b.onclick = () => look(q.lat, q.lon); box.append(b);
    G.pins.push({ pos, dot, ring, pulse: q.pulse, ph: i * .17, b, pr: q.pr || 0 });
  });
  G.pins.sort((a, b) => b.pr - a.pr); G.pins.forEach(p => { p.W = p.b.offsetWidth; p.H = p.b.offsetHeight; });
}
function place() {
  const w = $('#globe').clientWidth, h = $('#globe').clientHeight, used = [], v = new T.Vector3();
  for (const p of G.pins) {
    const face = p.pos.clone().normalize().dot(G.cam.position.clone().normalize()); v.copy(p.pos).project(G.cam);
    const X = (v.x + 1) / 2 * w, Y = (1 - v.y) / 2 * h; let ok = false;
    if (face > .38) for (const [a, b] of [[8, -p.H / 2], [-p.W - 8, -p.H / 2], [-p.W / 2, 8], [-p.W / 2, -p.H - 8]]) {
      const r = [X + a, Y + b, X + a + p.W, Y + b + p.H];
      if (r[0] < 2 || r[2] > w - 2 || r[1] < 2 || r[3] > h - 34 || used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])) continue;
      used.push(r); p.b.style.transform = `translate(${r[0]}px,${r[1]}px)`; ok = true; break;
    }
    p.b.style.visibility = ok ? 'visible' : 'hidden';
  }
}
const look = (lat, lon) => { if (G) { G.want = V(Math.max(-40, Math.min(66, lat)), lon, G.dist); G.hold = performance.now(); } };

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
  risk() {
    const lv = { 3: '높음', 2: '주의', 1: '관찰' }, h = (D.choke || []).find(c => c.id === 'chokepoint6');
    const ch = (D.choke || []).filter(c => CHOKE[c.id]).map(c => ({ ...c, pc: c.base ? (c.n7 / c.base - 1) * 100 : null }));
    return { view: [28, 48], legend: [['risk', '위험 지점'], ['out', '주요 해협 하루 통과 선박']], head: h ? `호르무즈를 지나는 배는 하루 ${num(h.n7, 1)}척입니다` : '지금 위험한 곳',
      sub: h ? `${h.date.slice(5).replace('-', '월 ')}일까지 7일 평균${h.base ? `이며, 2025년 평균은 ${num(h.base, 0)}척이었습니다` : '입니다'}. 위치 신호를 끈 배는 빠져 실제보다 적습니다.` : '',
      note: `위험 등급과 설명은 ${C.checked.slice(5).replace('-', '월 ')}일에 보도를 보고 정리한 것이라 자동으로 바뀌지 않습니다. 선박 수는 IMF 포트워치 자료입니다.`, arcs: [],
      pins: [...C.risks.map(r => ({ n: r.name, lat: r.lat, lon: r.lon, v: lv[r.lv], cls: 'c-risk', col: COL.risk, pulse: r.lv > 1, r: .01 + r.lv * .005, pr: r.lv * 10 })), ...ch.filter(c => c.id !== 'chokepoint6').map(c => ({ n: c.name, lat: CHOKE[c.id][0], lon: CHOKE[c.id][1], v: num(c.n7, 0) + '척', cls: 'c-out', col: COL.out, pr: 1 }))],
      rows: [...C.risks.map(r => ({ n: r.name, v: lv[r.lv], t: r.text, url: r.url, f: r.lv / 3, cls: 'risk', go: [r.lat, r.lon] })), ...ch.map(c => ({ n: `${c.name} 통과 선박`, v: num(c.n7, 1) + '척', t: `하루 평균${c.pc != null ? `, 2025년 평균 대비 ${sgn(c.pc, 0)}%` : ''}`, f: c.base ? Math.min(1, c.n7 / c.base) : .02, cls: 'out', go: CHOKE[c.id] }))] };
  }
};
function show(move) {
  const L = LAYERS[layer]();
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.l === layer));
  $('#head').textContent = L.head; $('#sub').textContent = L.sub; $('#note').textContent = L.note; $('#replay').hidden = !L.replay;
  $('#legend').replaceChildren(...L.legend.flatMap(([c, t], i) => { const s = el('i'); s.style.background = COL[c]; return [i ? el('br') : '', s, t]; }));
  $('#list').replaceChildren(...L.rows.map(r => { const li = el('li'), b = el('button'), bar = el('span', 'bar'); b.append(el('strong', '', r.n), el('span', 'v c-' + r.cls, r.v)); if (r.t) b.append(el('span', 'txt', r.t));
    bar.style.cssText = `width:${Math.max(1, r.f * 100)}%;background:${COL[r.cls]}`; b.append(bar); b.onclick = () => look(...r.go); li.append(b);
    if (r.url) { const a = el('a', 'small dim', '근거 보기'); a.href = safe(r.url); a.target = '_blank'; a.rel = 'noopener'; li.append(a); } return li; }));
  setArcs(L.arcs); setPins(L.pins); if (move) look(...L.view);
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
    D.mmf && ['미국 단기 대기자금(MMF)', num(D.mmf.value, 2) + '조 달러', null, '매주 목요일 발표']].filter(Boolean).map(([n, v, c, t, s]) => { const d = el('div'); d.append(el('span', 'dim small', n), el('b', '', v)); const p = el('span', 'small dim', t); if (c != null) { p.prepend(el('span', c >= 0 ? 'c-in' : 'c-out', sgn(c, 2) + '% ')); } d.append(p); const g = spark(s, '#97a1b0'); if (g) d.append(g); return d; }));
}
function bars(id, rows, div, d) {
  const mx = Math.max(...rows.map(r => r[1])), mn = div ? Math.min(0, ...rows.map(r => r[1])) : 0, x = v => (v - mn) / (mx - mn) * 100;
  $(id).replaceChildren(...rows.map(([n, v]) => { const r = el('div', 'row'), t = el('span', 'trk'), i = el('i'); i.style.cssText = `left:${x(Math.min(0, v))}%;width:${Math.abs(x(v) - x(0))}%;background:${v >= 0 ? COL.in : COL.out}`; t.append(i); r.append(el('span', '', n), t, el('span', '', div ? sgn(v, 1) : num(v, 1))); return r; }));
}
function rest() {
  $('#fundsub').textContent = `${C.funds.week}, 억 달러. 금색은 들어온 돈, 파란색은 나간 돈`; bars('#funds', C.funds.rows, true); bars('#caps', C.caps);
  $('#newssub').textContent = D.news?.length ? '주제별 한국어 기사, 1시간마다 확인' : '첫 자동 수집이 끝나면 여기에 기사가 나타납니다.';
  $('#news').replaceChildren(...(D.news || []).map(g => { const s = el('section'); s.append(el('h3', '', g.topic), ...g.items.map(i => { const a = el('a', '', i.title); a.href = safe(i.url); a.target = '_blank'; a.rel = 'noopener'; a.append(' ', el('small', '', i.src)); return a; })); return s; }));
  const S = { kraken: ['환율·금·코인', '30분, 화면이 열려 있으면 실시간', '크라켄'], news: ['뉴스', '1시간', 'GDELT'], ecb: ['원·위안 등 환율', '영업일 1회', '유럽중앙은행'], fred: ['금리·유가·달러 가치', '영업일 1회, 며칠 늦음', '세인트루이스 연준'], mmf: ['단기 대기자금', '주 1회', '미국 자산운용협회'], tic: ['국채 보유', '월 1회', '미 재무부'], portwatch: ['해협 통행', '매일 확인, 1~2주 늦음', 'IMF 포트워치'], comtrade: ['무역', '주 1회 확인, 연간 자료', '유엔 컴트레이드'] };
  $('#status').replaceChildren(...Object.entries(S).map(([k, [n, f, src]]) => { const s = D.status?.[k] || {}, d = el('div'); d.append(el('span', '', n), el('span', 'dim', `${f} · ${src} · ` + (s.at ? `${kst(s.at)} 수집` : '아직 자동 수집 전') + (s.ok === false ? ' · 최근 수집 실패, 이전 값 표시' : ''))); return d; }),
    (() => { const d = el('div'); d.append(el('span', '', '펀드 자금·시가총액·위험 등급'), el('span', 'dim', `자동 아님 · ${C.checked} 확인 · 로이터·LSEG, 위키백과, 각 보도`)); return d; })());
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
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { stopPlay(); at = null; $('#time').value = $('#time').max; stamp(); layer = b.dataset.l; history.replaceState(null, '', '#' + layer); show(true); });
$('#pause').onclick = e => { if (!G) return; G.stop = !G.stop; e.target.textContent = G.stop ? '움직이기' : '멈춤'; e.target.setAttribute('aria-pressed', G.stop); };

function tv() {
  const s = document.createElement('script'); s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js'; s.async = true;
  s.textContent = JSON.stringify({ symbols: [['FOREXCOM:SPXUSD', '미국 S&P 500'], ['FOREXCOM:NSXUSD', '미국 나스닥 100'], ['AMEX:EWY', '한국'], ['AMEX:EWJ', '일본'], ['AMEX:FXI', '중국'], ['AMEX:VGK', '유럽'], ['AMEX:EEM', '신흥국'], ['NASDAQ:TLT', '미국 장기국채']].map(([proName, title]) => ({ proName, title })), colorTheme: 'dark', isTransparent: true, showSymbolLogo: false, displayMode: 'regular', locale: 'kr' });
  const w = el('div', 'tradingview-widget-container'); w.append(el('div', 'tradingview-widget-container__widget'), s); s.onerror = () => $('#tv').textContent = '트레이딩뷰를 불러오지 못했습니다.'; $('#tv').append(w);
}
(async () => {
  try { [C] = await Promise.all([fetch('data/curated.json').then(r => r.json()), load(true)]); } catch { $('#fresh').textContent = '자료를 불러오지 못했습니다. 새로고침해 주세요.'; return; }
  if (LAYERS[location.hash.slice(1)]) layer = location.hash.slice(1);
  try { initGlobe(await (await fetch('vendor/land.json')).json()); } catch (e) { G = null; console.error(e); $('#globe').textContent = ''; $('#legend').textContent = '이 기기에서는 3D를 그릴 수 없어 목록으로 보여 줍니다.'; $('#pause').hidden = true; }
  slider(); show(true); strip(); rest(); fresh(); connect(); setInterval(() => load(false), 3e5); setInterval(fresh, 6e4);
  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); tv(); } }, { rootMargin: '300px' }).observe($('#tv'));
})();
