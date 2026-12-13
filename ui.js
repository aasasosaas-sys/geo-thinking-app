// UI刷新（2026-12-08）：学習・ゲーム・定番アプリ30サイトの分析をもとに作り直した。
// - 主役のボタンは1つ（Wordle・Seterra・Duolingo）：ホームの最上段に「次の1枚」を画像つきで置く
// - 進み具合を常に見せる（Seterra の 0/46・Studyplus のグラフ）：今日の達成リング・連続日数・分野ごとの既読バー
// - 画像で選ばせる（NYT Games・Kahoot・PhET）：タイルに写真・模式図のサムネイル
// - 学習中は画面いっぱい（Windy・monkeytype・Seterra）：スライド表示中はナビを隠す
// - iPad 横向き・PC は左サイドバー（Apple HIG・Linear・Notion）、縦向き・スマホは下タブ。絵文字ではなく線のアイコン
// today.js の後に読む。
const ICON = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>',
  learn: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"/>',
  practice: '<path d="m4 20 1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="m14.5 6.5 3 3"/>',
  maps: '<path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  stats: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  flame: '<path d="M12 22c4 0 7-2.7 7-7 0-4.5-3.5-6.5-4.5-10-1.8 2-2.2 3.6-2.2 5.2C10.8 8.6 9.6 7.6 9.5 5 6.6 7.4 5 10.6 5 14.5 5 18.9 8 22 12 22z"/>',
  play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 10h10M7 14h6"/>',
  ox: '<circle cx="8" cy="12" r="4.2"/><path d="m14 8 7 8M21 8l-7 8"/>',
  order: '<path d="M8 6h12M8 12h12M8 18h12"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" stroke-width="3"/>',
  lab: '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>',
  diag: '<path d="M3 18c3-6 5-9 9-9s6 3 9 9"/><path d="M3 21h18"/><path d="M12 9V4m0 0-2 2m2-2 2 2"/>',
  vis: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
  stat: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 16v-4M12 16V8M17 16v-6"/>',
  flow: '<path d="M4 17c4-8 12-8 16 0"/><path d="m17 13 3 4-4.5 1"/>',
  plate: '<path d="M2 14c3-1 5 1 8-1s5-4 12-2"/><path d="M2 19c4 0 6-3 10-3s6 2 10 1"/><path d="M8 4l2 5M15 3l-1 6"/>',
  type: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  chev: '<path d="m9 5 7 7-7 7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5"/>',
};
const ic = (k, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICON[k] || ''}</svg>`;
const SECTION_COLOR = { learn: '#2fa37d', practice: '#e8743b', maps: '#3b82d6', stats: '#8b5cf6', home: '#2fa37d', search: '#0ea5a4' };
// ナビの並び（検索タブを2番目に）
const NAV_ORDER = ['home', 'search', 'learn', 'practice', 'maps', 'stats'];
HUBS.search = { name: '検索' }; VIEW_HUB.search = 'search';
// 模式図をサムネイルにする（img のデータURIにすると SVG 内の id がぶつからない）
const dgThumb = L => `<img class="dthumb" alt="" loading="lazy" decoding="async" src="data/dg/${L.id}.svg">`;
const ring = (p, size = 54, col = 'var(--acc)') => { const r = size / 2 - 5, c = 2 * Math.PI * r; return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="6"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, p))}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>` };

// ---- ナビ（下タブ / サイドバー）----
(function setupNav2() {
  const nav = document.getElementById('tabs');
  nav.innerHTML = `<div class="side-brand">${ic('vis')}<span>地理 <b>思考の型</b></span></div>` +
    NAV_ORDER.map(k => [k, HUBS[k]]).map(([k, h]) => `<button data-v="${k}" style="--sc:${SECTION_COLOR[k]}">${ic(k)}<span>${h.name}</span></button>`).join('');
  // スライド（学習中）は画面いっぱい：ナビを隠す
  const mo = new MutationObserver(() => document.body.classList.toggle('focus', !!$v.querySelector('.slide')));
  mo.observe($v, { childList: true, subtree: false });
})();

