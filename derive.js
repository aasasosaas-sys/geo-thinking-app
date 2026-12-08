// 導出ラボ（プレート・海流・気候）と ○×一問一答。app.js の後に読み込む。
// 海流・気候の図は教科書的な「模式図」。実際の位置・範囲とは異なる場合がある。

// ================= ○× =================
let oxState = null;
function ox(arg) {
  const all = oxItems();
  const groups = [...new Set(D.knowledge.map(k => k.g))];
  const hist = store.get('ox', {});
  const wrong = Object.entries(hist).filter(([, v]) => v.last === false).length;
  $v.innerHTML = `<h1>○×一問一答</h1>
  <p class="sub">${all.length}問。×の問題は「どこが違うか」と正しい内容・理由を表示します。</p>
  <div class="row"><select id="og"><option value="">全分野</option>${groups.map(g => `<option>${esc(g)}</option>`).join('')}<option value="__mc">思い込みチェックのみ</option></select>
  <select id="om"><option value="new">未回答優先</option><option value="wrong">間違えた問題（${wrong}）</option><option value="A">重要度Aのみ</option><option value="all">ランダム</option></select>
  <select id="on"><option>10</option><option>20</option><option>30</option></select>
  <button class="btn" onclick="oxStart()">はじめる</button></div>
  <div id="oxbox" style="margin-top:14px"></div>`;
}
function oxItems() {
  if (D._ox) return D._ox;
  const items = (D.ox || []).map(i => ({ ...i, g: (D.kn[i.kn] || {}).g }));
  // 思い込み（誤解DB）を×問題として追加
  D.misconceptions.forEach(m => items.push({ id: 'MC:' + m.id, kn: null, statement: m.content, answer: false, wrong_part: m.wrong, correction: m.method, why: m.right ? `正しい部分: ${m.right}` : '', trap: '思い込み', pri: 'A', g: '__mc', mc: m.id }));
  return D._ox = items;
}
function oxStart() {
  const g = document.getElementById('og').value, m = document.getElementById('om').value, n = +document.getElementById('on').value;
  const hist = store.get('ox', {});
  let pool = oxItems().filter(i => !g || i.g === g);
  if (m === 'new') { const f = pool.filter(i => !hist[i.id]); if (f.length) pool = f }
  if (m === 'wrong') pool = pool.filter(i => hist[i.id] && hist[i.id].last === false);
  if (m === 'A') pool = pool.filter(i => i.pri === 'A');
  oxState = { list: shuffle(pool).slice(0, n), i: 0, ok: 0 };
  oxShow();
}
function oxShow() {
  const box = document.getElementById('oxbox'); const s = oxState;
  if (!s.list.length) { box.innerHTML = '<p class="sub">該当する問題がありません。</p>'; return }
  if (s.i >= s.list.length) { const m = s.miss || []; box.innerHTML = `<div class="card"><h3>${s.ok} / ${s.list.length} 正解</h3>
    ${m.length ? `<div class="sub">間違えた問題（明日また出ます）</div><ul class="tight">${m.map(x => `<li>${esc(x.statement)} <b>${x.answer ? '○' : '×'}</b></li>`).join('')}</ul>` : '<p>全問正解！</p>'}
    <div class="row">${m.length ? `<button class="btn" onclick="oxState={list:oxState.miss,i:0,ok:0};oxShow()">間違えた${m.length}問をもう一度</button>` : ''}<button class="btn ghost" onclick="oxStart()">新しく10問</button></div></div>`; return }
  const it = s.list[s.i];
  box.innerHTML = `<div class="card"><div class="sub">${s.i + 1} / ${s.list.length}${it.g && it.g !== '__mc' ? '・' + esc(it.g) : it.mc ? '・思い込みチェック' : ''}</div>
  <div style="font-size:19px;margin:10px 0 14px">${esc(it.statement)}</div>
  <div class="row"><button class="btn" style="font-size:22px;min-width:90px" onclick="oxAns(true)">○</button><button class="btn" style="font-size:22px;min-width:90px;background:var(--acc2);border-color:var(--acc2)" onclick="oxAns(false)">×</button></div>
  <div id="oxres"></div></div>`;
}
// 文を「タップできるかたまり」に分ける（句読点で切り、長いものは助詞の後ろで切る）
function oxChunks(text) {
  const out = [];
  (text.match(/[^、，。；]+[、，。；]*/g) || [text]).forEach(seg => {
    if (seg.length <= 13) return out.push(seg);
    let cur = '';
    seg.replace(/(には|では|より|ため|ので|から|ほど|ても|は|が|を|で|ず|く|し|り)(?![、，。])/g, '$1|').split('|').forEach(w => {
      if (cur.length + w.length > 12 && cur.length >= 5) { out.push(cur); cur = w } else cur += w;
    });
    if (cur) out.push(cur);
  });
  return out.filter(x => x.trim());
}
function oxAns(a) {
  const s = oxState, it = s.list[s.i]; if (s.answered) return; s.answered = true;
  const ok = a === it.answer;
  const hist = store.get('ox', {}); hist[it.id] = { last: ok, n: ((hist[it.id] || {}).n || 0) + 1 }; store.set('ox', hist);
  const seg = !it.answer && D.oxseg && D.oxseg[it.id];
  const locate = seg || (!it.answer && it.wrong_part && it.statement.includes(it.wrong_part));
  s.cur = { ok, a, seg };
  if (locate) {
    // ×の文：まず「どこが違うか」を自分で探す
    if (seg) s.cur.chunks = seg.s.map((c, i) => ({ c, hit: seg.w.includes(i) }));
    else {
      const ch = oxChunks(it.statement); let pos = 0;
      const ws = it.statement.indexOf(it.wrong_part), we = ws + it.wrong_part.length;
      s.cur.chunks = ch.map(c => { const st = pos; pos += c.length; return { c, hit: st < we && pos > ws } });
    }
    document.getElementById('oxres').innerHTML = `<div style="margin-top:14px"><div class="${ok ? 'ok-t' : 'ng-t'}">${ok ? '正解！ この文は ×' : '不正解　この文は ×'}</div>
      <p><b>どこが違う？</b> 違うと思う部分をタップ</p>
      <div class="oxch">${s.cur.chunks.map((x, i) => `<span class="oxc" onclick="oxPick(${i})">${esc(x.c)}</span>`).join('')}</div></div>`;
    return;
  }
  if (ok) s.ok++; else (s.miss = s.miss || []).push(it);
  oxReveal(it, ok, null);
}
function oxPick(i) {
  const s = oxState, it = s.list[s.i], c = s.cur; if (c.picked != null) return; c.picked = i;
  const hit = c.chunks[i].hit;
  document.querySelectorAll('.oxc').forEach((e, j) => { e.classList.add(c.chunks[j].hit ? 'hit' : 'no'); if (j === i) e.classList.add('picked'); e.onclick = null });
  const full = c.ok && hit;
  if (full) s.ok++; else (s.miss = s.miss || []).push(it);
  if (!hit && typeof srsUpdate === 'function') srsUpdate(it.id, false);
  document.getElementById('oxres').insertAdjacentHTML('beforeend', `<div class="${hit ? 'ok-t' : 'ng-t'}" style="margin-top:8px">${hit ? '◎ 違う部分を見抜けた' : '× 違うのは色のついた部分'}</div>
    ${c.seg && c.seg.p ? `<div class="sub" style="margin-top:4px">💡 ${esc(c.seg.p)}</div>` : ''}
    <div id="oxfix" class="card click" style="margin-top:10px" onclick="oxFix()"><b>どう直せば正しい？</b><div class="sub">頭の中で直してから、タップで正解を見る</div></div>`);
}
function oxFix() {
  const s = oxState, it = s.list[s.i], c = s.cur; document.getElementById('oxfix').outerHTML = '';
  if (c.seg && c.seg.f) {
    // 違う部分を正しい言葉に置きかえた文
    const w = [...c.seg.w].sort((a, b) => a - b), parts = c.seg.f.split(/\s*[／\/]\s*/);
    const each = parts.length === w.length;
    const lo = w[0], hi = w[w.length - 1];
    const fixed = c.seg.s.map((t, i) => { const k = w.indexOf(i);
      if (!each && i >= lo && i <= hi) return `<del>${esc(t)}</del>${i === lo ? `<ins>${esc(c.seg.f)}</ins>` : ''}`;
      if (k < 0) return esc(t);
      const rep = parts[k];
      return `<del>${esc(t)}</del>${rep ? `<ins>${esc(rep)}</ins>` : ''}` }).join('');
    document.getElementById('oxres').insertAdjacentHTML('beforeend', `<div class="card" style="margin-top:12px"><b>直すと</b><p class="oxfixed">${fixed}</p></div>`);
  }
  oxReveal(it, null, true);
}
function oxReveal(it, ok, afterLocate) {
  let st = esc(it.statement);
  if (!it.answer && it.wrong_part && it.statement.includes(it.wrong_part)) st = st.replace(esc(it.wrong_part), `<mark style="background:#f3c7b8;color:#000">${esc(it.wrong_part)}</mark>`);
  const head = afterLocate ? '' : `<div class="${ok ? 'ok-t' : 'ng-t'}">${ok ? '正解' : '不正解'}　答え: ${it.answer ? '○' : '×'}</div>`;
  document.getElementById('oxres').insertAdjacentHTML('beforeend', `<div style="margin-top:14px">${head}
   ${!it.answer ? `${afterLocate ? '' : `<p>${st}</p>`}${it.wrong_part && !afterLocate ? `<p><b>違うところ:</b> ${esc(it.wrong_part)}</p>` : ''}<p><b>正しくは:</b> ${esc(it.correction || '—')}</p>` : ''}
   ${it.why ? `<p class="sub"><b>なぜ:</b> ${esc(it.why)}</p>` : ''}${it.trap && !it.answer ? `<span class="tag">ひっかけ: ${esc(it.trap)}</span>` : ''}
   <div class="row" style="margin-top:10px">${it.kn ? chipKN(it.kn) : ''}${it.mc ? `<span class="chip" onclick="go('types')">思い込み ${esc(it.mc)}</span>` : ''}<button class="btn" onclick="oxNext()">次へ</button></div></div>`);
}
function oxNext() { oxState.i++; oxState.answered = false; oxShow() }

