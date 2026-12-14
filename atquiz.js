// 頻出都市地図クイズ（#atq）: 地図でタップして国・都市を当てる／特徴（聞かれること）から国・都市を当てる。
// 範囲: すべて・日本だけ・日本以外・各地域。ヒントの中の国名・都市名（別名も）は「〇〇」で隠す。
const AQ = { mode: 'tapCity', scope: 'all', n: 10, i: 0, score: 0, list: [], log: [] };
const AQ_MODES = [['tapCountry', '地図で国をタップ'], ['tapCity', '地図で都市をタップ'], ['featCountry', '特徴から国を当てる'], ['featCity', '特徴から都市を当てる']];
// 国の別名（ヒントに出たら隠す）。1文字の略称（米・英など）は「米＝コメ」と紛れるので使わない
const AQ_ALIAS = { 'アメリカ合衆国': ['アメリカ', '米国', '合衆国'], 'イギリス': ['英国', 'ロンドン'], '中国': ['中華人民共和国'], 'ドイツ': ['東独', '西独'], 'フランス': ['仏領'], '韓国': ['大韓民国'], 'ロシア': ['ロシア連邦', 'ソ連', 'ソビエト'],
  'オーストラリア': ['豪州'], 'ニュージーランド': ['NZ'], '南アフリカ共和国': ['南アフリカ', '南ア'], 'アラブ首長国連邦': ['UAE', 'ドバイ', 'アブダビ'], 'サウジアラビア': ['サウジ'], };