// ---- ホーム ----
home = function () {
  const t = today(); const log = (store.get('daylog', {})[t]) || {};
  const s = store.get('srs', {}); const due = Object.values(s).filter(c => c.due <= t).length;
  const seen = store.get('seen', {});
  const np = typeof cfg === 'function' ? cfg().nextPri : 'A', priOk = k => np === 'all' || (np === 'AB' ? k.pri !== 'C' : k.pri === 'A');
  const unreadA = D.knowledge.filter(k => priOk(k) && !seen[k.id]).sort((a, b) => (a.pri || 'C').localeCompare(b.pri || 'C') || b.freq - a.freq);
  const kd = knDue();
  const next = kd.length ? D.kn[kd[0]] : (unreadA[0] || D.knowledge[0]);
  const nextImg = IMG(next.id) ? `<img src="img/${next.id}.jpg" alt=""><span class="hero-cr">${credit(IMG(next.id))}</span>` : (dgFor(next.id)[0] ? dgThumb(dgFor(next.id)[0]) : '');
  const tasks = [
    ['card', 'card', kd.length ? 'カードの復習' : '知識カード', kd.length ? `復習 ${kd.length}枚` : `未読 ${unreadA.length}枚`, `go('card/${next.id}')`, 'learn'],
    ['ox', 'ox', `○× ${typeof cfg === 'function' ? cfg().oxN : 10}問`, due ? `復習 ${due}問` : '新しい問題', `go('ox');setTimeout(()=>oxStart('due'),50)`, 'practice'],
    ['drill', 'order', '並べ替え', '思考の型を順に', `startDrill({mode:'new'})`, 'practice'],
    ['lab', 'lab', '導出クイズ', '気候・海流・プレート', `go('lab/'+['climate','current','plate'][new Date().getDate()%3])`, 'practice'],
  ];
  const doneN = tasks.filter(x => log[x[0]]).length;
  // 図で考える：日替わりで8枚
  const DG = D.diagrams || []; const off = (new Date().getDate() * 37) % Math.max(1, DG.length);
  const dgs = [...DG.slice(off), ...DG.slice(0, off)].slice(0, 10);
  // 分野
  const groups = [...new Set(D.knowledge.map(k => k.g))].map(g => {
    const ks = D.knowledge.filter(k => k.g === g); const rd = ks.filter(k => seen[k.id]).length;
    const pic = ks.filter(k => k.pri === 'A' && IMG(k.id) && IMG(k.id).kind === 'photo').sort((a, b) => b.freq - a.freq)[0];
    return { g, n: ks.length, rd, pic };
  });
  const dstr = new Date().toLocaleDateString('ja-JP', { month: 'long', day: 'numeric', weekday: 'short' });
  $v.innerHTML = `
  <div class="hello"><div><div class="hi-date">${dstr}</div><div class="hi-t">今日も1枚から</div></div>
    <div class="hello-r"><div class="pill streakp">${ic('flame')}<b>${streak()}</b><span>日連続</span></div>
    <div class="goal">${ring(doneN / tasks.length)}<div class="goal-n"><b>${doneN}</b>/${tasks.length}</div></div><button class="gearb" onclick="go('settings')" title="設定">${ic('gear')}</button></div></div>
  <div class="hero" onclick="go('card/${next.id}')">
    <div class="hero-img">${nextImg}</div>
    <div class="hero-b"><div class="eyebrow">${kd.length ? '復習の時間です' : '次の1枚'}・${esc(next.g)}</div>
      <div class="hero-t">${esc(next.name)}</div><div class="hero-s">${esc(next.summary || '')}</div>
      <button class="btn big" onclick="event.stopPropagation();go('card/${next.id}')">${ic('play')}はじめる</button></div></div>
  <div class="sec-h"><h2>今日のメニュー</h2><span class="sub">どれか1つで連続記録が続きます</span></div>
  <div class="tiles4">${tasks.map(([k, icn, n, d, fn, sec]) => `<div class="mtile ${log[k] ? 'done' : ''}" style="--sc:${SECTION_COLOR[sec]}" onclick="${fn}">
    <div class="mt-ic">${ic(log[k] ? 'check' : icn)}</div><div class="mt-t">${n}</div><div class="mt-s">${d}</div></div>`).join('')}</div>
  ${dgs.length ? `<div class="sec-h"><h2>図で考える</h2><a class="more" onclick="go('diag')">すべて ${DG.length}枚 ${ic('chev')}</a></div>
  <div class="carousel">${dgs.map(L => `<div class="dcard" onclick="go('diag/${L.id}')">${dgThumb(L)}<div class="dc-t">${esc(L.title)}</div></div>`).join('')}</div>` : ''}
  <div class="sec-h"><h2>分野から選ぶ</h2></div>
  <div class="fields">${groups.map(x => `<div class="field" onclick="cardFilter.g='${x.g}';cardFilter.q='';go('cards')">
    <div class="f-img">${x.pic ? `<img src="img/t/${x.pic.id}.jpg" alt="" loading="lazy">` : ''}</div>
    <div class="f-b"><div class="f-t">${esc(x.g)}</div><div class="f-bar"><i style="width:${Math.max(2, x.rd / x.n * 100)}%"></i></div><div class="f-n">${x.rd} / ${x.n} 枚</div></div></div>`).join('')}</div>
  ${weakTypes().length ? `<div class="sec-h"><h2>苦手な思考の型</h2></div><div>${weakTypes().slice(0, 4).map(w => chipTP(w[0])).join('')}</div>` : ''}
  <p class="foot">知識 ${D.knowledge.length}・思考の型 ${D.patterns.length}・模式図 ${DG.length}（共通テスト・センター 842問の分析から作成）</p>
  ${matchMedia('(display-mode: standalone)').matches ? '' : '<p class="foot">iPad/iPhone：Safariの共有ボタン →「ホーム画面に追加」でアプリとして使えます。</p>'}`;
};