// ================= 導出ラボ =================
function lab(sub) {
  const tabs = [['plate', 'プレート'], ['current', '海流'], ['climate', '気候']];
  sub = sub || 'plate';
  $v.innerHTML = `<h1>導出ラボ</h1><p class="sub">覚えるのではなく、仕組みから「導き出す」練習。</p>
  <div class="row" style="margin-bottom:12px">${tabs.map(([k, n]) => `<button class="btn ${k === sub ? '' : 'ghost'}" onclick="go('lab/${k}')">${n}</button>`).join('')}</div><div id="labv"></div>`;
  ({ plate: labPlate, current: labCurrent, climate: labClimate })[sub]();
}
const baseMap = (sel) => {
  const svg = d3.select(sel); const proj = d3.geoNaturalEarth1().fitSize([960, 500], { type: 'Sphere' }); const path = d3.geoPath(proj);
  svg.append('path').attr('class', 'sphere').attr('d', path({ type: 'Sphere' }));
  svg.append('g').selectAll('path').data(topojson.feature(D.world, D.world.objects.countries).features).join('path').attr('class', 'land').attr('d', path);
  return { svg, proj, path };
};

// ---------- プレート ----------
const PLATE_DERIVE = {
  '広がる境界': { motion: '← 離れる →', steps: ['2枚のプレートが離れ合う', 'すき間をうめるようにマントル物質が上昇・冷えて新しいプレートができる', '海底では長い山脈状の高まり＝海嶺、陸上では裂け目＝地溝帯（大地溝帯）', '割れ目噴火・玄武岩質の火山、震源の浅い地震'], judge: '海洋の中央を通る長い線（大西洋の中央など）→ 海嶺 → 広がる境界', ex: '大西洋中央海嶺・アイスランド・東アフリカ大地溝帯・東太平洋海嶺' },
  'せばまる境界': { motion: '→ ぶつかる ←', steps: ['2枚のプレートが近づき合う', '重い海洋プレートは軽いプレートの下へ沈み込む（沈み込み帯）／大陸どうしは沈み込めず衝突する（衝突帯）', '沈み込み帯: 海溝と、その陸側に平行な弧状列島・火山列／衝突帯: 高く険しい褶曲山脈', '沈み込み帯: 巨大地震・津波・火山／衝突帯: 地震は多いが火山は少ない'], judge: '大陸・島弧のふちに沿う線（太平洋の周り）→ 海溝・沈み込み帯。大陸内部の高い山脈（ヒマラヤ・アルプス）→ 衝突帯', ex: '日本海溝・ペルー=チリ海溝・マリアナ海溝（沈み込み）、ヒマラヤ山脈・アルプス山脈（衝突）' },
  'ずれる境界': { motion: '↑ すれ違う ↓', steps: ['2枚のプレートが水平にすれ違う', 'プレートは生まれも消えもしない（トランスフォーム断層）', '直線的な断層・横ずれ地形。海嶺を細かく切る短い断層として多数ある', '震源の浅い地震が多いが、マグマができないので火山はほとんどない'], judge: '海嶺を横に切る短い線、または陸上の長い横ずれ断層 → ずれる境界', ex: 'サンアンドレアス断層（アメリカ西部）、北アナトリア断層（トルコ）' },
};
function labPlate() {
  const el = document.getElementById('labv'); let mode = 'ずれる境界'; let quiz = null;
  el.innerHTML = `<div class="row">${Object.keys(PCOL).map(k => `<button class="btn ghost pm" data-k="${k}" style="border-color:${PCOL[k]};color:${PCOL[k]}">${k}だけ</button>`).join('')}<button class="btn ghost pm" data-k="all">全部</button><button class="btn" id="pq">種類当てクイズ</button></div>
  <div class="two" style="margin-top:10px"><div class="mapwrap"><svg class="map" id="psvg" viewBox="0 0 960 500"></svg></div><div class="card" id="pinfo"></div></div>`;
  const { svg, path } = baseMap('#psvg'); const g = svg.append('g'); const hl = svg.append('g');
  const names = Object.fromEntries(D.plates.plates.features.map(f => [f.properties.code, f.properties.name]));
  const draw = () => {
    g.selectAll('path').data(D.plates.steps.features.filter(f => mode === 'all' || f.properties.kind === mode)).join('path').attr('d', path).attr('fill', 'none')
      .attr('stroke', d => PCOL[d.properties.kind]).attr('stroke-width', mode === 'all' ? 1.6 : 2.6).attr('stroke-linecap', 'round')
      .on('mousemove', (e, d) => { const [a, b] = (d.properties.pair || '').split(/[-\\/]/); showTip(e, `<b>${d.properties.kind}</b>（${esc(d.properties.sub)}）<br>${esc(names[a] || a || '')} / ${esc(names[b] || b || '')}`) }).on('mouseleave', hideTip);
    const info = PLATE_DERIVE[mode];
    document.getElementById('pinfo').innerHTML = info ? `<h3 style="color:${PCOL[mode]}">${mode}　<span class="sub">${info.motion}</span></h3>
      <div class="chain">${info.steps.map((s, i) => `${i ? '<div class="arrow">↓</div>' : ''}<div class="node">${esc(s)}</div>`).join('')}</div>
      <h3>地図での見分け方</h3><p>${esc(info.judge)}</p><p class="sub"><b>代表例:</b> ${esc(info.ex)}</p>` : '<p>線の色: 赤=広がる、青=せばまる、緑=ずれる。ボタンで種類ごとに表示できます。</p>';
    document.querySelectorAll('.pm').forEach(b => b.classList.toggle('ghost', b.dataset.k !== mode));
  };
  document.querySelectorAll('.pm').forEach(b => b.onclick = () => { mode = b.dataset.k; hl.selectAll('*').remove(); draw() });
  document.getElementById('pq').onclick = () => {
    mode = 'none'; draw(); hl.selectAll('*').remove();
    // 同じ種類が連続する区間を1本選んでハイライト
    const fs = D.plates.steps.features; const i0 = Math.floor(Math.random() * fs.length); const kind = fs[i0].properties.kind; const pair = fs[i0].properties.pair;
    const seg = fs.filter(f => f.properties.pair === pair && f.properties.kind === kind);
    hl.selectAll('path').data(seg).join('path').attr('d', path).attr('fill', 'none').attr('stroke', '#f2c14e').attr('stroke-width', 5).attr('stroke-linecap', 'round');
    const [a, b] = (pair || '').split(/[-\\/]/);
    document.getElementById('pinfo').innerHTML = `<h3>黄色の境界はどの種類？</h3><p class="sub">${esc(names[a] || a)} と ${esc(names[b] || b)} の境界</p>
      <div class="row">${Object.keys(PCOL).map(k => `<button class="btn ghost" onclick="plateAns(this,'${k}','${kind}')">${k}</button>`).join('')}</div><div id="pqr"></div>`;
  };
  draw();
}
function plateAns(btn, pick, kind) {
  if (window.markDone) markDone('lab');
  const ok = pick === kind; const info = PLATE_DERIVE[kind];
  document.getElementById('pqr').innerHTML = `<p class="${ok ? 'ok-t' : 'ng-t'}">${ok ? '正解' : '不正解'}：${kind}</p><p class="sub">見分け方: ${esc(info.judge)}</p><button class="btn" onclick="document.getElementById('pq').click()">次の境界</button>`;
}

