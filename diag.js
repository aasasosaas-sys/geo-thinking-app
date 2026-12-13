// 模式図スライド：1枚のSVGを、タップごとに data-step の要素を描き足して「考える順番」に見せる。
// データ: data/diagrams.json（database/diagrams/DG-*.svg と台本 .json から build_app_data.py が作る。AI作成→AI検証済み）
const dgFor = kid => (D.diagrams || []).filter(L => (L.kn || []).includes(kid)).sort((a, b) => a.kn.length - b.kn.length);
function dgHTML(L, j) {
  const n = L.steps.length;
  const steps = L.steps.slice(0, j + 1).map((s, i) => i === j ? `<li class="on"><span class="vn">${j + 1}/${n}</span>${emph(s.say, L.id)}</li>` : `<li class="past"><span class="vn">${i + 1}</span>${emph(s.say, L.id)}</li>`).join('');
  return `<div class="vwrap"><div class="vfig"><div class="dg" data-id="${L.id}"><div class="dg-wait"></div></div></div><ol class="vsteps">${steps}</ol></div>`;
}
// SVG本体は data/dg/<id>.svg を必要なときだけ読む（1回読んだら覚えておく）
const _dgSvg = {};
const dgSvg = id => _dgSvg[id] || (_dgSvg[id] = fetch(`data/dg/${id}.svg?v=${DATA_V}`).then(r => r.text()));
// 次に開きそうな図を先に読んでおく
const dgPrefetch = ids => ids.forEach(id => setTimeout(() => dgSvg(id), 300));
async function dgRender(root, j) {
  const box = root.querySelector('.dg'); if (!box) return;
  if (!box.querySelector('svg')) { const t = await dgSvg(box.dataset.id); if (!document.contains(box)) return; box.innerHTML = t }
  const svg = box.querySelector('svg'); if (!svg) return;
  svg.removeAttribute('width'); svg.removeAttribute('height');
  svg.querySelectorAll('[data-step]').forEach(e => { const k = +e.getAttribute('data-step'); e.style.display = k <= j + 1 ? '' : 'none'; e.classList.toggle('dgnew', k === j + 1) });
  const st = root.querySelector('.vsteps'); if (st) st.scrollTop = st.scrollHeight;
}
function diag(id) {
  const LS = D.diagrams || [], L = LS.find(x => x.id === id);
  if (!L) {
    const gs = [...new Set(LS.map(x => x.g))];
    $v.innerHTML = `<h1>図で考える</h1><p class="sub">地形のでき方・気候のしくみ・立地や都市のモデルを、模式図に1つずつ描き足しながら考えます。${LS.length}枚。</p>
      ${gs.map(g => `<h2>${esc(g)}</h2><div class="grid big">${LS.filter(x => x.g === g).map(x => `<div class="card click tile${dnCls('diag', x.id)}" onclick="go('diag/${x.id}')">${dnBadge('diag', x.id)}<div class="tt">${esc(x.title)}</div><div class="sub">${esc(x.q || '')}</div></div>`).join('')}</div>`).join('')}`;
    return;
  }
  let p = -1; const n = L.steps.length; dgSvg(L.id);
  $v.innerHTML = `<div class="slide" id="dslide"><div class="sl-top"><button class="back" onclick="event.stopPropagation();go('home')">← ホーム</button><div class="sl-dots" id="ddots"></div><span></span></div>
    <div class="sl-title">${esc(L.title)}</div><div class="sl-body" id="dbody"></div>
    <div class="sl-nav"><button class="btn ghost" onclick="event.stopPropagation();dPrev()">←</button><span class="sub">タップ / スワイプで進む</span><button class="btn" onclick="event.stopPropagation();dNext()">→</button></div></div>`;
  const body = document.getElementById('dbody');
  const draw = () => {
    document.getElementById('ddots').innerHTML = [-1, ...Array(n + 1).keys()].map(i => `<i class="${i === p ? 'on' : i < p ? 'done' : ''}"></i>`).join('');
    if (p < 0) { body.innerHTML = `<div class="sl-q">${emph(L.q || L.title, L.id)}</div><div class="sl-hint">頭の中で図を思い浮かべてからタップ</div>`; return }
    if (p >= n) {
      setDone('diag', L.id);
      const i = LS.indexOf(L), nx = LS[(i + 1) % LS.length];
      body.innerHTML = `<h3>まとめ</h3><div class="sl-box result">${emph(L.sum || '', L.id)}</div><h3>関係する知識カード</h3><div>${(L.kn || []).map(chipKN).join('')}</div>
        <div class="row" style="margin-top:14px"><button class="btn" onclick="event.stopPropagation();go('diag/${nx.id}')">次の図</button><button class="btn ghost" onclick="event.stopPropagation();go('diag')">一覧</button></div>`; return
    }
    body.innerHTML = dgHTML(L, p); dgRender(body, p);
  };
  window.dNext = () => { if (p < n) { p++; draw() } else if (window.courseAtEnd) courseAtEnd() };
  window.dPrev = () => { if (p > -1) { p--; draw() } };
  const el = document.getElementById('dslide');
  el.onclick = e => { if (e.target.closest('.chip,button,a,select')) return; (e.clientX < innerWidth * 0.2 ? dPrev : dNext)() };
  let sx = null; el.ontouchstart = e => sx = e.touches[0].clientX; el.ontouchend = e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) (dx < 0 ? dNext : dPrev)(); sx = null };
  document.onkeydown = e => { if (!document.contains(el)) return; if (e.key === 'ArrowRight' || e.key === ' ') { dNext(); e.preventDefault() } if (e.key === 'ArrowLeft') dPrev() };
  draw();
}
