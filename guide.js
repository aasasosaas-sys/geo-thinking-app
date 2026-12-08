// 品目ガイド（#guide, #guide/<品目>）: 過去問での出題数から重要度を出し、「どの国のどの地域を見るか」と「引っかけ」をまとめる。
// データ: data/guide.json（AI作成→AI検証。上位国は crops.json の実データにもとづく。数値は台本に書かない）
const GCAT = ['作物', '畜産', '資源', '工業製品', '水産・林産'];
const GCOL = { 作物: '#2fa37d', 畜産: '#b8860b', 資源: '#64748b', 工業製品: '#3b82d6', '水産・林産': '#0ea5a4' };
function guide(name) {
  const G = D.guide || [];
  const it = G.find(x => x.item === name);
  if (!it) {
    const f = guide.f || 'all';
    const list = G.filter(x => f === 'all' || x.cat === f || x.imp === f);
    $v.innerHTML = `<div class="hub-h" style="--sc:${SECTION_COLOR.maps}">${ic('stat')}<h1>品目ガイド</h1></div>
      <p class="sub">過去問に何問出たかから重要度を出し、どの国のどの地域を見ればよいか・引っかからないための注意をまとめました。</p>
      <div class="segtabs">${[['all', 'すべて'], ['A', '重要度A'], ...GCAT.map(c => [c, c])].map(([k, t]) => `<button class="${f === k ? 'on' : ''}" onclick="guide.f='${k}';guide()">${t}</button>`).join('')}</div>
      <div class="glist">${list.map(x => `<div class="gtile${dnCls('guide', x.item)}" style="--gc:${GCOL[x.cat] || '#888'}" onclick="go('guide/${encodeURIComponent(x.item)}')">${dnBadge('guide', x.item)}
        <div class="gt-h"><span class="gimp imp-${x.imp}">${x.imp}</span><span class="gt-t">${esc(x.item)}</span><span class="gt-n">過去問 ${x.n}問</span></div>
        <div class="gt-c">${(x.countries || []).slice(0, 4).map(c => esc(c.c)).join('・')}</div>
        <div class="gt-cat">${esc(x.cat || '')}</div></div>`).join('')}</div>`;
    return;
  }
  const hasMap = (it.data || []).length || (it.countries || []).some(c => c.m49);
  $v.innerHTML = `<button class="back" onclick="history.back()">← 戻る</button>
    <div class="gh"><span class="gimp imp-${it.imp}">重要度 ${it.imp}</span><span class="tag">${esc(it.cat || '')}</span><span class="sub">過去問 ${it.n}問に登場</span></div>
    <h1 class="gtitle">${esc(it.item)}</h1>
    <div class="gask"><div class="gl">過去問での問われ方</div>${emph(it.asked || '', '')}</div>
    ${hasMap ? `<div class="gmapw">${(it.data || []).length > 1 ? `<div class="segtabs" id="gds">${it.data.map((d, i) => `<button class="${i ? '' : 'on'}" data-d="${esc(d)}">${esc(d)}</button>`).join('')}</div>` : ''}<div class="vmap"><svg viewBox="0 0 960 500" class="map" id="gsvg"></svg></div></div>` : ''}
    <h2>見るべき国と地域</h2>
    <div class="gcs">${(it.countries || []).map((c, i) => `<div class="gc"><div class="gc-h"><span class="gc-no">${i + 1}</span><b>${esc(c.c)}</b>${c.role ? `<span class="gc-role">${esc(c.role)}</span>` : ''}</div>
      ${(c.regions || []).map(r => `<div class="gr"><div class="gr-n">${ic('vis')}${esc(r.name)}</div><div class="gr-w">${emph(r.why || '', '')}</div></div>`).join('')}
      ${c.point ? `<div class="gc-p">${emph(c.point, '')}</div>` : ''}</div>`).join('')}</div>
    ${(it.traps || []).length ? `<h2>引っかからないために</h2><div class="gtraps">${it.traps.map(t => `<div class="gtrap"><div class="gt-x">✕ ${esc(t.trap)}</div><div class="gt-o">○ ${emph(t.fix, '')}</div></div>`).join('')}</div>` : ''}
    ${(it.qs || []).length ? `<h2>この品目が出た過去問</h2><div>${it.qs.slice(0, 20).map(q => `<span class="chip" onclick="go('drill/${q}')">${esc(qLabel(q))}</span>`).join('')}</div>` : ''}
    ${(it.kn || []).length ? `<h2>関係する知識カード</h2><div>${it.kn.map(chipKN).join('')}</div>` : ''}
    <div class="dnend" id="gdone">${guideDoneBtn(it.item)}</div>`;
  if (hasMap) {
    const draw = d => {
      const hl = (it.countries || []).filter(c => c.m49).map(c => +c.m49);
      const m = { view: { rot: 0 } };
      if (d) m.choro = { item: d, top: 10 };
      m.pts = (it.countries || []).filter(c => c.m49).map(c => { vGeo(); const ll = _vll[+c.m49]; return ll ? { ll, t: c.c } : null }).filter(Boolean);
      if (!d) m.hl = [{ c: hl, tone: 'a' }];
      vDrawMap(document.getElementById('gsvg'), m);
    };
    draw((it.data || [])[0]);
    document.querySelectorAll('#gds button').forEach(b => b.onclick = () => { document.querySelectorAll('#gds button').forEach(x => x.classList.toggle('on', x === b)); draw(b.dataset.d) });
  }
}
// 入口: 地図タブの先頭と、ルート
(function () {
  HUBS.maps.items.unshift(['guide', '品目ガイド', '過去問によく出る作物・資源・工業製品の「国と地域」と引っかけ']);
  HUB_META.guide = ['stat', () => `${(D.guide || []).length}品目`];
  VIEW_HUB.guide = 'maps';
  const _r = route;
  route = function () {
    const v = (location.hash.slice(1) || 'home').split('/')[0];
    if (v === 'guide') { if (!D._ready) { $v.innerHTML = '<div class="loading"><div class="spin"></div><div>読み込み中…</div></div>'; D._rest.then(() => withTab('maps', () => guide(decodeURIComponent(location.hash.split('/')[1] || '')))); return } return withTab('maps', () => guide(decodeURIComponent(location.hash.split('/')[1] || ''))) }
    _r();
  };
  window.removeEventListener('hashchange', _r); window.addEventListener('hashchange', route);
})();

// 最後まで見たら花丸。押して外すこともできる
function guideDoneBtn(name) { return isDone('guide', name) ? `<div class="hmbig">${HANAMARU}<div><b>やった！</b><div class="sub">一覧に花丸がつきます</div></div><button class="btn ghost" onclick="setDone('guide','${esc(name)}',false);document.getElementById('gdone').innerHTML=guideDoneBtn('${esc(name)}')">花丸を外す</button></div>` : `<button class="btn big" onclick="setDone('guide','${esc(name)}');document.getElementById('gdone').innerHTML=guideDoneBtn('${esc(name)}')">${HANAMARU}やった！（花丸をつける）</button>` }
