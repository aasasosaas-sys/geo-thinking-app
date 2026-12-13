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
function aqStart() {
  const P = aqItems(), isCity = /City/.test(AQ.mode);
  let pool = isCity ? P.cities : P.countries;
  if (/^feat/.test(AQ.mode)) pool = pool.filter(x => (x.asked || []).length || (!isCity && (x.cities || []).some(t => (t.asked || []).length)));
  AQ.list = shuffle(pool.slice()).slice(0, AQ.n); AQ.i = 0; AQ.score = 0; AQ.log = [];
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
  const it = AQ.list[AQ.i], isCity = /City/.test(AQ.mode), tap = /^tap/.test(AQ.mode);
  const head = `<div class="sl-top"><button class="back" onclick="event.stopPropagation();atquiz()">← 設定へ</button><div class="aq-prog">${AQ.i + 1} / ${AQ.list.length}・正解 ${AQ.score}</div><span></span></div>`;
  if (tap) {
    $v.innerHTML = `<div class="slide aq">${head}<div class="aq-q"><b>${esc(it.name)}</b> はどこ？ 地図をタップ</div>
      <div class="aq-map"><svg id="aqsvg"></svg></div><div class="aq-res" id="aqres"><span class="sub">${isCity ? '近い場所をタップすれば正解' : '国の中をタップ'}</span></div></div>`;
    aqMap(it, isCity);
  } else {
    // 特徴: 都市はその都市の「聞かれること」、国は国と都市の「聞かれること」を混ぜる
    const raw = isCity ? (it.asked || []) : [...(it.asked || []), ...(it.cities || []).flatMap(t => t.asked || [])];
    const hints = shuffle(raw.map(h => aqMask(h, aqNamesFor(it, isCity))).filter(h => h.replace(/〇〇/g, '').length > 6)).slice(0, 4);
    // 選択肢: 同じ地域から（日本の都市なら日本の都市から）
    const P = aqItems(); const same = (isCity ? P.cities : P.countries).filter(x => x.name !== it.name);
    const near = same.filter(x => x.region.key === it.region.key);
    const opts = shuffle([it, ...shuffle(near.length >= 3 ? near : same).slice(0, 3)]);
    AQ.cur = { it, opts, hints, shown: Math.min(2, hints.length), done: false };
    $v.innerHTML = `<div class="slide aq">${head}<div class="aq-q">この特徴をもつ<b>${isCity ? '都市' : '国'}</b>は？</div>
      <div class="aq-hints" id="aqh"></div><div class="lopts" id="aqo"></div><div class="aq-res" id="aqres"></div></div>`;
    aqFeatDraw();
  }
}
function aqFeatDraw() {
  const C = AQ.cur, isCity = /City/.test(AQ.mode);
  document.getElementById('aqh').innerHTML = C.hints.slice(0, C.shown).map((h, i) => `<div class="aq-h"><span>ヒント${i + 1}</span>${esc(h)}</div>`).join('') +
    (!C.done && C.shown < C.hints.length ? `<button class="btn ghost sm" onclick="AQ.cur.shown++;aqFeatDraw()">ヒントを増やす（残り${C.hints.length - C.shown}）</button>` : '');
  document.getElementById('aqo').innerHTML = C.opts.map((o, i) => `<button class="lopt ${C.done ? (o === C.it ? 'ok' : o === C.pick ? 'ng' : 'dim') : ''}" ${C.done ? 'disabled' : ''} onclick="aqPick(${i})">${esc(o.name)}${isCity && C.done ? `<span class="sub">（${esc(o.country.name)}）</span>` : ''}</button>`).join('');
}
function aqPick(i) {
  const C = AQ.cur; if (C.done) return; C.done = true; C.pick = C.opts[i]; const ok = C.pick === C.it; if (ok) AQ.score++;
  C.shown = C.hints.length; aqFeatDraw(); AQ.log.push({ name: C.it.name, ok });
  const isCity = /City/.test(AQ.mode);
  document.getElementById('aqres').innerHTML = `<div class="lres ${ok ? 'ok-t' : 'ng-t'}">${ok ? '正解！' : '不正解'}　答え：${esc(C.it.name)}${isCity ? `（${esc(C.it.country.name)}）` : ''}</div>
    <div class="aq-full">${(C.it.asked || []).map(a => `<div>・${esc(a)}</div>`).join('')}</div>${aqNextBtn()}`;
}
const aqNextBtn = () => `<div class="row" style="margin-top:10px">${AQ.i < AQ.list.length - 1 ? `<button class="btn" onclick="AQ.i++;aqQ()">次の問題 ▶</button>` : `<button class="btn" onclick="aqEnd()">結果を見る</button>`}</div>`;
// 地図でタップ: 範囲に合わせた平面地図。国は国の中、都市は近ければ正解（距離の基準は地図の広さに比例）
function aqMap(it, isCity) {
  vGeo();
  const svgEl = document.getElementById('aqsvg'), box = svgEl.parentElement.getBoundingClientRect(), W = 960, H = Math.round(960 * Math.max(0.5, Math.min(0.75, box.height / box.width)));
  svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const svg = d3.select(svgEl); svg.selectAll('*').remove();
  const P = aqItems(); const scopeM49 = new Set([...P.countries.map(c => +c.m49), ...P.cities.map(t => +t.country.m49)]);
  const feats = _vfeat.filter(f => scopeM49.has(+f.id));
  const proj = AQ.scope === 'all' || AQ.scope === 'nojp' ? d3.geoNaturalEarth1().rotate([-150, 0]).fitSize([W, H], { type: 'Sphere' }) : d3.geoMercator().fitExtent([[20, 20], [W - 20, H - 20]], { type: 'FeatureCollection', features: feats.length ? feats : _vfeat });
  const path = d3.geoPath(proj);
  svg.append('rect').attr('width', W).attr('height', H).attr('class', 'sphere');
  svg.append('g').selectAll('path').data(_vfeat).join('path').attr('class', 'land').attr('d', path).attr('opacity', f => scopeM49.has(+f.id) ? 1 : 0.45);
  const over = svg.append('g');
  const [x0, y0] = proj.invert([0, H / 2]) || [0, 0], [x1] = proj.invert([W, H / 2]) || [0, 0];
  const spanKm = Math.min(20000, Math.abs(d3.geoDistance([x0, y0], [x1, y0])) * 6371 || 20000);
  const thr = Math.max(40, spanKm * 0.045);
  svgEl.onclick = e => {
    if (AQ.tapped) return; const pt = d3.pointer(e, svgEl), ll = proj.invert(pt); if (!ll) return; AQ.tapped = true;
    let ok, msg;
    const target = isCity ? it.ll : it.ll;
    const dist = Math.round(d3.geoDistance(ll, target) * 6371);
    if (isCity) { ok = dist <= thr; msg = `${ok ? '正解！' : dist <= thr * 3 ? '惜しい' : '不正解'}　${esc(it.name)}（${esc(it.country.name)}）まで約${dist.toLocaleString()}km` }
    else { const f = _vfeat.find(f => +f.id === +it.m49); ok = f && d3.geoContains(f, ll); msg = `${ok ? '正解！' : '不正解'}　${esc(it.name)}${ok ? '' : `（タップした所から約${dist.toLocaleString()}km）`}` }
    if (ok) AQ.score++; AQ.log.push({ name: it.name, ok });
    // 答えを表示: 国は塗る、都市は点。タップした所から線
    if (!isCity) svg.selectAll('path.land').filter(f => +f.id === +it.m49).attr('style', 'fill:#e0603a');
    const P1 = proj(pt && ll), P2 = proj(target);
    over.append('line').attr('x1', pt[0]).attr('y1', pt[1]).attr('x2', P2[0]).attr('y2', P2[1]).attr('stroke', '#ffd34d').attr('stroke-width', 2.5).attr('stroke-dasharray', '6 5');
    over.append('circle').attr('cx', pt[0]).attr('cy', pt[1]).attr('r', 6).attr('fill', ok ? '#2fa37d' : '#d9534f').attr('stroke', '#fff').attr('stroke-width', 2);
    if (isCity) over.append('circle').attr('cx', P2[0]).attr('cy', P2[1]).attr('r', 8).attr('fill', '#ffd34d').attr('stroke', '#222').attr('stroke-width', 2);
    over.append('text').attr('x', P2[0] + 10).attr('y', P2[1] - 10).attr('class', 'vlbl').attr('fill', '#ffd34d').attr('stroke', '#111').attr('stroke-width', 4).attr('paint-order', 'stroke').text(it.name);
    document.getElementById('aqres').innerHTML = `<div class="lres ${ok ? 'ok-t' : 'ng-t'}">${msg}</div>${(it.asked || []).length ? `<div class="aq-full">${it.asked.slice(0, 3).map(a => `<div>・${esc(a)}</div>`).join('')}</div>` : ''}${aqNextBtn()}`;
  };
  AQ.tapped = false;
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