// ---- 各タブの入口（学ぶ・練習・地図）----
const HUB_META = {
  cards: ['card', () => `${D.knowledge.length}枚`], types: ['type', () => `${D.patterns.length}個`],
  ox: ['ox', () => `${oxItems().length}問`], drill: ['order', () => `${D.drills.length}問`], lab: ['lab', () => '3種類'],
  diag: ['diag', () => `${(D.diagrams || []).length}枚`], vis: ['vis', () => `${(D.visual || []).length}本`], map: ['stat', () => `${D.crops ? D.crops.items.length : ''}品目`],
  flows: ['flow', () => ''], plates: ['plate', () => ''],
};
hub = function (k) {
  const h = HUBS[k], col = SECTION_COLOR[k];
  const prev = v => v === 'diag' && (D.diagrams || []).length ? dgThumb(D.diagrams[(new Date().getDate() * 7) % D.diagrams.length]) : '';
  $v.innerHTML = `<div class="hub-h" style="--sc:${col}">${ic(k)}<h1>${h.name}</h1></div>
  <div class="hubgrid">${h.items.map(([v, n, d], i) => `<div class="htile ${i === 0 ? 'wide' : ''}" style="--sc:${col}" onclick="go('${v}')">
    ${i === 0 && prev(v) ? `<div class="ht-prev">${prev(v)}</div>` : ''}
    <div class="ht-b"><div class="ht-ic">${ic((HUB_META[v] || ['card'])[0])}</div><div class="ht-t">${n}</div><div class="ht-s">${d}</div>
    <div class="ht-n">${(HUB_META[v] || [0, () => ''])[1]()}</div></div></div>`).join('')}</div>`;
};