// ---------- 海流（模式図） ----------
const CURRENTS = [
  ['黒潮（日本海流）', 'w', [[122, 22], [130, 28], [137, 33], [142, 36]], '北太平洋の環流の西側（大陸東岸）を北上'],
  ['親潮（千島海流）', 'c', [[165, 56], [155, 49], [147, 43], [143, 39]], '亜寒帯の環流の西側を南下'],
  ['北太平洋海流', 'w', [[150, 40], [175, 42], [-160, 44], [-135, 46]], '偏西風に押されて東へ'],
  ['カリフォルニア海流', 'c', [[-130, 45], [-124, 36], [-117, 27], [-112, 20]], '環流の東側（大陸西岸）を南下'],
  ['北赤道海流（太平洋）', 'w', [[-110, 14], [-150, 13], [170, 14], [130, 15]], '貿易風に押されて西へ'],
  ['アラスカ海流', 'w', [[-135, 50], [-145, 57], [-160, 57]], '亜寒帯の環流の東〜北側'],
  ['東オーストラリア海流', 'w', [[155, -14], [154, -25], [152, -36]], '南太平洋の環流の西側を南下'],
  ['ペルー海流（フンボルト海流）', 'c', [[-76, -45], [-75, -30], [-79, -15], [-83, -4]], '環流の東側（大陸西岸）を北上。沿岸に湧昇'],
  ['南赤道海流（太平洋）', 'w', [[-85, -4], [-120, -8], [-160, -10], [160, -12]], '貿易風に押されて西へ'],
  ['メキシコ湾流', 'w', [[-82, 24], [-78, 31], [-70, 38], [-55, 41]], '北大西洋の環流の西側を北上'],
  ['北大西洋海流', 'w', [[-45, 45], [-28, 51], [-10, 56], [5, 63], [15, 70]], '偏西風に押されて北東へ。高緯度まで暖かい水を運ぶ'],
  ['カナリア海流', 'c', [[-12, 40], [-16, 30], [-19, 22], [-22, 15]], '環流の東側（大陸西岸）を南下'],
  ['北赤道海流（大西洋）', 'w', [[-22, 15], [-40, 15], [-60, 16], [-75, 20]], '貿易風に押されて西へ'],
  ['ラブラドル海流', 'c', [[-62, 64], [-57, 56], [-52, 48]], '高緯度から南下'],
  ['東グリーンランド海流', 'c', [[-12, 76], [-25, 68], [-38, 62], [-44, 59]], '北極海から南下'],
  ['ブラジル海流', 'w', [[-34, -8], [-38, -18], [-44, -27], [-52, -37]], '南大西洋の環流の西側を南下'],
  ['ベンゲラ海流', 'c', [[16, -36], [13, -27], [11, -18], [8, -8]], '環流の東側（大陸西岸）を北上。沿岸に湧昇'],
  ['南赤道海流（大西洋）', 'w', [[8, -4], [-10, -6], [-25, -8], [-34, -8]], '貿易風に押されて西へ'],
  ['南赤道海流（インド洋）', 'w', [[105, -12], [85, -14], [65, -15], [48, -15]], '貿易風に押されて西へ'],
  ['アガラス海流', 'w', [[40, -18], [36, -27], [30, -32], [22, -36]], 'インド洋の環流の西側を南下'],
  ['西オーストラリア海流', 'c', [[112, -36], [113, -28], [110, -20]], '環流の東側（大陸西岸）を北上'],
  ['南極環流（西風漂流）', 'c', [[-180, -56], [-120, -58], [-60, -57], [0, -50], [60, -50], [120, -52], [180, -56]], '偏西風に押されて南極大陸の周りを東へ一周'],
];
const CUR_STEPS = [
  ['① 風帯を確認', '赤道〜緯度30°付近は東から吹く「貿易風」、30°〜60°付近は西から吹く「偏西風」。海面の水は風に引きずられて動く。', 'wind'],
  ['② 環流ができる', '低緯度の海水は西へ、中緯度の海水は東へ押され、大陸にぶつかって回る。→ 北半球は時計回り、南半球は反時計回りの大きな環流（亜熱帯環流）。', 'gyre'],
  ['③ 暖流か寒流か導く', '環流の西側（大陸の東岸）は低緯度から高緯度へ流れる → 暖流。環流の東側（大陸の西岸）は高緯度から低緯度へ流れる → 寒流。', 'side'],
  ['④ 実際の海流と例外', '原則どおり: 黒潮・メキシコ湾流（東岸の暖流）、カリフォルニア・ペルー・カナリア・ベンゲラ（西岸の寒流）。例外: 高緯度の亜寒帯環流（親潮・ラブラドル海流は東岸でも寒流）、北大西洋海流は高緯度まで暖流、インド洋北部は季節風で向きが変わる。', 'real'],
  ['⑤ 沿岸への影響を導く', '寒流沿岸: 下層の空気が冷やされ大気が安定 → 雨が降りにくく海岸砂漠（アタカマ砂漠・ナミブ砂漠）や霧。湧昇で栄養塩が多く好漁場（ペルー沖）。暖流沿岸: 冬も温暖（北大西洋海流と偏西風で西ヨーロッパは高緯度でも温和）。暖流と寒流がぶつかる潮目は好漁場（三陸沖・ニューファンドランド島沖）。', 'effect'],
];
function labCurrent() {
  const el = document.getElementById('labv'); let step = 0;
  el.innerHTML = `<div class="row" id="cs">${CUR_STEPS.map((s, i) => `<button class="btn ghost" data-i="${i}">${s[0]}</button>`).join('')}<button class="btn" id="cq">暖流・寒流クイズ</button></div>
  <div class="two" style="margin-top:10px"><div class="mapwrap"><svg class="map" id="csvg" viewBox="0 0 960 500"></svg></div><div class="card" id="cinfo"></div></div>
  <p class="sub">海流の線は模式図（おおよその位置）。赤=暖流、青=寒流。</p>`;
  const { svg, proj } = baseMap('#csvg');
  const defs = svg.append('defs');
  [['w', '#d1495b'], ['c', '#2f5fa7'], ['k', '#888']].forEach(([id, c]) => defs.append('marker').attr('id', 'ar' + id).attr('viewBox', '0 0 10 10').attr('refX', 6).attr('refY', 5).attr('markerWidth', 5).attr('markerHeight', 5).attr('orient', 'auto').append('path').attr('d', 'M0,0L10,5L0,10z').attr('fill', c));
  const layer = svg.append('g'); const line = d3.line().curve(d3.curveCatmullRom);
  const proj2 = pts => { const out = []; for (let i = 0; i < pts.length; i++) { const p = proj(pts[i]); if (i && Math.abs(pts[i][0] - pts[i - 1][0]) > 180) { out.push(null) } out.push(p) } return out };
  const drawLine = (g, pts, col, mk, w = 2.6) => { const segs = []; let cur = []; proj2(pts).forEach(p => { if (!p) { segs.push(cur); cur = [] } else cur.push(p) }); segs.push(cur);
    segs.filter(s => s.length > 1).forEach((s, i, a) => g.append('path').attr('d', line(s)).attr('fill', 'none').attr('stroke', col).attr('stroke-width', w).attr('marker-end', i === a.length - 1 ? `url(#ar${mk})` : null)) };
  const render = () => {
    layer.selectAll('*').remove(); const mode = CUR_STEPS[step][2];
    document.querySelectorAll('#cs button[data-i]').forEach(b => b.classList.toggle('ghost', +b.dataset.i !== step));
    if (mode === 'wind' || mode === 'gyre') {
      [[15, '貿易風（東→西）', -1], [-15, '貿易風（東→西）', -1], [45, '偏西風（西→東）', 1], [-45, '偏西風（西→東）', 1]].forEach(([lat, lb, dir]) => {
        for (let lon = -160; lon < 180; lon += 40) drawLine(layer, dir > 0 ? [[lon, lat], [lon + 22, lat]] : [[lon + 22, lat], [lon, lat]], '#888', 'k', 1.6);
        const p = proj([-170, lat + 4]); layer.append('text').attr('x', p[0]).attr('y', p[1]).attr('font-size', 12).attr('fill', 'currentColor').text(lb);
      });
      [0, 30, -30, 60, -60].forEach(l => { const a = proj([-180, l]), b = proj([180, l]); layer.append('line').attr('x1', a[0]).attr('y1', a[1]).attr('x2', b[0]).attr('y2', b[1]).attr('stroke', '#999').attr('stroke-dasharray', '3 4') });
    }
    if (mode === 'gyre' || mode === 'side') {
      // 亜熱帯環流の模式（5つ）: 北半球=時計回り, 南半球=反時計回り
      // 中心経度・緯度・半径（経度方向）。北半球=時計回り、南半球=反時計回り
      [[-178, 25, 1, 40], [-42, 28, 1, 28], [-115, -25, -1, 35], [-15, -25, -1, 22], [80, -25, -1, 25]].forEach(([cx, cy, cw, rx]) => {
        const wrap = l => ((l + 540) % 360) - 180;
        const pts = d3.range(0, 361, 10).map(t => { const a = t * Math.PI / 180; return [cx + rx * Math.cos(a), cy - cw * 12 * Math.sin(a)] });
        // t増加で: 北半球は 東端→北→西端→南（時計回りに見えるよう y を反転済み）
        if (mode === 'side') {
          // 区間ごとに色分け: 環流の西側(大陸東岸)=低緯度→高緯度=暖流, 東側(大陸西岸)=高緯度→低緯度=寒流
          for (let i = 0; i < pts.length - 1; i++) {
            const mx = (pts[i][0] + pts[i + 1][0]) / 2 - cx; const col = mx < -rx * 0.5 ? '#d1495b' : mx > rx * 0.5 ? '#2f5fa7' : '#999';
            const mk = (i % 9 === 4) ? (col === '#d1495b' ? 'w' : col === '#2f5fa7' ? 'c' : 'k') : null;
            const seg = [pts[i], pts[i + 1]].map(([x, y2]) => [wrap(x), y2]);
            if (Math.abs(seg[0][0] - seg[1][0]) > 180) continue;
            const p = seg.map(q => proj(q)); layer.append('path').attr('d', d3.line()(p)).attr('stroke', col).attr('stroke-width', 2.6).attr('fill', 'none').attr('marker-end', mk ? `url(#ar${mk})` : null);
          }
        } else drawLine(layer, pts.map(([x, y2]) => [wrap(x), y2]), '#e09f3e', 'k', 2.2);
      });
      [[120, 30, '北太平洋の環流'], [-75, 33, '北大西洋'], [-155, -32, '南太平洋'], [-30, -40, '南大西洋'], [70, -40, 'インド洋']].forEach(([x, y, t]) => { const p = proj([x, y]); layer.append('text').attr('x', p[0]).attr('y', p[1]).attr('font-size', 11).attr('fill', 'currentColor').text(t) });
    }
    if (mode === 'real' || mode === 'effect') {
      CURRENTS.forEach(([nm, t, pts, why]) => {
        drawLine(layer, pts, t === 'w' ? '#d1495b' : '#2f5fa7', t);
        layer.append('path').attr('d', line(proj2(pts).filter(Boolean))).attr('stroke', 'transparent').attr('stroke-width', 14).attr('fill', 'none')
          .on('mousemove', e => showTip(e, `<b>${esc(nm)}</b>（${t === 'w' ? '暖流' : '寒流'}）<br>${esc(why)}`)).on('mouseleave', hideTip);
      });
      if (mode === 'effect') [[-70, -23, 'アタカマ砂漠'], [15, -23, 'ナミブ砂漠'], [143, 39, '潮目（三陸沖）'], [-52, 46, '潮目（ニューファンドランド）'], [5, 52, '西ヨーロッパ: 高緯度でも温和']].forEach(([x, y, t]) => {
        const p = proj([x, y]); layer.append('circle').attr('cx', p[0]).attr('cy', p[1]).attr('r', 5).attr('fill', '#f2c14e'); layer.append('text').attr('x', p[0] + 7).attr('y', p[1] + 4).attr('font-size', 11).attr('fill', 'currentColor').text(t) });
    }
    document.getElementById('cinfo').innerHTML = `<h3>${CUR_STEPS[step][0]}</h3><p>${esc(CUR_STEPS[step][1])}</p>
      <div class="row">${step > 0 ? `<button class="btn ghost" onclick="curStep(${step - 1})">← 前</button>` : ''}${step < CUR_STEPS.length - 1 ? `<button class="btn" onclick="curStep(${step + 1})">次へ →</button>` : ''}</div>
      ${step === CUR_STEPS.length - 1 ? '<h3>関係する知識カード</h3>' + D.knowledge.filter(k => /海流|湧昇|潮目|海岸砂漠/.test(k.name + k.summary)).slice(0, 8).map(k => chipKN(k.id)).join('') : ''}`;
  };
  window.curStep = i => { step = i; render() };
  document.querySelectorAll('#cs button[data-i]').forEach(b => b.onclick = () => curStep(+b.dataset.i));
  document.getElementById('cq').onclick = () => {
    step = 0; layer.selectAll('*').remove(); document.querySelectorAll('#cs button[data-i]').forEach(b => b.classList.add('ghost'));
    const c = CURRENTS[Math.floor(Math.random() * CURRENTS.length)];
    drawLine(layer, c[2], '#f2c14e', 'k', 5);
    document.getElementById('cinfo').innerHTML = `<h3>黄色の海流は暖流？寒流？</h3><p class="sub">流れる向きと、環流のどちら側（大陸の東岸か西岸か）かから導こう。</p>
      <div class="row"><button class="btn" onclick="curAns('w')" style="background:#d1495b;border-color:#d1495b">暖流</button><button class="btn" onclick="curAns('c')" style="background:#2f5fa7;border-color:#2f5fa7">寒流</button></div><div id="cqr"></div>`;
    window.curAns = a => { if (window.markDone) markDone('lab'); document.getElementById('cqr').innerHTML = `<p class="${a === c[1] ? 'ok-t' : 'ng-t'}">${a === c[1] ? '正解' : '不正解'}：${esc(c[0])}（${c[1] === 'w' ? '暖流' : '寒流'}）</p><p class="sub">${esc(c[3])}</p><button class="btn" onclick="document.getElementById('cq').click()">次の海流</button>` };
  };
  render();
}

