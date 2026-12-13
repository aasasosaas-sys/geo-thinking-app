// 地図で勝負（#battle）: 部屋を立てて、同じ問題を地図で答え合う。Supabase の geo_battle_rooms / geo_battle_players を1秒ごとに読む（ログインが必要）。
// 得点: 正解 1000点 − 答えるまでの秒数×20（最大500点まで減る）。惜しい（判定距離の8倍以内）は近さに応じて最大400点（国も都市も）。ヒントは1対戦で3回まで。
const BT = { code: null, room: null, players: [], timer: 0, me: null, qShown: -1, qSeenAt: 0, answered: {}, cd: 0 };
const B_LIMIT = { tapCity: 25, tapCountry: 25, featCity: 45, featCountry: 45 };
async function sbT(table, method, query = '', body, prefer) {
  const t = await token(); if (!t) throw new Error('ログインが必要です');
  const r = await fetch(`${SB_URL}/rest/v1/${table}${query}`, { method, headers: { apikey: SB_KEY, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json', Prefer: prefer || 'return=representation' }, body: body && JSON.stringify(body) });
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw Object.assign(new Error(e.message || `エラー ${r.status}`), { status: r.status, code: e.code }) }
  return r.status === 204 ? null : r.json().catch(() => null);
}
// 問題の参照（地域・国・都市の番号）→ クイズで使う形に
function bItem(q) {
  const r = D.atlas.regions[q.ri], c = r.countries[q.ci];
  return q.ti == null ? { ...c, region: r } : { ...c.cities[q.ti], country: c, region: r };
}
function bPickQuestions(scope, mode, n) {
  AQ.scope = scope; AQ.mode = mode;
  const isCity = /City/.test(mode), refs = [];
  D.atlas.regions.forEach((r, ri) => r.countries.forEach((c, ci) => {
    const jp = c.name === '日本', ok = scope === 'all' || (scope === 'jp' && jp) || (scope === 'nojp' && !jp) || scope === r.key; if (!ok) return;
    if (isCity) (c.cities || []).forEach((t, ti) => { if (!/^feat/.test(mode) || (t.asked || []).length) refs.push({ ri, ci, ti }) });
    else if (!jp) refs.push({ ri, ci });
  }));
  return shuffle(refs).slice(0, n);
}
function battle() {
  clearInterval(BT.timer); AQ.battle = null;
  if (!auth.s) { $v.innerHTML = `<div class="hub-h" style="--sc:#e8743b">${ic('vis')}<h1>地図で勝負</h1></div><div class="acard"><b>対戦にはログインが必要です</b><p class="sub">IDとパスワードだけで登録できます。</p><button class="btn" onclick="go('settings')">ログインする</button></div>`; return }
  const regs = D.atlas.regions;
  BT.set = BT.set || { scope: 'all', mode: 'tapCity', n: 10 };
  const S = BT.set;
  $v.innerHTML = `<div class="hub-h" style="--sc:#e8743b">${ic('vis')}<h1>地図で勝負</h1></div>
    <div class="bt-grid">
      <div class="acard"><h2 style="margin-top:0">部屋に入る</h2><p class="sub">友だちから聞いた4桁の部屋番号を入れてください。</p>
        <label class="fl">部屋番号<input id="bcode" inputmode="numeric" maxlength="4" placeholder="例: 4821"></label>
        <div id="bjmsg" class="sub" style="min-height:1.4em"></div><button class="btn big" onclick="bJoin()">入る</button></div>
      <div class="acard"><h2 style="margin-top:0">部屋を立てる</h2>
        <div class="sw-t">範囲</div><div class="segtabs">${[['all', 'すべて'], ['jp', '日本だけ'], ['nojp', '日本以外'], ...regs.filter(r => r.key !== 'jp').map(r => [r.key, r.name])].map(([k, t]) => `<button class="${S.scope === k ? 'on' : ''}" onclick="BT.set.scope='${k}';if('${k}'==='jp'&&/Country/.test(BT.set.mode))BT.set.mode='tapCity';battle()">${t}</button>`).join('')}</div>
        <div class="sw-t">問題</div><div class="segtabs">${AQ_MODES.map(([k, t]) => `<button class="${S.mode === k ? 'on' : ''}" ${S.scope === 'jp' && /Country/.test(k) ? 'disabled' : ''} onclick="BT.set.mode='${k}';battle()">${t}</button>`).join('')}</div>
        <div class="sw-t">問題数</div><div class="segtabs">${[5, 10, 15].map(n => `<button class="${S.n === n ? 'on' : ''}" onclick="BT.set.n=${n};battle()">${n}問</button>`).join('')}</div>
        <div id="bcmsg" class="sub" style="min-height:1.4em"></div><button class="btn big" onclick="bCreate()">部屋を立てる</button></div>
    </div>
    <p class="sub" style="margin-top:14px">ルール：全員に同じ問題が出ます。地図に印を置いて「ここで決定」。正解は1000点（答えが遅いほど減る、最大−500点）、惜しいときは近さに応じて最大400点。ヒントは1対戦で3回まで増やせます。</p>`;
}
const myName = () => (auth.s && auth.s.id) || 'わたし';
async function bCreate() {
  const m = document.getElementById('bcmsg'); m.textContent = '部屋を作っています…';
  const S = BT.set, qs = bPickQuestions(S.scope, S.mode, S.n);
  if (!qs.length) { m.textContent = 'この範囲では問題が作れません'; return }
  for (let k = 0; k < 6; k++) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    try {
      await sbT('geo_battle_rooms', 'POST', '', { code, host: auth.s.uid, settings: S, questions: qs, state: 'lobby', q_index: -1 });
      await sbT('geo_battle_players', 'POST', '', { room: code, user_id: auth.s.uid, name: myName() }, 'resolution=merge-duplicates,return=minimal');
      bEnter(code); return;
    } catch (e) { if (e.status !== 409) { m.textContent = '作れませんでした: ' + e.message; return } }
  }
  m.textContent = '部屋番号がいっぱいです。もう一度押してください';
}
async function bJoin() {
  const code = document.getElementById('bcode').value.trim(), m = document.getElementById('bjmsg');
  if (!/^\d{4}$/.test(code)) { m.textContent = '4桁の数字を入れてください'; return }
  try {
    const rs = await sbT('geo_battle_rooms', 'GET', `?code=eq.${code}&select=state`);
    if (!rs.length) { m.textContent = 'その部屋は見つかりません'; return }
    if (rs[0].state !== 'lobby') { m.textContent = 'その部屋はもう始まっています'; return }
    await sbT('geo_battle_players', 'POST', '', { room: code, user_id: auth.s.uid, name: myName() }, 'resolution=merge-duplicates,return=minimal');
    bEnter(code);
  } catch (e) { m.textContent = '入れませんでした: ' + e.message }
}
function bEnter(code) {
  BT.code = code; BT.qShown = -1; BT.answered = {}; BT.hints = 3; BT.lastState = null;
  history.replaceState(null, '', '#battle/' + code);
  clearInterval(BT.timer); BT.room = null; BT.tn = 0; BT.timer = setInterval(bTick, 1000); bPoll();
}
const isHost = () => BT.room && auth.s && BT.room.host === auth.s.uid;
// 軽量化: 通信は2秒おき（画面が隠れていれば5秒おき）、毎秒は通信なしで残り時間だけ更新
function bTick() {
  BT.tn = (BT.tn || 0) + 1;
  if (!BT.room || BT.tn % (document.hidden ? 5 : 2) === 0) return bPoll();
  const R = BT.room; if (R.state === 'playing' || R.state === 'reveal') { if (BT.qShown === R.q_index) bUpdate(); if (isHost()) bHostTick() }
}
async function bPoll() {
  if (BT.busy) return; BT.busy = true; try { await bPoll1() } finally { BT.busy = false }
}
async function bPoll1() {
  if (!BT.code || !/^#battle/.test(location.hash)) { clearInterval(BT.timer); AQ.battle = null; return }
  try {
    const slim = BT.room && BT.room.questions && BT.room.state !== 'lobby' && BT.room.state !== 'done'; // 問題の一覧は最初の1回だけ読む
    const [rs, ps] = await Promise.all([sbT('geo_battle_rooms', 'GET', `?code=eq.${BT.code}${slim ? '&select=code,host,settings,state,q_index,q_started_at' : ''}`), sbT('geo_battle_players', 'GET', `?room=eq.${BT.code}&select=user_id,name,score,answers&order=joined_at`)]);
    if (!rs.length) { clearInterval(BT.timer); $v.innerHTML = '<p>部屋がなくなりました。</p><button class="btn" onclick="battle()">戻る</button>'; return }
    BT.room = slim ? { ...BT.room, ...rs[0] } : rs[0]; BT.players = ps || [];
  } catch (e) { return }
  const R = BT.room;
  if (R.state === 'lobby') return bLobby();
  if (R.state === 'done') return bDone();
  // 出題中・答え合わせ
  if (BT.qShown !== R.q_index) bShowQ();
  bUpdate();
  if (isHost()) bHostTick();
}
function bLobby() {
  AQ.battle = null;
  if (BT.lastState === 'lobby' && document.getElementById('blist')) { document.getElementById('blist').innerHTML = bPlayerList(); return }
  BT.lastState = 'lobby';
  const S = BT.room.settings || {};
  $v.innerHTML = `<div class="hub-h" style="--sc:#e8743b">${ic('vis')}<h1>部屋 ${esc(BT.code)}</h1></div>
    <div class="acard"><div class="sub">友だちにこの番号を伝えてください</div><div class="bcode">${esc(BT.code)}</div>
      <div class="sub">${esc((AQ_MODES.find(m => m[0] === S.mode) || [])[1] || '')}・${S.n}問</div>
      <h3>参加している人</h3><div id="blist">${bPlayerList()}</div>
      <div class="row" style="margin-top:14px">${isHost() ? `<button class="btn big" onclick="bStart()">${ic('play')}スタート</button>` : '<span class="sub">部屋を立てた人がスタートするのを待っています…</span>'}<button class="btn ghost" onclick="bLeave()">部屋を出る</button></div></div>`;
}
const bPlayerList = () => BT.players.map(p => `<span class="chip" style="cursor:default">${esc(p.name)}${BT.room && p.user_id === BT.room.host ? '（部屋主）' : ''}</span>`).join('') || '<span class="sub">まだいません</span>';
async function bStart() { await sbT('geo_battle_rooms', 'PATCH', `?code=eq.${BT.code}`, { state: 'playing', q_index: 0, q_started_at: new Date().toISOString() }, 'return=minimal'); bPoll() }
async function bLeave() {
  clearInterval(BT.timer);
  try { if (isHost()) await sbT('geo_battle_rooms', 'DELETE', `?code=eq.${BT.code}`, null, 'return=minimal'); else await sbT('geo_battle_players', 'DELETE', `?room=eq.${BT.code}&user_id=eq.${auth.s.uid}`, null, 'return=minimal') } catch {}
  BT.code = null; AQ.battle = null; go('battle'); battle();
}
// 出題: クイズ画面をそのまま使う（ヘッダーに残り時間と順位、答えたら得点を送る）
function bShowQ() {
  const R = BT.room, q = R.questions[R.q_index]; if (!q) return;
  BT.qShown = R.q_index; BT.qSeenAt = Date.now(); BT.lastState = 'q';
  const S = R.settings || {}; AQ.mode = S.mode; AQ.scope = S.scope; AQ.list = [bItem(q)]; AQ.i = 0; AQ.score = 0; AQ.log = [];
  AQ.battle = {
    head: () => `<div class="sl-top"><button class="back" onclick="event.stopPropagation();bLeave()">← 出る</button><div class="aq-prog">部屋 ${esc(BT.code)}・${R.q_index + 1} / ${R.questions.length}</div><div class="bt-time" id="btime"></div></div>`,
    onAnswer: a => bSubmit(a),
  };
  aqQ();
  const side = document.querySelector('.aq-side') || document.querySelector('.slide.aq');
  const sb = document.createElement('div'); sb.className = 'bt-board'; sb.id = 'bboard'; side.appendChild(sb);
}
async function bSubmit(a) {
  const R = BT.room, qi = R.q_index; if (BT.answered[qi]) return; BT.answered[qi] = true;
  const secs = (Date.now() - BT.qSeenAt) / 1000, isCity = /City/.test(R.settings.mode);
  let pts = 0;
  if (a && a.ok) pts = Math.round(1000 - Math.min(500, secs * 20));
  else if (a && a.dist <= a.thr * AQ_NEAR) pts = Math.max(20, Math.round(400 * (1 - a.dist / (a.thr * AQ_NEAR))));
  const me = BT.players.find(p => p.user_id === auth.s.uid) || { score: 0, answers: {} };
  const answers = { ...(me.answers || {}), [qi]: { pts, dist: a ? a.dist : null, ok: !!(a && a.ok), t: Math.round(secs) } };
  try { await sbT('geo_battle_players', 'PATCH', `?room=eq.${BT.code}&user_id=eq.${auth.s.uid}`, { answers, score: (me.score || 0) + pts }, 'return=minimal') } catch {}
  const w = document.getElementById('bwait'); if (w) w.innerHTML = `<b style="color:var(--acc2)">+${pts}点</b>　ほかの人の答えを待っています…`;
}
// 残り時間・みんなの状況
function bUpdate() {
  const R = BT.room, qi = R.q_index, lim = B_LIMIT[R.settings.mode] || 25;
  const left = Math.max(0, Math.ceil(lim - (Date.now() - BT.qSeenAt) / 1000));
  const t = document.getElementById('btime'); if (t) t.innerHTML = R.state === 'reveal' ? '答え合わせ' : `残り <b>${left}</b> 秒`;
  // 時間切れ: 印を置いていればそれで決定、なければ0点
  if (left === 0 && !BT.answered[qi] && R.state === 'playing') { if (AQ.pending) AQ.confirm(); else { AQ.tapped = true; bSubmit(null); const res = document.getElementById('aqres'); if (res) res.innerHTML = `<div class="lres ng-t">時間切れ　答え：${esc(AQ.list[0].name)}</div><div class="sub" id="bwait">ほかの人の答えを待っています…</div>` } }
  const b = document.getElementById('bboard'); if (!b) return;
  const rank = BT.players.slice().sort((x, y) => y.score - x.score);
  const html = `<div class="at-ah">順位</div>${rank.map((p, i) => { const a = (p.answers || {})[qi]; return `<div class="bt-p ${p.user_id === auth.s.uid ? 'me' : ''}"><span class="bt-r">${i + 1}</span><span class="bt-n">${esc(p.name)}</span><span class="bt-a">${a ? (R.state === 'reveal' || BT.answered[qi] ? `${a.ok ? '○' : '×'} +${a.pts}${a.dist != null ? `（${a.dist.toLocaleString()}km）` : ''}` : '答えた') : '考え中…'}</span><b>${p.score}</b></div>` }).join('')}`;
  if (b._h !== html) { b._h = html; b.innerHTML = html }
}
// 部屋主: 全員が答えたか時間切れ → 答え合わせ（4秒）→ 次の問題／終了
async function bHostTick() {
  const R = BT.room, qi = R.q_index, lim = B_LIMIT[R.settings.mode] || 25;
  const all = BT.players.every(p => (p.answers || {})[qi]), started = new Date(R.q_started_at).getTime(), el = (Date.now() - started) / 1000;
  if (R.state === 'playing' && (all || el > lim + 2)) await sbT('geo_battle_rooms', 'PATCH', `?code=eq.${BT.code}`, { state: 'reveal', q_started_at: new Date().toISOString() }, 'return=minimal');
  else if (R.state === 'reveal' && el > 5) {
    const last = qi >= R.questions.length - 1;
    await sbT('geo_battle_rooms', 'PATCH', `?code=eq.${BT.code}`, last ? { state: 'done' } : { state: 'playing', q_index: qi + 1, q_started_at: new Date().toISOString() }, 'return=minimal');
  }
}
function bDone() {
  if (BT.lastState === 'done') return; BT.lastState = 'done'; AQ.battle = null;
  const rank = BT.players.slice().sort((x, y) => y.score - x.score);
  $v.innerHTML = `<div class="hub-h" style="--sc:#e8743b">${ic('vis')}<h1>結果</h1></div>
    <div class="acard">${rank.map((p, i) => `<div class="bt-p big ${p.user_id === auth.s.uid ? 'me' : ''}"><span class="bt-r">${i === 0 ? '🏆' : i + 1}</span><span class="bt-n">${esc(p.name)}</span><span class="bt-a">${Object.values(p.answers || {}).filter(a => a.ok).length}問正解</span><b>${p.score}点</b></div>`).join('')}
    <div class="row" style="margin-top:16px">${isHost() ? `<button class="btn" onclick="bAgain()">同じメンバーでもう一回</button>` : '<span class="sub">部屋主が「もう一回」を押すと続けられます</span>'}<button class="btn ghost" onclick="bLeave()">部屋を出る</button></div></div>`;
}
async function bAgain() {
  const S = BT.room.settings, qs = bPickQuestions(S.scope, S.mode, S.n);
  await sbT('geo_battle_rooms', 'PATCH', `?code=eq.${BT.code}`, { state: 'lobby', q_index: -1, questions: qs }, 'return=minimal');
  BT.answered = {}; BT.qShown = -1; BT.hints = 3;
  // 自分の点数をリセット（ほかの人は部屋に戻ったときにリセット）
  await sbT('geo_battle_players', 'PATCH', `?room=eq.${BT.code}&user_id=eq.${auth.s.uid}`, { score: 0, answers: {} }, 'return=minimal');
  bPoll();
}
// ロビーに戻ったら、自分の前の点数を消す
const _bLobby = bLobby;
bLobby = function () { const me = BT.players.find(p => p.user_id === (auth.s || {}).uid); if (me && me.score && BT.lastState !== 'lobby') { BT.answered = {}; BT.qShown = -1; BT.hints = 3; sbT('geo_battle_players', 'PATCH', `?room=eq.${BT.code}&user_id=eq.${auth.s.uid}`, { score: 0, answers: {} }, 'return=minimal').catch(() => {}) } _bLobby() };
(function () {
  HUBS.maps.items.splice(2, 0, ['battle', '地図で勝負', '部屋を立てて、友だちと地図で対戦']);
  HUB_META.battle = ['vis', () => 'ログインが必要'];
  VIEW_HUB.battle = 'maps';
  const _r = route;
  route = function () {
    const p = (location.hash.slice(1) || '').split('/');
    if (p[0] === 'battle') { const run = () => withTab('maps', () => { if (p[1] && auth.s) bEnter(p[1]); else battle() }); if (D._ready) return run(); $v.innerHTML = '<div class="loading"><div class="spin"></div><div>読み込み中…</div></div>'; return D._rest.then(run) }
    clearInterval(BT.timer); AQ.battle = null; _r();
  };
  window.removeEventListener('hashchange', _r); window.addEventListener('hashchange', route);
})();