// ---- 読み込み中の表示と、重いデータを待つルーター ----
const LIGHT_VIEWS = new Set(['home', 'types', 'diag', 'cards', 'search']);
const _routeUI = route;
route = function () {
  const v = (location.hash.slice(1) || 'home').split('/')[0];
  const sv = () => v === 'search' ? withTab('search', () => search(decodeURIComponent(location.hash.split('/').slice(1).join('/')))) : v === 'tps' ? withTab('learn', () => tpSlides(decodeURIComponent(location.hash.split('/')[1] || ''))) : _routeUI();
  if (D._ready || LIGHT_VIEWS.has(v)) return sv();
  $v.innerHTML = '<div class="loading"><div class="spin"></div><div>読み込み中…</div></div>';
  D._rest.then(() => { if ((location.hash.slice(1) || 'home').split('/')[0] === v) sv() });
};
window.removeEventListener('hashchange', _routeUI); window.addEventListener('hashchange', route);
// ---- プルダウン → タブ（選択肢が少ないものは全部タブにする。元の select は隠して値を同期するので既存の処理はそのまま動く）----
function selToTabs(sel) {
  if (sel.dataset.tabs || sel.options.length > 12 || sel.querySelector('optgroup')) return;
  sel.dataset.tabs = 1;
  const bar = document.createElement('div'); bar.className = 'segtabs';
  [...sel.options].forEach(o => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = o.textContent; if (o.selected) b.className = 'on';
    b.onclick = e => {
      e.stopPropagation(); sel.value = o.value;
      sel.dispatchEvent(new Event('change', { bubbles: true })); sel.dispatchEvent(new Event('input', { bubbles: true }));
      [...bar.children].forEach(x => x.classList.toggle('on', x === b)); b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    bar.appendChild(b);
  });
  sel.style.display = 'none'; sel.after(bar);
}
new MutationObserver(() => $v.querySelectorAll('select:not([data-tabs])').forEach(selToTabs)).observe($v, { childList: true, subtree: true });

