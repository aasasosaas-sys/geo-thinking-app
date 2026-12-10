// 設定画面（#settings）・見直すタブ（#review）・不安マーク・図の拡大表示。auth.js の後に読む。
// 設定は store 'cfg'（ログインしていれば他の端末にも同期される）
const CFG_DEF = {
  theme: 'auto', fs: 'm', anim: true, emph: true,
  slide: { photo: true, diag: true, vis: true, causes: true, process: true, results: true, examples: true, limits: true, ox: true },
  tts: { rate: 1.1, auto: 'course', think: 3500, stopQ: true, btn: true },
  oxPerCard: 3, oxN: 10, oxScope: 'all', nextPri: 'A', reviewInt: 'std', searchWait: 500, zoomDiag: true, autoSync: true,
};
const cfg = () => { const c = store.get('cfg', {}); return { ...CFG_DEF, ...c, slide: { ...CFG_DEF.slide, ...(c.slide || {}) }, tts: { ...CFG_DEF.tts, ...(c.tts || {}) } } };
const setCfg = (path, v) => { const c = cfg(); const ks = path.split('.'); let o = c; ks.slice(0, -1).forEach(k => o = o[k]); o[ks[ks.length - 1]] = v; store.set('cfg', c); applyCfg() };
// ---- 見た目に反映 ----
function applyCfg() {
  const c = cfg(), h = document.documentElement;
  h.classList.toggle('t-dark', c.theme === 'dark'); h.classList.toggle('t-light', c.theme === 'light');
  ['s', 'm', 'l', 'xl'].forEach(f => h.classList.toggle('fs-' + f, c.fs === f));
  h.classList.toggle('noanim', !c.anim); h.classList.toggle('noemph', !c.emph);
  const mc = document.querySelector('meta[name=theme-color]'); if (mc) mc.content = c.theme === 'light' ? '#2f7d62' : c.theme === 'dark' ? '#111317' : '#2f7d62';
}
applyCfg();
// 復習間隔（短め: 1,2,4,7,14日）
(function () { const c = cfg(); if (c.reviewInt === 'short') { BOX.splice(0, BOX.length, 1, 2, 4, 7, 14) } })();
// ---- 不安マーク ----
const flags = () => store.get('flag', {});
function toggleFlag(id, el) {
  const f = flags(); if (f[id]) delete f[id]; else f[id] = Date.now(); store.set('flag', f);
  if (el) { el.classList.toggle('on', !!f[id]); el.innerHTML = flagLabel(id) }
}
const flagLabel = id => `${ic('flag')}<span>${flags()[id] ? '不安' : '不安？'}</span>`;
const flagBtn = id => `<button class="flagb ${flags()[id] ? 'on' : ''}" onclick="event.stopPropagation();toggleFlag('${id}',this)" title="不安なカードとして見直すタブに入れる">${flagLabel(id)}</button>`;
// ---- 見直すタブ ----
function review() {
  const f = flags(), ks = store.get('knsrs', {}), hist = store.get('ox', {});
  const flagged = Object.keys(f).filter(id => D.kn[id]).sort((a, b) => f[b] - f[a]);
  const shaky = Object.keys(ks).filter(id => D.kn[id] && ks[id].box === 0 && !f[id]);
  const due = knDue().filter(id => !f[id] && !shaky.includes(id));
  const wrongOx = Object.keys(hist).filter(id => hist[id].last === false);
  const weak = weakTypes().slice(0, 8);
  const row = id => { const k = D.kn[id]; return `<div class="sr" onclick="startReview('${id}')">${thumbHTML(id)}<div><div class="sr-t">${esc(k.name)}</div><div class="sr-s">${esc((k.summary || '').slice(0, 70))}</div></div></div>` };
  const sec = (title, ids, note) => ids.length ? `<div class="sec-h"><h2>${title} <span class="cnt">${ids.length}</span></h2><a class="more" onclick="startReview('${ids[0]}', '${title}')">順に見直す ${ic('chev')}</a></div><p class="sub">${note}</p>${ids.slice(0, 8).map(row).join('')}${ids.length > 8 ? `<p class="sub">ほか${ids.length - 8}枚</p>` : ''}` : '';
  store.set('rq', [...flagged, ...shaky, ...due]);
  $v.innerHTML = `<div class="hub-h" style="--sc:${SECTION_COLOR.stats}">${ic('review')}<h1>見直す</h1></div>
    <div class="tiles4">
      <div class="mtile" style="--sc:#e8743b"><div class="mt-ic">${ic('flag')}</div><div class="mt-t">${flagged.length}枚</div><div class="mt-s">不安マーク</div></div>
      <div class="mtile" style="--sc:#d99a1e"><div class="mt-ic">${ic('card')}</div><div class="mt-t">${shaky.length + due.length}枚</div><div class="mt-s">あやふや・復習日</div></div>
      <div class="mtile" style="--sc:#d9534f" onclick="${wrongOx.length ? 'redoOx()' : ''}"><div class="mt-ic">${ic('ox')}</div><div class="mt-t">${wrongOx.length}問</div><div class="mt-s">間違えた○×${wrongOx.length ? '・解き直す' : ''}</div></div>
      <div class="mtile" style="--sc:#8b5cf6" onclick="go('stats')"><div class="mt-ic">${ic('stats')}</div><div class="mt-t">記録</div><div class="mt-s">連続日数・分野別</div></div>
    </div>
    ${!flagged.length && !shaky.length && !due.length && !wrongOx.length ? `<div class="acard" style="margin-top:18px"><b>まだ見直すものがありません</b><p class="sub">カードのスライドで右上の「不安？」を押すと、ここに集まります。カードの最後で「△ あやふや」を選んだもの、○×で間違えた問題も自動で入ります。</p></div>` : ''}
    ${sec('不安マーク', flagged, '自分で「不安」を付けたカード')}
    ${sec('あやふや', shaky, 'カードの最後で「△ あやふや」を選んだもの')}
    ${sec('復習日が来たカード', due, '覚えたカードも、間をあけてもう一度')}
    ${wrongOx.length ? `<div class="sec-h"><h2>間違えた○× <span class="cnt">${wrongOx.length}</span></h2><a class="more" onclick="redoOx()">解き直す ${ic('chev')}</a></div>` : ''}
    ${weak.length ? `<div class="sec-h"><h2>苦手な思考の型</h2></div><div>${weak.map(w => `<span class="chip" onclick="go('tps/${w[0]}')">${esc((D.tp[w[0]] || {}).name || w[0])} ×${w[1]}</span>`).join('')}</div>` : ''}`;
}
// 見直しの順番（不安 → あやふや → 復習日）でカードをたどる
function startReview(id) { sessionStorage.setItem('geo:reviewing', '1'); go('card/' + id) }
function nextReview(cur) {
  const q = store.get('rq', []); const i = q.indexOf(cur); const nx = q[i + 1];
  if (nx) go('card/' + nx); else { sessionStorage.removeItem('geo:reviewing'); go('review') }
}
function redoOx() {
  const hist = store.get('ox', {}); const ids = new Set(Object.keys(hist).filter(id => hist[id].last === false));
  go('ox'); setTimeout(() => { oxState = { list: shuffle(oxItems().filter(i => ids.has(i.id))).slice(0, 30), i: 0, ok: 0 }; oxShow() }, 80);
}
// ---- 設定画面 ----
function settings() {
  const c = cfg(), s = auth.s;
  const seg = (path, cur, opts) => `<div class="segtabs">${opts.map(([v, t]) => `<button class="${String(cur) === String(v) ? 'on' : ''}" onclick="setCfg('${path}', ${typeof v === 'string' ? `'${v}'` : v});settings()">${t}</button>`).join('')}</div>`;
  const sw = (path, cur, label, note) => `<label class="swrow"><div><div class="sw-t">${label}</div>${note ? `<div class="sub">${note}</div>` : ''}</div><input type="checkbox" class="sw" ${cur ? 'checked' : ''} onchange="setCfg('${path}', this.checked)"></label>`;
  const last = JSON.parse(localStorage.getItem('geo:auth:last') || '0');
  const groups = [...new Set(D.knowledge.map(k => k.g))];
  $v.innerHTML = `<div class="hub-h" style="--sc:#64748b">${ic('gear')}<h1>設定</h1></div>
  <div class="sets">
  <section><h2>アカウント</h2>
    ${s ? `<div class="setrow"><div><div class="sw-t">ログイン中: <b>${esc(s.id)}</b></div><div class="sub">学習記録と設定は自動で保存されます${last ? `（最後に保存 ${new Date(last).toLocaleString('ja-JP')}）` : ''}</div></div></div>
      <div class="row"><button class="btn" onclick="syncNow(true).then(settings)">今すぐ同期</button><button class="btn ghost" onclick="logout()">ログアウト</button></div>
      ${sw('autoSync', c.autoSync, '自動で同期する', 'オフにすると「今すぐ同期」を押したときだけ保存')}`
    : `<p class="sub">ログインすると、学習記録と設定がほかの端末でも使えます（IDとパスワードだけ。メールは不要）。</p>
      <label class="fl">ID（半角英数字と _ - で3〜20文字）<input id="aid" autocomplete="username" autocapitalize="off" spellcheck="false"></label>
      <label class="fl">パスワード（6文字以上）<input id="apw" type="password" autocomplete="current-password"></label>
      <div id="amsg" class="sub" style="min-height:1.6em"></div>
      <div class="row"><button class="btn" onclick="doLogin(false)">ログイン</button><button class="btn ghost" onclick="doLogin(true)">新しく登録</button></div>
      <p class="sub">※ パスワードを忘れると戻せません。</p>`}
  </section>
  <section><h2>表示</h2>
    <div class="sw-t">テーマ</div>${seg('theme', c.theme, [['auto', '端末に合わせる'], ['light', 'ライト'], ['dark', 'ダーク']])}
    <div class="sw-t">文字の大きさ</div>${seg('fs', c.fs, [['s', '小'], ['m', '標準'], ['l', '大'], ['xl', '特大']])}
    ${sw('anim', c.anim, 'アニメーション', '矢印や図が描かれる動き')}
    ${sw('emph', c.emph, '大事な語句に色をつける', '黄色の下線・結論の色')}
    ${sw('zoomDiag', c.zoomDiag, 'スマホで図をタップすると拡大', '小さい画面で模式図・地図を大きく見る')}
  </section>
  <section><h2>知識カードのスライドに入れるもの</h2>
    ${sw('slide.photo', c.slide.photo, '写真・イメージ画像')}
    ${sw('slide.diag', c.slide.diag, '模式図（図で考える）')}
    ${sw('slide.vis', c.slide.vis, '図解（地図・統計表）')}
    ${sw('slide.causes', c.slide.causes, 'なぜ？（要因）')}
    ${sw('slide.process', c.slide.process, 'どう進む？（過程）')}
    ${sw('slide.results', c.slide.results, 'その結果')}
    ${sw('slide.examples', c.slide.examples, '具体例')}
    ${sw('slide.limits', c.slide.limits, '条件・例外')}
    ${sw('slide.ox', c.slide.ox, 'このカードの○×問題', 'カードに関係する○×があれば、最後に解く')}
    <div class="sw-t">○×の問題数（1枚あたり）</div>${seg('oxPerCard', c.oxPerCard, [[1, '1問'], [3, '3問'], [5, '5問'], [99, '全部']])}
  </section>
  <section><h2>学習</h2>
    <div class="sw-t">ホームの「次の1枚」に出す重要度</div>${seg('nextPri', c.nextPri, [['A', 'Aだけ'], ['AB', 'AとB'], ['all', 'すべて']])}
    <div class="sw-t">今日のメニューの○×の問題数</div>${seg('oxN', c.oxN, [[5, '5問'], [10, '10問'], [20, '20問'], [30, '30問']])}
    <div class="sw-t">○×の分野</div>${seg('oxScope', c.oxScope, [['all', 'すべて'], ...groups.map(g => [g, g])])}
    <div class="sw-t">復習の間隔</div>${seg('reviewInt', c.reviewInt, [['std', '標準（1・3・7・14・30日）'], ['short', '短め（1・2・4・7・14日）']])}
    <p class="sub">復習の間隔は、次に開いたときから反映されます。</p>
  </section>
  <section><h2>読み上げ（スライドの右上のスピーカー）</h2>
    <div class="sw-t">速さ</div>${seg('tts.rate', (c.tts || {}).rate || 1.1, [[0.8, 'ゆっくり'], [1.1, '標準'], [1.4, '速い'], [1.7, 'とても速い']])}
    ${sw('tts.btn', (c.tts || {}).btn !== false, 'スピーカーボタンを表示する', 'スライドの右上に「読み上げ」ボタンを出す')}
    <div class="sw-t">読み終わったら自動で次へ</div>${seg('tts.auto', ({ true: 'always', false: 'never' })[(c.tts || {}).auto] || (c.tts || {}).auto || 'course', [['course', 'コースのときだけ'], ['always', 'いつも'], ['never', 'しない']])}
    ${sw('tts.stopQ', (c.tts || {}).stopQ !== false, '○×・クイズでは止まって答えを待つ', 'オフにすると、考える時間のあと答えを読み上げて進む')}
    <div class="sw-t">○×・クイズで考える時間（止まらない設定のとき）</div>${seg('tts.think', (c.tts || {}).think || 3500, [[2000, '2秒'], [3500, '3.5秒'], [6000, '6秒'], [10000, '10秒']])}
    <div class="row"><button class="btn ghost" onclick="ttsSpeak('これは読み上げのテストです。地理の思考の型。')">声を試す</button></div>
  </section>
  <section><h2>検索</h2>
    <div class="sw-t">入力してから検索するまでの時間</div>${seg('searchWait', c.searchWait, [[300, '0.3秒'], [500, '0.5秒'], [1000, '1秒']])}
  </section>
  <section><h2>データ</h2>
    <div class="row"><button class="btn ghost" onclick="exportData()">学習記録を書き出す</button><label class="btn ghost" style="cursor:pointer">読み込む<input type="file" accept="application/json" style="display:none" onchange="importData(this)"></label></div>
    <p class="sub">書き出したファイルは、ほかの端末で「読み込む」と記録を引き継げます。</p>
    <div class="row" style="margin-top:10px"><button class="btn ghost danger" onclick="resetData()">学習記録をすべて消す</button></div>
  </section>
  </div>`;
}
function exportData() {
  const blob = new Blob([JSON.stringify(localData(), null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `geo-record-${today()}.json`; a.click();
}
function importData(inp) {
  const f = inp.files[0]; if (!f) return; const r = new FileReader();
  r.onload = () => { try { const d = JSON.parse(r.result); const cur = localData(); const m = mergeVal(cur, d); for (const k in m) if (k.startsWith('geo:') && !SYNC_SKIP.has(k)) localStorage.setItem(k, JSON.stringify(m[k])); alertBox('読み込みました'); applyCfg(); settings() } catch { alertBox('読み込めませんでした（ファイルの形式が違います）') } };
  r.readAsText(f);
}
function resetData() {
  const b = document.querySelector('.danger');
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'もう一度押すと、この端末の記録をすべて消します（元に戻せません）'; return }
  Object.keys(localStorage).filter(k => k.startsWith('geo:') && k !== 'geo:auth').forEach(k => localStorage.removeItem(k));
  alertBox('消しました'); applyCfg(); settings();
}
function alertBox(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2200) }
// ---- 図の拡大表示（スマホ） ----
document.addEventListener('click', e => {
  if (!cfg().zoomDiag || innerWidth > 820) return;
  const box = e.target.closest('.dg, .vmap'); if (!box || !box.querySelector('svg')) return;
  e.stopPropagation(); e.preventDefault();
  const ov = document.createElement('div'); ov.className = 'zoomov';
  ov.innerHTML = `<div class="zbar"><span>ピンチ・スクロールで動かせます</span><button class="btn">閉じる</button></div><div class="zbox"></div>`;
  const sv = box.querySelector('svg').cloneNode(true); sv.removeAttribute('style'); ov.querySelector('.zbox').appendChild(sv);
  ov.querySelector('button').onclick = () => ov.remove(); document.body.appendChild(ov);
}, true);
// ---- ナビ: 「記録」を「見直す」に、設定は歯車から ----
(function () {
  Object.assign(ICON, {
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    review: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 8v4l3 2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  });
  HUBS.review = { name: '見直す' }; SECTION_COLOR.review = '#e8743b';
  VIEW_HUB.review = 'review'; VIEW_HUB.settings = 'settings'; VIEW_HUB.stats = 'review'; VIEW_HUB.account = 'settings';
  const nav = document.getElementById('tabs');
  const order = ['home', 'search', 'learn', 'practice', 'maps', 'review'];
  nav.innerHTML = `<div class="side-brand">${ic('vis')}<span>地理 <b>思考の型</b></span></div>` +
    order.map(k => `<button data-v="${k}" style="--sc:${SECTION_COLOR[k]}">${ic(k)}<span>${HUBS[k].name}</span></button>`).join('') +
    `<button id="setb" data-v="settings" style="--sc:#64748b">${ic('gear')}<span>設定</span></button>`;
  const _r = route;
  route = function () {
    const v = (location.hash.slice(1) || 'home').split('/')[0];
    if (v === 'settings' || v === 'account') return withTab('settings', settings);
    if (v === 'review') return withTab('review', review);
    _r();
  };
  window.removeEventListener('hashchange', _r); window.addEventListener('hashchange', route);
  // 同期の自動保存をオフにできるように
  const _ss = syncNow; syncNow = (pull) => (pull || cfg().autoSync) ? _ss(pull) : Promise.resolve();
  // 検索の待ち時間
  window.SEARCH_WAIT = () => cfg().searchWait;
  // 記録画面の戻り先
})();
