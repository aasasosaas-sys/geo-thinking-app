// 「やった」印（花丸）と「まだ／やった」の絞り込み。並び順は変えない。
// 記録: store 'done' = { kind: { id: 日時 } }。kind = card / guide / diag / vis / lab / tp
const doneAll = () => store.get('done', {});
const isDone = (k, id) => !!((doneAll()[k] || {})[id]);
function setDone(k, id, v = true) {
  const d = doneAll(); d[k] = d[k] || {};
  if (v) { if (!d[k][id]) d[k][id] = Date.now() } else delete d[k][id];
  store.set('done', d);
}
// 花丸（赤い渦巻き＋花びら）
const HANAMARU = (() => {
  const petals = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2, b = (i + 1) / 10 * Math.PI * 2, r = 17, R = 23;
    const p = t => [24 + r * Math.cos(t), 24 + r * Math.sin(t)], m = (a + b) / 2;
    return `${i ? '' : `M${p(a).join(',')}`} Q${(24 + R * Math.cos(m)).toFixed(1)},${(24 + R * Math.sin(m)).toFixed(1)} ${p(b).map(v => v.toFixed(1)).join(',')}` }).join(' ');
  return `<svg viewBox="0 0 48 48" class="hmsvg"><path d="${petals}" fill="none" stroke="#e23b3b" stroke-width="2.6" stroke-linejoin="round"/><path d="M24 12a12 12 0 1 1-11.3 8M24 17a7 7 0 1 1-6.6 4.7M24 21.5a2.6 2.6 0 1 1-2.4 1.6" fill="none" stroke="#e23b3b" stroke-width="2.6" stroke-linecap="round"/></svg>`;
})();
const dnCls = (k, id) => ` dn-item${isDone(k, id) ? ' is-done' : ''}`;
const dnBadge = (k, id) => isDone(k, id) ? `<span class="hm" title="やった">${HANAMARU}</span>` : '';
// 絞り込み（すべて・まだ・やった）: 一覧に .dn-item があれば、その上に自動でタブを出す
const dfGet = () => store.get('df', 'all');
function dfApply() {
  const f = dfGet(); if ($v.dataset.df !== f) $v.dataset.df = f;
  // 一覧が絞り込み表示の場合（知識カード）は、元の件数をその要素から読む
  const src = $v.querySelector('[data-dfall]');
  const all = src ? +src.dataset.dfall : $v.querySelectorAll('.dn-item').length, dn = src ? +src.dataset.dfdone : $v.querySelectorAll('.dn-item.is-done').length;
  const bar = $v.querySelector('.dnbar'); if (!bar) return;
  const html = [['all', `すべて ${all}`], ['todo', `まだ ${all - dn}`], ['done', `やった ${dn}`]].map(([k, t]) => `<button class="${f === k ? 'on' : ''}" onclick="event.stopPropagation();store.set('df','${k}');if($v.querySelector('[data-dfall]')&&window.dfHook)dfHook();dfApply()">${k === 'done' ? HANAMARU : ''}${t}</button>`).join('');
  if (bar.dataset.h !== html) { bar.dataset.h = html; bar.innerHTML = html }
}
// 一覧に .dn-item があれば、最初の見出し（または一覧）の前にタブを出す
new MutationObserver(() => {
  const first = $v.querySelector('.dn-item');
  if (!first) { delete $v.dataset.df; return }
  if (!$v.querySelector('.dnbar')) {
    const kids = [...$v.children]; const at = kids.find(c => c.tagName === 'H2' || c.classList.contains('dn-item') || c.querySelector('.dn-item'));
    const bar = document.createElement('div'); bar.className = 'segtabs dnbar'; $v.insertBefore(bar, at);
  }
  dfApply();
}).observe($v, { childList: true, subtree: true });