// ---- 検索（知識カード・思考の型・模式図・図解・○×・過去問をまとめて探す）----
const J = x => Array.isArray(x) ? x.join(' ') : String(x || '');
const normQ = t => String(t || '').toLowerCase().replace(/[\s　]+/g, '').normalize('NFKC');
const hiQ = (t, ws) => { let h = esc(t); ws.forEach(w => { if (w) h = h.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), m => `<mark class="em">${m}</mark>`) }); return h };
// ローマ字・カタカナ → ひらがな（検索用）
const toHira = t => String(t || '').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
// 長音「ー」を直前の母音に置きかえる（エルニーニョ ↔ erunii）
const VOW = {}; ['あかさたなはまやらわがざだばぱぁゃ', 'いきしちにひみりぎじぢびぴぃ', 'うくすつぬふむゆるぐずづぶぷぅゅゔ', 'えけせてねへめれげぜでべぺぇ', 'おこそとのほもよろをごぞどぼぽぉょ'].forEach((g, i) => [...g].forEach(c => VOW[c] = 'あいうえお'[i]));
const longV = h => h.replace(/(.)ー/g, (m, c) => c + (VOW[c] || ''));
const R2K = (() => {
  const t = {}, v = ['a', 'i', 'u', 'e', 'o'];
  const rows = { '': 'あいうえお', k: 'かきくけこ', s: 'さしすせそ', t: 'たちつてと', n: 'なにぬねの', h: 'はひふへほ', m: 'まみむめも', y: 'やいゆえよ', r: 'らりるれろ', w: 'わゐうゑを', g: 'がぎぐげご', z: 'ざじずぜぞ', d: 'だぢづでど', b: 'ばびぶべぼ', p: 'ぱぴぷぺぽ', f: 'ふぁふぃふふぇふぉ', l: 'ぁぃぅぇぉ', x: 'ぁぃぅぇぉ', j: 'じゃじじゅじぇじょ', v: 'ゔぁゔぃゔゔぇゔぉ' };
  Object.entries(rows).forEach(([c, ks]) => { const a = [...ks]; if (a.length === 5) v.forEach((x, i) => t[c + x] = a[i]) });
  // 2文字かなの行
  [['f', ['ふぁ', 'ふぃ', 'ふ', 'ふぇ', 'ふぉ']], ['j', ['じゃ', 'じ', 'じゅ', 'じぇ', 'じょ']], ['v', ['ゔぁ', 'ゔぃ', 'ゔ', 'ゔぇ', 'ゔぉ']]].forEach(([c, a]) => v.forEach((x, i) => t[c + x] = a[i]));
  Object.assign(t, { shi: 'し', chi: 'ち', tsu: 'つ', fu: 'ふ', ji: 'じ', si: 'し', ti: 'ち', tu: 'つ', hu: 'ふ', zi: 'じ', di: 'ぢ', du: 'づ', wo: 'を', nn: 'ん', "n'": 'ん', '-': 'ー', xtu: 'っ', ltu: 'っ', xya: 'ゃ', xyu: 'ゅ', xyo: 'ょ', lya: 'ゃ', lyu: 'ゅ', lyo: 'ょ' });
  const yo = { k: 'き', s: 'し', t: 'ち', n: 'に', h: 'ひ', m: 'み', r: 'り', g: 'ぎ', z: 'じ', d: 'ぢ', b: 'び', p: 'ぴ', c: 'ち', j: 'じ' };
  Object.entries(yo).forEach(([c, k]) => [['a', 'ゃ'], ['u', 'ゅ'], ['o', 'ょ'], ['e', 'ぇ']].forEach(([x, s]) => t[c + 'y' + x] = k + s));
  [['sh', 'し'], ['ch', 'ち'], ['j', 'じ']].forEach(([c, k]) => [['a', 'ゃ'], ['u', 'ゅ'], ['o', 'ょ'], ['e', 'ぇ']].forEach(([x, s]) => t[c + x] = k + s));
  t.ja = 'じゃ'; t.ju = 'じゅ'; t.jo = 'じょ'; t.je = 'じぇ'; t.ji = 'じ';
  return t;
})();
function romaToHira(s) {
  s = String(s || '').toLowerCase(); let o = '', i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/[a-z'\-]/.test(c)) {
      if (c === s[i + 1] && /[bcdfghjklmpqrstvwxyz]/.test(c) && c !== 'n') { o += 'っ'; i++; continue }
      if (c === 'n' && (i + 1 >= s.length || !/[aiueoy']/.test(s[i + 1])) && s[i + 1] !== 'n') { o += 'ん'; i++; continue }
      let hit = false;
      for (let L = 4; L >= 1; L--) { const k = s.substr(i, L); if (R2K[k]) { o += R2K[k]; i += L; hit = true; break } }
      if (!hit) { o += c; i++ }
    } else { o += c; i++ }
  }
  return o;
}
let _yomi = null;
const loadYomi = () => _yomi || (_yomi = fetch('data/yomi.json?v=' + DATA_V).then(r => r.json()).catch(() => ({})));
// 「もしかして」: 打ち間違いに近い語を探す（文字のずれ＝編集距離で比べる。漢字のままと、よみ・ローマ字の両方で）
function editDist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let rowMin = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); rowMin = Math.min(rowMin, cur[j]) }
    if (rowMin > max) return max + 1; prev = cur;
  }
  return prev[b.length];
}
// 長い語の一部に打ち間違えた場合も拾う（同じくらいの長さの部分と比べる）
function partDist(q, t, max) {
  if (t.length <= q.length + 1) return editDist(q, t, max);
  let best = max + 1;
  for (let L = Math.max(1, q.length - 1); L <= q.length + 1; L++) for (let i = 0; i + L <= t.length; i++) { const d = editDist(q, t.substr(i, L), max); if (d < best) { best = d; if (!d) return 0 } }
  return best;
}
function didYouMean(raw, terms) {
  if (!terms) return [];
  const q = normQ(raw), qh = longV(toHira(romaToHira(q)));
  if (q.length < 2) return [];
  const max = Math.max(1, Math.ceil(Math.max(q.length, qh.length) / 3));
  const out = [];
  for (const [t, h] of Object.entries(terms)) {
    const d = Math.min(partDist(q, normQ(t), max), partDist(qh, longV(toHira(h)), max));
    if (d <= max) { const nt = normQ(t), share = [...new Set(q)].filter(c => nt.includes(c)).length / new Set(q).size; out.push([t, d + (t.length > q.length + 3 ? 0.5 : 0) - share * 1.2]) }
  }
  return out.sort((a, b) => a[1] - b[1] || a[0].length - b[0].length).slice(0, 6).map(x => x[0]);
}
const SUGGEST = ['季節風', '扇状地', 'プレート', 'エルニーニョ', '酪農', '首位都市', '人口ピラミッド', 'フェーン', '等高線', 'ASEAN', '石油', 'ヒンドゥー教'];
function search(q0) {
  const q = q0 || '';
  $v.innerHTML = `<div class="hub-h" style="--sc:${SECTION_COLOR.search}">${ic('search')}<h1>検索</h1></div>
    <div class="sbox">${ic('search')}<input type="search" id="sq" placeholder="知識・思考の型・図・過去問をまとめて検索（例: 季節風）" value="${esc(q)}" autocomplete="off"></div>
    <div id="sres"></div>`;
  const inp = document.getElementById('sq'), box = document.getElementById('sres');
  let Y0 = null, TERMS = null; loadYomi().then(y => { Y0 = y.items || y; TERMS = y.terms || {}; if (document.contains(inp) && inp.value.trim()) run() });
  const run = () => {
    const raw = inp.value.trim(); history.replaceState(null, '', '#search/' + encodeURIComponent(raw));
    const ws = raw.split(/[\s　]+/).filter(Boolean), nws = ws.map(normQ);
    const hws = ws.map(w => longV(toHira(romaToHira(normQ(w)))));  // ひらがな・ローマ字の入力をよみで照合
    const Y = Y0 || {};
    if (!ws.length) {
      const hist = store.get('shist', []);
      box.innerHTML = `${hist.length ? `<h3>最近の検索</h3><div>${hist.map(h => `<span class="chip" onclick="sqSet('${esc(h)}')">${esc(h)}</span>`).join('')}</div>` : ''}
        <h3>たとえば</h3><div>${SUGGEST.map(h => `<span class="chip" onclick="sqSet('${h}')">${h}</span>`).join('')}</div>`; return;
    }
    // 全部の語を含むものだけ。タイトルに含まれるものを上に
    let curId = null;
    const score = (title, body) => {
      const T = normQ(title), B = normQ(body), yo = curId && Y[curId] ? longV(toHira(normQ(Y[curId]))) : '', TH = longV(toHira(T)), BH = longV(toHira(B));
      let sc = 0;
      for (let i = 0; i < nws.length; i++) {
        const w = nws[i], h = hws[i];
        if (T.includes(w)) sc += 10; else if (B.includes(w)) sc += 1;
        else if (h && (TH.includes(h) || BH.includes(h) || yo.includes(h))) sc += 3; else return 0;
      }
      return sc;
    };
    const pick = (arr, f) => arr.map(x => { curId = x.id; const s = f(x); curId = null; return [x, s] }).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).map(([x]) => x);
    const G = [
      ['card', '知識カード', pick(D.knowledge, k => score(k.name, [k.summary, k.detail, J(k.regions), J(k.examples), J(k.causes)].join(' '))),
        k => `<div class="sr" onclick="go('card/${k.id}')">${thumbHTML(k.id)}<div><div class="sr-t">${hiQ(k.name, ws)}</div><div class="sr-s">${hiQ((k.summary || '').slice(0, 90), ws)}</div><div class="sr-m">${esc(k.g)}・重要度${k.pri}</div></div></div>`],
      ['type', '思考の型', pick(D.patterns, p => score(p.name, [p.def_, p.principle, J(p.triggers), J(p.steps)].join(' '))),
        p => `<div class="sr" onclick="go('tps/${p.id}')"><div class="sr-ic">${ic('type')}</div><div><div class="sr-t">${hiQ(p.name, ws)}</div><div class="sr-s">${hiQ((p.def_ || '').slice(0, 90), ws)}</div></div></div>`],
      ['diag', '模式図', pick(D.diagrams || [], L => score(L.title, [L.q, L.sum, L.steps.map(s => s.say).join(' ')].join(' '))),
        L => `<div class="sr" onclick="go('diag/${L.id}')"><img class="sr-dg" src="data/dg/${L.id}.svg" alt="" loading="lazy"><div><div class="sr-t">${hiQ(L.title, ws)}</div><div class="sr-s">${hiQ(L.q || '', ws)}</div></div></div>`],
      ['vis', '図解（地図・統計）', pick(D.visual || [], L => score(L.title, [L.q, L.sum, L.steps.map(s => s.say).join(' ')].join(' '))),
        L => `<div class="sr" onclick="go('vis/${L.id}')"><div class="sr-ic">${ic('vis')}</div><div><div class="sr-t">${hiQ(L.title, ws)}</div><div class="sr-s">${hiQ(L.q || '', ws)}</div></div></div>`],
      ['ox', '○×問題', D._ready ? pick(oxItems(), o => score('', [o.statement, o.correction].join(' '))) : [],
        o => `<div class="sr" onclick="${o.kn ? `go('card/${o.kn}')` : `go('ox')`}"><div class="sr-ic">${ic('ox')}</div><div><div class="sr-s" style="color:var(--ink)">${hiQ(o.statement, ws)}</div><div class="sr-m">答え: ${o.answer ? '○' : '×'}${o.kn && D.kn[o.kn] ? '・' + esc(D.kn[o.kn].name) : ''}</div></div></div>`],
      ['drill', '過去問', D._ready ? pick(D.drills, d => score('', [d.stem, d.field].join(' '))) : [],
        d => `<div class="sr" onclick="go('drill/${d.id}')"><div class="sr-ic">${ic('order')}</div><div><div class="sr-t">${esc(qLabel(d.id))}<span class="sr-m">　${esc(d.field || '')}</span></div><div class="sr-s">${hiQ(d.stem.slice(0, 110), ws)}</div></div></div>`],
    ];
    const tot = G.reduce((s, g) => s + g[2].length, 0);
    box.innerHTML = `<div class="sub" style="margin:6px 0 4px">${tot}件</div>
      <div class="segtabs sfil">${['all', ...G.filter(g => g[2].length).map(g => g[0])].map(k => `<button class="${(search.f || 'all') === k ? 'on' : ''}" onclick="search.f='${k}';sqRun()">${k === 'all' ? 'すべて' : G.find(g => g[0] === k)[1]} ${k === 'all' ? '' : G.find(g => g[0] === k)[2].length}</button>`).join('')}</div>
      ${G.filter(g => g[2].length && (!search.f || search.f === 'all' || search.f === g[0])).map(([k, name, items, row]) => {
        const lim = search.f === k ? 200 : 6;
        return `<div class="sgrp"><div class="sec-h"><h2>${name}</h2>${items.length > lim ? `<a class="more" onclick="search.f='${k}';sqRun()">すべて ${items.length}件 ${ic('chev')}</a>` : ''}</div>${items.slice(0, lim).map(row).join('')}</div>`;
      }).join('') || (() => { const sg = didYouMean(raw, TERMS); return sg.length ? `<div class="dym">もしかして： ${sg.map(t => `<span class="chip dym-c" onclick="sqSet('${esc(t)}')">${esc(t)}</span>`).join('')}</div>` : '<p class="sub">見つかりませんでした。言葉を短くするか、別の言い方で試してください。</p>' })()}
      ${!D._ready ? '<p class="sub">○×・過去問はデータを読み込み中です。少し待つと出てきます。</p>' : ''}`;
  };
  // 打ち終えて0.5秒たってから検索（1文字ごとには動かさない。日本語変換中も待つ）
  let tm = null, composing = false;
  const later = () => { clearTimeout(tm); tm = setTimeout(() => { if (!composing) run() }, window.SEARCH_WAIT ? SEARCH_WAIT() : 500) };
  inp.addEventListener('compositionstart', () => { composing = true; clearTimeout(tm) });
  inp.addEventListener('compositionend', () => { composing = false; later() });
  inp.oninput = () => { search.f = 'all'; if (!composing) later() };
  inp.onkeydown = e => { if (e.key === 'Enter') { const v = inp.value.trim(); if (v) { const h = store.get('shist', []).filter(x => x !== v); h.unshift(v); store.set('shist', h.slice(0, 8)) } inp.blur() } };
  window.sqRun = run; window.sqSet = t => { inp.value = t; search.f = 'all'; run() };
  run(); if (!q) setTimeout(() => inp.focus(), 50);
  if (!D._ready) D._rest.then(() => { if (document.contains(inp)) run() });
}
