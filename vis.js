// 図解スライド：実際の世界地図・統計表の上に、矢印・色塗り・吹き出しを1ステップずつ足して「考える順番」を見せる。
// データ: data/visual.json（各ステップの台本）。数値は必ず data/crops.json（FAOSTAT・UN Comtrade）から取り、台本には数値を書かない。
// step = { say, add?, map?: {view, choro?:{item,top}, hl?:[{c:[m49...], tone, t}], pts?:[{ll:[lon,lat], t}], ar?:[{from, to, t, tone}], band?:[{lat:[s,n], t, tone}]},
//          table?: {item, top, mark:[m49...], t} }
const VTONE = { a: '#e0603a', b: '#2f6fd0', c: '#2e9e6a', d: '#b8860b' };
const VFIX = { 840: [-98, 39], 124: [-106, 56], 643: [60, 57], 250: [2.3, 46.6], 578: [9, 61], 36: [134, -25], 76: [-52, -11], 152: [-71, -33], 360: [113, -1], 156: [104, 34], 554: [172, -42], 392: [138, 36], 704: [106, 16], 380: [12.5, 42.5], 300: [22, 39.5], 191: [16, 45.2] };
const VEXTRA = { 48: [50.55, 26.07], 702: [103.82, 1.35], 344: [114.17, 22.3], 446: [113.55, 22.2], 158: [121, 23.7], 634: [51.2, 25.3], 470: [14.4, 35.9], 196: [33.2, 35.1] };
let _vfeat = null, _vll = null;
function vGeo() {
  if (_vfeat) return;
  _vfeat = topojson.feature(D.world, D.world.objects.countries).features;
  _vll = {}; _vfeat.forEach(f => { const c = d3.geoCentroid(f); if (isFinite(c[0])) _vll[+f.id] = c });
  Object.assign(_vll, VFIX); Object.entries(VEXTRA).forEach(([k, v]) => { if (!_vll[k]) _vll[k] = v });
}
const vItem = name => D.crops && D.crops.items.find(i => i.item === name);
const vLL = p => Array.isArray(p) ? p : _vll[+p];
function vTop(it, n) {
  const tot = d3.sum(Object.values(it.values));
  return Object.entries(it.values).map(([id, v]) => ({ id: +id, v, share: v / tot * 100 })).sort((a, b) => b.v - a.v).slice(0, n || 8);
}
const vFmt = (v, it) => it.unit === '百万ドル' ? (v >= 1000 ? `${d3.format(',')(Math.round(v / 100) / 10)}十億ドル` : `${Math.round(v)}百万ドル`)
  : it.unit === 't' ? (v >= 1e6 ? `${d3.format(',.1f')(v / 1e6)}百万t` : `${d3.format(',')(Math.round(v / 1e3))}千t`)
  : it.unit === '1000 An' ? `${d3.format(',.1f')(v / 1e3)}百万羽` : (v >= 1e6 ? `${d3.format(',.1f')(v / 1e6)}百万頭` : `${d3.format(',')(Math.round(v))}頭`);
