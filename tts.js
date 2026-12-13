// 読み上げ（Web Speech API・ブラウザ内蔵、無料）。スライド右上のスピーカーで ON。
// ON の間は、今のスライドを読み上げ → 読み終わったら少し待って自動で次へ（設定で変更可）。食事中など手を使わずに学べる。
// ○×・クイズは、問題を読む → 考える時間 → 答えと解説を読む（自動モードのときは選ばなくても進める）。
// 画面が暗くならないよう Wake Lock を使う（対応ブラウザのみ）。
const TTS = { on: false, utter: null, timer: null, lastKey: '', lock: null };
const ttsCfg = () => ({ rate: 1.1, auto: 'course', gap: 1200, think: 3500, stopQ: true, btn: true, ...(store.get('cfg', {}).tts || {}) });
// 自動で次へ: 'always' いつも / 'course' コースのときだけ / 'never' しない（古い設定の true/false も読める）
const ttsAuto = () => { const a = ttsCfg().auto; return a === true || a === 'always' || ((a === 'course' || a === undefined) && !!sessionStorage.getItem('geo:course')) };
function ttsVoice() {
  const vs = speechSynthesis.getVoices().filter(v => /^ja/i.test(v.lang));
  return vs.find(v => /Kyoko|Otoya|O-ren|Google|Nanami|Haruka/i.test(v.name)) || vs[0] || null;
}
// 読み上げる文: タイトル＋本文（図の中の文字・「？」の空欄・操作のヒント・前のステップは読まない）
function ttsText() {
  const sl = $v.querySelector('.slide'); if (!sl) return '';
  const body = sl.querySelector('.sl-body'); if (!body) return '';
  // 読まない部分（空欄・ヒント・前のステップ・図・表・番号）を一時的に隠して、見えている文字だけを読む
  const hide = [...body.querySelectorAll('.ghostbox,.sl-hint,.vsteps li.past,figure,.dg,.vmap,.vtab,.vsrc2,.tx-row.ghost,.flagb,svg,.vn,.lopts,.oxb')];
  const show = [...body.querySelectorAll('.tts-only')];
  hide.forEach(e => e.classList.add('tts-hide')); show.forEach(e => e.classList.add('tts-show'));
  let t = body.innerText;
  hide.forEach(e => e.classList.remove('tts-hide')); show.forEach(e => e.classList.remove('tts-show'));
  const title = (sl.querySelector('.sl-title') || {}).innerText || '';
  t = (title ? title + '\n' : '') + t;
  t = t.split(/\n+/).map(l => l.trim()).filter(l => l && !/^[？?]$/.test(l)).join('。');
  return t.replace(/[○◯]/g, 'まる').replace(/[×✕]/g, 'ばつ').replace(/[→⇒↓]/g, '、').replace(/[「」『』（）()]/g, ' ').replace(/\s+/g, ' ').replace(/[、。\s]*。[、。\s]*/g, '。').replace(/^[、。]+/, '').trim();
}
function ttsSpeak(text, done) {
  speechSynthesis.cancel(); clearTimeout(TTS.timer);
  if (!text) { done && done(); return }
  const u = new SpeechSynthesisUtterance(text); const v = ttsVoice(); if (v) u.voice = v;
  u.lang = 'ja-JP'; u.rate = ttsCfg().rate;
  u.onend = () => { if (TTS.utter === u) done && done() };
  TTS.utter = u; speechSynthesis.speak(u);
}
// 次へ進む（スライドの → ボタンを押すのと同じ）
function ttsNext() {
  const before = location.hash + '|' + ttsKey();
  window.TTS_AUTO = true;
  const b = $v.querySelector('.sl-nav .btn:last-child'); if (b) b.click();
  window.TTS_AUTO = false;
  setTimeout(() => { if (location.hash + '|' + ttsKey() === before) { ttsStop(); ttsToast('最後まで読みました') } }, 600);
}
const ttsKey = () => { const sl = $v.querySelector('.slide'); return sl ? (sl.querySelector('.sl-dots i.on') ? [...sl.querySelectorAll('.sl-dots i')].findIndex(i => i.classList.contains('on')) : '') + ':' + (sl.querySelector('.sl-body') || {}).innerText.length : '' };
function ttsRead() {
  if (!TTS.on) return;
  const key = location.hash + '|' + ttsKey(); if (key === TTS.lastKey) return; TTS.lastKey = key;
  const sl = $v.querySelector('.slide'); if (!sl) return;
  // ○×・クイズ: 答える前なら「問題 → 考える時間 → 答え」
  const q = sl.querySelector('[data-tts-answer]');
  const cf = ttsCfg(), auto = ttsAuto();
  if (q) {
    // ○×・クイズ: 問題を読んだら止まって答えを待つ（答えると画面が変わり、結果を読んで続きへ）
    if (cf.stopQ) { TTS.prev = ''; ttsSpeak(ttsText() + '。答えを選んでください'); return }
    ttsSpeak(ttsText(), () => { TTS.timer = setTimeout(() => ttsSpeak(q.dataset.ttsAnswer, () => { if (auto) TTS.timer = setTimeout(ttsNext, cf.gap) }), cf.think) });
    return;
  }
  // 同じスライドで項目が1つ増えただけなら、増えた部分だけ読む
  const full = ttsText(); let say = full;
  if (TTS.prev && full.startsWith(TTS.prev) && full.length > TTS.prev.length) say = full.slice(TTS.prev.length).replace(/^[、。]+/, '');
  TTS.prev = full;
  ttsSpeak(say, () => { if (auto) TTS.timer = setTimeout(ttsNext, cf.gap) });
}
async function ttsStart() {
  if (!('speechSynthesis' in window)) { ttsToast('この端末は読み上げに対応していません'); return }
  TTS.on = true; TTS.lastKey = ''; TTS.prev = ''; ttsBtns();
  try { if ('wakeLock' in navigator) TTS.lock = await navigator.wakeLock.request('screen') } catch {}
  ttsRead();
}
function ttsStop() {
  TTS.on = false; speechSynthesis.cancel(); clearTimeout(TTS.timer); ttsBtns();
  if (TTS.lock) { TTS.lock.release().catch(() => {}); TTS.lock = null }
}
function ttsToast(t) { if (typeof alertBox === 'function') alertBox(t) }
function ttsBtns() { document.querySelectorAll('.ttsb').forEach(b => { b.classList.toggle('on', TTS.on); b.innerHTML = ttsIcon() + `<span>${TTS.on ? '読み上げ中' : '読み上げ'}</span>` }) }
const ttsIcon = () => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/>${TTS.on ? '<path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>' : '<path d="M17 9l4 6M21 9l-4 6"/>'}</svg>`;
// スライドが出たらボタンを付け、内容が変わったら読む
new MutationObserver(() => {
  const top = $v.querySelector('.slide:not(.atlas):not(.aq) .sl-top');
  if (top && !top.querySelector('.ttsb') && ttsCfg().btn !== false) {
    const b = document.createElement('button'); b.className = 'ttsb'; b.type = 'button';
    b.onclick = e => { e.stopPropagation(); TTS.on ? ttsStop() : ttsStart() };
    const right = top.lastElementChild; top.insertBefore(b, right); ttsBtns();
  }
  // 教材が変わる間の「読み込み中」では止めない。スライドのない画面が3秒続いたら止める
  if (!$v.querySelector('.slide') && TTS.on) { clearTimeout(TTS._off); TTS._off = setTimeout(() => { if (!$v.querySelector('.slide')) ttsStop() }, 3000); return }
  clearTimeout(TTS._off);
  if (TTS.on) { clearTimeout(TTS._deb); TTS._deb = setTimeout(ttsRead, 250) }
}).observe($v, { childList: true, subtree: true });
document.addEventListener('visibilitychange', async () => { if (!document.hidden && TTS.on && 'wakeLock' in navigator) { try { TTS.lock = await navigator.wakeLock.request('screen') } catch {} } });
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => {};
