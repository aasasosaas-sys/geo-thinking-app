// コース（#course, #course/<key>, #course/new, #course/edit/<key>）
// 地形完璧コースなどを、深さ（基礎・標準・完璧）と内容（カード・模式図・図解・導出ラボ・思考の型・品目ガイド）を選んで順番に進める。
// 進み具合は「花丸」（done.js）と連動。コースをつないで自分だけのマイコースも作れる。
const CT = { card: ['card', 'カード', 3], diag: ['diag', '模式図', 2], vis: ['vis', '図解', 3], lab: ['lab', '導出ラボ', 8], tp: ['type', '思考の型', 4], guide: ['stat', '品目ガイド', 4] };
// 目標点ごとに、どの教材をやるかをあらかじめ決めておく
//  教材の目標: 基礎(basic)=6割、標準(std)=7割、発展(adv)=8割、ただし重要度Cのカードは9割以上
//  内容: 6割=カード・模式図・導出ラボ／7割=＋図解・品目ガイド／8割=＋思考の型／9割=全部
const GOALS = [
  [6, '6割', '頻出の仕組みと基本事項だけ。まず全体を1周', ['card', 'diag', 'lab']],
  [7, '7割', '頻出事項＋統計・地図の読み取り', ['card', 'diag', 'lab', 'vis', 'guide']],
  [8, '8割', '事例・例外まで。思考の型で初見問題に強く', ['card', 'diag', 'lab', 'vis', 'guide', 'tp']],
  [9, '9割以上', '重要度Cの細かい知識まで全部', ['card', 'diag', 'lab', 'vis', 'guide', 'tp']],
];
const itGoal = it => it.lv === 'basic' ? 6 : it.lv === 'std' ? 7 : (it.t === 'card' && (D.kn[it.id] || {}).pri === 'C') ? 9 : 8;
const goalTypes = g => Object.fromEntries(Object.keys(CT).map(t => [t, GOALS.find(x => x[0] === g)[3].includes(t)]));
const myCourses = () => store.get('mycourses', []);
const allCourses = () => [...(D.courses || []), ...myCourses()];
const findCourse = key => allCourses().find(c => c.key === key);
const ccfg = key => { const c = store.get('ccfg', {})[key] || {}; const goal = c.goal || ({ basic: 6, std: 7, adv: 9 })[c.lv] || 7; return { goal, types: c.types || goalTypes(goal) } };
const setCcfg = (key, v) => { const a = store.get('ccfg', {}); a[key] = { ...ccfg(key), ...v }; store.set('ccfg', a) };
// マイコースは、つないだコースの単元を順に並べる（同じ教材は1回だけ）
function courseUnits(c) {
  if (!c.parts) return c.units;
  const seen = new Set(), out = [];
  c.parts.forEach(k => { const p = (D.courses || []).find(x => x.key === k); if (!p) return;
    p.units.forEach(u => { const items = u.items.filter(it => { const id = it.t + ':' + it.id; if (seen.has(id)) return false; seen.add(id); return true }); if (items.length) out.push({ ...u, title: `${p.title.replace(/コース$/, '')}｜${u.title}` }) }) });
  return out;
}
// カードのスライドに自動で入る図（そのカードの模式図1枚・図解1本）は、コースの項目としては出さない（同じ図が2回続かないように）
function courseFlat(c, cf) {
  const C = typeof cfg === 'function' ? cfg().slide : {};
  const units = courseUnits(c).map(u => ({ ...u, items: u.items.filter(it => itGoal(it) <= cf.goal && cf.types[it.t] !== false) }));
  const dup = new Set();
  units.forEach(u => u.items.forEach(it => { if (it.t !== 'card') return;
    if (C.diag !== false) { const d = dgFor(it.id)[0]; if (d) dup.add('diag:' + d.id) }
    if (C.vis !== false) { const v = visFor(it.id)[0]; if (v) dup.add('vis:' + v.id) } }));
  return units.map(u => ({ ...u, items: u.items.filter(it => !dup.has(it.t + ':' + it.id)) })).filter(u => u.items.length);
}
const itDone = it => isDone(it.t === 'tp' ? 'tp' : it.t, it.id);
const itHash = it => ({ card: 'card/', diag: 'diag/', vis: 'vis/', lab: 'lab/', tp: 'tps/', guide: 'guide/' })[it.t] + encodeURIComponent(it.id);
function itTitle(it) {
  if (it.t === 'card') return (D.kn[it.id] || {}).name || it.id;
  if (it.t === 'diag') return ((D.diagrams || []).find(x => x.id === it.id) || {}).title || it.id;
  if (it.t === 'vis') return ((D.visual || []).find(x => x.id === it.id) || {}).title || '図解';
  if (it.t === 'tp') return (D.tp[it.id] || {}).name || it.id;
  if (it.t === 'lab') return ((typeof LAB_LIST !== 'undefined' && LAB_LIST.find(x => x.key === it.id)) || {}).t || it.id;
  return it.id;
}
const fmtMin = m => m >= 60 ? `約${Math.floor(m / 60)}時間${m % 60 ? m % 60 + '分' : ''}` : `約${m}分`;
function courseStats(c, cf) {
  const its = courseFlat(c, cf).flatMap(u => u.items);
  const left = its.filter(it => !itDone(it));
  return { n: its.length, done: its.length - left.length, min: Math.round(left.reduce((s, it) => s + itemMin(it.t), 0)), next: left[0], note: paceNote(left) };
}

