// 使いやすさの改善: 下タブ(今日/学ぶ/練習/地図/記録)、今日の学習、連続記録、○×の間隔反復。app.js / derive.js / slides.js の後に読む。
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d, n) => { const t = new Date(d); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10) };
function markDone(task) {
  const t = today(); const log = store.get('daylog', {}); log[t] = log[t] || {}; log[t][task] = (log[t][task] || 0) + 1; store.set('daylog', log);
}
function streak() {
  const log = store.get('daylog', {}); let n = 0, d = today();
  if (!log[d]) d = addDays(d, -1);  // 今日まだでも昨日まで続いていれば継続中
  while (log[d]) { n++; d = addDays(d, -1) }
  return n;
}
// ---- ○× の間隔反復（箱: 0→1日,1→3日,2→7日,3→14日,4→30日）----
const BOX = [1, 3, 7, 14, 30];
function srsUpdate(id, ok) {
  const s = store.get('srs', {}); const c = s[id] || { box: 0 };
  c.box = ok ? Math.min(c.box + 1, BOX.length - 1) : 0; c.due = addDays(today(), ok ? BOX[c.box] : 1); s[id] = c; store.set('srs', s);
}
// 知識カードの自己評価 → 復習日（○×とは別の記録 knsrs）
function knRate(id, ok) {
  const s = store.get('knsrs', {}); const c = s[id] || { box: 0 };
  c.box = ok ? Math.min((s[id] ? c.box + 1 : 1), BOX.length - 1) : 0; c.due = addDays(today(), ok ? BOX[c.box] : 1); s[id] = c; store.set('knsrs', s);
  const r = document.getElementById('rate'); if (r) r.innerHTML = `<span class="sub">${ok ? '◎' : '△'} 記録しました。次の復習: ${c.due}</span>`;
}
const knDue = () => { const s = store.get('knsrs', {}), t = today(); return Object.keys(s).filter(id => s[id].due <= t && D.kn[id]) };
const _oxAns = oxAns;
oxAns = function (a) { const it = oxState.list[oxState.i]; const was = oxState.answered; _oxAns(a); if (!was) { srsUpdate(it.id, a === it.answer); if (oxState.i === oxState.list.length - 1) markDone('ox') } };
const _oxStart = oxStart;
oxStart = function (preset) {
  if (preset === 'due') {
    const s = store.get('srs', {}); const t = today(); const C = typeof cfg === 'function' ? cfg() : { oxN: 10, oxScope: 'all' };
    const items = oxItems().filter(i => C.oxScope === 'all' || i.g === C.oxScope);
    const due = items.filter(i => s[i.id] && s[i.id].due <= t);
    const fresh = shuffle(items.filter(i => !s[i.id] && i.pri === 'A'));
    oxState = { list: [...shuffle(due), ...fresh].slice(0, C.oxN), i: 0, ok: 0 };
    if (!document.getElementById('oxbox')) { ox(); }
    return oxShow();
  }
  _oxStart();
};
const _checkDrill = checkDrill; checkDrill = function () { _checkDrill(); markDone('drill') };
const _slNextHook = () => markDone('card');

