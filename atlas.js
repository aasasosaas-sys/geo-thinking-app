// 頻出都市地図（#atlas）: 過去問・知識カードに出てくる国と都市を、地球儀から 地域 → 国 → 都市 と自動でズームしながら見せる。
// データ: data/atlas.json（過去問・カードから抽出 → AIが整理・検証。「聞かれること」はデータベースの内容だけ）
// 動画のように自動で進む（再生／一時停止・前後・速さ・読み上げ）。右下の小さな地球儀で現在地を示す。
const AT = { i: 0, playing: true, speed: 1, voice: false, raf: 0, timer: 0, view: { c: [135, 20], s: 1 }, steps: [] };
function atlasSteps() {
  const A = D.atlas; if (!A) return [];
  const S = [{ k: 'intro', c: [100, 20], s: 1, title: '頻出都市地図', sub: `過去問によく出る国 ${A.regions.reduce((n, r) => n + r.countries.length, 0)}か国・都市 ${A.regions.reduce((n, r) => n + r.countries.reduce((m, c) => m + (c.cities || []).length, 0), 0)}` }];
  A.regions.forEach((r, ri) => {
    S.push({ k: 'region', ri, c: r.ll, s: r.zoom || 2.2, title: r.name, sub: r.countries.map(c => c.name).join('・') });
    r.countries.forEach((c, ci) => {
      // 小さな国（島国・都市国家）は寄りすぎると周りが見えないので、近くの国が入るくらいにとどめる
      const f = atFeatHi().find(f => +f.id === +c.m49), tiny = !f || d3.geoArea(f) < 0.0004;
      S.push({ k: 'country', ri, ci, c: c.ll, s: tiny ? Math.min(c.zoom || 4, 4.5) : (c.zoom || 4), title: c.name, n: c.n, asked: c.asked || [], kn: c.kn || [], qs: c.qs || [], m49: c.m49 });
      (c.cities || []).forEach((t, ti) => S.push({ k: 'city', ri, ci, ti, c: t.ll, s: Math.min(Math.max((c.zoom || 4) * 1.4, 5), 14), title: t.name, country: c.name, n: t.n, asked: t.asked || [], kn: t.kn || [], qs: t.qs || [], m49: c.m49, pt: t.ll }));
    });
  });
  return S;
}
function atlas() {
  if (!D.atlas) { $v.innerHTML = '<p class="sub">データを準備中です。</p>'; return }
  AT.steps = atlasSteps(); AT.i = Math.min(AT.i, AT.steps.length - 1);
  $v.innerHTML = `<div class="slide atlas" id="atl">
    <div class="sl-top"><button class="back" onclick="event.stopPropagation();go('home')">← ホーム</button><div class="at-title">頻出都市地図</div><button class="btn ghost sm" onclick="event.stopPropagation();go('atq')">クイズで確かめる</button></div>
    <div class="at-body"><div class="at-map"><canvas id="atc"></canvas><canvas id="atmini" width="220" height="220"></canvas><div class="at-pin" id="atpin"></div></div>
      <div class="at-side"><div class="at-cap" id="atcap"></div><div class="at-ch" id="atch"></div></div></div>
    <div class="at-ctl"><button class="btn ghost" onclick="atGo(AT.i-1)">⏮</button><button class="btn" id="atpp" onclick="atPlay(!AT.playing)"></button><button class="btn ghost" onclick="atGo(AT.i+1)">⏭</button>
      <div class="at-prog"><i id="atbar"></i></div><span class="sub" id="atn"></span>
      <select id="atsp" onchange="AT.speed=+this.value"><option value="0.7">ゆっくり</option><option value="1" selected>標準</option><option value="1.5">速い</option></select>
      <button class="btn ghost" id="atvo" onclick="atVoice(!AT.voice)"></button></div></div>`;
  // 章（地域）一覧
  document.getElementById('atch').innerHTML = D.atlas.regions.map((r, ri) => `<button onclick="atGo(${AT.steps.findIndex(s => s.k === 'region' && s.ri === ri)})">${esc(r.name)}</button>`).join('');
  // 画面の大きさが決まってからキャンバスを合わせる（大きさが変わっても追従）
  const map = document.querySelector('.at-map'); if (window.ResizeObserver) { AT.ro && AT.ro.disconnect(); AT.ro = new ResizeObserver(atResize); AT.ro.observe(map) }
  requestAnimationFrame(() => { atResize(); atShow(AT.i, true) });
}
function atResize() {
  const cv = document.getElementById('atc'); if (!cv) return; const r = cv.parentElement.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = r.width * dpr; cv.height = r.height * dpr; cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px'; AT.dpr = dpr; atRender();
}
// 止まっているときは詳しい地図（1:50m）、動いている間は軽い地図（1:110m）で描いてなめらかに
let _atFeat = null, _atFeatLo = null;
const atFeatHi = () => _atFeat || (_atFeat = topojson.feature(D.world, D.world.objects.countries).features);
const atFeat = () => { if (AT.moving && D.world110) return _atFeatLo || (_atFeatLo = topojson.feature(D.world110, D.world110.objects.countries).features); return _atFeat || (_atFeat = topojson.feature(D.world, D.world.objects.countries).features) };
function atProj(view, w, h) {
  const base = Math.min(w, h) * 0.46;
  return d3.geoOrthographic().rotate([-view.c[0], -view.c[1]]).scale(base * view.s).translate([w / 2, h / 2]).clipAngle(90).precision(0.5);
}
function atRender() {
  const cv = document.getElementById('atc'); if (!cv) return; const ctx = cv.getContext('2d'), w = cv.width, h = cv.height, dpr = AT.dpr || 1;
  const st = AT.steps[AT.i] || {}, proj = atProj(AT.view, w, h), path = d3.geoPath(proj, ctx);
  const dark = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() < '#8';
  ctx.clearRect(0, 0, w, h);
  ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = dark ? '#16283a' : '#cfe3f3'; ctx.fill();
  ctx.beginPath(); path(d3.geoGraticule10()); ctx.strokeStyle = dark ? '#ffffff14' : '#0000000f'; ctx.lineWidth = dpr; ctx.stroke();
  atFeat().forEach(f => { ctx.beginPath(); path(f); ctx.fillStyle = st.m49 && +f.id === +st.m49 ? '#e0603a' : (dark ? '#3a424d' : '#d9d3c4'); ctx.fill(); ctx.strokeStyle = dark ? '#202630' : '#ffffff'; ctx.lineWidth = 0.7 * dpr; ctx.stroke() });
  // 今の国が小さすぎて見えないとき（モルディブ・シンガポールなど）は、位置に輪を描く
  if (st.m49 && st.k === 'country') { const f = atFeat().find(f => +f.id === +st.m49); const a = f ? path.area(f) : 0; const p = proj(st.c);
    if (p && a < (40 * dpr) ** 2) { ctx.beginPath(); ctx.arc(p[0], p[1], 22 * dpr, 0, 7); ctx.strokeStyle = '#e0603a'; ctx.lineWidth = 4 * dpr; ctx.stroke(); ctx.beginPath(); ctx.arc(p[0], p[1], 5 * dpr, 0, 7); ctx.fillStyle = '#e0603a'; ctx.fill() } }
  // 都市の点（出題数で大きさ）。今の都市は大きく
  const fs = 13 * dpr;
  D.atlas.regions.forEach((r, ri) => r.countries.forEach((c, ci) => (c.cities || []).forEach((t, ti) => {
    const p = proj(t.ll); if (!p || d3.geoDistance(t.ll, AT.view.c) > 1.5) return;
    const cur = st.k === 'city' && st.ri === ri && st.ci === ci && st.ti === ti, near = st.k !== 'intro' && st.ri === ri && st.ci === ci;
    const rad = (cur ? 9 : 3 + Math.min(5, Math.sqrt(t.n || 1) * 1.4)) * dpr;
    ctx.beginPath(); ctx.arc(p[0], p[1], rad, 0, 7); ctx.fillStyle = cur ? '#ffd34d' : '#ef8a5f'; ctx.fill(); ctx.lineWidth = 1.5 * dpr; ctx.strokeStyle = '#fff'; ctx.stroke();
    if ((near || AT.view.s > 3) && !cur) { ctx.font = `700 ${fs}px "Hiragino Sans","Yu Gothic UI",sans-serif`; ctx.lineWidth = 3 * dpr; ctx.strokeStyle = dark ? '#111' : '#fff'; ctx.strokeText(t.name, p[0] + rad + 3 * dpr, p[1] + 4 * dpr); ctx.fillStyle = dark ? '#eee' : '#222'; ctx.fillText(t.name, p[0] + rad + 3 * dpr, p[1] + 4 * dpr) }
  })));
  // 今の都市のピン（HTMLで、名前を大きく）
  const pin = document.getElementById('atpin');
  if (st.k === 'city' && st.pt) { const p = proj(st.pt); if (p) { pin.style.display = 'block'; pin.style.left = p[0] / dpr + 'px'; pin.style.top = p[1] / dpr + 'px'; pin.textContent = st.title } else pin.style.display = 'none' } else pin.style.display = 'none';
  atMini();
}
// 右下の小さな地球儀（今見ている場所に赤い印）
function atMini() {
  const cv = document.getElementById('atmini'); if (!cv) return; const ctx = cv.getContext('2d'), W = cv.width;
  const proj = d3.geoOrthographic().rotate([-AT.view.c[0], -Math.max(-60, Math.min(60, AT.view.c[1]))]).scale(W / 2 - 6).translate([W / 2, W / 2]).clipAngle(90), path = d3.geoPath(proj, ctx);
  ctx.clearRect(0, 0, W, W);
  ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = '#cfe0f2'; ctx.fill(); ctx.strokeStyle = '#7a8794'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); path({ type: 'FeatureCollection', features: atFeat() }); ctx.fillStyle = '#9aa5b1'; ctx.fill();
  const r = Math.max(4, 60 / AT.view.s); const p = proj(AT.view.c);
  ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.strokeStyle = '#e0603a'; ctx.lineWidth = 4; ctx.stroke();
}
// 地点から地点へ: 回転は大円で、遠いときは一度引いてから寄る（ドローンのように）
function atFly(to, ms, done) {
  cancelAnimationFrame(AT.raf);
  const from = { c: AT.view.c.slice(), s: AT.view.s }, ip = d3.geoInterpolate(from.c, to.c), dist = d3.geoDistance(from.c, to.c);
  const lo = Math.log(from.s), l1 = Math.log(to.s), dip = Math.min(1.6, dist * 1.4), t0 = performance.now();
  const ease = d3.easeCubicInOut;
  const tick = now => {
    const t = Math.min(1, (now - t0) / ms), e = ease(t);
    AT.view = { c: ip(e), s: Math.max(1, Math.exp(lo + (l1 - lo) * e - dip * Math.sin(Math.PI * e))) };
    AT.moving = t < 1; atRender(); if (t < 1) AT.raf = requestAnimationFrame(tick); else done && done();
  };
  AT.raf = requestAnimationFrame(tick);
}
function atCaption(st) {
  const qs = (st.qs || []).slice(0, 6).map(q => `<span class="chip" onclick="event.stopPropagation();go('drill/${q}')">${esc(qLabel(q))}</span>`).join('');
  const kn = (st.kn || []).slice(0, 6).map(chipKN).join('');
  const head = st.k === 'city' ? `<div class="at-k">${esc(st.country)}の都市</div>` : st.k === 'country' ? '<div class="at-k">国</div>' : st.k === 'region' ? '<div class="at-k">地域</div>' : '';
  return `${head}<div class="at-t">${esc(st.title)}</div>${st.n ? `<div class="at-n">過去問・カードに ${st.n}回</div>` : ''}
    ${st.sub ? `<div class="at-sub">${esc(st.sub)}</div>` : ''}
    ${(st.asked || []).length ? `<div class="at-ah">どういうことが聞かれる？</div><ul class="at-as">${st.asked.map(a => `<li>${emph(a, '')}</li>`).join('')}</ul>` : ''}
    ${qs ? `<div class="at-ah">出た過去問</div><div>${qs}</div>` : ''}${kn ? `<div class="at-ah">関係するカード</div><div>${kn}</div>` : ''}`;
}
function atShow(i, instant) {
  AT.i = Math.max(0, Math.min(AT.steps.length - 1, i)); const st = AT.steps[AT.i];
  clearTimeout(AT.timer); if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  document.getElementById('atcap').innerHTML = atCaption(st);
  document.getElementById('atn').textContent = `${AT.i + 1} / ${AT.steps.length}`;
  document.getElementById('atbar').style.width = (AT.i + 1) / AT.steps.length * 100 + '%';
  document.querySelectorAll('#atch button').forEach((b, ri) => b.classList.toggle('on', st.ri === ri));
  const target = { c: st.c, s: st.s };
  const after = () => atSchedule(st);
  if (instant) { AT.view = target; atRender(); after() } else atFly(target, 1700 / AT.speed, after);
  atBtns();
}
// 次へ進むまでの時間: 文の長さに合わせる。読み上げONなら読み終わってから
function atSchedule(st) {
  if (!AT.playing) return;
  const text = [st.title, ...(st.asked || [])].join('。');
  if (AT.voice && typeof ttsSpeak === 'function') { ttsSpeak((st.k === 'city' ? st.country + '、' : '') + text, () => { if (AT.playing) AT.timer = setTimeout(() => atGo(AT.i + 1), 700) }); return }
  const ms = Math.max(3500, Math.min(14000, 1800 + text.length * 110)) / AT.speed;
  AT.timer = setTimeout(() => atGo(AT.i + 1), ms);
}
function atGo(i) { if (i >= AT.steps.length) { atPlay(false); return } atShow(i) }
function atPlay(on) { AT.playing = on; clearTimeout(AT.timer); if (!on && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); if (on) atSchedule(AT.steps[AT.i]); atBtns() }
function atVoice(on) { AT.voice = on; atBtns(); if (AT.playing) { clearTimeout(AT.timer); atSchedule(AT.steps[AT.i]) } }
function atBtns() {
  const pp = document.getElementById('atpp'); if (pp) pp.textContent = AT.playing ? '⏸ 一時停止' : '▶ 再生';
  const vo = document.getElementById('atvo'); if (vo) vo.textContent = AT.voice ? '🔈 読み上げON' : '🔇 読み上げOFF';
}
// 入口: 地図タブの先頭・ルート
(function () {
  HUBS.maps.items.unshift(['atlas', '頻出都市地図', '地球儀からズームして、よく出る国と都市と「聞かれること」を順に見る']);
  HUB_META.atlas = ['vis', () => D.atlas ? `${D.atlas.regions.reduce((n, r) => n + r.countries.reduce((m, c) => m + (c.cities || []).length, 0), 0)}都市` : ''];
  VIEW_HUB.atlas = 'maps';
  const _r = route;
  route = function () {
    if ((location.hash.slice(1) || '').split('/')[0] === 'atlas') { cancelAnimationFrame(AT.raf); clearTimeout(AT.timer);
      const run = () => withTab('maps', atlas); if (D._ready) return run(); $v.innerHTML = '<div class="loading"><div class="spin"></div><div>読み込み中…</div></div>'; return D._rest.then(run) }
    cancelAnimationFrame(AT.raf); clearTimeout(AT.timer); _r();
  };
  window.removeEventListener('hashchange', _r); window.addEventListener('hashchange', route);
})();