// ---- 学習ペースの記録（残り時間を自分の速さから計算する）----
// 教材を開いてから「やった」になるまでの時間を種類ごとに記録（画面を閉じていた時間は除く。10秒未満・40分超は外す）。
// 平均は最近を重く見る（指数移動平均）。2回以上たまった種類は自分のペース、それ以外は目安の時間を使う。
const KIND_OF = { card: 'card', diag: 'diag', vis: 'vis', lab: 'lab', tps: 'tp', guide: 'guide' };
let _cur = null;
function trackStart() {
  const [v, id] = location.hash.slice(1).split('/'); const t = KIND_OF[v];
  _cur = t && id ? { t, id: decodeURIComponent(id), at: Date.now(), paused: 0, hid: null } : null;
}
window.addEventListener('hashchange', trackStart); setTimeout(trackStart, 0);
document.addEventListener('visibilitychange', () => { if (!_cur) return; if (document.hidden) _cur.hid = Date.now(); else if (_cur.hid) { _cur.paused += Date.now() - _cur.hid; _cur.hid = null } });
const _setDone0 = setDone;
setDone = function (k, id, v = true) {
  const was = isDone(k, id); _setDone0(k, id, v);
  if (v && !was && _cur && _cur.t === k && _cur.id === id) {
    const ms = Date.now() - _cur.at - _cur.paused;
    if (ms >= 10000 && ms <= 40 * 60000) { const pc = store.get('pace', {}); const o = pc[k] || { ema: ms, n: 0 }; o.ema = o.n ? o.ema * 0.7 + ms * 0.3 : ms; o.n++; pc[k] = o; store.set('pace', pc) }
    _cur = null;
  }
};
const paceOf = t => { const o = store.get('pace', {})[t]; return o && o.n >= 2 ? o.ema / 60000 : null };
const itemMin = t => paceOf(t) ?? CT[t][2];
const paceNote = its => its.some(it => paceOf(it.t) != null) ? 'あなたのペースで' : '目安';

