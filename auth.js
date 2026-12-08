// ログイン（Supabase Auth: IDとパスワードだけ）と学習記録の同期。
// - ID は内部で「ID@users.geo-thinking.app」というメール形式に変えて使う（メールアドレスは聞かない）
// - 学習記録（localStorage の geo:*）を public.geo_thinking_progress に1ユーザー1行で保存。RLS で本人の行しか読めない
// - ライブラリは使わず fetch で直接呼ぶ（アプリを軽くするため）
const SB_URL = 'https://vjragitztbvjctakkojv.supabase.co';
const SB_KEY = 'sb_publishable_8uFxzZW5H216HNsNex7C4w_8JkK9j-0';  // 公開用キー（RLS で守られる）
const ID_DOMAIN = 'users.geo-thinking.app';
const SYNC_SKIP = new Set(['geo:auth', 'geo:shist']);
const auth = {
  get s() { try { return JSON.parse(localStorage.getItem('geo:auth')) } catch { return null } },
  set s(v) { v ? localStorage.setItem('geo:auth', JSON.stringify(v)) : localStorage.removeItem('geo:auth') },
};
const idOk = id => /^[a-zA-Z0-9_-]{3,20}$/.test(id);
async function sbAuth(path, body) {
  const r = await fetch(`${SB_URL}/auth/v1/${path}`, { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.msg || j.error_description || j.message || j.error || `エラー ${r.status}`);
  return j;
}
const saveSession = (j, id) => { auth.s = { id, uid: j.user && j.user.id, at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000 } };
async function token() {
  const s = auth.s; if (!s) return null;
  if (Date.now() < s.exp - 60000) return s.at;
  try { const j = await sbAuth('token?grant_type=refresh_token', { refresh_token: s.rt }); saveSession(j, s.id); return j.access_token }
  catch { return null }
}
async function sbRest(method, query, body) {
  const t = await token(); if (!t) throw new Error('ログインが切れました');
  const r = await fetch(`${SB_URL}/rest/v1/geo_thinking_progress${query}`, { method, headers: { apikey: SB_KEY, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error(`同期エラー ${r.status}`);
  return method === 'GET' ? r.json() : null;
}
// ---- 記録の取り出し・合体 ----
const localData = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('geo:') && !SYNC_SKIP.has(k)) { try { o[k] = JSON.parse(localStorage.getItem(k)) } catch {} } } return o };
// 2台の記録を合わせる: 辞書は項目ごとに合体、数は大きい方、日付などの文字列は新しい方（辞書順で後ろ）
function mergeVal(a, b) {
  if (a == null) return b; if (b == null) return a;
  if (typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) { const o = { ...a }; for (const k in b) o[k] = mergeVal(a[k], b[k]); return o }
  if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b);
  if (typeof a === 'string' && typeof b === 'string') return a > b ? a : b;
  return b;
}
let _syncT = null, _syncing = false;
async function syncNow(pull = false) {
  if (!auth.s || _syncing) return; _syncing = true; authBadge('sync');
  try {
    let data = localData();
    if (pull) {
      const rows = await sbRest('GET', `?select=data&user_id=eq.${auth.s.uid}`);
      if (rows[0] && rows[0].data) { data = mergeVal(rows[0].data, data); for (const k in data) localStorage.setItem(k, JSON.stringify(data[k])) }
    }
    await sbRest('POST', '', { user_id: auth.s.uid, data, updated_at: new Date().toISOString() });
    localStorage.setItem('geo:auth:last', JSON.stringify(Date.now())); authBadge('ok');
  } catch (e) { authBadge('err', e.message) }
  _syncing = false;
}
// 記録が変わったら3秒後にまとめて保存
const _set = store.set;
store.set = (k, v) => { _set(k, v); if (auth.s && 'geo:' + k !== 'geo:auth') { clearTimeout(_syncT); _syncT = setTimeout(() => syncNow(false), 3000) } };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && auth.s) syncNow(false); if (document.visibilityState === 'visible' && auth.s) syncNow(true) });
// ---- 画面 ----
function authBadge(st, msg) {
  const b = document.getElementById('acct'); if (!b) return;
  const s = auth.s;
  b.innerHTML = s ? `${ic('user')}<span>${esc(s.id)}</span><i class="dot ${st || ''}" title="${esc(msg || '')}"></i>` : `${ic('user')}<span>ログイン</span>`;
}
function account() {
  const s = auth.s;
  if (s) {
    const last = JSON.parse(localStorage.getItem('geo:auth:last') || '0');
    $v.innerHTML = `<div class="hub-h" style="--sc:#8b5cf6">${ic('user')}<h1>アカウント</h1></div>
      <div class="acard"><div class="sub">ログイン中のID</div><div class="aid">${esc(s.id)}</div>
      <p class="sub">学習記録（読んだカード・○×の復習・連続日数など）は自動で保存され、同じIDでログインすればiPad・スマホ・PCで続きができます。${last ? `<br>最後に保存: ${new Date(last).toLocaleString('ja-JP')}` : ''}</p>
      <div class="row"><button class="btn" onclick="syncNow(true).then(()=>account())">今すぐ同期</button><button class="btn ghost" onclick="logout()">ログアウト</button></div></div>`;
    return;
  }
  $v.innerHTML = `<div class="hub-h" style="--sc:#8b5cf6">${ic('user')}<h1>ログイン</h1></div>
    <div class="acard"><p class="sub">ログインすると、学習記録が保存され、ほかの端末でも続きができます。ログインしなくても使えます。</p>
    <label class="fl">ID（半角英数字と _ - で3〜20文字）<input id="aid" autocomplete="username" autocapitalize="off" spellcheck="false"></label>
    <label class="fl">パスワード（6文字以上）<input id="apw" type="password" autocomplete="current-password"></label>
    <div id="amsg" class="sub" style="min-height:1.6em"></div>
    <div class="row"><button class="btn big" onclick="doLogin(false)">ログイン</button><button class="btn ghost" onclick="doLogin(true)">新しく登録</button></div>
    <p class="sub" style="margin-top:14px">※ パスワードを忘れると戻せません（メールアドレスを登録しないため）。IDとパスワードは控えておいてください。</p></div>`;
}
async function doLogin(signup) {
  const id = document.getElementById('aid').value.trim(), pw = document.getElementById('apw').value, m = document.getElementById('amsg');
  if (!idOk(id)) { m.textContent = 'IDは半角英数字（と _ -）で3〜20文字にしてください'; return }
  if (pw.length < 6) { m.textContent = 'パスワードは6文字以上にしてください'; return }
  const email = `${id.toLowerCase()}@${ID_DOMAIN}`;
  m.textContent = signup ? '登録しています…' : 'ログインしています…';
  try {
    let j;
    if (signup) {
      // 登録はデータベース側の関数で（メール確認なしで、IDとパスワードだけで作る）
      const r = await fetch(`${SB_URL}/rest/v1/rpc/geo_thinking_create_account`, { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_username: id, p_password: pw }) });
      if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.message || `登録エラー ${r.status}`) }
    }
    j = await sbAuth('token?grant_type=password', { email, password: pw });
    saveSession(j, id); await syncNow(true); authBadge('ok'); go('home');
  } catch (e) {
    const t = String(e.message);
    m.textContent = /already registered|already exists|user_already_exists/i.test(t) ? 'このIDはすでに使われています。別のIDにするか、ログインしてください'
      : /invalid login|invalid_credentials|Invalid/i.test(t) ? 'IDかパスワードが違います' : '失敗しました: ' + t;
  }
}
async function logout() { await syncNow(false); auth.s = null; authBadge(); go('home') }
// ナビにアカウントボタンを足す
(function () {
  ICON.user = '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>';
  const nav = document.getElementById('tabs');
  const b = document.createElement('button'); b.id = 'acct'; b.dataset.v = 'account'; b.style.setProperty('--sc', '#8b5cf6'); nav.appendChild(b); authBadge();
  VIEW_HUB.account = 'account';
  const _r = route;
  route = function () { const v = (location.hash.slice(1) || 'home').split('/')[0]; if (v === 'account') return withTab('account', account); _r() };
  window.removeEventListener('hashchange', _r); window.addEventListener('hashchange', route);
  if (auth.s) setTimeout(() => syncNow(true), 1500);
})();