function aqItems() {
  const A = D.atlas, out = { countries: [], cities: [] };
  A.regions.forEach(r => r.countries.forEach(c => {
    const jp = c.name === '日本';
    const inScope = AQ.scope === 'all' || (AQ.scope === 'jp' && jp) || (AQ.scope === 'nojp' && !jp) || AQ.scope === r.key;
    if (!inScope) return;
    if (!jp) out.countries.push({ ...c, region: r });
    (c.cities || []).forEach(t => out.cities.push({ ...t, country: c, region: r }));
  }));
  return out;
}
// ヒントから答えにつながる名前を隠す
function aqMask(text, names) {
  let t = text;
  names.filter(Boolean).sort((a, b) => b.length - a.length).forEach(n => { t = t.split(n).join('〇〇') });
  return t.replace(/(〇〇)+/g, '〇〇');
}
function aqNamesFor(it, isCity) {
  const c = isCity ? it.country : it;
  const ns = [c.name, ...(AQ_ALIAS[c.name] || [])];
  if (/スタン$/.test(c.name)) ns.push(c.name.replace(/スタン$/, ''));  // カザフ語・ウズベク人 なども答えになるので隠す
  if (isCity) ns.push(it.name, it.name + '市'); else (c.cities || []).forEach(t => ns.push(t.name));  // 国を当てるときは、その国の都市名も隠す
  return ns;
}
// 地域が均等に出るように選ぶ: 地域 → 国 の順に1問ずつ順番に取り出す（日本の都市が多くても偏らない）
function aqBalanced(pool, n) {
  const byReg = {};
  pool.forEach(x => { const rk = x.region.key, ck = (x.country || x).name; ((byReg[rk] = byReg[rk] || {})[ck] = byReg[rk][ck] || []).push(x) });
  const regs = shuffle(Object.keys(byReg)).map(rk => { const cs = shuffle(Object.keys(byReg[rk])).map(ck => shuffle(byReg[rk][ck])); return { cs, i: 0 } });
  const out = [];
  while (out.length < n && regs.some(r => r.cs.some(c => c.length))) {
    for (const r of regs) {
      if (out.length >= n) break;
      // その地域の国を順番に回して1問
      for (let k = 0; k < r.cs.length; k++) { const c = r.cs[(r.i + k) % r.cs.length]; if (c.length) { out.push(c.pop()); r.i = (r.i + k + 1) % r.cs.length; break } }
    }
  }
  return shuffle(out);
}
function aqStart() {
  const P = aqItems(), isCity = /City/.test(AQ.mode);
  let pool = isCity ? P.cities : P.countries;
  if (/^feat/.test(AQ.mode)) pool = pool.filter(x => (x.asked || []).length || (!isCity && (x.cities || []).some(t => (t.asked || []).length)));
  AQ.list = aqBalanced(pool, AQ.n); AQ.i = 0; AQ.score = 0; AQ.log = [];
  if (!AQ.list.length) { aqView(); return }
  aqQ();
}
function atquiz() {
  AQ.list = []; aqView();
}
function aqView() {
  const regs = D.atlas.regions;
  const jpOnly = AQ.scope === 'jp';
  if (jpOnly && /Country/.test(AQ.mode)) AQ.mode = 'tapCity';
  const P = aqItems();
  $v.innerHTML = `<div class="hub-h" style="--sc:${SECTION_COLOR.maps}">${ic('vis')}<h1>頻出都市クイズ</h1></div>
    <p class="sub">頻出都市地図の国と都市で練習。地図でタップして当てる・特徴から当てる。ヒントの中の国名や都市名は「〇〇」で隠しています。</p>
    <div class="sw-t">範囲</div>
    <div class="segtabs">${[['all', 'すべて'], ['jp', '日本だけ'], ['nojp', '日本以外'], ...regs.filter(r => r.key !== 'jp').map(r => [r.key, r.name])].map(([k, t]) => `<button class="${AQ.scope === k ? 'on' : ''}" onclick="AQ.scope='${k}';aqView()">${t}</button>`).join('')}</div>
    <div class="sw-t">やり方</div>
    <div class="aq-modes">${AQ_MODES.map(([k, t]) => { const dis = jpOnly && /Country/.test(k); return `<button class="aq-m ${AQ.mode === k ? 'on' : ''}" ${dis ? 'disabled' : ''} onclick="AQ.mode='${k}';aqView()">${ic(/^tap/.test(k) ? 'vis' : 'type')}<b>${t}</b><span>${/Country/.test(k) ? P.countries.length + 'か国' : P.cities.length + '都市'}</span></button>` }).join('')}</div>
    <div class="sw-t">問題数</div><div class="segtabs">${[5, 10, 20].map(n => `<button class="${AQ.n === n ? 'on' : ''}" onclick="AQ.n=${n};aqView()">${n}問</button>`).join('')}</div>
    <div class="row" style="margin-top:16px"><button class="btn big" onclick="aqStart()">${ic('play')}はじめる</button><button class="btn ghost" onclick="go('atlas')">頻出都市地図で見る</button></div>`;
}
function aqQ() {
  const it = AQ.list[AQ.i], isCity = /City/.test(AQ.mode), feat = /^feat/.test(AQ.mode);
  const head = AQ.battle ? AQ.battle.head() : `<div class="sl-top"><button class="back" onclick="event.stopPropagation();atquiz()">← 設定へ</button><div class="aq-prog">${AQ.i + 1} / ${AQ.list.length}・正解 ${AQ.score}</div><span></span></div>`;
  if (!feat) {
    clearInterval(AQ.hintTimer);
    $v.innerHTML = `<div class="slide aq">${head}<div class="aq-q"><b>${esc(it.name)}</b> はどこ？ 地図をタップ</div>
      <div class="aq-map"><svg id="aqsvg"></svg>${aqZoomBtns()}</div><div class="aq-res" id="aqres"><span class="sub">${isCity ? '近い場所をタップすれば正解' : '国の中をタップ'}</span></div></div>`;
    aqMap(it, isCity); return;
  }
  // 特徴から当てる: ヒントを読んで、地図でその国・都市をタップする（選択肢は出さない）
  const raw = isCity ? (it.asked || []) : [...(it.asked || []), ...(it.cities || []).flatMap(t => t.asked || [])];
  const hints = shuffle(raw.map(h => aqMask(h, aqNamesFor(it, isCity))).filter(h => h.replace(/〇〇/g, '').length > 6)).slice(0, 4);
  AQ.cur = { it, hints, shown: Math.min(1, hints.length) };
  $v.innerHTML = `<div class="slide aq">${head}<div class="aq-q">この特徴をもつ<b>${isCity ? '都市' : '国'}</b>はどこ？ 地図をタップ</div>
    <div class="aq-feat"><div class="aq-map"><svg id="aqsvg"></svg>${aqZoomBtns()}</div><div class="aq-side"><div class="aq-hints" id="aqh"></div><div class="aq-res" id="aqres"><span class="sub">${isCity ? '近い場所をタップすれば正解' : '国の中をタップ'}</span></div></div></div></div>`;
  aqHints(); aqMap(it, isCity);
  // ヒントは最初1つ、あとは8秒ごとに自動で1つずつ増える（答えたら止まる）
  clearInterval(AQ.hintTimer);
  AQ.hintTimer = setInterval(() => {
    const C = AQ.cur; if (!C || AQ.tapped || !document.getElementById('aqh') || C.shown >= C.hints.length) { clearInterval(AQ.hintTimer); return }
    C.shown++; aqHints();
    const el = document.querySelector('#aqh .aq-h:last-of-type'); if (el) el.classList.add('new');
  }, 8000);
}
const AQ_NEAR = 8; // 「惜しい」と表示する距離（判定距離の何倍まで）
function aqHints() {
  const C = AQ.cur, el = document.getElementById('aqh'); if (!el) return;
  el.innerHTML = C.hints.slice(0, C.shown).map((h, i) => `<div class="aq-h"><span>ヒント${i + 1}</span>${esc(h)}</div>`).join('') +
    (!AQ.tapped && C.shown < C.hints.length ? (AQ.battle
      ? `<button class="btn ghost aq-hb" ${AQ.battle.hintsLeft() > 0 ? '' : 'disabled'} onclick="if(AQ.battle.useHint()){AQ.cur.shown++;aqHints()}">すぐ次のヒントを見る（この対戦であと${AQ.battle.hintsLeft()}回）</button>`
      : `<button class="btn ghost aq-hb" onclick="AQ.cur.shown++;aqHints()">すぐ次のヒントを見る（残り${C.hints.length - C.shown}）</button>`) : '') +
    (!AQ.tapped && C.shown < C.hints.length ? '<div class="sub aq-next">8秒ごとに次のヒントが出ます</div>' : '');
}
const aqNextBtn = () => AQ.battle ? `<div class="sub" id="bwait">ほかの人の答えを待っています…</div>` : `<div class="row" style="margin-top:10px">${AQ.i < AQ.list.length - 1 ? `<button class="btn" onclick="AQ.i++;aqQ()">次の問題 ▶</button>` : `<button class="btn" onclick="aqEnd()">結果を見る</button>`}</div>`;
// 地図でタップ: 範囲に合わせた平面地図。国は国の中、都市は近ければ正解（距離の基準は地図の広さに比例）
function aqMap(it, isCity) {
  vGeo();
  const svgEl = document.getElementById('aqsvg'), box = svgEl.parentElement.getBoundingClientRect(), W = 960, H = Math.round(960 * Math.max(0.45, Math.min(1.4, (box.height || 540) / (box.width || 960))));
  svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const svg = d3.select(svgEl); svg.selectAll('*').remove();
  const P = aqItems(); const scopeM49 = new Set([...P.countries.map(c => +c.m49), ...P.cities.map(t => +t.country.m49)]);
  const feats = _vfeat.filter(f => scopeM49.has(+f.id));
  // 範囲の国・都市の位置に合わせて地図を決める（フランス領ギアナのような遠い海外領土で広がりすぎないよう、国の形ではなく位置で合わせる）
  const pts = [...P.countries.map(c => c.ll), ...P.cities.map(t => t.ll)];
  let proj;
  if (AQ.scope === 'all' || AQ.scope === 'nojp') proj = d3.geoNaturalEarth1().rotate([-150, 0]).fitSize([W, H], { type: 'Sphere' });
  else { proj = d3.geoMercator().fitExtent([[60, 60], [W - 60, H - 60]], { type: 'MultiPoint', coordinates: pts }); if (pts.length < 3) proj.scale(proj.scale() * 0.5) }
  const path = d3.geoPath(proj);
  svg.append('rect').attr('width', W).attr('height', H).attr('class', 'sphere');
  // ズーム（iPadは2本指で広げる、PCはホイール、ボタンでも）。地図の中身は zg に入れて動かす
  const zg = svg.append('g');
  zg.append('g').selectAll('path').data(_vfeat).join('path').attr('class', 'land').attr('d', path).attr('vector-effect', 'non-scaling-stroke').attr('opacity', f => scopeM49.has(+f.id) ? 1 : 0.45);
  const over = zg.append('g');
  let zt = d3.zoomIdentity;
  const zoom = d3.zoom().scaleExtent([1, 40]).translateExtent([[-W * 0.2, -H * 0.2], [W * 1.2, H * 1.2]]).clickDistance(16).tapDistance(24)
    .on('zoom', e => { zt = e.transform; zg.attr('transform', zt); zg.selectAll('circle').attr('r', function () { return (+this.dataset.r || 6) / zt.k }).attr('stroke-width', 2 / zt.k); over.selectAll('line').attr('stroke-width', 2.5 / zt.k); over.selectAll('text').attr('font-size', 19 / zt.k).attr('stroke-width', 4 / zt.k) });
  svg.call(zoom).on('dblclick.zoom', null);
  AQ.zoomBy = f => svg.transition().duration(300).call(zoom.scaleBy, f);
  AQ.zoomReset = () => svg.transition().duration(300).call(zoom.transform, d3.zoomIdentity);
  // 正解とみなす距離（km）: 近くにある別の出題都市との中間まで。日本は20〜50km、海外は50〜150km
  //   画面の大きさやズームでは変わらない（スマホでも甘くならない）
  const isJp = it.region && it.region.key === 'jp';
  let near = Infinity; (AQ._allCities || (AQ._allCities = D.atlas.regions.flatMap(r => r.countries.flatMap(c => (c.cities || []).map(t => t.ll)))))
    .forEach(l => { const d = d3.geoDistance(l, it.ll) * 6371; if (d > 1 && d < near) near = d });
  const thr = isCity ? Math.round(Math.min(isJp ? 50 : 150, Math.max(isJp ? 20 : 50, near / 2))) : 0;
  // 国: 国の中をタップしたら正解。小さな国（約1.6万km²未満）だけ、国境から40kmまでは正解
  const fT = !isCity && _vfeat.find(f => +f.id === +it.m49), tinyC = fT && d3.geoArea(fT) < 0.0004;
  // タップで印を置く（何度でも置き直せる）→「ここで決定」で答える
  const pend = zg.append('g');
  svgEl.onclick = e => {
    if (AQ.tapped) return; const pt = zt.invert(d3.pointer(e, svgEl)), ll = proj.invert(pt); if (!ll) return;
    AQ.pending = { pt, ll }; pend.selectAll('*').remove();
    pend.append('circle').attr('data-r', 9).attr('cx', pt[0]).attr('cy', pt[1]).attr('r', 9 / zt.k).attr('fill', '#3b82d6').attr('stroke', '#fff').attr('stroke-width', 2.5 / zt.k);
    const b = document.getElementById('aqok'); if (b) b.disabled = false;
  };
  AQ.confirm = () => { if (!AQ.pending || AQ.tapped) return; pend.selectAll('*').remove(); answer(AQ.pending.pt, AQ.pending.ll); const b = document.getElementById('aqok'); if (b) b.remove() };
  const answer = (pt, ll) => {
    AQ.tapped = true;
    let ok, msg;
    const target = isCity ? it.ll : it.ll;
    let dist = Math.round(d3.geoDistance(ll, target) * 6371);
    // 国の問題は、国の中心ではなく国境までの最短距離（国境のすぐ外なら「惜しい」）
    if (!isCity) { const f0 = _vfeat.find(f => +f.id === +it.m49); if (f0) { let m = Infinity; const walk = c => { if (typeof c[0] === 'number') { const d = d3.geoDistance(ll, c); if (d < m) m = d } else c.forEach(walk) }; walk(f0.geometry.coordinates); if (m < Infinity) dist = Math.round(m * 6371) } }
    if (isCity) { ok = dist <= thr; msg = `${ok ? '正解！' : dist <= thr * 4 ? '惜しい' : '不正解'}　${esc(it.name)}（${esc(it.country.name)}）まで約${dist.toLocaleString()}km（正解は${thr}km以内）` }
    else { const f = _vfeat.find(f => +f.id === +it.m49); ok = (f && d3.geoContains(f, ll)) || (tinyC && dist <= 40); msg = `${ok ? '正解！' : dist <= 300 ? '惜しい' : '不正解'}　${esc(it.name)}${ok ? '' : `（国境まで約${dist.toLocaleString()}km）`}` }
    if (ok) AQ.score++; AQ.log.push({ name: it.name, ok });
    if (AQ.battle) AQ.battle.onAnswer({ ok, dist: ok ? 0 : dist, thr: thr || 100, ll });
    // 答えを表示: 国は塗る、都市は点。タップした所から線
    if (!isCity) zg.selectAll('path.land').filter(f => +f.id === +it.m49).attr('style', 'fill:#e0603a');
    const P1 = proj(pt && ll), P2 = proj(target);
    over.append('line').attr('x1', pt[0]).attr('y1', pt[1]).attr('x2', P2[0]).attr('y2', P2[1]).attr('stroke', '#ffd34d').attr('stroke-width', 2.5 / zt.k).attr('stroke-dasharray', '6 5');
    over.append('circle').attr('data-r', 6).attr('cx', pt[0]).attr('cy', pt[1]).attr('r', 6 / zt.k).attr('fill', ok ? '#2fa37d' : '#d9534f').attr('stroke', '#fff').attr('stroke-width', 2);
    if (isCity) { const e = proj(it.ll); const rr = Math.abs(proj([it.ll[0], it.ll[1] + thr / 111])[1] - e[1]); over.append('circle').attr('cx', e[0]).attr('cy', e[1]).attr('r', rr).attr('fill', '#ffd34d22').attr('stroke', '#ffd34d').attr('stroke-dasharray', '4 4').attr('vector-effect', 'non-scaling-stroke') }
    if (isCity) over.append('circle').attr('data-r', 8).attr('cx', P2[0]).attr('cy', P2[1]).attr('r', 8 / zt.k).attr('fill', '#ffd34d').attr('stroke', '#222').attr('stroke-width', 2);
    over.append('text').attr('x', P2[0] + 10 / zt.k).attr('y', P2[1] - 10 / zt.k).attr('font-size', 19 / zt.k).attr('class', 'vlbl').attr('fill', '#ffd34d').attr('stroke', '#111').attr('stroke-width', 4).attr('paint-order', 'stroke').text(it.name);
    if (AQ.cur && /^feat/.test(AQ.mode)) { AQ.cur.shown = AQ.cur.hints.length; aqHints() }
    document.getElementById('aqres').innerHTML = `<div class="lres ${ok ? 'ok-t' : 'ng-t'}">${msg}</div>${(it.asked || []).length ? `<div class="aq-full">${it.asked.slice(0, 3).map(a => `<div>・${esc(a)}</div>`).join('')}</div>` : ''}${aqNextBtn()}`;
  };
  AQ.tapped = false; AQ.pending = null;
}
function aqEnd() {
  const miss = AQ.log.filter(x => !x.ok);
  $v.innerHTML = `<div class="hub-h" style="--sc:${SECTION_COLOR.maps}">${ic('vis')}<h1>結果</h1></div>
    <div class="lscore">${AQ.score} / ${AQ.list.length} 問正解</div>
    ${miss.length ? `<h3>間違えたところ</h3><div>${miss.map(m => `<span class="chip" style="cursor:default">${esc(m.name)}</span>`).join('')}</div>` : '<div class="hmbig">' + HANAMARU + '<div><b>全問正解！</b></div></div>'}
    <div class="row" style="margin-top:16px"><button class="btn" onclick="aqStart()">同じ設定でもう一度</button><button class="btn ghost" onclick="atquiz()">設定を変える</button></div>`;
  if (typeof markDone === 'function') markDone('lab');
}
(function () {
  HUBS.maps.items.splice(1, 0, ['atq', '頻出都市クイズ', '地図でタップ／特徴から当てる。日本だけ・日本以外・地域で絞れる']);
  HUB_META.atq = ['type', () => ''];
  VIEW_HUB.atq = 'maps';
  const _r = route;
  route = function () {
    if ((location.hash.slice(1) || '').split('/')[0] === 'atq') { const run = () => withTab('maps', atquiz); if (D._ready) return run(); $v.innerHTML = '<div class="loading"><div class="spin"></div><div>読み込み中…</div></div>'; return D._rest.then(run) }
    _r();
  };
  window.removeEventListener('hashchange', _r); window.addEventListener('hashchange', route);
})();

const aqZoomBtns = () => `<button class="btn big aq-ok" id="aqok" disabled onclick="AQ.confirm()">ここで決定</button><div class="aq-zb"><button onclick="AQ.zoomBy(2)">＋</button><button onclick="AQ.zoomBy(0.5)">－</button><button onclick="AQ.zoomReset()">⟲</button></div>`;
