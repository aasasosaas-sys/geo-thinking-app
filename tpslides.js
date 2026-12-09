// 思考の型のスライド解説（#tps/<id>）。従来の詳しいページ（#type/<id>）も残す。
// 流れ: 何をする型？ → どんな手がかりで使う？ → 手順 → 実際の過去問でどこで使うか → よくある失敗・使わない場面 → まとめ
function tpSlides(id) {
  const p = D.tp[id]; if (!p) return types();
  const nn = a => (a || []).filter(x => x && String(x).trim() && !/^[—-]$/.test(String(x).trim()));
  // 実例: この型を使う過去問のうち、手順が多くて流れが見えるものを選ぶ
  const ex = [...(D.drillByTp[id] || [])].map(q => D.drills.find(d => d.id === q)).filter(Boolean).sort((a, b) => b.steps.length - a.steps.length || b.year - a.year)[0];
  const S = [];
  S.push({ kind: 'q', title: '思考の型', n: 1 });
  // この型専用の模式図（考え方を図にしたもの）
  (D.diagrams || []).filter(L => (L.tp || []).includes(id)).slice(0, 2).forEach(L => { dgSvg(L.id); S.push({ kind: 'diag', title: '図で考える：' + L.title, items: L.steps, L }) });
  if (nn(p.triggers).length) S.push({ kind: 'boxes', title: 'こんな手がかりを見たら使う', items: nn(p.triggers), cls: 'cause', foot: p.use ? `使う場面: ${p.use}` : '' });
  if (nn(p.steps).length) S.push({ kind: 'flow', title: '手順', items: nn(p.steps) });
  // 過去問での使い方: 場面 → 見るところ → やること → わかること（tpex.json。なければ解く順番だけ見せる）
  const exs = ((D.tpex || {})[id] || []).map(e => ({ ...e, d: D.drills.find(x => x.id === e.q) })).filter(e => e.d);
  if (exs.length) exs.slice(0, 2).forEach((e, i) => S.push({ kind: 'ex2', title: `過去問ではこう使う（${i + 1}）`, e }));
  else if (ex) S.push({ kind: 'ex', title: '実際の問題ではこう使う', q: ex, n: 3 });
  const fails = [...nn(p.fails).map(f => ['warn', f]), ...(p.avoid ? [['step', '使わない方がよい場面: ' + p.avoid]] : []), ...(p.limits ? [['step', '限界: ' + p.limits]] : [])];
  if (fails.length) S.push({ kind: 'fails', title: 'よくある失敗・注意', items: fails });
  if (nn(p.evid).length) S.push({ kind: 'boxes', title: '判断材料にするもの', items: nn(p.evid), cls: 'result' });
  S.push({ kind: 'end', title: 'まとめ', n: 0 });
  const total = s => s.kind === 'q' ? 1 : s.kind === 'ex' ? 3 : s.kind === 'ex2' ? 4 : s.kind === 'end' ? 0 : s.items.length;
  const st = { i: 0, r: 0 };
  const body = () => {
    const s = S[st.i], r = st.r;
    if (s.kind === 'q') return `<div class="tp-up"><span class="tag">${esc(p.up)}</span><span class="tag">${esc(p.low || '')}</span><span class="sub">過去問 ${p.freq}問で使用</span></div>
      <div class="sl-q">${esc(p.name)}</div>` + (r ? `<div class="sl-ans">${emph(p.def_ || '', id)}${p.principle && p.principle !== p.def_ ? `<div class="tp-pr">${emph(p.principle, id)}</div>` : ''}</div>` : `<div class="sl-hint">どんな考え方か、頭の中で説明してからタップ</div>`);
    if (s.kind === 'diag') return dgHTML(s.L, r - 1);
    if (s.kind === 'boxes') return `<div class="sl-causes">${s.items.slice(0, r).map(c => `<div class="sl-box ${s.cls}">${emph(c, id)}</div>`).join('')}${Array(s.items.length - r).fill('<div class="sl-box ghostbox">？</div>').join('')}</div>${r === s.items.length && s.foot ? `<div class="sl-hint">${esc(s.foot)}</div>` : ''}`;
    if (s.kind === 'flow') return `<div class="sl-flow">${s.items.slice(0, r).map((c, i) => `${i ? '<div class="sl-arrow">↓</div>' : ''}<div class="sl-box step"><span class="tp-no">${i + 1}</span>${emph(c, id)}</div>`).join('')}${r < s.items.length ? '<div class="sl-arrow">↓</div><div class="sl-box ghostbox">？</div>' : ''}</div>`;
    if (s.kind === 'ex') {
      const q = s.q;
      return `<div class="tp-ex"><div class="tp-exh"><span class="tag">${esc(qLabel(q.id))}</span>${q.rate ? `<span class="sub">正答率 ${Math.round(q.rate * 100)}%</span>` : ''}</div>
        <div class="tp-stem">${esc(q.stem.length > 230 ? q.stem.slice(0, 230) + '…' : q.stem)}</div></div>
        ${r >= 2 ? `<div class="sl-hint">この問題を解く順番（この型は <b class="em-c">オレンジ</b>）</div><div class="tp-chain">${q.steps.map((x, i) => `${i ? '<div class="sl-arrow">↓</div>' : ''}<div class="sl-box ${x.tp === id ? 'tp-me' : 'dim'}"><b>${esc(x.name)}</b>${x.purpose ? `<div class="sub">${esc(x.purpose)}</div>` : ''}</div>`).join('')}</div>` : '<div class="sl-hint">この問題で、どこでこの型を使うだろう？ タップ</div>'}
        ${r >= 3 && (q.cues || []).length ? `<div class="sl-hint">手がかり</div><div class="sl-flow">${q.cues.slice(0, 3).map(c => `<div class="sl-box result">${emph(c, id)}</div>`).join('')}</div>` : ''}`;
    }
    if (s.kind === 'ex2') {
      const e = s.e, q = e.d;
      const box = (lab, cls, html, show) => show ? `<div class="tx-row ${cls}"><div class="tx-lab">${lab}</div><div class="tx-c">${html}</div></div>` : `<div class="tx-row ghost"><div class="tx-lab">${lab}</div><div class="tx-c">？</div></div>`;
      return `<div class="tp-ex"><div class="tp-exh"><span class="tag">${esc(qLabel(q.id))}</span>${q.rate ? `<span class="sub">正答率 ${Math.round(q.rate * 100)}%</span>` : ''}</div>
          <div class="tp-stem">${esc(q.stem.length > 200 ? q.stem.slice(0, 200) + '…' : q.stem)}</div></div>
        <div class="tx">
          ${box('場面', 'sc', emph(e.scene || '', id), r >= 1)}
          ${box('見るところ', 'lk', emph(e.look, id), r >= 2)}
          ${box('やること', 'dd', `<ol>${(Array.isArray(e.do) ? e.do : [e.do]).map(x => `<li>${emph(x, id)}</li>`).join('')}</ol>`, r >= 3)}
          ${box('わかること', 'fd', emph(e.find, id), r >= 4)}
        </div>
        ${r >= 4 ? `<div class="row" style="margin-top:10px"><button class="btn ghost" onclick="event.stopPropagation();go('drill/${q.id}')">この問題を解いてみる</button></div>` : ''}`;
    }
    if (s.kind === 'fails') return `<div class="sl-flow">${s.items.slice(0, r).map(([c, t]) => `<div class="sl-box ${c}">${emph(t, id)}</div>`).join('')}${r < s.items.length ? '<div class="sl-box ghostbox">タップで次</div>' : ''}</div>`;
    setDone('tp', id);
    const kns = (D.knByTp[id] || []).map(k => D.kn[k]).filter(Boolean).sort((a, b) => b.freq - a.freq).slice(0, 10);
    const nd = (D.drillByTp[id] || new Set()).size, i = D.patterns.indexOf(p), nx = D.patterns[(i + 1) % D.patterns.length];
    return `<div class="sl-box result"><b>${esc(p.name)}</b><div>${emph(p.principle || p.def_ || '', id)}</div></div>
      ${nn(p.apps).length ? `<h3>ほかの場面でも使える</h3><div>${nn(p.apps).map(a => `<span class="chip" style="cursor:default">${esc(a)}</span>`).join('')}</div>` : ''}
      <h3>この型と一緒に使う知識</h3><div>${kns.map(k => chipKN(k.id)).join('') || '<span class="sub">—</span>'}</div>
      <div class="row" style="margin-top:16px"><button class="btn" ${nd ? '' : 'disabled'} onclick="event.stopPropagation();startDrill({tp:'${id}'})">この型で練習（${nd}問）</button>
      <button class="btn ghost" onclick="event.stopPropagation();go('tps/${nx.id}')">次の型</button><button class="btn ghost" onclick="event.stopPropagation();go('type/${id}')">詳しいページ</button></div>`;
  };
  const el = document.createElement('div'); el.className = 'slide';
  $v.innerHTML = ''; $v.appendChild(el);
  const draw = () => {
    const s = S[st.i];
    el.innerHTML = `<div class="sl-top"><button class="back" onclick="event.stopPropagation();history.back()">← 戻る</button>
      <div class="sl-dots">${S.map((_, i) => `<i class="${i === st.i ? 'on' : i < st.i ? 'done' : ''}"></i>`).join('')}</div><span class="tag ${p.pri === 'A' ? 'pri-A' : ''}">${p.pri}</span></div>
      <div class="sl-title">${esc(s.title)}</div><div class="sl-body">${body()}</div>
      <div class="sl-nav"><button class="btn ghost" onclick="event.stopPropagation();tpPrev()">←</button><span class="sub">${st.i + 1} / ${S.length}・タップ / スワイプで進む</span><button class="btn" onclick="event.stopPropagation();tpNext()">→</button></div>`;
    if (s.kind === 'diag' && st.r) dgRender(el.querySelector('.sl-body'), st.r - 1);
  };
  const first = s => s.kind === 'q' ? 0 : s.kind === 'end' ? 0 : 1;
  window.tpNext = () => { const s = S[st.i]; if (st.r < total(s)) st.r++; else if (st.i < S.length - 1) { st.i++; st.r = first(S[st.i]) } else if (window.courseAtEnd && courseAtEnd()) return; draw() };
  window.tpPrev = () => { if (st.r > first(S[st.i])) st.r--; else if (st.i > 0) { st.i--; st.r = total(S[st.i]) } draw() };
  el.onclick = e => { if (e.target.closest('.chip,button,a')) return; (e.clientX < innerWidth * 0.25 ? tpPrev : tpNext)() };
  let sx = null; el.ontouchstart = e => sx = e.touches[0].clientX;
  el.ontouchend = e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) { (dx < 0 ? tpNext : tpPrev)(); e.preventDefault() } sx = null };
  document.onkeydown = e => { if (!document.contains(el)) return; if (e.key === 'ArrowRight' || e.key === ' ') { tpNext(); e.preventDefault() } if (e.key === 'ArrowLeft') tpPrev() };
  draw();
}