// ---- 一覧 ----
function course(arg, arg2) {
  if (arg === 'new') return courseEdit(null);
  if (arg === 'edit') return courseEdit(arg2);
  const c = arg && findCourse(arg);
  if (c) return courseDetail(c);
  const card = c => { const st = courseStats(c, ccfg(c.key)); return `<div class="ctile${st.n && st.done === st.n ? ' dn-done' : ''}" onclick="go('course/${c.key}')">
    <div class="ct-ring">${ring(st.n ? st.done / st.n : 0, 58, 'var(--acc2)')}<span>${st.n ? Math.round(st.done / st.n * 100) : 0}%</span></div>
    <div class="ct-b"><div class="ct-t">${esc(c.title)}</div><div class="ct-d">${esc(c.desc || '')}</div><div class="ct-m">目標${GOALS.find(g => g[0] === ccfg(c.key).goal)[1]}・${st.done}/${st.n}・残り${fmtMin(st.min)}（${st.note}）</div></div>
    ${st.n && st.done === st.n ? `<span class="hm">${HANAMARU}</span>` : ''}</div>` };
  const my = myCourses();
  $v.innerHTML = `<div class="hub-h" style="--sc:${SECTION_COLOR.learn}">${ic('learn')}<h1>コースで学ぶ</h1></div>
    <p class="sub">何をやればいいか迷ったら、コースを選んで上から順に。深さ（基礎・標準・完璧）と内容はコースごとに選べます。</p>
    <div class="sec-h"><h2>マイコース</h2><a class="more" onclick="go('course/new')">＋ 新しく作る</a></div>
    ${my.length ? `<div class="clist">${my.map(card).join('')}</div>` : `<p class="sub">コースをいくつかつないで、自分だけのコースを作れます（例：地形完璧＋気候完璧＋災害）。</p>`}
    <div class="sec-h"><h2>コース</h2></div><div class="clist">${(D.courses || []).map(card).join('')}</div>`;
}
// ---- コースの中身 ----
function courseDetail(c) {
  const cf = ccfg(c.key), units = courseFlat(c, cf), st = courseStats(c, cf);
  const cnt = g => courseFlat(c, { goal: g, types: goalTypes(g) }).reduce((s, u) => s + u.items.length, 0);
  const mins = g => Math.round(courseFlat(c, { goal: g, types: goalTypes(g) }).flatMap(u => u.items).reduce((s, it) => s + itemMin(it.t), 0));
  const tCnt = t => courseUnits(c).flatMap(u => u.items).filter(it => itGoal(it) <= cf.goal && it.t === t).length;
  $v.innerHTML = `<button class="back" onclick="go('course')">← コース一覧</button>
    <div class="chead"><div class="ct-ring big">${ring(st.n ? st.done / st.n : 0, 86, 'var(--acc2)')}<span>${st.n ? Math.round(st.done / st.n * 100) : 0}%</span></div>
      <div><h1 style="margin:0">${esc(c.title)}</h1><div class="sub">${esc(c.desc || '')}</div><div class="ct-m">${st.done} / ${st.n} 完了・残り${fmtMin(st.min)}（${st.note}）</div>${paceLine()}</div></div>
    <div class="csets">
      <div class="sw-t">目標は何割？（選ぶと、やる教材が自動で決まります）</div>
      <div class="lvsel g4">${GOALS.map(([g, t, d]) => `<button class="lvb ${cf.goal === g ? 'on' : ''}" onclick="setCcfg('${c.key}',{goal:${g},types:goalTypes(${g})});courseDetail(findCourse('${c.key}'))"><b>${t}</b><span>${d}</span><i>${cnt(g)}項目・${fmtMin(mins(g))}</i></button>`).join('')}</div>
      <div class="sw-t">内容（目標に合わせて自動で選ばれています。変えることもできます）</div>
      <div class="segtabs tsel">${Object.entries(CT).map(([t, [icn, name]]) => `<button class="${cf.types[t] !== false ? 'on' : ''}" onclick="setCcfg('${c.key}',{types:{...ccfg('${c.key}').types,${t}:${cf.types[t] === false}}});courseDetail(findCourse('${c.key}'))">${ic(icn)}${name} ${tCnt(t)}</button>`).join('')}</div>
    </div>
    <div class="row" style="margin:16px 0">${st.next ? `<button class="btn big" onclick="courseGo('${c.key}', ${JSON.stringify(st.next).replace(/"/g, '&quot;')})">${ic('play')}${st.done ? '続きから' : 'はじめる'}</button>` : `<div class="hmbig">${HANAMARU}<div><b>このコースは完了！</b><div class="sub">深さを上げると、さらに続けられます</div></div></div>`}
      ${c.parts ? `<button class="btn ghost" onclick="go('course/edit/${c.key}')">マイコースを編集</button>` : ''}</div>
    <div class="units">${units.map((u, ui) => { const d = u.items.filter(itDone).length; return `<details class="unit" ${d < u.items.length && ui === units.findIndex(x => x.items.some(it => !itDone(it))) ? 'open' : ''}>
      <summary><span class="u-no">${ui + 1}</span><span class="u-t">${esc(u.title)}</span><span class="u-p">${d}/${u.items.length}</span>${d === u.items.length ? `<span class="u-hm">${HANAMARU}</span>` : ''}</summary>
      ${u.goal ? `<div class="u-g">${esc(u.goal)}</div>` : ''}
      ${u.items.map(it => `<div class="uitem ${itDone(it) ? 'is-done' : ''}" onclick="courseGo('${c.key}', ${JSON.stringify(it).replace(/"/g, '&quot;')})"><span class="ui-ic">${ic(CT[it.t][0])}</span><span class="ui-k">${CT[it.t][1]}</span><span class="ui-t">${esc(itTitle(it))}</span>${itDone(it) ? `<span class="ui-hm">${HANAMARU}</span>` : ''}</div>`).join('')}
    </details>` }).join('')}</div>`;
}
// コースの教材を開く（コース中であることを覚えておき、画面上に「次へ」を出す）
function courseGo(key, it) { sessionStorage.setItem('geo:course', key); go(itHash(it)) }
function courseNextItem(key, curHash) {
  const c = findCourse(key); if (!c) return null;
  const its = courseFlat(c, ccfg(key)).flatMap(u => u.items); const i = its.findIndex(it => itHash(it) === curHash);
  return its.slice(i + 1).find(it => !itDone(it)) || its.find(it => !itDone(it) && itHash(it) !== curHash) || null;
}
function courseBar() {
  let bar = document.getElementById('cbar');
  const key = sessionStorage.getItem('geo:course'), c = key && findCourse(key);
  const h = location.hash.slice(1);
  const first = h.split('/')[0];
  if (!c || ['', 'course', 'home', 'search', 'learn', 'practice', 'maps', 'review', 'settings', 'stats', 'cards', 'types'].includes(first) || !h.includes('/')) { if (bar) bar.remove(); return }
  const st = courseStats(c, ccfg(key));
  if (!bar) { bar = document.createElement('div'); bar.id = 'cbar'; document.body.appendChild(bar) }
  bar.innerHTML = `<span class="cb-t" onclick="go('course/${key}')">${ic('learn')}<span class="cb-n">${esc(c.title.replace(/コース$/, ''))}</span> ${st.done}/${st.n}</span><button onclick="cbNext()">コースの次へ ▶</button><button class="cb-x" onclick="sessionStorage.removeItem('geo:course');courseBar()">×</button>`;
}
// コース中に教材の最後でもう一度「次へ」したら、そのままコースの次の教材へ
function courseAtEnd() { if (!sessionStorage.getItem('geo:course')) return false; cbNext(); return true }
function cbNext() { const key = sessionStorage.getItem('geo:course'); const nx = courseNextItem(key, location.hash.slice(1)); if (nx) go(itHash(nx)); else go('course/' + key) }
window.addEventListener('hashchange', () => setTimeout(courseBar, 50));
// スライドの途中ではバーを出さない（最後のスライドに来たら「次へ」を出す）
new MutationObserver(() => {
  const dots = $v.querySelector('.sl-dots'); const atEnd = !dots || !!dots.querySelector('i:last-child.on');
  document.body.classList.toggle('atend', atEnd);
}).observe($v, { childList: true, subtree: true });
// ---- マイコースを作る・編集する ----
function courseEdit(key) {
  const cur = key ? myCourses().find(c => c.key === key) : null;
  const sel = cur ? [...cur.parts] : [];
  const draw = () => {
    $v.innerHTML = `<button class="back" onclick="go('course')">← コース一覧</button><h1>${cur ? 'マイコースを編集' : 'マイコースを作る'}</h1>
      <label class="fl">コースの名前<input id="mcname" value="${esc(cur ? cur.title : '')}" placeholder="例：自然地理まとめコース"></label>
      <div class="sw-t">つなげる順番</div>
      <div class="mcsel">${sel.length ? sel.map((k, i) => `<div class="mcrow"><span class="u-no">${i + 1}</span><span>${esc((D.courses.find(c => c.key === k) || {}).title || k)}</span>
        <button class="btn ghost sm" onclick="mcMove(${i},-1)" ${i ? '' : 'disabled'}>↑</button><button class="btn ghost sm" onclick="mcMove(${i},1)" ${i < sel.length - 1 ? '' : 'disabled'}>↓</button><button class="btn ghost sm" onclick="mcDel(${i})">外す</button></div>`).join('') : '<p class="sub">下からコースを選んでください</p>'}</div>
      <div class="sw-t">コースを足す</div>
      <div class="clist small">${D.courses.filter(c => !sel.includes(c.key)).map(c => `<div class="ctile sm" onclick="mcAdd('${c.key}')"><div class="ct-b"><div class="ct-t">＋ ${esc(c.title)}</div><div class="ct-d">${esc(c.desc)}</div></div></div>`).join('')}</div>
      <div class="row" style="margin-top:16px"><button class="btn big" onclick="mcSave()" ${sel.length ? '' : 'disabled'}>保存する</button>${cur ? `<button class="btn ghost danger" onclick="mcRemove()">このマイコースを消す</button>` : ''}</div>`;
  };
  window.mcAdd = k => { sel.push(k); draw() }; window.mcDel = i => { sel.splice(i, 1); draw() };
  window.mcMove = (i, d) => { const t = sel[i]; sel[i] = sel[i + d]; sel[i + d] = t; draw() };
  window.mcSave = () => {
    const name = document.getElementById('mcname').value.trim() || sel.map(k => D.courses.find(c => c.key === k).title.replace(/コース$/, '')).join('＋');
    const list = myCourses(); const k = cur ? cur.key : 'my' + Date.now().toString(36);
    const obj = { key: k, title: name, desc: sel.map(k => D.courses.find(c => c.key === k).title.replace(/コース$/, '')).join(' → '), parts: [...sel] };
    const i = list.findIndex(c => c.key === k); if (i >= 0) list[i] = obj; else list.push(obj);
    store.set('mycourses', list); go('course/' + k);
  };
  window.mcRemove = () => { const b = document.querySelector('.danger'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'もう一度押すと消します'; return } store.set('mycourses', myCourses().filter(c => c.key !== key)); go('course') };
  draw();
}
// ---- 入口: 学ぶタブの先頭・ホーム・ルート ----
(function () {
  HUBS.learn.items.unshift(['course', 'コースで学ぶ', '地形完璧コースなど。深さを選んで上から順に']);
  HUB_META.course = ['learn', () => `${(D.courses || []).length}コース`];
  VIEW_HUB.course = 'learn';
  const _r = route;
  route = function () {
    const p = location.hash.slice(1).split('/');
    if (p[0] === 'course') { const run = () => withTab('learn', () => course(p[1] && decodeURIComponent(p[1]), p[2] && decodeURIComponent(p[2])));
      if (D._ready) return run(); $v.innerHTML = '<div class="loading"><div class="spin"></div><div>読み込み中…</div></div>'; return D._rest.then(run) }
    _r();
  };
  window.removeEventListener('hashchange', _r); window.addEventListener('hashchange', route);
  // ホームに「続きのコース」を出す
  const _home = home;
  home = function () {
    _home();
    const key = store.get('lastcourse', null) || (myCourses()[0] || {}).key;
    const c = key && findCourse(key);
    const box = document.createElement('div');
    const st = c ? courseStats(c, ccfg(c.key)) : null;
    const hero = $v.querySelector('.hero');
    if (c && st.next && hero) {
      // コース中は、ホーム上部の大きな枠に「コースで次にやる教材」を出す
      const it = st.next, call = `courseGo('${c.key}', ${JSON.stringify(it).replace(/"/g, '&quot;')})`;
      const L = it.t === 'diag' ? (D.diagrams || []).find(x => x.id === it.id) : null;
      const k = it.t === 'card' ? D.kn[it.id] : null;
      const img = k && IMG(k.id) ? `<img src="img/${k.id}.jpg" alt=""><span class="hero-cr">${credit(IMG(k.id))}</span>`
        : (L || (k && dgFor(k.id)[0])) ? dgThumb(L || dgFor(k.id)[0]) : `<div class="hero-ic">${ic(CT[it.t][0])}</div>`;
      const sub = k ? (k.summary || '') : L ? (L.q || '') : it.t === 'tp' ? ((D.tp[it.id] || {}).def_ || '') : it.t === 'lab' ? (((typeof LAB_LIST !== 'undefined' && LAB_LIST.find(x => x.key === it.id)) || {}).q || '') : '';
      // 枠のどこを押しても開く（属性ではなく関数で登録する。属性だと引用符のせいで動かなかった）
      hero.removeAttribute('onclick'); hero.onclick = () => courseGo(c.key, it);
      hero.innerHTML = `<div class="hero-img">${img}</div><div class="hero-b">
        <div class="eyebrow">${esc(c.title)}・${CT[it.t][1]}</div>
        <div class="hero-t">${esc(itTitle(it))}</div><div class="hero-s">${esc(sub)}</div>
        <div class="hero-prog"><div class="f-bar"><i style="width:${Math.max(2, st.done / st.n * 100)}%"></i></div><span>${st.done}/${st.n}</span></div>
        <div class="hero-time">${ic('review')}<span>この教材 約${Math.max(1, Math.round(itemMin(it.t)))}分</span><span>コース残り ${fmtMin(st.min)}</span><span class="sub">（${st.note}）</span></div>
        <div class="row" style="gap:10px"><button class="btn big" onclick="event.stopPropagation();${call}">${ic('play')}続きから</button><a class="more" onclick="event.stopPropagation();go('course')">ほかのコース ${ic('chev')}</a></div></div>`;
      return;
    }
    if (c) box.innerHTML = `<div class="sec-h"><h2>コース</h2><a class="more" onclick="go('course')">ほかのコース ${ic('chev')}</a></div>
      <div class="ctile" onclick="go('course/${c.key}')"><div class="ct-ring">${ring(1, 58, 'var(--acc2)')}<span>100%</span></div><div class="ct-b"><div class="ct-t">${esc(c.title)}</div><div class="ct-m">完了！ 目標を上げるか、ほかのコースへ</div></div><button class="btn">コースを見る</button></div>`;
    else box.innerHTML = `<div class="sec-h"><h2>コース</h2></div><div class="ctile" onclick="go('course')"><div class="ct-b"><div class="ct-t">何をやればいいか迷ったら、コースを選ぼう</div><div class="ct-d">地形完璧・気候完璧・農業・工業・地誌など。目標点も選べる</div></div><button class="btn">コースを選ぶ</button></div>`;
    const menu = $v.querySelector('.tiles4'); if (menu) menu.parentNode.insertBefore(box, menu.previousElementSibling); else $v.appendChild(box);
  };
  // 開いたコースを「最後のコース」として覚える
  const _cd = courseDetail; courseDetail = c => { store.set('lastcourse', c.key); _cd(c) };
})();

// 自分のペースの表示（種類ごとの平均時間）
function paceLine() {
  const pc = store.get('pace', {}); const ks = Object.keys(CT).filter(t => pc[t] && pc[t].n >= 2);
  if (!ks.length) return '<div class="sub" style="font-size:12px">教材を進めると、あなたのペースから残り時間を計算します</div>';
  return `<div class="sub" style="font-size:12px">あなたのペース：${ks.map(t => `${CT[t][1]} 約${Math.max(1, Math.round(pc[t].ema / 60000))}分`).join('・')}</div>`;
}
