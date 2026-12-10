// 知識カードのスライド表示：タップ／スワイプ／→キーで1つずつ進む。
// 原因は「並列の要因が合流する」形で1つずつ出す（原因どうしを矢印でつながない）。過程だけは順序があるので矢印でつなぐ。
const nonEmpty = x => Array.isArray(x) ? x.filter(s => s && !/^[—-]$/.test(String(s).trim())) : (x && !/^[—-]$/.test(String(x).trim()) ? [x] : []);
function cardSlides(k) {
  const causes = nonEmpty(k.causes), results = nonEmpty(k.results), examples = nonEmpty(k.examples);
  const steps = nonEmpty(k.process).flatMap(p => String(p).split(/\s*(?:→|⇒|ー>|->)\s*/)).filter(Boolean);
  const exc = [...nonEmpty(k.exceptions), ...nonEmpty(k.counter)], cond = nonEmpty(k.cond);
  const S = [], C = typeof cfg === 'function' ? cfg().slide : {}, on = k => C[k] !== false;
  S.push({ kind: 'q', title: '説明できる？', items: [k.summary + (k.detail && k.detail !== k.summary ? `\n\n${k.detail}` : '')], q: k.name });
  // コース中は、前の教材ですでに見た図をもう一度出さない
  const inCourse = !!sessionStorage.getItem('geo:course');
  (typeof dgFor === 'function' && on('diag') ? dgFor(k.id).filter(L => !(inCourse && isDone('diag', L.id))) : []).slice(0, 1).forEach(L => dgSvg(L.id) && S.push({ kind: 'diag', title: '図で考える：' + L.title, items: L.steps, L }));
  (typeof visFor === 'function' && on('vis') ? visFor(k.id).filter(L => !(inCourse && isDone('vis', L.id))) : []).slice(0, 1).forEach(L => S.push({ kind: 'vis', title: '図解：' + L.title, items: vScenes(L) }));
  if (causes.length && on('causes')) S.push({ kind: 'causes', title: 'なぜ？ ― 要因', note: causes.length > 1 ? '要因は並んで働く（1つだけで決まるわけではない）' : '', items: causes });
  if (steps.length && on('process')) S.push({ kind: 'process', title: 'どう進む？ ― 過程', items: steps });
  if (results.length && on('results')) S.push({ kind: 'results', title: 'その結果', items: results });
  if (examples.length && on('examples')) S.push({ kind: 'list', title: '具体例', items: examples });
  if ((cond.length || exc.length) && on('limits')) S.push({ kind: 'limits', title: 'いつ成り立つ？ 例外は？', items: [...cond.map(c => '条件: ' + c), ...exc.map(e => '例外: ' + e)] });
  // このカードの○×（設定でオン・オフ、問題数も設定できる）
  if (on('ox') && typeof oxItems === 'function') { const oxs = shuffle(oxItems().filter(o => o.kn === k.id)).slice(0, typeof cfg === 'function' ? cfg().oxPerCard : 3); if (oxs.length) S.push({ kind: 'ox', title: 'このカードの○×', items: oxs, ans: {} }) }
  S.push({ kind: 'links', title: 'つながり', items: [] });
  const st = { i: 0, r: 0 };
  const total = s => s.kind === 'links' ? 0 : s.kind === 'causes' && !(k.cmp && cmpUseful(s, k)) ? s.items.length + 1 : s.items.length;
  const html = () => {
    const s = S[st.i];
    const shown = s.items.slice(0, st.r);
    let body = '';
    if (s.kind === 'diag') body = dgHTML(s.L, st.r - 1);
    else if (s.kind === 'ox') {
      const o = s.items[st.r - 1], a = s.ans[st.r - 1];
      const tA = `答えは${o.answer ? 'まる' : 'ばつ'}。${!o.answer && o.wrong_part ? '違うところは、' + o.wrong_part + '。' : ''}${o.correction || ''}`;
      body = `<div class="sub" style="text-align:center">${st.r} / ${s.items.length}</div><div class="lq" ${a == null ? `data-tts-answer="${esc(tA)}"` : ''}>${esc(o.statement)}</div>
        <div class="row" style="justify-content:center;gap:16px"><button class="oxb ${a == null ? '' : o.answer ? 'ok' : a === true ? 'ng' : 'dim'}" onclick="event.stopPropagation();slOx(true)" ${a != null ? 'disabled' : ''}>○</button><button class="oxb ${a == null ? '' : !o.answer ? 'ok' : a === false ? 'ng' : 'dim'}" onclick="event.stopPropagation();slOx(false)" ${a != null ? 'disabled' : ''}>×</button></div>
        ${a != null ? `<div class="lres ${a === o.answer ? 'ok-t' : 'ng-t'}">${a === o.answer ? '正解' : '不正解'}（答え: ${o.answer ? '○' : '×'}）</div>${!o.answer && o.wrong_part ? `<div class="sl-box warn">違うところ: ${esc(o.wrong_part)}</div>` : ''}${o.correction ? `<div class="sl-box result">${esc(o.correction)}</div>` : ''}${o.why ? `<div class="sub">${esc(o.why)}</div>` : ''}` : '<div class="sl-hint">○か×を選ぶ</div>'}`;
    }
    else if (s.kind === 'vis') body = vSceneHTML(s.items[st.r - 1], st.r - 1, s.items.length, s.items);
    else if (s.kind === 'q') body = (st.r || !on('photo') ? '' : figHTML(k.id)) + `<div class="sl-q">${esc(s.q)}</div>` + (st.r ? `<div class="sl-ans">${emph(s.items[0], k.id).replace(/\n/g, '<br>')}</div>` : `<div class="sl-hint">頭の中で説明してから、タップで答えを見る</div>`);
    // 比較表示は A側・B側 の両方に項目があるときだけ（全部「共通」なら普通の表示にする）
    else if ((s.kind === 'causes' || s.kind === 'results') && k.cmp && cmpUseful(s, k)) body = cmpBody(s, st.r, k);
    // 要因を全部出してから、次のタップで「組み合わさって→結果」を出す。結果の場所は最初から確保して、要因の位置が動かないようにする
    else if (s.kind === 'causes') body = `<div class="sl-causes">${shown.map(c => `<div class="sl-box cause">${emph(c, k.id)}</div>`).join('')}${Array(s.items.length - shown.length).fill('<div class="sl-box ghostbox">？</div>').join('')}</div>
      <div class="sl-mergewrap ${st.r > s.items.length ? 'show' : ''}"><div class="sl-merge">↓ 組み合わさって</div><div class="sl-box result">${esc(k.name)}</div></div>${s.note ? `<div class="sl-hint">${esc(s.note)}</div>` : ''}`;
    else if (s.kind === 'process') body = `<div class="sl-flow">${shown.map((c, i) => `${i ? '<div class="sl-arrow">↓</div>' : ''}<div class="sl-box step">${emph(c, k.id)}</div>`).join('')}${st.r < s.items.length ? '<div class="sl-arrow">↓</div><div class="sl-box ghostbox">？</div>' : ''}</div>`;
    else if (s.kind === 'results') body = `<div class="sl-from">${esc(k.name)} から…</div><div class="sl-causes">${shown.map(c => `<div class="sl-box result">${emph(c, k.id)}</div>`).join('')}${Array(s.items.length - shown.length).fill('<div class="sl-box ghostbox">？</div>').join('')}</div>`;
    else if (s.kind === 'list' || s.kind === 'limits') body = (s.kind === 'list' && on('photo') ? figHTML(k.id, 'side') : '') + `<div class="sl-flow">${shown.map(c => `<div class="sl-box ${s.kind === 'limits' && c.startsWith('例外') ? 'warn' : 'step'}">${emph(c, k.id)}</div>`).join('')}${st.r < s.items.length ? '<div class="sl-box ghostbox">タップで次</div>' : ''}</div>`;
    // カードの中で見た模式図・図解も「やった」にする（コースで同じ図をもう一度出さない）
    else body = (setDone('card', k.id), S.forEach(x => { if (x.kind === 'diag') setDone('diag', x.L.id); if (x.kind === 'vis' && x.items[0]) setDone('vis', x.items[0].lid) }), '') + `<h3>使う思考の型</h3><div>${(k.tp || []).map(chipTP).join('') || '<span class="sub">—</span>'}</div>
      <h3>関連する知識</h3><div>${[...(k.rel || []), ...(k.pre || [])].map(chipKN).join('') || '<span class="sub">—</span>'}</div>
      ${(k.qs || []).length ? `<h3>この知識を使う過去問</h3><div>${k.qs.filter(q => D.drills.some(d => d.id === q)).slice(0, 8).map(q => `<span class="chip" onclick="go('drill/${q}')">${esc(qLabel(q))}</span>`).join('')}</div>` : ''}
      <h3>説明できた？</h3><div class="row" id="rate"><button class="btn" onclick="event.stopPropagation();knRate('${k.id}',true)">◎ 説明できた</button><button class="btn ghost" onclick="event.stopPropagation();knRate('${k.id}',false)">△ あやふや（明日もう一度）</button></div>
      <div class="row" style="margin-top:18px">${sessionStorage.getItem('geo:reviewing') ? `<button class="btn" onclick="event.stopPropagation();nextReview('${k.id}')">次の見直しカードへ</button>` : ''}${sessionStorage.getItem('geo:course') ? `<button class="btn" onclick="event.stopPropagation();courseAtEnd()">コースの次へ ▶</button>` : ''}<button class="btn ${sessionStorage.getItem('geo:reviewing') || sessionStorage.getItem('geo:course') ? 'ghost' : ''}" onclick="event.stopPropagation();nextCard('${k.id}')">次のカードへ</button><button class="btn ghost" onclick="event.stopPropagation();card.list=true;card('${k.id}');card.list=false">一覧表示</button></div>`;
    return `<div class="sl-top"><button class="back" onclick="event.stopPropagation();go('home')">← ホーム</button>
      <div class="sl-dots">${S.map((_, i) => `<i class="${i === st.i ? 'on' : i < st.i ? 'done' : ''}"></i>`).join('')}</div>
      <span class="row" style="gap:6px;flex-wrap:nowrap">${typeof flagBtn === 'function' ? flagBtn(k.id) : ''}<span class="tag ${k.pri === 'A' ? 'pri-A' : ''}">${k.pri}</span></span></div>
      <div class="sl-title">${esc(s.title)}</div><div class="sl-body">${body}</div>
      <div class="sl-nav"><button class="btn ghost" onclick="event.stopPropagation();slPrev()">←</button><span class="sub">${st.i + 1} / ${S.length}・タップ / スワイプで進む</span><button class="btn" onclick="event.stopPropagation();slNext()">→</button></div>`;
  };
  const el = document.createElement('div'); el.className = 'slide';
  $v.innerHTML = ''; $v.appendChild(el);
  const draw = () => { el.innerHTML = html(); const s = S[st.i]; if (s.kind === 'vis' && st.r) vRender(el.querySelector('.sl-body'), s.items[st.r - 1]); if (s.kind === 'diag' && st.r) dgRender(el.querySelector('.sl-body'), st.r - 1);
    // 図を最後のステップまで見たら「見た」にする（カードを途中でやめても、コースで同じ図をもう一度出さない）
    if (s.kind === 'diag' && st.r === s.items.length) setDone('diag', s.L.id);
    if (s.kind === 'vis' && st.r === s.items.length && s.items[0]) setDone('vis', s.items[0].lid) };
  window.slOx = v => { const s = S[st.i]; if (s.ans[st.r - 1] != null) return; s.ans[st.r - 1] = v; const o = s.items[st.r - 1]; const h = store.get('ox', {}); h[o.id] = { last: v === o.answer, n: ((h[o.id] || {}).n || 0) + 1 }; store.set('ox', h); if (typeof srsUpdate === 'function') srsUpdate(o.id, v === o.answer); draw() };
  window.slNext = () => { const s = S[st.i]; if (s.kind === 'ox' && s.ans[st.r - 1] == null && !window.TTS_AUTO) return; if (st.r < total(s)) st.r++; else if (st.i < S.length - 1) { st.i++; st.r = S[st.i].kind === 'q' ? 0 : 1 } else if (window.courseAtEnd && courseAtEnd()) return; draw() };
  window.slPrev = () => { if (st.r > (S[st.i].kind === 'q' ? 0 : 1)) st.r--; else if (st.i > 0) { st.i--; st.r = total(S[st.i]) } draw() };
  el.onclick = e => { if (e.target.closest('.chip,button,a')) return; (e.clientX < window.innerWidth * 0.25 ? slPrev : slNext)() };
  let sx = null; el.ontouchstart = e => sx = e.touches[0].clientX;
  el.ontouchend = e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) { (dx < 0 ? slNext : slPrev)(); e.preventDefault() } sx = null };
  document.onkeydown = e => { if (!document.contains(el)) return; if (e.key === 'ArrowRight' || e.key === ' ') { slNext(); e.preventDefault() } if (e.key === 'ArrowLeft') slPrev() };
  draw();
}
// 比較カード: 「A側」「B側」「共通」に分けて表示（違う系統の要因を混ぜない）
function cmpUseful(s, k) {
  const tag = s.kind === 'causes' ? k.cmp.causes : k.cmp.results;
  return !!tag && k.cmp.sides.every(sd => s.items.some((_, i) => tag[i] === sd));
}
function cmpBody(s, r, k) {
  const tag = s.kind === 'causes' ? k.cmp.causes : k.cmp.results;
  const cls = s.kind === 'causes' ? 'cause' : 'result';
  const cell = i => i < r ? `<div class="sl-box ${cls}">${emph(s.items[i], k.id)}</div>` : '<div class="sl-box ghostbox">？</div>';
  const idx = side => s.items.map((_, i) => i).filter(i => tag[i] === side);
  const com = idx('共通');
  return `${com.length ? `<div class="sl-from">共通</div><div class="sl-causes">${com.map(cell).join('')}</div>` : ''}
    <div class="sl-cmp">${k.cmp.sides.map(sd => `<div><div class="sl-side">${esc(sd)}</div>${idx(sd).map(cell).join('') || '<div class="sub">—</div>'}</div>`).join('')}</div>
    ${r === s.items.length && s.kind === 'causes' ? '<div class="sl-hint">左右で何が違うかを比べよう</div>' : ''}`;
}
function nextCard(id) {
  const k = D.kn[id]; const same = D.knowledge.filter(x => x.g === k.g && x.pri <= (k.pri || 'C') && x.id !== id);
  const seen = store.get('seen', {}); const pool = same.filter(x => !seen[x.id]);
  const n = (pool.length ? pool : same)[Math.floor(Math.random() * (pool.length || same.length))];
  if (n) go('card/' + n.id);
}