// ---- 下タブ ----
const HUBS = {
  home: { name: '今日', icon: '☀' },
  learn: { name: '学ぶ', icon: '📘', items: [['cards', '知識カード', '原因→過程→結果をスライドで'], ['types', '思考の型', '手がかり→手順→過去問での使い方をスライドで']] },
  practice: { name: '練習', icon: '✎', items: [['ox', '○×一問一答', '×なら違うところと正解'], ['drill', '並べ替え練習', '思考の型を使う順に並べる'], ['lab', '導出ラボ', 'プレート・海流・気候を仕組みから']] },
  maps: { name: '地図', icon: '🗺', items: [['diag', '図で考える', '地形・気候・モデルを模式図で描き足しながら'], ['vis', '図解で考える', '地図と統計表に矢印を引いて考える'], ['map', '地図で見る統計', '作物・家畜の主産地'], ['flows', 'モノ・人の流れ', '矢印で貿易・移動を見る'], ['plates', 'プレート', '境界の3種類']] },
  stats: { name: '記録', icon: '📈' },
};
const VIEW_HUB = { home: 'home', learn: 'learn', cards: 'learn', card: 'learn', types: 'learn', tps: 'learn', type: 'learn', practice: 'practice', ox: 'practice', drill: 'practice', lab: 'practice', maps: 'maps', map: 'maps', flows: 'maps', vis: 'maps', diag: 'maps', plates: 'maps', stats: 'stats' };
(function setupNav() {
  const nav = document.getElementById('tabs');
  nav.innerHTML = Object.entries(HUBS).map(([k, h]) => `<button data-v="${k}"><span class="ic">${h.icon}</span>${h.name}</button>`).join('');
  document.body.classList.add('bottomnav');
})();
function hub(k) {
  const h = HUBS[k];
  $v.innerHTML = `<h1>${h.name}</h1><div class="grid big">${h.items.map(([v, n, d]) => `<div class="card click tile" onclick="go('${v}')"><div class="tt">${n}</div><div class="sub">${d}</div></div>`).join('')}</div>`;
}
function learn() { hub('learn') } function practice() { hub('practice') } function maps() { hub('maps') }
// 「今日の学習」
home = function () {
  const t = today(); const log = (store.get('daylog', {})[t]) || {};
  const s = store.get('srs', {}); const due = Object.values(s).filter(c => c.due <= t).length;
  const seen = store.get('seen', {});
  const nextCardK = D.knowledge.filter(k => k.pri === 'A' && !seen[k.id]).sort((a, b) => b.freq - a.freq)[0] || D.knowledge[0];
  const tasks = [
    knDue().length ? ['card', '知識カードの復習', `あやふや・復習日のカード ${knDue().length}枚`, `go('card/${knDue()[0]}')`]
      : ['card', '知識カードを読む', `重要度Aの未読 ${D.knowledge.filter(k => k.pri === 'A' && !seen[k.id]).length}枚`, `go('card/${nextCardK.id}')`],
    ['ox', '○× 10問', due ? `復習 ${due}問がたまっています` : '新しい問題から', `go('ox');setTimeout(()=>oxStart('due'),50)`],
    ['drill', '並べ替え 1問', '思考の型を使う順に', `startDrill({mode:'new'})`],
    ['lab', '導出クイズ 1問', '気候・海流・プレート', `go('lab/'+['climate','current','plate'][new Date().getDate()%3])`],
  ];
  const weak = weakTypes().slice(0, 3);
  $v.innerHTML = `<div class="streak"><div><div class="sn">${streak()}</div><div class="sub">日連続</div></div>
    <div class="sub">今日 ${tasks.filter(x => log[x[0]]).length} / ${tasks.length}　どれか1つで連続記録が続きます</div></div>
  <h1>今日の学習</h1>
  <div class="tasks">${tasks.map(([k, n, d, fn], i) => `<div class="task ${log[k] ? 'done' : ''}" onclick="${fn}"><div class="num">${log[k] ? '✓' : i + 1}</div><div><div class="tt">${n}</div><div class="sub">${d}</div></div><div class="go">›</div></div>`).join('')}</div>
  ${weak.length ? `<h2>苦手な思考の型</h2><div>${weak.map(w => chipTP(w[0])).join('')}</div>` : ''}
  <p class="sub" style="margin-top:24px">知識 ${D.knowledge.length}・思考の型 ${D.patterns.length}・○× ${oxItems().length}問（共通テスト・センター 842問の分析から作成）</p>
  ${matchMedia('(display-mode: standalone)').matches ? '' : '<p class="sub">📱 iPad/iPhone: Safariの共有ボタン →「ホーム画面に追加」でアプリのように使えます（一度開けばオフラインでも可）。</p>'}`;
};
function stats() {
  const seen = store.get('seen', {}), s = store.get('srs', {}), dr = store.get('drill', {}), log = store.get('daylog', {});
  const byG = {}; D.knowledge.forEach(k => { byG[k.g] = byG[k.g] || [0, 0]; byG[k.g][1]++; if (seen[k.id]) byG[k.g][0]++ });
  const oxs = Object.values(s); const mastered = oxs.filter(c => c.box >= 2).length;
  const days = Array.from({ length: 28 }, (_, i) => addDays(today(), i - 27));
  $v.innerHTML = `<h1>記録</h1><div class="grid">
    <div class="card"><div class="sub">連続</div><div class="stat">${streak()}日</div></div>
    <div class="card"><div class="sub">読んだカード</div><div class="stat">${Object.keys(seen).length}</div></div>
    <div class="card"><div class="sub">○× 定着（3回以上連続正解相当）</div><div class="stat">${mastered} / ${oxs.length}</div></div>
    <div class="card"><div class="sub">並べ替え 完答</div><div class="stat">${Object.values(dr).filter(r => r.perfect).length} / ${Object.keys(dr).length}</div></div></div>
  <h2>過去4週間</h2><div class="cal">${days.map(d => `<i class="${log[d] ? 'on' : ''}" title="${d}"></i>`).join('')}</div>
  <h2>分野別 カード既読</h2>${Object.entries(byG).map(([g, [a, b]]) => `<div class="row" style="margin:4px 0"><span style="width:12em">${esc(g)}</span><div style="flex:1;background:var(--line);border-radius:5px"><div class="bar" style="width:${Math.max(1, a / b * 100)}%"></div></div><span class="sub">${a}/${b}</span></div>`).join('')}
  <h2>苦手な思考の型</h2><div>${weakTypes().slice(0, 10).map(w => chipTP(w[0]) + `<span class="sub">×${w[1]} </span>`).join('') || '<span class="sub">まだありません</span>'}</div>`;
}
// router hook: map sub-views to hubs for tab highlighting, and add new views
const _route = route;
route = function () {
  const v = (location.hash.slice(1) || 'home').split('/')[0];
  if (v === 'learn') return withTab('learn', learn);
  if (v === 'practice') return withTab('practice', practice);
  if (v === 'maps') return withTab('maps', maps);
  if (v === 'stats') return withTab('stats', stats);
  if (v === 'flows') return withTab('maps', () => (typeof flows === 'function' ? flows(location.hash.split('/')[1]) : (document.getElementById('view').innerHTML = '<p>準備中</p>')));
  if (v === 'diag') return withTab('maps', () => diag(decodeURIComponent(location.hash.split('/')[1] || '')));
  if (v === 'vis') return withTab('maps', () => vis(decodeURIComponent(location.hash.split('/')[1] || '')));
  if (v === 'home') return withTab('home', home);
  _route();
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === VIEW_HUB[v]));
};
function withTab(t, fn) { document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === t)); hideTip(); window.scrollTo(0, 0); fn() }
window.removeEventListener('hashchange', _route); window.addEventListener('hashchange', route);
// card reading counts as daily activity
const _cardSlides = cardSlides; cardSlides = function (k) { markDone('card'); _cardSlides(k) };