// 台本の連続ステップで add:true なら前ステップの地図要素を引き継ぐ
// view 指定のない地図は、図解全体に出てくる地点が収まるよう自動で中心経度・範囲を決める（太平洋をまたぐ場合も切れない）
function vAutoView(L) {
  vGeo(); const P = [];
  L.steps.forEach(s => { const m = s.map; if (!m || m.view) return;
    (m.ar || []).forEach(a => [a.from, a.to].forEach(x => { const q = vLL(x); q && P.push(q) }));
    (m.pts || []).forEach(p => p.ll && P.push(p.ll));
    (m.hl || []).forEach(h => (h.c || []).forEach(c => _vll[+c] && P.push(_vll[+c])));
    if (m.choro) { const it = vItem(m.choro.item); it && vTop(it, m.choro.top || 10).forEach(t => _vll[t.id] && P.push(_vll[t.id])) } });
  if (P.length < 2) return null;
  let best = null;
  for (let c = -180; c < 180; c += 10) {
    const xs = P.map(p => { let x = p[0] - c; while (x > 180) x -= 360; while (x <= -180) x += 360; return x });
    const span = Math.max(...xs) - Math.min(...xs);
    if (!best || span < best.span - 1e-9 || (Math.abs(span - best.span) < 1e-9 && Math.abs(c) < Math.abs(best.c))) best = { c, span, lo: Math.min(...xs) + c, hi: Math.max(...xs) + c };
  }
  const lats = P.map(p => p[1]); let s = Math.min(...lats), n = Math.max(...lats);
  if (best.span > 240) return { rot: best.c };
  let w = best.lo, e = best.hi; const padX = Math.max(12, (e - w) * 0.15), padY = Math.max(8, (n - s) * 0.15);
  w -= padX; e += padX; s = Math.max(-75, s - padY); n = Math.min(80, n + padY);
  if (e - w < 50) { const m = (w + e) / 2; w = m - 25; e = m + 25 }
  if (n - s < 30) { const m = (n + s) / 2; s = m - 15; n = m + 15 }
  return [w, s, e, n];
}
function vScenes(L) {
  const out = []; let prev = null; const av = vAutoView(L);
  L.steps.forEach(s => {
    let m = s.map ? JSON.parse(JSON.stringify(s.map)) : null;
    if (m && !m.view && s.add && prev && prev.map) m.view = JSON.parse(JSON.stringify(prev.map.view || null));
    if (m && !m.view && av) m.view = av;
    if (m && Array.isArray(m.view)) { const v = m.view; [...(m.pts || []).map(p => p.ll), ...(m.ar || []).flatMap(a => [vLL(a.from), vLL(a.to)])].filter(Boolean).forEach(([x, y]) => { if (x < v[0]) v[0] = x - 4; if (x > v[2]) v[2] = x + 4; if (y < v[1]) v[1] = y - 4; if (y > v[3]) v[3] = y + 4 });
      // ズームしすぎると場所がわからない → 最低でも経度24°×緯度13°は見せる
      if (v[2] - v[0] < 24) { const c = (v[0] + v[2]) / 2; v[0] = c - 12; v[2] = c + 12 }
      if (v[3] - v[1] < 13) { const c = (v[1] + v[3]) / 2; v[1] = c - 6.5; v[3] = c + 6.5 } }
    if (s.add && prev && prev.map && m) {
      m.view = m.view || prev.map.view; m.choro = m.choro || prev.map.choro;
      ['hl', 'pts', 'ar', 'band'].forEach(k => { m[k] = [...(prev.map[k] || []).map(x => ({ ...x, old: 1 })), ...(m[k] || [])] });
    } else if (s.add && prev && prev.map && !m && s.table) m = null;
    const sc = { ...s, map: m, lid: L.id }; out.push(sc); if (m) prev = sc;
  });
  return out;
}
function vSceneHTML(sc, i, n, all) {
  const tb = sc.table && vItem(sc.table.item);
  const steps = (all || [sc]).slice(0, i + 1).map((s, j) => j === i || !all ? `<li class="on"><span class="vn">${i + 1}/${n}</span>${emph(s.say, s.lid)}</li>` : `<li class="past"><span class="vn">${j + 1}</span>${emph(s.say, s.lid)}</li>`);
  // 地図と表の両方があるとき: 左に地図を大きく、右に表と説明を縦に並べる（3列に詰め込まない）
  if (sc.map && tb) return `<div class="vwrap both"><div class="vfig"><div class="vmap"><svg viewBox="0 0 960 500" class="map"></svg></div></div>
    <div class="vside"><div class="vtab"></div><ol class="vsteps">${steps.join('')}</ol></div></div>`;
  return `<div class="vwrap"><div class="vfig">
    ${sc.map ? `<div class="vmap"><svg viewBox="0 0 960 500" class="map"></svg></div>` : ''}
    ${tb ? `<div class="vtab"></div>` : ''}
  </div><ol class="vsteps">${steps.join('')}</ol></div>`;
}
function vDrawMap(svgEl, m) {
  vGeo();
  const svg = d3.select(svgEl); svg.selectAll('*').remove();
  const proj = d3.geoNaturalEarth1();
  if (Array.isArray(m.view) && m.view.length === 4) { const [w, s, e, n] = m.view; proj.rotate([-(w + e) / 2, 0]); proj.fitExtent([[8, 8], [952, 492]], { type: 'MultiPoint', coordinates: [[w, s], [e, n], [w, n], [e, s], [(w + e) / 2, s], [(w + e) / 2, n]] }) }
  else { if (m.view && m.view.rot != null) proj.rotate([-m.view.rot, 0]); proj.fitSize([960, 500], { type: 'Sphere' }) }
  const path = d3.geoPath(proj);
  svg.append('path').attr('class', 'sphere').attr('d', path({ type: 'Sphere' }));
  const defs = svg.append('defs');
  Object.entries(VTONE).forEach(([k, c]) => defs.append('marker').attr('id', 'vh' + k).attr('viewBox', '0 0 10 10').attr('refX', 8).attr('refY', 5).attr('markerUnits', 'userSpaceOnUse').attr('markerWidth', 16).attr('markerHeight', 16).attr('orient', 'auto').append('path').attr('d', 'M0,0L10,5L0,10z').attr('fill', c));
  // 色塗り
  const fill = {};
  if (m.choro) { const it = vItem(m.choro.item); if (it) { const top = vTop(it, m.choro.top || 10); const sc = d3.scaleSqrt().domain([top[top.length - 1].v, top[0].v]).range([0.3, 1]).clamp(true); top.forEach(t => fill[t.id] = `rgba(224,96,58,${sc(t.v)})`) } }
  (m.hl || []).forEach(h => (h.c || []).forEach(c => fill[+c] = VTONE[h.tone] || VTONE.a));
  svg.append('g').selectAll('path').data(_vfeat).join('path').attr('class', 'land').attr('d', path)
    .attr('style', d => fill[+d.id] ? `fill:${fill[+d.id]}` : null).attr('fill-opacity', d => fill[+d.id] ? 0.85 : null);
  // 緯度帯
  const gB = svg.append('g');
  (m.band || []).forEach(b => {
    const [s, n] = b.lat; const c0 = -proj.rotate()[0]; const ring = []; for (let x = c0 - 179.9; x <= c0 + 179.9; x += 5) ring.push(proj([x, n])); for (let x = c0 + 179.9; x >= c0 - 179.9; x -= 5) ring.push(proj([x, s]));
    const c = VTONE[b.tone] || VTONE.b;
    gB.append('polygon').attr('points', ring.map(p => p.join(',')).join(' ')).attr('fill', c).attr('fill-opacity', b.old ? 0.1 : 0.18).attr('stroke', c).attr('stroke-dasharray', '6 4');
    const p = proj([Array.isArray(m.view) ? (m.view[0] + 2) : c0 - 170, (s + n) / 2]); if (b.t && p) gB.append('text').attr('class', 'vlbl').attr('x', Math.max(p[0], 12)).attr('y', p[1] + 5).attr('fill', c).text(b.t);
  });
  // 矢印（新しいものは線を引くアニメーション）
  const gA = svg.append('g'), gL = svg.append('g');
  (m.ar || []).forEach(a => {
    const A = vLL(a.from), B = vLL(a.to); if (!A || !B) return; const P = proj(A), Q = proj(B); if (!P || !Q) return;
    const c = VTONE[a.tone] || VTONE.a; const mx = (P[0] + Q[0]) / 2, my = (P[1] + Q[1]) / 2, dx = Q[0] - P[0], dy = Q[1] - P[1], k = a.straight ? 0 : 0.2;
    const pth = gA.append('path').attr('d', `M${P[0]},${P[1]} Q${mx - dy * k},${my + dx * k} ${Q[0]},${Q[1]}`).attr('fill', 'none').attr('stroke', c).attr('stroke-width', a.w || 5).attr('stroke-linecap', 'round').attr('marker-end', `url(#vh${a.tone && VTONE[a.tone] ? a.tone : 'a'})`).attr('opacity', a.old ? 0.45 : 0.95);
    if (!a.old) { const L = pth.node().getTotalLength(); pth.attr('stroke-dasharray', L).attr('stroke-dashoffset', L).transition().duration(700).attr('stroke-dashoffset', 0) }
    if (a.t) vLabel(gL, mx - dy * k / 2, my + dx * k / 2, a.t, c, a.old);
  });
  (m.hl || []).forEach(h => { if (!h.t) return; const ps = (h.c || []).map(c => _vll[+c] && proj(_vll[+c])).filter(Boolean); if (!ps.length) return; vLabel(gL, d3.mean(ps, p => p[0]), d3.min(ps, p => p[1]) - 14, h.t, VTONE[h.tone] || VTONE.a, h.old) });
  const many = (m.pts || []).filter(p => p.t && !p.old).length > 3;
  (m.pts || []).forEach(p => { const P = proj(p.ll); if (!P) return; gL.append('circle').attr('cx', P[0]).attr('cy', P[1]).attr('r', many ? 5 : 6).attr('fill', '#fff').attr('stroke', '#222').attr('stroke-width', 2); if (p.t) vLabel(gL, P[0], P[1] - (many ? 13 : 16), p.t, '#222', p.old, many) });
  vLayout(gL);
  if (Array.isArray(m.view) && m.view[2] - m.view[0] < 110) vLocator(svg, m.view);
  if (m.choro) { const it = vItem(m.choro.item); if (it) gL.append('text').attr('class', 'vsrc').attr('x', 12).attr('y', 490).text(`色が濃いほど多い：${it.item}（${it.year}年・上位${m.choro.top || 10}か国）`) }
}
// ラベル: 前のステップのものは出さない（図形は残す）。重なったら上下にずらし、元の位置へ引き出し線を引く。
// 拡大図の右下に小さな地球儀を出して、どこを見ているかを示す
function vLocator(svg, v) {
  const [w, s, e, n] = v, cx = (w + e) / 2, cy = Math.max(-60, Math.min(60, (s + n) / 2));
  const pr = d3.geoOrthographic().scale(52).translate([896, 436]).rotate([-cx, -cy * 0.8]).clipAngle(90), pa = d3.geoPath(pr);
  const g = svg.append('g').attr('class', 'vloc');
  g.append('circle').attr('cx', 896).attr('cy', 436).attr('r', 55).attr('fill', '#fff').attr('opacity', .9);
  g.append('path').attr('d', pa({ type: 'Sphere' })).attr('fill', '#cfe0f2').attr('stroke', '#7a8794').attr('stroke-width', 1);
  g.append('path').attr('d', pa({ type: 'FeatureCollection', features: _vfeat })).attr('fill', '#9aa5b1').attr('stroke', 'none');
  const ring = []; for (let x = w; x <= e; x += 2) ring.push([x, n]); for (let y = n; y >= s; y -= 2) ring.push([e, y]); for (let x = e; x >= w; x -= 2) ring.push([x, s]); for (let y = s; y <= n; y += 2) ring.push([w, y]);
  g.append('path').attr('d', pa({ type: 'LineString', coordinates: ring })).attr('fill', 'none').attr('stroke', '#e0603a').attr('stroke-width', 3);
}
function vLabel(g, x, y, t, c, old, sm) {
  if (old) return;
  const lg = g.append('g').attr('class', 'vlab').attr('transform', `translate(${x},${y})`);
  const tx = lg.append('text').attr('class', sm ? 'vlbl sm' : 'vlbl').attr('x', 0).attr('y', 0).attr('text-anchor', 'middle').attr('dominant-baseline', 'middle').text(t).attr('fill', '#1f2328');
  const b = tx.node().getBBox();
  lg.insert('rect', 'text').attr('x', b.x - 7).attr('y', b.y - 4).attr('width', b.width + 14).attr('height', b.height + 8).attr('rx', 7).attr('fill', '#fff').attr('stroke', c).attr('stroke-width', sm ? 1.5 : 2.5);
  (g.node()._labs = g.node()._labs || []).push({ lg, ax: x, ay: y, x, y, w: b.width + 14, h: b.height + 8, c });
}
function vLayout(g) {
  const L = g.node()._labs || []; if (!L.length) return;
  for (let it = 0; it < 120; it++) {
    let moved = false;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const A = L[i], B = L[j]; const ox = (A.w + B.w) / 2 + 4 - Math.abs(A.x - B.x), oy = (A.h + B.h) / 2 + 3 - Math.abs(A.y - B.y);
      if (ox > 0 && oy > 0) { moved = true; if (oy < ox * 1.5) { const d = (A.y <= B.y ? -1 : 1) * oy / 2; A.y += d; B.y -= d } else { const d = (A.x <= B.x ? -1 : 1) * ox / 2; A.x += d; B.x -= d } }
    }
    L.forEach(l => { l.x = Math.max(l.w / 2 + 2, Math.min(958 - l.w / 2, l.x)); l.y = Math.max(l.h / 2 + 2, Math.min(498 - l.h / 2, l.y)) });
    if (!moved) break;
  }
  L.forEach(l => {
    if (Math.hypot(l.x - l.ax, l.y - l.ay) > 14) g.insert('line', ':first-child').attr('x1', l.ax).attr('y1', l.ay).attr('x2', l.x).attr('y2', l.y).attr('stroke', l.c).attr('stroke-width', 1.5).attr('stroke-dasharray', '3 3');
    l.lg.attr('transform', `translate(${l.x},${l.y})`);
  });
  g.node()._labs = [];
}
function vDrawTable(box, t) {
  const it = vItem(t.item); if (!it) return;
  const top = vTop(it, t.top || 8), mark = new Set((t.mark || []).map(Number));
  box.innerHTML = `<div class="vth">${esc(it.item)}　<span class="sub">${esc(it.element || '')} ${it.year}年</span></div>
    <table class="top vt">${top.map((r, i) => `<tr class="${mark.has(r.id) ? 'mk' : ''}"><td>${i + 1}</td><td>${esc(jaName(r.id, String(r.id)))}</td><td style="width:34%"><div class="bar" style="width:${Math.max(2, r.v / top[0].v * 100)}%"></div></td><td>${r.share.toFixed(1)}%</td></tr>`).join('')}</table>
    ${t.t ? `<div class="vcall">${esc(t.t)}</div>` : ''}<svg class="vover"></svg>
    <div class="vsrc2">出典: ${esc(it.note || D.crops.source.split('／')[0])}（割合はデータのある国の合計に対する値）</div>`;
  // 吹き出し → マークした行へ矢印を引く
  requestAnimationFrame(() => {
    const call = box.querySelector('.vcall'), ov = box.querySelector('.vover'); if (!call || !ov) return;
    const R = box.getBoundingClientRect(), C = call.getBoundingClientRect();
    ov.setAttribute('width', R.width); ov.setAttribute('height', R.height);
    const s = d3.select(ov); s.append('defs').append('marker').attr('id', 'vtm').attr('viewBox', '0 0 10 10').attr('refX', 8).attr('refY', 5).attr('markerWidth', 7).attr('markerHeight', 7).attr('orient', 'auto').append('path').attr('d', 'M0,0L10,5L0,10z').attr('fill', VTONE.a);
    // 連続するマーク行を括弧でくくり、吹き出しから括弧の中央へ1本ずつ矢印
    const rows = [...box.querySelectorAll('tr')], runs = []; rows.forEach((tr, i) => { if (!tr.classList.contains('mk')) return; const r = runs[runs.length - 1]; if (r && r[1] === i - 1) r[1] = i; else runs.push([i, i]) });
    runs.forEach(([i, j]) => {
      const A = rows[i].getBoundingClientRect(), B = rows[j].getBoundingClientRect(); const xb = A.right - R.left - 4, ya = A.top - R.top + 3, yb = B.bottom - R.top - 3, ym = (ya + yb) / 2;
      s.append('path').attr('d', `M${xb - 8},${ya} H${xb} V${yb} H${xb - 8}`).attr('fill', 'none').attr('stroke', VTONE.a).attr('stroke-width', 3);
      const x0 = C.right - R.left - 30, y0 = C.top - R.top;
      const p = s.append('path').attr('d', `M${x0},${y0} C${x0},${(y0 + ym) / 2} ${xb + 30},${ym} ${xb + 4},${ym}`).attr('fill', 'none').attr('stroke', VTONE.a).attr('stroke-width', 2.5).attr('marker-end', 'url(#vtm)');
      const L = p.node().getTotalLength(); p.attr('stroke-dasharray', L).attr('stroke-dashoffset', L).transition().duration(600).attr('stroke-dashoffset', 0);
    });
  });
}
function vRender(root, sc) {
  const svg = root.querySelector('.vmap svg'); if (svg && sc.map) vDrawMap(svg, sc.map);
  const tb = root.querySelector('.vtab'); if (tb && sc.table) vDrawTable(tb, sc.table);
  const st = root.querySelector('.vsteps'); if (st) st.scrollTop = st.scrollHeight;
}
// 一覧・単独表示（#vis, #vis/<id>）
function vis(id) {
  const LS = D.visual || [];
  const L = LS.find(x => x.id === id);
  if (!L) {
    const gs = [...new Set(LS.map(x => x.g))];
    $v.innerHTML = `<h1>図解で考える</h1><p class="sub">実際の世界地図と統計表に、矢印や色を1つずつ足しながら「どう考えるか」をたどります。${LS.length}本。</p>
      ${gs.map(g => `<h2>${esc(g)}</h2><div class="grid big">${LS.filter(x => x.g === g).map(x => `<div class="card click tile${dnCls('vis', x.id)}" onclick="go('vis/${x.id}')">${dnBadge('vis', x.id)}<div class="tt">${esc(x.title)}</div><div class="sub">${esc(x.q)}</div></div>`).join('')}</div>`).join('')}`;
    return;
  }
  const SC = vScenes(L); let p = -1;
  $v.innerHTML = `<div class="slide" id="vslide"><div class="sl-top"><button class="back" onclick="event.stopPropagation();history.back()">← 戻る</button><div class="sl-dots" id="vdots"></div><span></span></div>
    <div class="sl-title">${esc(L.title)}</div><div class="sl-body" id="vbody"></div>
    <div class="sl-nav"><button class="btn ghost" onclick="event.stopPropagation();vPrev()">←</button><span class="sub">タップ / スワイプで進む</span><button class="btn" onclick="event.stopPropagation();vNext()">→</button></div></div>`;
  const body = document.getElementById('vbody');
  const draw = () => {
    document.getElementById('vdots').innerHTML = [-1, ...SC.keys()].map(i => `<i class="${i === p ? 'on' : i < p ? 'done' : ''}"></i>`).join('');
    if (p < 0) { body.innerHTML = `<div class="sl-q">${emph(L.q, L.id)}</div><div class="sl-hint">予想してからタップ → 地図と表で順に考えます</div>`; return }
    if (p >= SC.length) { setDone('vis', L.id); body.innerHTML = vEndHTML(L); return }
    body.innerHTML = vSceneHTML(SC[p], p, SC.length, SC); vRender(body, SC[p]);
  };
  window.vNext = () => { if (p < SC.length) { p++; draw() } else if (window.courseAtEnd) courseAtEnd() };
  window.vPrev = () => { if (p > -1) { p--; draw() } };
  const el = document.getElementById('vslide');
  el.onclick = e => { if (e.target.closest('.chip,button,a,select')) return; (e.clientX < innerWidth * 0.2 ? vPrev : vNext)() };
  let sx = null; el.ontouchstart = e => sx = e.touches[0].clientX; el.ontouchend = e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) (dx < 0 ? vNext : vPrev)(); sx = null };
  document.onkeydown = e => { if (!document.contains(el)) return; if (e.key === 'ArrowRight' || e.key === ' ') { vNext(); e.preventDefault() } if (e.key === 'ArrowLeft') vPrev() };
  draw();
}
function vEndHTML(L) {
  const i = D.visual.indexOf(L), nx = D.visual[(i + 1) % D.visual.length];
  return `<h3>まとめ</h3><div class="sl-box result">${emph(L.sum || '', L.id)}</div>
    <h3>関係する知識カード</h3><div>${(L.kn || []).map(chipKN).join('') || '<span class="sub">—</span>'}</div>
    <div class="row" style="margin-top:14px"><button class="btn" onclick="event.stopPropagation();go('vis/${nx.id}')">次の図解</button><button class="btn ghost" onclick="event.stopPropagation();go('vis')">一覧</button></div>`;
}
const visFor = kid => (D.visual || []).filter(L => (L.kn || []).includes(kid));