// ---------- 気候（理想大陸の模式図） ----------
// 緯度φ・大陸内の位置x(0=西岸,1=東岸)から、季節ごとにかかる気圧帯 → 降水パターン → ケッペン区分 を導く
const KCOL = { Af: '#1f7a3a', Am: '#3a9a4f', Aw: '#8cc63f', BW: '#e8c547', BS: '#d9a441', Cs: '#e07b39', Cw: '#b5838d', Cfa: '#4fa3a5', Cfb: '#6fbfdc', Df: '#6c5fbf', Dw: '#9b7fd1', ET: '#a6b1bd', EF: '#e6ecf2' };
const KNAME = { Af: '熱帯雨林気候', Am: '弱い乾季のある熱帯雨林気候', Aw: 'サバナ気候', BW: '砂漠気候', BS: 'ステップ気候', Cs: '地中海性気候', Cw: '温暖冬季少雨気候', Cfa: '温暖湿潤気候', Cfb: '西岸海洋性気候', Df: '亜寒帯湿潤気候', Dw: '亜寒帯冬季少雨気候', ET: 'ツンドラ気候', EF: '氷雪気候' };
const halfWidth = lat => { // 理想大陸の東西幅（北半球は広く、南半球は細い）
  const a = Math.abs(lat);
  if (lat >= 0) return a > 72 ? Math.max(0, 0.5 - (a - 72) * 0.05) : a > 45 ? 0.5 : a > 10 ? 0.30 + (a - 10) / 35 * 0.2 : 0.30;
  return a > 56 ? 0 : a > 35 ? 0.12 - (a - 35) * 0.006 : 0.30 - (a - 10) / 25 * 0.18 * (a > 10);
};
function deriveClimate(lat, x) {
  const a = Math.abs(lat), N = lat >= 0, west = x < 0.25, east = x > 0.75, inner = !west && !east;
  const s = [];
  const belt = t => t;
  // 夏・冬にかかる気圧帯（夏は太陽が高く、気圧帯がその半球側へ移動する）
  let summer, winter;
  if (a < 5) { summer = winter = '熱帯収束帯（赤道低圧帯）' }
  else if (a < 18) { summer = '熱帯収束帯'; winter = '亜熱帯高圧帯（または乾いた貿易風）' }
  else if (a < 30) { summer = '亜熱帯高圧帯'; winter = '亜熱帯高圧帯' }
  else if (a < 42) { summer = '亜熱帯高圧帯'; winter = '偏西風帯（寒帯前線）' }
  else if (a < 65) { summer = winter = '偏西風帯' }
  else { summer = '寒帯前線〜極高圧帯'; winter = '極高圧帯' }
  s.push(`緯度${a}°${N ? 'N' : 'S'}：夏は「${summer}」、冬は「${winter}」の影響を受ける。`);
  let k;
  if (a < 5) { k = 'Af'; s.push('1年中、上昇気流の熱帯収束帯 → 毎日のように対流性の雨 → 乾季なし。最寒月18℃以上') }
  else if (a < 18) {
    if (east && a < 15) { k = 'Af'; s.push('大陸東岸は海から湿った貿易風が吹きつけ、暖流も流れる → 乾季がほぼない') }
    else { k = 'Aw'; s.push('夏は熱帯収束帯で雨季、冬は亜熱帯高圧帯で乾季 → 雨季と乾季がはっきり') }
  } else if (a < 30) {
    if (east) { k = N ? 'Cw' : 'Cfa'; s.push(N ? '東岸は夏に海からの季節風で雨、冬は大陸からの乾いた季節風 → 冬に少雨' : '東岸は海からの湿った風と暖流 → 年中湿潤') }
    else { k = west ? 'BW' : (a < 22 ? 'BS' : 'BW'); s.push('1年中、下降気流の亜熱帯高圧帯 → 雲ができず降水がきわめて少ない' + (west ? '。西岸は寒流で大気が安定し、海岸砂漠にもなる' : '')) }
  } else if (a < 42) {
    if (west) { k = 'Cs'; s.push('夏は亜熱帯高圧帯で乾燥、冬は偏西風帯に入り低気圧が通過して雨 → 夏乾燥・冬湿潤') }
    else if (east) { k = 'Cfa'; s.push('東岸は夏に海からの季節風・暖流で高温多雨、冬も降水あり → 年中湿潤で夏は暑い') }
    else { k = N ? (a < 36 ? 'BW' : 'BS') : 'BS'; s.push('大陸内部は海から遠く湿った空気が届かない → 乾燥') }
  } else if (a < 65) {
    if (west && a < 60) { k = N || a < 56 ? 'Cfb' : 'ET'; s.push('1年中偏西風が海（暖流の上）から吹く → 夏は涼しく冬は温和、年中平均的に降水') }
    else if (!N) { k = 'ET' }
    else if (east && a < 55) { k = 'Dw'; s.push('東岸は冬に大陸から寒冷で乾いた季節風（シベリア高気圧） → 冬は極寒で少雨、最寒月-3℃未満') }
    else { k = inner && a < 48 ? 'BS' : 'Df'; s.push(k === 'BS' ? '大陸内部の中緯度は海から遠く乾燥' : '大陸内部は海の影響が弱く、冬は極寒（最寒月-3℃未満）・夏は温暖 → 年較差が大きい') }
  } else if (a < 80) { k = a < 70 && !west && N ? 'Df' : 'ET'; s.push(k === 'ET' ? '最暖月でも10℃未満 → 樹木が育たない' : '夏に短い温暖期があり最暖月10℃以上 → 針葉樹林（タイガ）') }
  else { k = 'EF'; s.push('最暖月も0℃未満 → 氷雪におおわれる') }
  s.push(`→ ${k}（${KNAME[k]}）`);
  return { k, steps: s };
}
function labClimate() {
  const el = document.getElementById('labv'); let season = 7;
  const legend = `<div class="klegend">${Object.entries(KCOL).map(([k, c]) => `<span><i style="background:${c}"></i><b>${k}</b> ${KNAME[k].replace('気候', '')}</span>`).join('')}</div>`;
  const intro = `<h3>理想大陸（模式図）</h3><p>大陸のどこかをタップすると、その地点の気候を「緯度 → 夏と冬にかかる気圧帯 → 降水の季節 → 気候区」の順に導きます。</p><p class="sub">上のボタンで7月と1月を切りかえると、気圧帯が夏の半球側へ動くのがわかります。</p>`;
  el.innerHTML = `<div class="row"><button class="btn" id="s7">7月（北半球の夏）</button><button class="btn ghost" id="s1">1月（北半球の冬）</button><button class="btn" id="kq">気候区クイズ</button></div>
  <div class="two" style="margin-top:10px"><div class="mapwrap"><svg class="map" id="ksvg" viewBox="0 0 720 600"></svg></div><div class="card"><div id="kinfo">${intro}</div>${legend}</div></div>`;
  // 左の余白に緯度と気圧帯の名前、右に大きく大陸を描く
  const W = 720, H = 600, LM = 190, top = 84, bot = -60, y = lat => 18 + (top - lat) * (H - 36) / (top - bot), cx = LM + (W - LM) / 2, wscale = (W - LM - 16);
  const svg = d3.select('#ksvg');
  svg.append('rect').attr('width', W).attr('height', H).attr('class', 'sphere');
  const cells = svg.append('g');
  for (let lat = top; lat >= bot; lat -= 2) {
    const hw = halfWidth(lat); if (hw <= 0) continue;
    const x0 = cx - hw * wscale, x1 = cx + hw * wscale, n = 30;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n; const r = deriveClimate(lat, x);
      cells.append('rect').attr('x', x0 + (x1 - x0) * i / n).attr('y', y(lat + 1)).attr('width', (x1 - x0) / n + 0.6).attr('height', y(lat - 1) - y(lat + 1) + 0.6).attr('fill', KCOL[r.k])
        .style('cursor', 'pointer').on('click', () => showK(lat, x, r)).on('mousemove', e => showTip(e, `${r.k} ${KNAME[r.k]}`)).on('mouseleave', hideTip);
    }
  }
  [-60, -30, 0, 30, 60].forEach(l => { svg.append('line').attr('x1', LM - 46).attr('x2', W).attr('y1', y(l)).attr('y2', y(l)).attr('stroke', '#888').attr('stroke-dasharray', '3 5');
    svg.append('text').attr('x', LM - 50).attr('y', y(l) + 6).attr('text-anchor', 'end').attr('font-size', 17).attr('font-weight', 700).attr('fill', 'currentColor').text(l === 0 ? '赤道' : `${Math.abs(l)}°${l > 0 ? 'N' : 'S'}`) });
  [['西岸', cx - 0.5 * wscale + 8], ['内陸', cx - 18], ['東岸', cx + 0.5 * wscale - 44]].forEach(([t, x]) => svg.append('text').attr('x', x).attr('y', y(55)).attr('font-size', 18).attr('font-weight', 800).attr('fill', '#fff').attr('stroke', '#0009').attr('stroke-width', 4).attr('paint-order', 'stroke').text(t));
  const belts = svg.append('g');
  const drawBelts = () => {
    belts.selectAll('*').remove(); const sh = season === 7 ? 1 : -1;
    [[8 * sh, '熱帯収束帯', '#e0603a'], [30 + 5 * sh, '亜熱帯高圧帯', '#d99a1e'], [-30 + 5 * sh, '亜熱帯高圧帯', '#d99a1e'], [60 + 5 * sh, '寒帯前線', '#3b82d6'], [-60 + 5 * sh, '寒帯前線', '#3b82d6']].forEach(([l, t, c]) => {
      belts.append('line').attr('x1', 8).attr('x2', W).attr('y1', y(l)).attr('y2', y(l)).attr('stroke', c).attr('stroke-width', 4).attr('opacity', .9);
      belts.append('text').attr('x', 8).attr('y', y(l) - 7).attr('font-size', 15).attr('fill', c).attr('font-weight', 800).text(t);
    });
    document.getElementById('s7').classList.toggle('ghost', season !== 7); document.getElementById('s1').classList.toggle('ghost', season !== 1);
  };
  const showK = (lat, x, r) => {
    document.getElementById('kinfo').innerHTML = `<h3 style="color:${KCOL[r.k]}">${r.k} ${KNAME[r.k]}</h3><p class="sub">緯度 ${Math.abs(lat)}°${lat >= 0 ? 'N' : 'S'}・${x < 0.25 ? '西岸' : x > 0.75 ? '東岸' : '内陸'}</p>
      <div class="chain">${r.steps.map((s, i) => `${i ? '<div class="arrow">↓</div>' : ''}<div class="node">${esc(s)}</div>`).join('')}</div>`;
  };
  document.getElementById('s7').onclick = () => { season = 7; drawBelts() };
  document.getElementById('s1').onclick = () => { season = 1; drawBelts() };
  document.getElementById('kq').onclick = () => {
    let lat, x, r; do { lat = Math.round(Math.random() * 140 - 56); x = Math.random() } while (halfWidth(lat) <= 0);
    r = deriveClimate(lat, x);
    const others = shuffle(Object.keys(KCOL).filter(k => k !== r.k)).slice(0, 3); const opts = shuffle([r.k, ...others]);
    const pos = x < 0.25 ? '大陸の西岸' : x > 0.75 ? '大陸の東岸' : '大陸の内陸';
    document.getElementById('kinfo').innerHTML = `<h3>この地点の気候区は？</h3><p><b>緯度 ${Math.abs(lat)}°${lat >= 0 ? 'N（北半球）' : 'S（南半球）'}・${pos}</b></p>
      <p class="sub">ヒント: 夏と冬それぞれ、どの気圧帯がかかるかを考えよう。</p>
      <div class="row">${opts.map(k => `<button class="btn ghost" onclick="kAns('${k}')">${k} ${KNAME[k]}</button>`).join('')}</div><div id="kqr"></div>`;
    window.kAns = k => { if (window.markDone) markDone('lab'); document.getElementById('kqr').innerHTML = `<p class="${k === r.k ? 'ok-t' : 'ng-t'}">${k === r.k ? '正解' : '不正解'}：${r.k}（${KNAME[r.k]}）</p><div class="chain">${r.steps.map((s, i) => `${i ? '<div class="arrow">↓</div>' : ''}<div class="node">${esc(s)}</div>`).join('')}</div><button class="btn" style="margin-top:8px" onclick="document.getElementById('kq').click()">次の地点</button>` };
  };
  drawBelts();
}
