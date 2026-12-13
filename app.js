// 地理 思考の型 — static web app (no build). Data in ./data, past-exam page images in ../extracted/page_images (personal use).
const D = {};
const $v = document.getElementById('view');
const tip = document.getElementById('tip');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('geo:' + k)) ?? d } catch { return d } },
  set: (k, v) => localStorage.setItem('geo:' + k, JSON.stringify(v)),
};
const jaName = (() => { let dn; try { dn = new Intl.DisplayNames(['ja'], { type: 'region' }) } catch {} return (num, fallback) => { const a2 = D.iso && D.iso[String(+num)]; try { return (a2 && dn && dn.of(a2)) || fallback } catch { return fallback } } })();
const showTip = (e, html) => { tip.innerHTML = html; tip.style.opacity = 1; tip.style.left = Math.min(e.clientX + 12, innerWidth - 200) + 'px'; tip.style.top = (e.clientY + 12) + 'px' };
const hideTip = () => tip.style.opacity = 0;
// 注目語の強調: data/emph.json の {id: [語句]} を色付け。加えて「→ 結論」の結論部分、「例外」「ただし」を自動で強調。
function emph(t, id) {
  let h = esc(t);
  const ph = ((D.emph && id && D.emph[id]) || []).filter(p => p && p.length >= 2).sort((a, b) => b.length - a.length);
  const marks = []; ph.forEach(p => { const e = esc(p); if (h.includes(e)) h = h.split(e).join(`{{EM${marks.push(e) - 1}}}`) });
  h = h.replace(/(→|⇒)\s*([^→⇒（(。]+)/g, (m, a, b) => `${a} <span class="em-c">${b}</span>`);
  h = h.replace(/(例外|ただし|注意)/g, '<span class="em-w">$1</span>');
  return h.replace(/\{\{EM(\d+)\}\}/g, (m, i) => `<mark class="em">${marks[+i]}</mark>`);
}

// 読み込みは2段階: ホームに必要な軽いデータだけ先に読んで表示し、重いデータ（過去問・地図・統計など）は裏で読む。
// 重いデータが要る画面は、読み終わるまで「読み込み中」を出して待つ（ui.js の route）。
const CORE = ['knowledge', 'patterns', 'misconceptions', 'images', 'emph', 'iso', 'diagrams', 'courses'];
const REST = ['drills', 'ox', 'oxseg', 'visual', 'crops', 'world', 'flows', 'plates', 'labs', 'tpex', 'guide', 'atlas', 'world110'];
// 更新のたびに新しいデータを読む（アプリの版番号をつけて、古いデータが残らないように）
const DATA_V = ((document.querySelector('script[src*="app.js"]') || {}).src || '').split('v=')[1] || '';
const fetchSet = ns => Promise.all(ns.map(n => fetch(`data/${n}.json?v=${DATA_V}`).then(x => x.ok ? x.json() : null).catch(() => null))).then(r => ns.forEach((n, i) => D[n] = r[i]));
async function load() {
  await fetchSet(CORE);
  D.kn = Object.fromEntries(D.knowledge.map(k => [k.id, k]));
  D.tp = Object.fromEntries(D.patterns.map(p => [p.id, p]));
  D.mc = Object.fromEntries(D.misconceptions.map(m => [m.id, m]));
  D.knByTp = {}; D.knowledge.forEach(k => (k.tp || []).forEach(t => (D.knByTp[t] = D.knByTp[t] || []).push(k.id)));
  D.drillByTp = {};
  D._rest = fetchSet(REST).then(() => {
    (D.drills || []).forEach(q => q.steps.forEach(s => s.tp && (D.drillByTp[s.tp] = D.drillByTp[s.tp] || new Set()).add(q.id)));
    D._ox = null; D._ready = true;
  });
}

// ---------- 画像（写真: Wikimedia Commons の自由ライセンス / AI生成イメージ）----------
const IMG = id => D.images && D.images[id];
function credit(m) {
  if (m.kind === 'gen') return 'AI生成イメージ（実写ではありません）';
  return `写真: ${esc(m.artist || '不明')}／<a href="${esc(m.lic_url || m.page)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${esc(m.license)}</a>／<a href="${esc(m.page)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Wikimedia Commons</a>`;
}
function figHTML(id, cls = 'hero') {
  const m = IMG(id); if (!m) return '';
  return `<figure class="fig ${cls}"><img src="img/${id}.jpg" alt="${esc(m.cap || '')}" loading="lazy"><figcaption>${m.cap ? esc(m.cap) + '　' : ''}<span class="cr">${credit(m)}</span></figcaption></figure>`;
}
const thumbHTML = id => IMG(id) ? `<img class="thumb" src="img/t/${id}.jpg" alt="" loading="lazy">` : '';
// ---------- router ----------
function go(hash) { location.hash = hash }
window.addEventListener('hashchange', route);
document.getElementById('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.v) });
function route() {
  const [v, arg] = (location.hash.slice(1) || 'home').split('/');
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  hideTip(); window.scrollTo(0, 0);
  ({ home, cards, card, types, type, drill, map, plates, ox, lab }[v] || home)(arg && decodeURIComponent(arg));
}
const chipKN = id => D.kn[id] ? `<span class="chip" onclick="go('card/${id}')">${esc(D.kn[id].name)}</span>` : '';
const chipTP = id => D.tp[id] ? `<span class="chip" style="background:none;border-color:var(--blue);color:var(--blue)" onclick="go('type/${id}')">${esc(D.tp[id].name)}</span>` : '';
const list = a => a && a.length ? `<ul class="tight">${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<span class="sub">—</span>';

// ---------- home ----------
function home() {
  const res = store.get('drill', {}); const done = Object.keys(res).length; const ok = Object.values(res).filter(r => r.perfect).length;
  const weak = weakTypes().slice(0, 5);
  $v.innerHTML = `<h1>知識を「なぜ」と「どう使うか」で学ぶ</h1>
  <p class="sub">共通テスト・センター試験 842問の分析から作った、知識 ${D.knowledge.length}件・思考の型 ${D.patterns.length}件・思い込み ${D.misconceptions.length}件のデータで学びます。</p>
  <div class="grid">
    <div class="card click" onclick="go('cards')"><h3>知識カード</h3><div class="sub">原因→過程→結果、例外、関連知識、使う思考の型</div></div>
    <div class="card click" onclick="go('types')"><h3>思考の型</h3><div class="sub">いつ使うか・手順・典型的な失敗</div></div>
    <div class="card click" onclick="go('drill')"><h3>並べ替え練習</h3><div class="sub">1つの問いで使う思考の型を順番に並べる</div><div style="margin-top:6px">挑戦 <b>${done}</b> 問 / 完答 <b>${ok}</b> 問</div></div>
    <div class="card click" onclick="go('map')"><h3>地図で見る統計</h3><div class="sub">作物・家畜の主産地を円の大きさで</div></div>
    <div class="card click" onclick="go('ox')"><h3>○×一問一答</h3><div class="sub">×なら「どこが違うか」と正しい内容・理由</div></div>
    <div class="card click" onclick="go('lab')"><h3>導出ラボ</h3><div class="sub">プレート・海流・気候を仕組みから導く</div></div>
    <div class="card click" onclick="go('plates')"><h3>プレート</h3><div class="sub">広がる・せばまる・ずれる境界を地図で</div></div>
  </div>
  ${weak.length ? `<h2>苦手な思考の型</h2><div class="sub">並べ替え練習で位置を間違えた回数が多い型</div><div>${weak.map(w => chipTP(w[0]) + `<span class="sub">×${w[1]}</span>`).join(' ')}</div>` : ''}
  <h2>重要度Aの思考の型</h2><div>${D.patterns.filter(p => p.pri === 'A').sort((a, b) => b.freq - a.freq).map(p => chipTP(p.id)).join('')}</div>`;
}
function weakTypes() {
  const m = store.get('tpMiss', {}); return Object.entries(m).sort((a, b) => b[1] - a[1]);
}

// ---------- knowledge cards ----------
let cardFilter = { q: '', g: '', pri: '' };
function cards() {
  const groups = [...new Set(D.knowledge.map(k => k.g))];
  $v.innerHTML = `<h1>知識カード</h1>
  <div class="row"><input type="search" id="q" placeholder="キーワード（例: 季節風、プレート、酪農）" value="${esc(cardFilter.q)}">
  <select id="g"><option value="">すべての分野</option>${groups.map(g => `<option ${g === cardFilter.g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>
  <select id="pri"><option value="">重要度すべて</option>${['A', 'B', 'C'].map(p => `<option ${p === cardFilter.pri ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
  <p class="sub" id="cnt"></p><div class="grid" id="list"></div>`;
  const render = () => {
    const q = cardFilter.q.trim();
    const items = D.knowledge.filter(k => (!cardFilter.g || k.g === cardFilter.g) && (!cardFilter.pri || k.pri === cardFilter.pri) &&
      (!q || (k.name + k.summary + (k.regions || []).join()).includes(q)))
      .sort((a, b) => (a.pri || 'C').localeCompare(b.pri || 'C') || b.freq - a.freq);
    document.getElementById('cnt').textContent = `${items.length}件（重要度・出題数順）`;
    const L0 = document.getElementById('list'); L0.dataset.dfall = items.length; L0.dataset.dfdone = items.filter(k => isDone('card', k.id)).length; window.dfHook = render;
    document.getElementById('list').innerHTML = items.filter(k => { const f = store.get('df', 'all'); return f === 'all' || (f === 'done') === isDone('card', k.id) }).slice(0, 120).map(k => `<div class="card click withthumb${dnCls('card', k.id)}" onclick="go('card/${k.id}')">${dnBadge('card', k.id)}${thumbHTML(k.id)}<div>
      <div class="row"><span class="tag ${k.pri === 'A' ? 'pri-A' : ''}">${k.pri || ''}</span><span class="tag">${esc(k.g)}</span><span class="sub">出題 ${k.freq}問</span></div>
      <div style="font-weight:600;margin-top:4px">${esc(k.name)}</div><div class="sub">${esc(k.summary)}</div></div></div>`).join('') + (items.length > 120 ? `<p class="sub">ほか${items.length - 120}件（絞り込んでください）</p>` : '');
  };
  ['q', 'g', 'pri'].forEach(id => document.getElementById(id).addEventListener('input', e => { cardFilter[id] = e.target.value; render() }));
  render();
}
function card(id) {
  const k = D.kn[id]; if (!k) return cards();
  const seen = store.get('seen', {}); seen[id] = (seen[id] || 0) + 1; store.set('seen', seen);
  if (!card.list) return cardSlides(k);
  const chain = [...(k.causes || []).map(c => ['原因', c]), ...(k.process ? [['過程', k.process]] : []), ...(k.results || []).map(r => ['結果', r])];
  $v.innerHTML = `<button class="back" onclick="go('home')">← ホーム</button>
  <div class="row"><span class="tag ${k.pri === 'A' ? 'pri-A' : ''}">重要度 ${k.pri}</span><span class="tag">${esc(k.g)}</span><span class="sub">過去問 ${k.freq}問で使用</span>
  ${k.ts ? `<span class="tag">時期で変わる情報（基準: ${esc(k.base || '不明')}）</span>` : ''}${k.rely && k.rely !== '高' ? `<span class="tag">信頼度 ${esc(k.rely)}</span>` : ''}</div>
  <h1>${esc(k.name)}</h1><p>${esc(k.summary)}</p>${k.detail && k.detail !== k.summary ? `<p class="sub">${esc(k.detail)}</p>` : ''}
  <div class="two"><div>
    <h2>なぜそうなる？</h2>${chain.length ? `<div class="chain">${chain.map((c, i) => `${i ? '<div class="arrow">↓</div>' : ''}<div class="node"><span class="tag">${c[0]}</span>${esc(c[1])}</div>`).join('')}</div>` : '<span class="sub">—</span>'}
    <h2>当てはまる条件</h2><p>${esc(k.cond || '—')}</p>
    <h2>例外・反例</h2>${list([...(k.exceptions || []), ...(k.counter || [])])}
    <h2>具体例</h2>${list(k.examples)}
  </div><div>
    <h2>使う思考の型</h2><div>${(k.tp || []).map(chipTP).join('') || '<span class="sub">—</span>'}</div>
    <h2>関連する知識</h2><div>${(k.rel || []).map(chipKN).join('') || '<span class="sub">—</span>'}</div>
    ${(k.pre || []).length ? `<h2>前提となる知識</h2><div>${k.pre.map(chipKN).join('')}</div>` : ''}
    ${(k.regions || []).length ? `<h2>関連地域</h2><div class="sub">${esc(k.regions.join('、'))}</div>` : ''}
    ${(k.qs || []).length ? `<h2>この知識を使う過去問</h2><div>${k.qs.filter(q => D.drills.some(d => d.id === q)).slice(0, 8).map(q => `<span class="chip" onclick="go('drill/${q}')">${esc(qLabel(q))}</span>`).join('') || '<span class="sub">—</span>'}</div>` : ''}
  </div></div>`;
}
function qLabel(id) { const m = id.match(/^(\d{4}|sample)_(\w+?)_(hon|tsui|trial|sample)_Q(\d+)-(\d+)$/); if (!m) return id; const t = { hon: '本試', tsui: '追試', trial: '試行', sample: 'サンプル' }[m[3]]; return `${m[1] === 'sample' ? '' : m[1]}${t} 第${m[4]}問 問${m[5]}` }

// ---------- thinking types ----------
function types() {
  const ups = [...new Set(D.patterns.map(p => p.up))];
  const miss = store.get('tpMiss', {});
  $v.innerHTML = `<h1>思考の型</h1><p class="sub">842問の解き方から抽出した、分野をこえて使える考え方。タップするとスライドで解説します。</p>` + ups.map(u => `<h2>${esc(u)}</h2><div class="grid">${D.patterns.filter(p => p.up === u).sort((a, b) => b.freq - a.freq).map(p => `
    <div class="card click${dnCls('tp', p.id)}" onclick="go('tps/${p.id}')">${dnBadge('tp', p.id)}<div class="row"><span class="tag ${p.pri === 'A' ? 'pri-A' : ''}">${p.pri}</span><span class="sub">${esc(p.low || '')}</span><span class="sub">・${p.freq}問</span>${miss[p.id] ? `<span class="sub" style="color:var(--ng)">ミス${miss[p.id]}</span>` : ''}</div>
    <div style="font-weight:600;margin-top:4px">${esc(p.name)}</div><div class="sub">${esc(p.principle || p.def_ || '')}</div></div>`).join('')}</div>`).join('');
}
function type(id) {
  const p = D.tp[id]; if (!p) return types();
  const nd = (D.drillByTp[id] || new Set()).size;
  const kns = (D.knByTp[id] || []).map(k => D.kn[k]).sort((a, b) => b.freq - a.freq).slice(0, 12);
  $v.innerHTML = `<button class="back" onclick="go('home')">← ホーム</button>
  <div class="row"><span class="tag ${p.pri === 'A' ? 'pri-A' : ''}">重要度 ${p.pri}</span><span class="tag">${esc(p.up)} / ${esc(p.low || '')}</span><span class="sub">過去問 ${p.freq}問で使用</span></div>
  <h1>${esc(p.name)}</h1><p>${esc(p.principle || p.def_)}</p>
  <div class="row"><button class="btn" onclick="go('tps/${id}')">スライドで学ぶ</button><button class="btn ghost" ${nd ? '' : 'disabled'} onclick="startDrill({tp:'${id}'})">この型を使う問題で練習（${nd}問）</button></div>
  <div class="two"><div>
    <h2>こんな手がかりを見たら使う</h2>${list(p.triggers)}
    <h2>手順</h2>${p.steps && p.steps.length ? `<ol class="tight">${p.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : '—'}
    <h2>使う場面 / 使わない方がよい場面</h2><p>${esc(p.use || '—')}</p><p class="sub">${esc(p.avoid || '')}</p>
    <h2>典型的な失敗</h2>${list(p.fails)}
    <h2>限界</h2><p class="sub">${esc(p.limits || '—')}</p>
  </div><div>
    <h2>有効な判断材料</h2>${list(p.evid)}
    <h2>他分野への応用</h2>${list(p.apps)}
    <h2>この型と一緒に使う知識</h2><div>${kns.map(k => chipKN(k.id)).join('') || '<span class="sub">—</span>'}</div>
  </div></div>`;
}

// ---------- drill (card ordering) ----------
let cur = null;
function drill(id) {
  if (id) { const q = D.drills.find(d => d.id === id); if (q) return renderDrill(q) }
  const fields = [...new Set(D.drills.map(d => d.field))].filter(Boolean);
  $v.innerHTML = `<h1>並べ替え練習</h1>
  <p class="sub">問題を見て、解くときに使う「思考の型」を使う順にタップして並べます。1枚だけ、この問題では使わない「ダミー」が混ざっています。</p>
  <div class="row"><select id="f"><option value="">全分野</option>${fields.map(f => `<option>${esc(f)}</option>`).join('')}</select>
  <select id="c"><option value="new">新課程優先</option><option value="all">全試験</option><option value="weak">苦手な型を含む問題</option></select>
  <button class="btn" onclick="startDrill({field:document.getElementById('f').value, mode:document.getElementById('c').value})">はじめる</button></div>`;
}
function startDrill(opt) {
  let pool = D.drills;
  if (opt.tp) pool = pool.filter(q => q.steps.some(s => s.tp === opt.tp));
  if (opt.field) pool = pool.filter(q => q.field === opt.field);
  if (opt.mode === 'new') { const n = pool.filter(q => /sogo|trial|sample/.test(q.exam)); if (n.length) pool = n }
  if (opt.mode === 'weak') { const w = new Set(weakTypes().slice(0, 8).map(x => x[0])); const n = pool.filter(q => q.steps.some(s => w.has(s.tp))); if (n.length) pool = n }
  const res = store.get('drill', {}); const fresh = pool.filter(q => !res[q.id]); if (fresh.length) pool = fresh;
  const q = pool[Math.floor(Math.random() * pool.length)]; if (!q) return;
  go('drill/' + encodeURIComponent(q.id));
}
function renderDrill(q) {
  const steps = q.steps.map((s, i) => ({ ...s, key: 's' + i, ord: i }));
  const used = new Set(steps.map(s => s.tp));
  const cands = D.patterns.filter(p => !used.has(p.id) && p.freq >= 5);
  const sameUp = cands.filter(p => steps.some(s => D.tp[s.tp] && D.tp[s.tp].up === p.up));
  const decoyP = (sameUp.length ? sameUp : cands)[Math.floor(Math.random() * (sameUp.length || cands.length))];
  const decoy = decoyP ? { tp: decoyP.id, name: decoyP.name, purpose: decoyP.def_ || decoyP.principle, key: 'd', ord: -1, decoy: true } : null;
  cur = { q, steps, order: [], cards: shuffle(decoy ? [...steps, decoy] : steps) };
  const imgs = (q.imgs || []).map(src => `<img class="pageimg" loading="lazy" src="../extracted/page_images/${esc(src)}" alt="問題ページ">`).join('');
  $v.innerHTML = `<button class="back" onclick="go('drill')">← 練習メニュー</button>
  <div class="row"><span class="tag">${esc(qLabel(q.id))}</span><span class="tag">${esc(q.subj || '')}</span><span class="tag">${esc(q.field || '')}</span>
  ${q.rate != null ? `<span class="sub">公式正答率 ${Math.round(q.rate * 100)}%</span>` : ''}<span class="sub">AI推定難易度 ${q.diff}</span></div>
  <div class="qbox"><div>${esc(q.stem)}</div><ul class="opts">${(q.options || []).map(o => `<li><b>${esc(o.label)}</b> ${esc(o.text)}</li>`).join('')}</ul>
  ${imgs ? `<details><summary class="sub">問題ページ（原資料）を表示</summary>${imgs}</details>` : ''}
  ${!(q.options || []).length ? `<div class="sub" style="margin-top:6px">※ 問題文は要約です。選択肢・図版の原文は ${esc(qLabel(q.id))} の過去問冊子を参照してください。</div>` : ''}</div>
  <h2>使う順に並べる（${steps.length}枚＋ダミー1枚）</h2>
  <div class="slots" id="slots">${steps.map((_, i) => `<div class="slot" data-i="${i}"><span class="n">${i + 1}</span><span class="sub">ここに入れる</span></div>`).join('')}</div>
  <div class="row" style="margin-bottom:10px"><button class="btn ghost" onclick="undoCard()">1つ戻す</button><button class="btn" id="chk" disabled onclick="checkDrill()">答え合わせ</button></div>
  <div class="pool" id="pool">${cur.cards.map(c => `<div class="tcard" data-k="${c.key}" onclick="pickCard('${c.key}')"><div class="nm">${esc(c.name)}</div><div class="pp">${esc(c.decoy ? '' : (c.purpose || ''))}</div></div>`).join('')}</div>
  <div class="result" id="result"></div>`;
}
function pickCard(k) {
  if (!cur || cur.done || cur.order.length >= cur.steps.length) return;
  cur.order.push(k); drawSlots();
}
function undoCard() { if (!cur || cur.done) return; cur.order.pop(); drawSlots() }
function drawSlots() {
  const byKey = Object.fromEntries(cur.cards.map(c => [c.key, c]));
  document.querySelectorAll('#slots .slot').forEach((el, i) => {
    const c = byKey[cur.order[i]];
    el.innerHTML = `<span class="n">${i + 1}</span>` + (c ? `<div><div style="font-weight:600">${esc(c.name)}</div><div class="sub">${esc(c.decoy ? '' : c.purpose || '')}</div></div>` : '<span class="sub">ここに入れる</span>');
  });
  document.querySelectorAll('#pool .tcard').forEach(el => el.classList.toggle('used', cur.order.includes(el.dataset.k)));
  document.getElementById('chk').disabled = cur.order.length !== cur.steps.length;
}
function checkDrill() {
  cur.done = true;
  const q = cur.q; let correct = 0; const miss = store.get('tpMiss', {});
  document.querySelectorAll('#slots .slot').forEach((el, i) => {
    const k = cur.order[i]; const ok = k === 's' + i; if (ok) correct++;
    el.classList.add(ok ? 'ok' : 'ng');
    if (!ok) { const want = cur.steps[i].tp; if (want) miss[want] = (miss[want] || 0) + 1 }
  });
  store.set('tpMiss', miss);
  const usedDecoy = cur.order.includes('d');
  const perfect = correct === cur.steps.length;
  const res = store.get('drill', {}); res[q.id] = { perfect, correct, n: cur.steps.length, at: Date.now() }; store.set('drill', res);
  document.querySelectorAll('#pool .tcard').forEach(el => { el.classList.remove('used'); if (el.dataset.k === 'd') el.classList.add('decoy-reveal') });
  const dec = cur.cards.find(c => c.decoy);
  document.getElementById('result').innerHTML = `<div class="card">
    <div class="${perfect ? 'ok-t' : 'ng-t'}">${perfect ? '完答！' : `${correct} / ${cur.steps.length} 正しい位置`}${usedDecoy ? '（ダミーを使ってしまいました）' : ''}</div>
    <h3>正しい順番</h3><ol class="tight">${cur.steps.map(s => `<li>${s.tp ? chipTP(s.tp) : esc(s.name)}<div class="sub">${esc(s.purpose || '')}</div></li>`).join('')}</ol>
    ${dec ? `<p class="sub">ダミー: ${chipTP(dec.tp)} — この問題の解き方には含まれていない型です。</p>` : ''}
    <h3>最初に確認すること</h3><p>${esc(q.first || '—')}</p>
    ${(q.cues || []).length ? `<h3>発想のきっかけ</h3>${list(q.cues)}` : ''}
    <h3>正解を確定する根拠</h3><p>${esc(q.final || '—')}<br><span class="sub">正解: ${esc(q.answer ?? '（公式正解なし）')}</span></p>
    ${q.speed ? `<h3>本番での速い解き方</h3><p>${esc(q.speed)}</p>` : ''}
    ${(q.kn || []).length ? `<h3>使った知識</h3><div>${q.kn.map(chipKN).join('')}</div>` : ''}
    ${(q.mc || []).length ? `<h3>陥りやすい思い込み</h3>${q.mc.map(m => D.mc[m] ? `<div class="card" style="margin:6px 0"><b>${esc(D.mc[m].content)}</b><div class="sub">正しい部分: ${esc(D.mc[m].right || '—')}<br>誤っている部分: ${esc(D.mc[m].wrong || '—')}<br>正しい判断: ${esc(D.mc[m].method || '—')}</div></div>` : '').join('')}` : ''}
    <div class="row" style="margin-top:10px"><button class="btn" onclick="startDrill({mode:'new'})">次の問題</button></div></div>`;
}

// ---------- map: crop statistics ----------
function map(sel) {
  const items = D.crops.items;
  const it = items.find(i => i.item === sel) || items.find(i => i.item === '小麦') || items[0];
  const grp = i => i.group || (i.element === '生産量' ? '作物（生産量）' : '家畜（飼養頭数）');
  const groups = [...new Set(items.map(grp))];
  $v.innerHTML = `<h1>地図で見る統計</h1>
  <div class="row"><select id="item">${groups.map(g => `<optgroup label="${esc(g)}">${items.filter(i => grp(i) === g).map(i => `<option ${i === it ? 'selected' : ''}>${esc(i.item)}</option>`).join('')}</optgroup>`).join('')}</select>
  <span class="sub">${esc(it.element)}・${it.year}年・単位 ${esc(it.unit)}　出典: ${esc(it.note || D.crops.source.split('／')[0])}</span></div>
  <div class="sub" style="margin-top:4px">地図はピンチ／ホイールで拡大、ドラッグで移動。円をタップで数値。</div>
  <div class="two" style="margin-top:10px"><div class="mapwrap"><svg class="map" id="svg" viewBox="0 0 960 500"></svg></div>
  <div class="card"><h3>上位10か国（世界計に占める割合）</h3><table class="top">${it.top.map((t, i) => `<tr><td>${i + 1}</td><td>${esc(jaName(t.id, t.name))}</td><td style="width:40%"><div class="bar" style="width:${Math.max(2, t.share / it.top[0].share * 100)}%"></div></td><td>${t.share ?? ''}%</td></tr>`).join('')}</table>
  <p class="sub">上位3か国で世界の ${Math.round(it.top.slice(0, 3).reduce((s, t) => s + (t.share || 0), 0))}%</p></div></div>
  <h2>この作物に関係する知識</h2><div id="rel"></div>`;
  document.getElementById('item').onchange = e => go('map/' + encodeURIComponent(e.target.value));
  const svg = d3.select('#svg');
  const proj = d3.geoNaturalEarth1().fitSize([960, 500], { type: 'Sphere' });
  const path = d3.geoPath(proj);
  const countries = topojson.feature(D.world, D.world.objects.countries).features;
  svg.append('path').attr('class', 'sphere').attr('d', path({ type: 'Sphere' }));
  svg.append('g').selectAll('path').data(countries).join('path').attr('class', 'land').attr('d', path);
  const vals = it.values; const max = d3.max(Object.values(vals));
  const r = d3.scaleSqrt().domain([0, max]).range([0, 34]);
  const pts = countries.map(f => ({ id: String(+f.id), name: f.properties.name, v: vals[String(+f.id)], c: path.centroid(f) })).filter(d => d.v > 0 && isFinite(d.c[0])).sort((a, b) => b.v - a.v);
  svg.append('g').selectAll('circle').data(pts).join('circle').attr('class', 'bubble').attr('cx', d => d.c[0]).attr('cy', d => d.c[1]).attr('r', d => r(d.v))
    .on('mousemove click', (e, d) => showTip(e, `<b>${esc(jaName(d.id, d.name))}</b><br>${d3.format(',')(Math.round(d.v))} ${esc(it.unit)}`)).on('mouseleave', hideTip);
  zoomable(svg);
  const word = it.item.replace(/[\(（].*[\)）]/, '');
  const rel = D.knowledge.filter(k => (k.name + k.summary).includes(word)).sort((a, b) => b.freq - a.freq).slice(0, 10);
  document.getElementById('rel').innerHTML = rel.length ? `<div class="grid">${rel.map(k => `<div class="card click" onclick="go('card/${k.id}')"><div style="font-weight:600">${esc(k.name)}</div><div class="sub">${esc(k.summary)}</div></div>`).join('')}</div>` : '<p class="sub">該当する知識カードはまだありません。</p>';
}

// 地図のピンチ／ホイール拡大（円・線は拡大しても太くなりすぎないよう補正）
function zoomable(svg) {
  const node = svg.node(); const g = svg.insert('g', ':first-child').attr('class', 'zm');
  [...node.childNodes].filter(n => n !== g.node()).forEach(n => g.node().appendChild(n));
  g.selectAll('circle').each(function () { this.dataset.r = this.getAttribute('r') });
  g.selectAll('path').attr('vector-effect', 'non-scaling-stroke');
  const vb = node.viewBox.baseVal;
  svg.call(d3.zoom().scaleExtent([1, 10]).translateExtent([[0, 0], [vb.width, vb.height]]).on('zoom', e => {
    g.attr('transform', e.transform);
    g.selectAll('circle').attr('r', function () { return this.dataset.r / Math.sqrt(e.transform.k) });
  }));
}
// ---------- plates ----------
const PCOL = { '広がる境界': '#d1495b', 'せばまる境界': '#2f5fa7', 'ずれる境界': '#2e9e6a' };
const PINFO = {
  '広がる境界': { what: 'プレートが離れ合い、マントル物質が上昇して新しいプレートができる境界。', where: '海嶺（大西洋中央海嶺・東太平洋海嶺など）、大陸の地溝帯（アフリカ大地溝帯）', feat: '海底火山・割れ目噴火、浅い地震。アイスランドは海嶺が陸上に現れた例。' },
  'せばまる境界': { what: 'プレートが近づき合う境界。海洋プレートが沈み込む「沈み込み帯」と、大陸同士がぶつかる「衝突帯」がある。', where: '沈み込み帯: 日本海溝・ペルー=チリ海溝など（弧状列島・火山）。衝突帯: ヒマラヤ山脈・アルプス山脈', feat: '沈み込み帯では海溝・巨大地震・津波・火山。衝突帯では高く険しい山脈と地震（火山は少ない）。' },
  'ずれる境界': { what: 'プレートが互いにすれ違う境界（トランスフォーム断層）。', where: 'サンアンドレアス断層（アメリカ西部）、北アナトリア断層（トルコ）、海嶺を横切る断層', feat: '浅い地震が多い。火山活動はほとんどない。' },
};
function plates() {
  const on = new Set(Object.keys(PCOL));
  $v.innerHTML = `<h1>プレート境界の3つの種類</h1>
  <div class="legend" id="lg">${Object.keys(PCOL).map(k => `<span data-k="${k}"><i style="background:${PCOL[k]}"></i>${k}</span>`).join('')}<span class="sub">（タップで表示切替）</span></div>
  <div class="mapwrap" style="margin-top:8px"><svg class="map" id="svg" viewBox="0 0 960 500"></svg></div>
  <p class="sub">境界データ: ${esc(D.plates.source)}。線にカーソル/タップでプレート名と種類を表示。</p>
  <div class="grid">${Object.entries(PINFO).map(([k, v]) => `<div class="card" style="border-top:4px solid ${PCOL[k]}"><h3>${k}</h3><p>${v.what}</p><p class="sub"><b>代表例:</b> ${v.where}</p><p class="sub"><b>見られる現象:</b> ${v.feat}</p></div>`).join('')}</div>
  <h2>関係する知識カード</h2><div class="grid" id="rel"></div>`;
  const svg = d3.select('#svg');
  const proj = d3.geoNaturalEarth1().fitSize([960, 500], { type: 'Sphere' }); const path = d3.geoPath(proj);
  svg.append('path').attr('class', 'sphere').attr('d', path({ type: 'Sphere' }));
  svg.append('g').selectAll('path').data(topojson.feature(D.world, D.world.objects.countries).features).join('path').attr('class', 'land').attr('d', path);
  const names = Object.fromEntries(D.plates.plates.features.map(f => [f.properties.code, f.properties.name]));
  const g = svg.append('g');
  const draw = () => {
    g.selectAll('path').data(D.plates.steps.features.filter(f => on.has(f.properties.kind))).join('path').attr('d', path)
      .attr('fill', 'none').attr('stroke', d => PCOL[d.properties.kind]).attr('stroke-width', 2.2).attr('stroke-linecap', 'round').attr('vector-effect', 'non-scaling-stroke')
      .on('mousemove click', (e, d) => { const [a, b] = (d.properties.pair || '').split(/[-\\/]/); showTip(e, `<b>${d.properties.kind}</b>（${esc(d.properties.sub)}）<br>${esc(names[a] || a || '')} / ${esc(names[b] || b || '')}`) })
      .on('mouseleave', hideTip);
  };
  draw(); zoomable(svg);
  document.getElementById('lg').onclick = e => { const s = e.target.closest('span[data-k]'); if (!s) return; const k = s.dataset.k; on.has(k) ? on.delete(k) : on.add(k); s.classList.toggle('off', !on.has(k)); draw() };
  const rel = D.knowledge.filter(k => /プレート|海溝|海嶺|地溝|沈み込み|造山帯|変動帯|ホットスポット/.test(k.name + k.summary)).sort((a, b) => (a.pri || 'C').localeCompare(b.pri || 'C') || b.freq - a.freq).slice(0, 12);
  document.getElementById('rel').innerHTML = rel.map(k => `<div class="card click" onclick="go('card/${k.id}')"><div class="row"><span class="tag ${k.pri === 'A' ? 'pri-A' : ''}">${k.pri}</span></div><div style="font-weight:600">${esc(k.name)}</div><div class="sub">${esc(k.summary)}</div></div>`).join('');
}

load().then(() => route()).catch(e => { $v.innerHTML = `<p>データの読み込みに失敗しました: ${esc(e)}</p><p class="sub">プロジェクトのフォルダで <code>python -m http.server</code> を起動し、http://localhost:8000/app/ を開いてください。</p>` });
