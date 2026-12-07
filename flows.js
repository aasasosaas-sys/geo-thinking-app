// モノ・人の流れ（スライド形式）：問い → タップで矢印が1本ずつ → なぜ流れるのか（因果）→ 共通テストでの考え方。
// 数値は data/flows.json（UN Comtrade・UN DESA の実データ）。説明文は高校地理の一般的な理解に基づく。
const STORIES = [
  { id: 'gulf', type: 'mig', title: '南アジアから湾岸産油国へ', q: 'なぜインドやバングラデシュから、サウジアラビアやUAEへ多くの人が移り住むのか？',
    origins: [356, 50, 586, 524, 608, 144, 818, 360], dests: [784, 682, 414, 634, 512, 48],
    why: ['湾岸産油国は石油収入で1人当たりの所得が高く、建設・サービス業で大量の労働力が必要', 'しかし自国民の人口は少なく、労働力が足りない → 外国人労働者に頼る（UAE・カタールは人口の大半が外国人）', '南アジアは人口が多く若い。国内の賃金が低く、就業機会も不足', '地理的に近く、渡航費が安い。ムスリムが多い国（バングラデシュ・パキスタン）は宗教的にもなじみやすい', '出稼ぎ者は母国へ送金 → 送金が母国経済を支える（南アジアは送金受取額が大きい）'],
    tips: ['UAE・カタール・クウェートの人口ピラミッドは「25〜50歳の男性が突出」→ 外国人男性労働者の流入を疑う', '「人口に占める外国人の割合が非常に高い国」→ 湾岸産油国', '総人口は小さいのに1人当たりGNIが高い → 資源輸出国＋少人口'], kn: /出稼ぎ|外国人労働|湾岸|送金|移民/ },
  { id: 'usmex', type: 'mig', title: 'ラテンアメリカからアメリカ合衆国へ', q: 'なぜメキシコなど中南米からアメリカへの移民が世界最大級なのか？',
    origins: [484, 222, 320, 340, 192, 214, 862, 170, 332], dests: [840],
    why: ['アメリカは所得水準が高く、農業・建設・サービス業で労働需要が大きい', 'メキシコとは長い国境で陸続き → 移動しやすい', '中米・カリブは所得が低く、治安悪化や政治的不安定も押し出し要因', 'すでに住む家族・同郷者のネットワークが新たな移住を呼ぶ（連鎖移住）', '結果: アメリカ南西部などでヒスパニックの割合が高く、スペイン語話者が多い'],
    tips: ['アメリカの州別人種・民族構成 → 南西部（カリフォルニア・テキサス・ニューメキシコ）はヒスパニックが多い', '「国境を接する高所得国と低所得国」の組合せは移動が大きい'], kn: /ヒスパニック|移民|メキシコ/ },
  { id: 'colonial', type: 'mig', title: '旧植民地・近隣国からヨーロッパへ', q: 'なぜアルジェリア人はフランスへ、インド人はイギリスへ、トルコ人はドイツへ多く住むのか？',
    origins: [12, 504, 788, 356, 586, 50, 792, 616], dests: [250, 826, 276],
    why: ['旧植民地と旧宗主国は言語（フランス語・英語）や制度が共通 → 移住しやすい', 'フランス ← アルジェリア・モロッコ・チュニジア（北アフリカの旧植民地）', 'イギリス ← インド・パキスタン・バングラデシュ（旧英領）', 'ドイツ ← トルコ：植民地関係ではなく、1960年代の労働力不足を補う「外国人労働者（ガストアルバイター）」の受け入れが起点', 'EU拡大後は域内移動の自由 → ポーランドなど東欧から西欧へ'],
    tips: ['「宗主国と言語」から移民の出身国を推論する（思考の型: 植民地支配の歴史から言語・関係を推論）', '例外: ドイツ←トルコは植民地ではなく労働協定'], kn: /旧宗主国|植民地|移民|EU/ },
  { id: 'refugee', type: 'mig', title: '紛争と難民の移動', q: 'シリアやアフガニスタン、ウクライナの人々はどこへ逃れたのか？',
    origins: [760, 4, 804, 862, 729, 104], dests: [792, 276, 364, 586, 616, 170, 604, 50, 800, 826],
    why: ['紛争・迫害で国外に逃れた人は、まず隣国に向かうことが多い（移動距離・費用の制約）', 'シリア → トルコ（隣国）、さらにドイツなど受け入れに積極的な国へ', 'アフガニスタン → イラン・パキスタン（隣国）', 'ウクライナ → ポーランド・ドイツなどEU諸国', 'ベネズエラ（経済危機）→ コロンビア・ペルーなど南米の近隣国'],
    tips: ['難民の受け入れ数が多いのは「紛争国の隣国」→ 遠くの先進国とは限らない（思い込みに注意）'], kn: /難民|紛争/ },
  { id: 'oil', type: 'trade', hs: '2709', title: '原油：中東からアジアへ', q: '中東の原油はどこへ運ばれるのか？日本はどこから買っているのか？',
    why: ['中東（ペルシア湾岸）は埋蔵量が多く、自国の消費より生産がはるかに大きい → 輸出', 'アジアは工業化・人口増で消費が急増したが、自国の産油量は少ない', '日本は原油の大部分を中東から輸入（サウジアラビア・UAEなど）→ ホルムズ海峡・マラッカ海峡が重要な航路', 'ロシアは欧州・中国へ、アメリカは近年シェール革命で輸出国にもなった', 'カナダの原油は主にアメリカへ（パイプライン）'],
    tips: ['日本の原油輸入先の上位はサウジアラビア・UAE', '「輸出額は大きいが国内消費は小さい」→ 産油国（1人当たりエネルギー消費は例外的に多い国もある）'], kn: /原油|石油|OPEC|中東/ },
  { id: 'lng', type: 'trade', hs: '271111', title: '液化天然ガス（LNG）', q: '天然ガスはなぜ「液化」されて船で運ばれるのか？日本の輸入先は？',
    why: ['天然ガスはパイプラインで運ぶのが基本（ロシア → 欧州など陸続きの場合）', '海を越える場合は −162℃で冷やして液化し、体積を約1/600にしてLNG船で運ぶ', '島国の日本・韓国・台湾はパイプラインがなく、LNGで輸入', '日本の主な輸入先: オーストラリア・マレーシア・カタール・アメリカなど', 'カタール・オーストラリアは世界有数のLNG輸出国'],
    tips: ['日本の輸入相手に「オーストラリア・マレーシア・カタール」が並ぶ品目 → LNG'], kn: /天然ガス|LNG/ },
  { id: 'ironore', type: 'trade', hs: '2601', title: '鉄鉱石：オーストラリア・ブラジルから中国へ', q: '鉄鉱石の流れから、世界の鉄鋼生産の中心を推論できる？',
    why: ['鉄鉱石は安定陸塊（古い地層）に多く、オーストラリア北西部・ブラジル（カラジャス）が二大産地', '露天掘りで大規模・低コストに採掘 → 大型船で輸出', '中国は世界の粗鋼の半分以上を生産 → 鉄鉱石の最大の輸入国', '日本・韓国も鉄鉱石を輸入し、臨海部の製鉄所で鉄鋼を生産（輸入原料に依存する臨海立地）'],
    tips: ['日本の鉄鉱石輸入先はオーストラリアとブラジルが中心', '鉱産資源と地体構造（安定陸塊＝鉄鉱石、新期造山帯＝銅・石油ほか）を結びつける'], kn: /鉄鉱石|鉄鋼|安定陸塊/ },
  { id: 'coal', type: 'trade', hs: '2701', title: '石炭：インドネシア・オーストラリアからアジアへ', q: '石炭の輸出国と輸入国から、エネルギー事情の違いを考えよう',
    why: ['石炭は古期造山帯の周辺に多い（オーストラリア東部グレートディヴァイディング山脈など）', 'インドネシアは発電用の一般炭を大量に輸出', '中国・インドは世界最大級の石炭生産国だが、需要がさらに大きく輸入もする', '日本は国内の炭鉱がほぼ閉山 → オーストラリアなどから輸入（製鉄用の原料炭と発電用の一般炭）'],
    tips: ['「生産量も輸入量も多い」国（中国・インド）に注意 → 生産量だけで輸出国と決めつけない'], kn: /石炭|古期造山帯/ },
  { id: 'copper', type: 'trade', hs: '2603', title: '銅鉱：チリ・ペルーから中国へ', q: '銅はなぜアンデスの国に多く、どこへ運ばれるのか？',
    why: ['銅は新期造山帯（環太平洋造山帯）のマグマ活動と関係が深く、アンデス山脈に大鉱床', 'チリ（チュキカマタなど）・ペルーが世界有数の産出国', '電線・電子機器の需要が大きい中国が最大の輸入国', 'チリは輸出の多くを銅に依存（モノカルチャー的な輸出構造）'],
    tips: ['チリの輸出品目1位は銅（鉱石・精錬銅）', '新期造山帯 × 銅、安定陸塊 × 鉄鉱石 の対応'], kn: /銅|チリ|新期造山帯/ },
  { id: 'soy', type: 'trade', hs: '1201', title: '大豆：ブラジル・アメリカから中国へ', q: 'なぜ大豆の最大の輸入国は中国なのか？',
    why: ['中国は所得向上で肉の消費が増えた → 家畜の飼料（大豆かす）と食用油の需要が急増', '中国国内の生産では足りない → 大量に輸入', 'ブラジルはセラード（サバナ）を開発して大豆の大産地に、アメリカは中西部（コーンベルト）で輪作', '南半球のブラジルと北半球のアメリカは収穫期がずれる'],
    tips: ['「所得が上がる → 肉の消費が増える → 飼料作物の需要が増える」という連鎖', 'ブラジルの輸出品目に大豆・鉄鉱石・原油・肉類が並ぶ'], kn: /大豆|セラード|飼料/ },
  { id: 'palm', type: 'trade', hs: '1511', title: 'パーム油：インドネシア・マレーシアから', q: 'パーム油はどこで作られ、どこへ行くのか？',
    why: ['油やしは高温多雨の熱帯（Af）に適する → 東南アジアの赤道付近', 'インドネシア・マレーシアで世界の大部分を生産（プランテーション）', '安価な植物油として食品・洗剤・バイオ燃料に → インド・中国・EUへ', '一方で熱帯林の伐採・泥炭地の破壊が環境問題に'],
    tips: ['マレーシアは天然ゴムから油やしへ転換が進んだ'], kn: /油やし|パーム|プランテーション/ },
  { id: 'coffee', type: 'trade', hs: '0901', title: 'コーヒー：ブラジル・ベトナムから', q: 'コーヒーはどんな所で作られ、どこで飲まれる？',
    why: ['コーヒーは熱帯〜亜熱帯の高原・丘陵（霜が降りず水はけのよい所）に適する', 'ブラジル（テラローシャの高原）・コロンビア（アンデスの山地）・エチオピア（原産地）', 'ベトナムは1990年代以降、中部高原で栽培が急拡大し世界2位級の生産国に', '消費は欧米・日本など高所得国 → 南から北への典型的な一次産品の流れ'],
    tips: ['生産国の多くは途上国、消費国は先進国 → 一次産品の価格変動が生産国経済を左右'], kn: /コーヒー/ },
  { id: 'cocoa', type: 'trade', hs: '1801', title: 'カカオ豆：ギニア湾岸からヨーロッパへ', q: 'なぜチョコレートの原料はアフリカから、加工品はヨーロッパから？',
    why: ['カカオは高温多雨の熱帯雨林気候に適する → ギニア湾岸（コートジボワール・ガーナ）が二大産地', '植民地時代からの輸出作物 → 生豆のまま輸出', 'オランダ・ベルギー・ドイツなどで加工 → 付加価値は消費国側で生まれやすい', '産地の小規模農家の貧困・児童労働が課題 → フェアトレード'],
    tips: ['原料は途上国、加工は先進国という分業（垂直分業）'], kn: /カカオ|ギニア湾/ },
  { id: 'cars', type: 'trade', hs: '8703', title: '乗用車：日本・ドイツ・メキシコからアメリカへ', q: 'なぜメキシコから大量の自動車がアメリカへ輸出されるのか？',
    why: ['自動車は部品が多く、組立には大きな市場と部品産業の集積が必要', 'ドイツ・日本は高い技術を持つ輸出国 → 世界最大級の市場アメリカへ', 'メキシコはアメリカと陸続き・賃金が安い・自由貿易協定（USMCA） → 日米欧のメーカーが工場を建設し、アメリカへ輸出', '中国は世界最大の生産国。近年は電気自動車（EV）で輸出も急増'],
    tips: ['「生産台数は多いが輸出は少ない国」（国内市場向け）と「輸出拠点」（メキシコ・スペイン・スロバキアなど）を区別する'], kn: /自動車|メキシコ|USMCA/ },
  { id: 'chips', type: 'trade', hs: '8542', title: '半導体（集積回路）：東アジアに集中', q: '半導体はなぜ台湾・韓国・中国などに集中するのか？',
    why: ['半導体の製造は巨額の設備投資と高度な技術が必要 → 少数の企業・地域に集中', '台湾は受託製造（ファウンドリ）で世界の先端品を担う、韓国はメモリが強い', '中国・マレーシア・シンガポールなどは組立・検査の工程も担う', '部品が国境を何度も越える国際分業 → 「輸出額」は中継・組立地点でも大きくなる'],
    tips: ['貿易額の大きさは「どこで作られたか」と一致しないことがある（中継貿易・組立）→ 資料から判断できる範囲を見極める'], kn: /半導体|集積回路|台湾/ },
  { id: 'apparel', type: 'trade', hs: '61', title: '衣類：中国・バングラデシュ・ベトナムから', q: 'なぜ衣類はバングラデシュやベトナムで作られるのか？',
    why: ['衣類（縫製）は機械化しにくく、多くの労働力が必要な労働集約型工業', '賃金の安い国へ生産が移る → 中国から、さらにバングラデシュ・ベトナム・カンボジアへ', 'バングラデシュは輸出の大部分を衣類が占める', '欧米・日本の衣料企業が生産を委託（グローバルなサプライチェーン）'],
    tips: ['「輸出の大部分が衣類」→ バングラデシュ', '工業の立地: 労働集約型は低賃金地域、資本・技術集約型は先進国'], kn: /衣類|繊維|労働集約|バングラデシュ/ },
];
const CT2M49 = { 842: 840, 251: 250, 699: 356, 757: 756, 579: 578, 490: 158 };
const EXTRA_PT = { 48: [50.55, 26.07], 702: [103.82, 1.35], 344: [114.17, 22.3], 446: [113.55, 22.2], 158: [121, 23.7], 634: [51.2, 25.3], 470: [14.4, 35.9], 196: [33.2, 35.1] };
function flows(sel) {
  if (!D.flows) { $v.innerHTML = '<h1>モノ・人の流れ</h1><p class="sub">データを準備中です。</p>'; return }
  const st = STORIES.find(s => s.id === sel);
  if (!st) {
    const g = (t) => STORIES.filter(s => s.type === t || (t === 'trade' && s.type === 'trade')).map(s => `<div class="card click tile" onclick="go('flows/${s.id}')"><div class="tt">${esc(s.title)}</div><div class="sub">${esc(s.q)}</div></div>`).join('');
    $v.innerHTML = `<h1>モノ・人の流れ</h1><p class="sub">テーマを選ぶと、問い → 矢印 → なぜ流れるのか の順にスライドで進みます。</p>
      <h2>人の移動</h2><div class="grid big">${g('mig')}</div><h2>資源・農産物・工業製品</h2><div class="grid big">${g('trade')}</div>`;
    return;
  }
  // build arrows from data
  let arrows = [], unit = '', year = '', srcNote = '';
  if (st.type === 'mig') {
    const O = new Set(st.origins), Dd = new Set(st.dests);
    arrows = D.flows.mig.filter(r => O.has(r[0]) && Dd.has(r[1])).sort((a, b) => b[2] - a[2]).slice(0, 10).map(r => ({ s: r[0], d: r[1], v: r[2] }));
    unit = '人'; year = '2024年'; srcNote = D.flows.mig_source;
  } else {
    const it = D.flows.trade[st.hs]; if (!it) { $v.innerHTML = '<p>この品目のデータがありません。</p>'; return }
    arrows = it.flows.map(f => ({ s: CT2M49[f.src] || f.src, d: CT2M49[f.dst] || f.dst, v: f.value })).sort((a, b) => b.v - a.v).slice(0, 10);
    unit = 'US$'; year = it.year + '年'; srcNote = D.flows.trade_source;
  }
  const S = [{ k: 'q' }, ...arrows.map((a, i) => ({ k: 'arrow', i })), ...st.why.map((w, i) => ({ k: 'why', i })), { k: 'tips' }];
  let p = 0;
  $v.innerHTML = `<div class="slide" id="fslide"><div class="sl-top"><button class="back" onclick="event.stopPropagation();go('flows')">← テーマ一覧</button><div class="sl-dots" id="fdots"></div><span class="sub">${year}</span></div>
    <div class="sl-title">${esc(st.title)}</div>
    <div class="two" style="align-items:start"><div class="mapwrap"><svg class="map" id="fsvg" viewBox="0 0 960 500"></svg></div><div id="fside" style="font-size:18px"></div></div>
    <div class="sl-nav"><button class="btn ghost" onclick="event.stopPropagation();fPrev()">←</button><span class="sub">タップ / スワイプで進む</span><button class="btn" onclick="event.stopPropagation();fNext()">→</button></div>
    <div class="sub" style="font-size:11px;margin-top:6px">出典: ${esc(srcNote)}</div></div>`;
  const feats = topojson.feature(D.world, D.world.objects.countries).features;
  // 国の代表点（経緯度）。大きな国はセントロイドが偏るので補正
  const LL = {}; feats.forEach(f => { const c = d3.geoCentroid(f); if (isFinite(c[0])) LL[+f.id] = c });
  const FIX = { 840: [-98, 39], 124: [-106, 56], 643: [60, 57], 250: [2.3, 46.6], 578: [9, 61], 36: [134, -25], 76: [-52, -11], 152: [-71, -33], 360: [113, -1], 156: [104, 34] };
  Object.assign(LL, FIX); Object.entries(EXTRA_PT).forEach(([k, ll]) => { if (!LL[k]) LL[k] = ll });
  // 関係する国が収まるように地図を拡大
  const pts = arrows.flatMap(a => [LL[a.s], LL[a.d]]).filter(Boolean);
  const svg = d3.select('#fsvg');
  const proj = d3.geoNaturalEarth1();
  const lons = pts.map(p => p[0]), lats = pts.map(p => p[1]);
  const span = Math.max(d3.max(lons) - d3.min(lons), (d3.max(lats) - d3.min(lats)) * 1.6);
  if (pts.length && span < 200) {
    const pad = Math.max(8, span * 0.18);
    proj.fitExtent([[20, 20], [940, 480]], { type: 'MultiPoint', coordinates: [[d3.min(lons) - pad, d3.min(lats) - pad], [d3.max(lons) + pad, d3.max(lats) + pad]] });
  } else proj.fitSize([960, 500], { type: 'Sphere' });
  const path = d3.geoPath(proj);
  svg.append('path').attr('class', 'sphere').attr('d', path({ type: 'Sphere' }));
  svg.append('g').selectAll('path').data(feats).join('path').attr('class', 'land').attr('d', path);
  const cen = {}; Object.entries(LL).forEach(([k, ll]) => cen[k] = proj(ll));
  const defs = svg.append('defs'); defs.append('marker').attr('id', 'fa').attr('viewBox', '0 0 10 10').attr('refX', 7).attr('refY', 5).attr('markerUnits', 'userSpaceOnUse').attr('markerWidth', 13).attr('markerHeight', 13).attr('orient', 'auto').append('path').attr('d', 'M0,0L10,5L0,10z').attr('fill', '#e0603a');
  const max = d3.max(arrows, a => a.v) || 1; const wscale = d3.scaleSqrt().domain([0, max]).range([1.5, 11]);
  const gA = svg.append('g'), gL = svg.append('g');
  const nm = c => jaName(c, String(c));
  const fmt = v => unit === '人' ? (v >= 1e4 ? `${Math.round(v / 1e4)}万人` : `${v}人`) : (v >= 1e8 ? `${d3.format(',')(Math.round(v / 1e8))}億ドル` : `${Math.round(v / 1e6)}百万ドル`);
  const curve = (a, b) => { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; const dx = b[0] - a[0], dy = b[1] - a[1]; const k = 0.22; return `M${a[0]},${a[1]} Q${mx - dy * k},${my + dx * k} ${b[0]},${b[1]}` };
  const draw = () => {
    const s = S[p]; const nA = S.slice(0, p + 1).filter(x => x.k === 'arrow').length;
    gA.selectAll('*').remove(); gL.selectAll('*').remove();
    arrows.slice(0, nA).forEach((a, i) => {
      const A = cen[a.s], B = cen[a.d]; if (!A || !B) return; const cur = i === nA - 1 && s.k === 'arrow';
      gA.append('path').attr('d', curve(A, B)).attr('fill', 'none').attr('stroke', '#e0603a').attr('stroke-opacity', cur ? 0.95 : 0.55).attr('stroke-width', wscale(a.v)).attr('stroke-linecap', 'round').attr('marker-end', 'url(#fa)');
      [[a.s, A], [a.d, B]].forEach(([c, P]) => gL.append('circle').attr('cx', P[0]).attr('cy', P[1]).attr('r', 3).attr('fill', '#fff').attr('stroke', '#333'));
      if (cur) { gL.append('text').attr('x', A[0] + 6).attr('y', A[1] - 6).attr('font-size', 14).attr('font-weight', 700).attr('fill', 'currentColor').text(nm(a.s)); gL.append('text').attr('x', B[0] + 6).attr('y', B[1] - 6).attr('font-size', 14).attr('font-weight', 700).attr('fill', 'currentColor').text(nm(a.d)) }
    });
    let side = '';
    if (s.k === 'q') side = `<div class="sl-q" style="font-size:22px;text-align:left">${esc(st.q)}</div><div class="sl-hint" style="text-align:left;margin-top:10px">予想してからタップ → 大きい流れから順に矢印が出ます</div>`;
    else if (s.k === 'arrow') side = `<div class="sub">流れ ${s.i + 1} / ${arrows.length}</div><div style="font-size:22px;font-weight:700;margin:6px 0">${esc(nm(arrows[s.i].s))} → ${esc(nm(arrows[s.i].d))}</div><div class="stat">${fmt(arrows[s.i].v)}</div>
      <ol class="tight sub" style="margin-top:10px">${arrows.slice(0, s.i + 1).map(a => `<li>${esc(nm(a.s))} → ${esc(nm(a.d))}　${fmt(a.v)}</li>`).join('')}</ol>`;
    else if (s.k === 'why') side = `<div class="sub">なぜこう流れる？ (${s.i + 1}/${st.why.length})</div><div class="sl-flow" style="margin-top:8px">${st.why.slice(0, s.i + 1).map((w, i) => `${i ? '<div class="sl-arrow">↓</div>' : ''}<div class="sl-box ${i === s.i ? 'cause' : 'step'}">${esc(w)}</div>`).join('')}</div>`;
    else side = `<div class="sub">共通テストでの考え方</div>${st.tips.map(t => `<div class="sl-box warn" style="margin-top:8px">${esc(t)}</div>`).join('')}
      <h3>関係する知識カード</h3><div>${D.knowledge.filter(k => st.kn.test(k.name + k.summary)).sort((a, b) => (a.pri || 'C').localeCompare(b.pri || 'C')).slice(0, 8).map(k => chipKN(k.id)).join('') || '<span class="sub">—</span>'}</div>
      <div class="row" style="margin-top:12px"><button class="btn" onclick="event.stopPropagation();go('flows/${STORIES[(STORIES.indexOf(st) + 1) % STORIES.length].id}')">次のテーマ</button></div>`;
    document.getElementById('fside').innerHTML = side;
    document.getElementById('fdots').innerHTML = `<span class="sub">${p + 1} / ${S.length}</span>`;
  };
  window.fNext = () => { if (p < S.length - 1) { p++; draw() } if (p === S.length - 1 && window.markDone) markDone('lab') };
  window.fPrev = () => { if (p > 0) { p--; draw() } };
  const el = document.getElementById('fslide');
  el.onclick = e => { if (e.target.closest('.chip,button,a')) return; (e.clientX < window.innerWidth * 0.2 ? fPrev : fNext)() };
  let sx = null; el.ontouchstart = e => sx = e.touches[0].clientX; el.ontouchend = e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) (dx < 0 ? fNext : fPrev)(); sx = null };
  document.onkeydown = e => { if (!document.contains(el)) return; if (e.key === 'ArrowRight' || e.key === ' ') { fNext(); e.preventDefault() } if (e.key === 'ArrowLeft') fPrev() };
  draw();
}
