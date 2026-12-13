// 地図で勝負（#battle）: 部屋を立てて、同じ問題を地図で答え合う。Supabase の geo_battle_rooms / geo_battle_players を1秒ごとに読む（ログインが必要）。
// 得点: 正解 1000点 − 答えるまでの秒数×20（最大500点まで減る）。都市で惜しい（判定距離の3倍以内）は近さに応じて最大300点。
const BT = { code: null, room: null, players: [], timer: 0, me: null, qShown: -1, qSeenAt: 0, answered: {}, cd: 0 };
const B_LIMIT = { tapCity: 25, tapCountry: 25, featCity: 45, featCountry: 45 };
const B_HINTS = 3;  // 1回の対戦でヒントを増やせる回数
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
  // 地域が均等になるように（クイズと同じ選び方）
  const pool = refs.map(q => ({ ...bItem(q), _q: q }));
  return aqBalanced(pool, n).map(x => x._q);
}
// 設定の選択肢（部屋を立てたあと、待合室で部屋主が変える）
function bSettingsHTML(S, editable) {
  const regs = D.atlas.regions;
  const btn = (k, v, t, dis) => `<button class="${S[k] === v ? 'on' : ''}" ${!editable || dis ? 'disabled' : ''} onclick="bSet({${k}:${typeof v === 'string' ? `'${v}'` : v}})">${t}</button>`;
  return `<div class="sw-t">範囲</div><div class="segtabs wrap">${[['all', 'すべて'], ['jp', '日本だけ'], ['nojp', '日本以外'], ...regs.filter(r => r.key !== 'jp').map(r => [r.key, r.name])].map(([k, t]) => btn('scope', k, t)).join('')}</div>
    <div class="sw-t">問題</div><div class="segtabs wrap">${AQ_MODES.map(([k, t]) => btn('mode', k, t, S.scope === 'jp' && /Country/.test(k))).join('')}</div>
    <div class="sw-t">問題数</div><div class="segtabs wrap">${[5, 10, 15, 20].map(n => btn('n', n, n + '問')).join('')}</div>
    <div class="sw-t">部屋の種類</div><div class="segtabs wrap">${btn('pub', true, '公開（だれでも一覧から入れる）')}${btn('pub', false, '番号を知っている人だけ')}</div>`;
}
function battle() {
  clearInterval(BT.timer); clearInterval(BT.listTimer); AQ.battle = null;
  if (!auth.s) { $v.innerHTML = `<div class="hub-h" style="--sc:#e8743b">${ic('vis')}<h1>地図で勝負</h1></div><div class="acard"><b>対戦にはログインが必要です</b><p class="sub">IDとパスワードだけで登録できます。</p><button class="btn" onclick="go('settings')">ログインする</button></div>`; return }
  BT.newPub = BT.newPub ?? true;
  $v.innerHTML = `<div class="hub-h" style="--sc:#e8743b">${ic('vis')}<h1>地図で勝負</h1></div>
    <div class="bt-grid">
      <div class="acard"><h2 style="margin-top:0">公開中の部屋</h2><p class="sub">タップすると入れます（自動で更新）。</p><div id="bpub" class="bt-pubs"><span class="sub">読み込み中…</span></div></div>
      <div class="acard"><h2 style="margin-top:0">部屋を立てる</h2><p class="sub">何をするか（範囲・問題・問題数）は、部屋に入ってから決められます。</p>
        <div class="segtabs wrap"><button class="${BT.newPub ? 'on' : ''}" onclick="BT.newPub=true;battle()">公開の部屋</button><button class="${!BT.newPub ? 'on' : ''}" onclick="BT.newPub=false;battle()">番号を知っている人だけ</button></div>
        <div id="bcmsg" class="sub" style="min-height:1.4em"></div><button class="btn big" onclick="bCreate()">部屋を立てる</button>
        <h3>番号で入る</h3><div class="row"><input id="bcode" inputmode="numeric" maxlength="4" placeholder="4桁の番号" class="bt-codein"><button class="btn" onclick="bJoin()">入る</button></div><div id="bjmsg" class="sub" style="min-height:1.4em"></div></div>
    </div>
    <p class="sub" style="margin-top:14px">ルール：全員に同じ問題が出ます。地図に印を置いて「ここで決定」。ぴったりなら1000点、離れるほどなめらかに減ります（近ければ0点にはなりません）。答えが遅いと最大3割減点。特徴から当てる問題のヒントは最初1つで、8秒ごとに1つずつ増えます（待たずに見られるのは1回の対戦で3回まで）。</p>`;
  bPubList(); BT.listTimer = setInterval(() => { if (!/^#battle$/.test(location.hash) && location.hash !== '#battle/') { clearInterval(BT.listTimer); return } bPubList() }, 3000);
}
// 公開中の部屋（待合中・30分以内に作られたもの）
async function bPubList() {
  const el = document.getElementById('bpub'); if (!el) return;
  try {
    const since = new Date(Date.now() - 30 * 60000).toISOString();
    const rs = await sbT('geo_battle_rooms', 'GET', `?state=eq.lobby&settings->>pub=eq.true&created_at=gte.${since}&order=created_at.desc&limit=20&select=code,settings,created_at`);
    if (!rs.length) { el.innerHTML = '<span class="sub">いま公開中の部屋はありません。部屋を立ててみよう</span>'; return }
    const ps = await sbT('geo_battle_players', 'GET', `?room=in.(${rs.map(r => r.code).join(',')})&select=room`);
    const cnt = {}; (ps || []).forEach(p => cnt[p.room] = (cnt[p.room] || 0) + 1);
    const regs = Object.fromEntries(D.atlas.regions.map(r => [r.key, r.name]));
    el.innerHTML = rs.map(r => { const S = r.settings || {}; return `<button class="bt-pub" onclick="bJoinCode('${r.code}')"><b>${esc(S.hostName || '部屋')}の部屋</b><span>${esc({ all: 'すべて', jp: '日本だけ', nojp: '日本以外' }[S.scope] || regs[S.scope] || '')}・${esc((AQ_MODES.find(m => m[0] === S.mode) || [])[1] || '')}・${S.n}問</span><i>${cnt[r.code] || 0}人</i></button>` }).join('');
  } catch (e) { el.innerHTML = '<span class="sub">読み込めませんでした</span>' }
}
const myName = () => (auth.s && auth.s.id) || 'わたし';
async function bCreate() {
  const m = document.getElementById('bcmsg'); m.textContent = '部屋を作っています…';
  const S = { scope: 'all', mode: 'tapCity', n: 10, ...(BT.set || {}), pub: !!BT.newPub, hostName: myName() };
  const qs = bPickQuestions(S.scope, S.mode, S.n);
  for (let k = 0; k < 6; k++) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    try {
      await sbT('geo_battle_rooms', 'POST', '', { code, host: auth.s.uid, settings: S, questions: qs, state: 'lobby', q_index: -1 });
      await sbT('geo_battle_players', 'POST', '', { room: code, user_id: auth.s.uid, name: myName() }, 'resolution=merge-duplicates,return=minimal');
      clearInterval(BT.listTimer); bEnter(code); return;
    } catch (e) { if (e.status !== 409) { m.textContent = '作れませんでした: ' + e.message; return } }
  }
  m.textContent = '部屋番号がいっぱいです。もう一度押してください';
}
// 待合室で部屋主が設定を変える（問題も作り直す）
async function bSet(patch) {
  if (!isHost()) return;
  const S = { ...BT.room.settings, ...patch };
  if (S.scope === 'jp' && /Country/.test(S.mode)) S.mode = S.mode.replace('Country', 'City');
  BT.set = { scope: S.scope, mode: S.mode, n: S.n };
  const qs = bPickQuestions(S.scope, S.mode, S.n);
  BT.room.settings = S; BT.lastSettings = null; bLobby();
  try { await sbT('geo_battle_rooms', 'PATCH', `?code=eq.${BT.code}`, { settings: S, questions: qs }, 'return=minimal') } catch (e) { alertBox('変更できませんでした') }
}
function bJoinCode(code) { const i = document.getElementById('bcode'); if (i) i.value = code; bJoin() }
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
  BT.code = code; BT.qShown = -1; BT.answered = {}; BT.lastState = null; BT.hintsLeft = B_HINTS;
  history.replaceState(null, '', '#battle/' + code);
  clearInterval(BT.timer); BT.timer = setInterval(bPoll, 1000); bPoll();
}
const isHost = () => BT.room && auth.s && BT.room.host === auth.s.uid;
async function bPoll() {
  if (!BT.code || !/^#battle/.test(location.hash)) { clearInterval(BT.timer); AQ.battle = null; return }
  try {
    const [rs, ps] = await Promise.all([sbT('geo_battle_rooms', 'GET', `?code=eq.${BT.code}`), sbT('geo_battle_players', 'GET', `?room=eq.${BT.code}&order=joined_at`)]);
    if (!rs.length) { clearInterval(BT.timer); $v.innerHTML = '<p>部屋がなくなりました。</p><button class="btn" onclick="battle()">戻る</button>'; return }
    BT.room = rs[0]; BT.players = ps || [];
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
  const S = BT.room.settings || {}, key = JSON.stringify(S);
  if (BT.lastState === 'lobby' && BT.lastSettings === key && document.getElementById('blist')) { document.getElementById('blist').innerHTML = bPlayerList(); return }
  BT.lastState = 'lobby'; BT.lastSettings = key;
  $v.innerHTML = `<div class="hub-h" style="--sc:#e8743b">${ic('vis')}<h1>${S.pub ? '公開の部屋' : '部屋'} ${esc(BT.code)}</h1></div>
    <div class="bt-grid">
      <div class="acard"><div class="sub">${S.pub ? '「公開中の部屋」の一覧に出ています。番号でも入れます' : 'この番号を知っている人だけが入れます'}</div><div class="bcode">${esc(BT.code)}</div>
        <h3>参加している人</h3><div id="blist">${bPlayerList()}</div>
        <div class="row" style="margin-top:14px">${isHost() ? `<button class="btn big" onclick="bStart()">${ic('play')}スタート</button>` : '<span class="sub">部屋主がスタートするのを待っています…</span>'}<button class="btn ghost" onclick="bLeave()">部屋を出る</button></div></div>
      <div class="acard"><h2 style="margin-top:0">何をする？</h2>${isHost() ? '<p class="sub">部屋主が決められます。変えるとすぐ全員に反映されます。</p>' : '<p class="sub">部屋主が決めます。</p>'}${bSettingsHTML(S, isHost())}</div>
    </div>`;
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
    hintsLeft: () => BT.hintsLeft,
    useHint: () => { if (BT.hintsLeft <= 0) return false; BT.hintsLeft--; return true },
  };
  aqQ();
  const side = document.querySelector('.aq-side') || document.querySelector('.slide.aq');
  const sb = document.createElement('div'); sb.className = 'bt-board'; sb.id = 'bboard'; side.appendChild(sb);
}
async function bSubmit(a) {
  const R = BT.room, qi = R.q_index; if (BT.answered[qi]) return; BT.answered[qi] = true;
  const secs = (Date.now() - BT.qSeenAt) / 1000, isCity = /City/.test(R.settings.mode);
  // 距離でなめらかに点数を決める: 判定の範囲内なら満点1000、外は離れるほど減る（判定距離の約3倍で約370点、6倍で約140点）
  // 答えるまでの時間は最大3割まで減点
  const lim = B_LIMIT[R.settings.mode] || 25;
  let pts = 0;
  if (a) { const over = Math.max(0, a.dist - a.thr); const base = over === 0 ? 1000 : 1000 * Math.exp(-over / (a.thr * 3)); pts = Math.round(base * (1 - 0.3 * Math.min(1, secs / lim))) }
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
  b.innerHTML = `<div class="at-ah">順位</div>${rank.map((p, i) => { const a = (p.answers || {})[qi]; return `<div class="bt-p ${p.user_id === auth.s.uid ? 'me' : ''}"><span class="bt-r">${i + 1}</span><span class="bt-n">${esc(p.name)}</span><span class="bt-a">${a ? (R.state === 'reveal' || BT.answered[qi] ? `+${a.pts}${a.dist != null && a.dist > 0 ? `（${a.dist.toLocaleString()}km）` : '（ぴったり）'}` : '答えた') : '考え中…'}</span><b>${p.score}</b></div>` }).join('')}`;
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
  BT.answered = {}; BT.qShown = -1; BT.hintsLeft = B_HINTS;
  // 自分の点数をリセット（ほかの人は部屋に戻ったときにリセット）
  await sbT('geo_battle_players', 'PATCH', `?room=eq.${BT.code}&user_id=eq.${auth.s.uid}`, { score: 0, answers: {} }, 'return=minimal');
  bPoll();
}
// ロビーに戻ったら、自分の前の点数を消す
const _bLobby = bLobby;
bLobby = function () { const me = BT.players.find(p => p.user_id === (auth.s || {}).uid); if (me && me.score && BT.lastState !== 'lobby') { BT.answered = {}; BT.qShown = -1; BT.hintsLeft = B_HINTS; sbT('geo_battle_players', 'PATCH', `?room=eq.${BT.code}&user_id=eq.${auth.s.uid}`, { score: 0, answers: {} }, 'return=minimal').catch(() => {}) } _bLobby() };
(function () {
  HUBS.maps.items.splice(2, 0, ['battle', '地図で勝負', '部屋を立てて、友だちと地図で対戦']);
  HUB_META.battle = ['vis', () => 'ログインが必要'];
  VIEW_HUB.battle = 'maps';
  const _r = route;
  route = function () {
    const p = (location.hash.slice(1) || '').split('/');
    if (p[0] === 'battle') { const run = () => withTab('maps', () => { if (p[1] && auth.s) bEnter(p[1]); else battle() }); if (D._ready) return run(); $v.innerHTML = '<div class="loading"><div class="spin"></div><div>読み込み中…</div></div>'; return D._rest.then(run) }
    clearInterval(BT.timer); clearInterval(BT.listTimer); AQ.battle = null; _r();
  };
  window.removeEventListener('hashchange', _r); window.addEventListener('hashchange', route);
})();
