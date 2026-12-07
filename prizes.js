// ===== prizes.js：賞金表と確率（ホームと遊ぶ画面の両方で使う） =====
// 金額や当たりやすさを変えたいときは、このファイルの items と GAMES を直します。
// ここには画面を動かす部品は入れない（ホームでも読み込むため）。
// 読み込み順：sound.js → bg.js → schedule.js → prizes.js → shop.js →（遊ぶ画面は）roulette-core.js → games → extra

// ============================================================
// 賞金表（※中身と w の値は変えないこと）
// ============================================================
// 確率の決め方（2通り）
//   oneIn がある行 … ちょうど「oneIn 回に1回」出る（oneIn:10000 なら 1/10000）。この行の w は使わない
//   oneIn がない行 … 残りの確率（1 − oneIn の行の確率の合計）を、w の比率で分け合う（w=0 なら出ない）
// ルーレット用。t=表示する文字, w=当たりやすさの比率, oneIn=「何回に1回」
const items = [
  {t:"10000円", w:0, oneIn:10000}, {t:"1000円", w:1}, {t:"100円", w:33}, {t:"5000円", w:0, oneIn:5000},
  {t:"もう一回", w:33}, {t:"7777円", w:0, oneIn:7777}, {t:"100円", w:33}, {t:"3000円", w:0, oneIn:3000},
];
// ゲームごとの賞金表（むずかしさに合わせて変える）
// 基本の金額は上の items と同じ。やさしい遊びは「0円」も入れて、あたりすぎないようにしてある。
// t=金額  w=当たりやすさの比率  oneIn=「何回に1回」  k=スロットの絵柄の組み合わせ  role=チンチロの役  f/m=おみくじの運勢と一言
const GAMES = {
  wheel:{ level:"ふつう", table:items },
  slot:{ level:"やさしい（0円あり）", table:[
    {t:"10000円",w:0,oneIn:10000,k:"t0"},{t:"7777円",w:0,oneIn:7777,k:"t1"},{t:"5000円",w:0,oneIn:5000,k:"t2"},{t:"3000円",w:0,oneIn:3000,k:"t3"},{t:"1000円",w:0,k:"t4"},
    {t:"100円",w:48,k:"pair"},{t:"0円",w:30,k:"none"},{t:"もう一回",w:10,k:"again"}]},
  card:{ level:"やさしい（0円あり）", table:[
    {t:"10000円",w:0,oneIn:10000},{t:"5000円",w:0,oneIn:5000},{t:"1000円",w:1},{t:"100円",w:50},{t:"0円",w:30},{t:"もう一回",w:10}]},
  gara:{ level:"ふつう", table:[
    {t:"10000円",w:0,oneIn:10000},{t:"7777円",w:0,oneIn:7777},{t:"5000円",w:0,oneIn:5000},{t:"3000円",w:0,oneIn:3000},{t:"1000円",w:1},{t:"100円",w:50},{t:"0円",w:20},{t:"もう一回",w:20}]},
  kuji:{ level:"やさしい（0円あり）", table:[
    {t:"10000円",w:0,oneIn:10000,f:"超大吉",m:"1万回に1回。出たらすごい"},
    {t:"7777円",w:0,oneIn:7777,f:"ラッキー吉",m:"7が並ぶ日。でも今日は並びません"},
    {t:"5000円",w:0,oneIn:5000,f:"大吉",m:"今日の運を使い切った。明日は気をつけよう"},
    {t:"3000円",w:0,oneIn:3000,f:"中吉",m:"ガチャを回さずに貯金すると吉"},
    {t:"1000円",w:1,f:"吉",m:"友達にジュースをおごれる日"},
    {t:"100円",w:50,f:"小吉",m:"自販機の下に小銭の予感"},
    {t:"0円",w:30,f:"凶",m:"財布を探せば出てくる。たぶん"},
    {t:"もう一回",w:10,f:"もう一回",m:"もう一度ひこう"}]},
  dice:{ level:"むずかしい（役をそろえる）", table:[
    {t:"10000円",w:0,oneIn:10000,role:"pinzoro"},{t:"7777円",w:0,oneIn:7777,role:"zorome"},{t:"5000円",w:0,oneIn:5000,role:"shigoro"},{t:"3000円",w:1,oneIn:3000,role:"me6"},
    {t:"1000円",w:3,role:"me45"},{t:"100円",w:30,role:"me123"},{t:"0円",w:35,role:"hifumi"},{t:"もう一回",w:30,role:"menashi"}]},
  // 鏡開き：ガラポンと同じ重さ（12/16 解放）。えらんだかけらの金額がもらえる。「もう一回」はえらび直し
  kagami:{ level:"ふつう", table:[
    {t:"10000円",w:0,oneIn:10000},{t:"7777円",w:0,oneIn:7777},{t:"5000円",w:0,oneIn:5000},{t:"3000円",w:0,oneIn:3000},{t:"1000円",w:1},{t:"100円",w:50},{t:"0円",w:20},{t:"もう一回",w:20}]},
};

// ============================================================
// おばあちゃんの所持品ルーレット（ルーレットのひみつの確定演出）
// ============================================================
// ルーレットを回すと oneIn 回に1回、100円で止まったあと針が外れて「おばあちゃん」が登場し、
// おばあちゃんの資産のルーレットが始まる。出た資産の金額がもらえる（もちろん架空のお金）
//   name=資産の名前, t=金額（お年玉帳にはこの金額だけ残る。金額はぜんぶちがう数にしておくこと）, w=出やすさの比率
const GRANDMA = {
  oneIn: 30000,
  table: [
    {name:"着物",           t:"100000円",   w:30},
    {name:"掛け軸",         t:"200000円",   w:22},
    {name:"真珠のネックレス", t:"300000円",   w:16},
    {name:"骨董の壺",       t:"500000円",   w:12},
    {name:"金の延べ棒",     t:"1000000円",  w:8},
    {name:"軽トラック",     t:"1500000円",  w:5},
    {name:"山林",           t:"3000000円",  w:3},
    {name:"田んぼ",         t:"5000000円",  w:2},
    {name:"土地",           t:"20000000円", w:1.2},
    {name:"家",             t:"30000000円", w:0.8},
  ],
};
// 金額の文字から、おばあちゃんの資産を探す（なければ undefined）。お年玉帳で名前を出すのに使う
const grandmaItem = t => GRANDMA.table.find(x => x.t === t);

// ============================================================
// 遺産相続チャンス（どの遊びでも、1回の操作ごとに ごくまれに起こる。roulette-inherit.js）
// ============================================================
// 会ったことのない遠い親戚から遺産が届き、遺産ルーレットで中身が決まる。出た金額が財布に入る（もちろん架空のお金）
//   oneIn=1回の操作で起こる確率（1/oneIn）。親戚のぽち袋の枚数には関係なく、1回の操作で1回だけ聞く
//   afterAllAbilities=true なら、どれか1つの遊びで能力を全部そろえた人だけに起こる
//     （何百万円も一度に入ると、ショップの「約30分で全部そろう」バランスがくずれるため。全部そろえたあとの、大きな目標の「経済的自立」のごほうび）
//   people=遺産をくれる人（毎回1人えらぶ。ショップで買った親戚とは別の人。だれか実在の人ではない）
//   table：name=遺産, t=金額（お年玉帳にはこの金額だけ残る。おばあちゃんの資産と同じ金額にしないこと）, w=出やすさの比率
// 確定モードでは起こらない。完全にひみつ（あたり表には出さない。遺産はどれも同じ確率 w:1）
const INHERIT = {
  oneIn: 50000,
  afterAllAbilities: true,
  people: ["海外に住んでいた、会ったことのない大おじさん", "山奥で暮らしていた、遠い親戚のひいおばさん", "名前も知らなかった、はとこのおじいさん"],
  table: [
    // 金額：全国平均の数字がある物は、それを100万円きざみに丸めた（2026年12月に調べた）。ない物は、だいたいの目安
    //   新築マンション：不動産経済研究所 2025年の全国平均 6556万
    //   財産まるごと：国税庁「令和6年分 相続税の申告事績」相続税を申告した人1人あたりの課税価格 1億4025万（いちばん上）
    //   ※ おばあちゃんの資産（GRANDMA）と同じ金額にしないこと（お年玉帳で名前をまちがえるため。2000万・3000万は使わない）
    {name:"株券の束",       t:"10000000円",  w:1},
    {name:"海辺の別荘",     t:"15000000円",  w:1},
    {name:"駅前のビル",     t:"40000000円",  w:1},
    {name:"新築マンション", t:"66000000円",  w:1},
    {name:"温泉旅館",       t:"80000000円",  w:1},
    {name:"山ひとつ",       t:"100000000円", w:1},
    {name:"財産まるごと",   t:"140000000円", w:1},
  ],
};
const inheritItem = t => INHERIT.table.find(x => x.t === t);   // 金額の文字から、遺産を探す（お年玉帳で名前を出すのに使う）
// "30000000円" → "3000万円"、"100000000円" → "1億円"、"140000000円" → "1億4000万円"（大きい数を読みやすく）
const manYen = t => {
  const yen = parseInt(t) || 0;
  if (yen >= 1e8 && yen % 1e4 === 0) return Math.floor(yen / 1e8) + "億" + (yen % 1e8 ? (yen % 1e8) / 1e4 + "万" : "") + "円";   // 140000000円 → 1億4000万円
  return yen >= 10000 && yen % 10000 === 0 ? yen / 10000 + "万円" : t;
};

// ============================================================
// 決まった数字
// ============================================================
// テストモード（schedule.js の Release.dev）のときは "test-otoshidama" のように別の場所になる
const BOOK_KEY = Release.saveKey("otoshidama");        // お年玉帳を保存する場所の名前（ホームと遊ぶ画面で共通）
const STATS_KEY = Release.saveKey("otoshidama-stats"); // 挑戦回数と大当たりの回数を保存する場所の名前（お年玉帳とは別）
const WALLET_KEY = Release.saveKey("otoshidama-wallet"); // 財布と、ショップで買った物（shop.js）。12/10 のリセットでも消す
const BIG_PRIZE_YEN = 3000;        // この金額以上を「大当たり」とする（確率の表示・惜しい演出・シェアの文で使う）

// ちょいあま：1000〜5000円の行を出やすくする
//   oneIn がある行 … 確率を oneInBoost 倍にする（1/5000 → 10/5000 = 1/500）
//   oneIn がない行 … w を最低 minWeight にする
const SWEET = { minYen:1000, maxYen:5000, minWeight:4, oneInBoost:10 };

// ============================================================
// 小さな道具
// ============================================================
const yenOf = prize => parseInt(prize.t) || 0;                       // "100円" → 100。数字でなければ 0
const topPrize = table => table.reduce((a, x) => yenOf(x) > yenOf(a) ? x : a, table[0]);   // いちばん大きい賞金（確定モードで出す大当たり）

// ============================================================
// 確率の計算
// ============================================================
// 賞金表 table の各行が出る確率（0〜1 の数の配列。合計は 1）を計算する。luck = "normal" / "sweet"
//   1. oneIn がある行は、確率 1/oneIn（ちょいあまで 1000〜5000円なら oneInBoost 倍）
//   2. 残りの確率を、oneIn がない行で w の比率に分ける
function chances(table, luck = "normal"){
  const isSweet = prize => luck === "sweet" && yenOf(prize) >= SWEET.minYen && yenOf(prize) <= SWEET.maxYen;
  const fixed = table.map(prize => {
    if (!prize.oneIn) return 0;
    return (isSweet(prize) ? SWEET.oneInBoost : 1) / prize.oneIn;
  });
  const rest = Math.max(0, 1 - fixed.reduce((a, b) => a + b, 0));   // oneIn のない行で分け合う確率
  const weights = table.map(prize => {
    if (prize.oneIn) return 0;
    return isSweet(prize) ? Math.max(prize.w, SWEET.minWeight) : prize.w;
  });
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const p = table.map((prize, k) => prize.oneIn ? fixed[k] : weightSum ? rest * weights[k] / weightSum : 0);
  // 合計がちょうど 1 になるようにそろえる（ふつうはすでに 1。oneIn の合計が 1 をこえたときなどのための安全策）
  const sum = p.reduce((a, b) => a + b, 0);
  return sum > 0 ? p.map(x => x / sum) : p;
}

// 確率を「1/10000」のような短い文字にする。oneIn がある行はぴったりの数、ほかは「約」をつける
function oddsText(p, exact){
  if (p <= 0) return "出ない";
  if (exact) return "1/" + Math.round(1 / p);
  if (p >= .1) return "約" + Math.round(p * 100) + "%";
  return "約1/" + Math.round(1 / p);
}

// 金額ごとの確率の一覧を、大きい順に作る（同じ金額の行は確率を足す）
// 戻り値の例：[ {t:"10000円", p:0.0001, text:"1/10000"}, {t:"100円", p:0.66, text:"約66%"}, … ]
function oddsByAmount(table, luck = "normal"){
  const p = chances(table, luck), list = [];
  table.forEach((prize, k) => {
    const same = list.find(x => x.t === prize.t);
    if (same) { same.p += p[k]; same.exact = false; }
    else list.push({t:prize.t, p:p[k], exact:!!prize.oneIn});
  });
  list.sort((a, b) => yenOf(b) - yenOf(a));   // 「もう一回」と「0円」は 0 として最後のほうへ
  list.forEach(x => x.text = oddsText(x.p, x.exact));
  return list;
}

// 大当たり（BIG_PRIZE_YEN 以上）だけの一覧
const bigPrizeOdds = (table, luck = "normal") => oddsByAmount(table, luck).filter(x => yenOf(x) >= BIG_PRIZE_YEN);

// ============================================================
// 保存した記録を読む（書くのは roulette-core.js）
// ============================================================
// お年玉帳を読む（読めなければ空の配列）
function readBook(){
  try { return JSON.parse(localStorage.getItem(BOOK_KEY) || "[]"); } catch (e) { return []; }
}

// 挑戦の記録（遊びごとの「何回目か」と「大当たりが何回出たか」）。お年玉帳とは別の場所に保存する
// 形は { wheel:{plays:回数, hits:{"10000円":回数, …}}, slot:{…}, … }。確定モードと「もう一回」は数えない
function readStats(){
  try {
    const saved = localStorage.getItem(STATS_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {}
  // まだ記録がなければ、お年玉帳（確定モード以外）から作る。同じ時刻 d の記録は、同じ1回（＝1年）
  const stats = {};
  let lastD = null;
  readBook().filter(x => !x.s).forEach(x => { countPlay(stats, x.m, x.t, x.d !== lastD); lastD = x.d; });
  return stats;
}

// 何年分か：お年玉は年に1回なので、1回の操作を1年と数える。
// 親戚がいると1回でぽち袋が何枚も出て、お年玉帳には1枚ごとに1行残るが、同じ回の行は時刻 d が同じなので、d の数を数える
const countYears = list => new Set(list.map(x => x.d)).size;

// ============================================================
// 先行プレイの記録のリセット（全面公開のあとの最初の起動で、1回だけ）
// ============================================================
// お年玉帳から、日時 d が LAUNCH_AT（12/10 0:00 日本時間）より前の記録を消す。12/10 以降の記録は残す。
// 財布と買った物（WALLET_KEY）は、まるごと消す（全面公開でみんなゼロからスタート）。
// 挑戦の記録（STATS_KEY）は消して、残ったお年玉帳から数え直させる（readStats が作り直す）。
// 1回やったら EARLY_CLEARED_KEY に印を残し、2回目からは何もしない。テストモードでは何もしない（テスト用のキーは触らない）。
// 記録の形 {d,t,m,s} はそのまま。戻り値は消した数（0 なら何も消していない）
const EARLY_CLEARED_KEY = Release.saveKey("otoshidama-early-cleared");
const EARLY_CLEARED_TEXT = "先行プレイの記録は、全面公開にあわせてリセットしました";
function clearEarlyRecords(){
  if (Release.phase() !== "full") return 0;
  try {
    if (localStorage.getItem(EARLY_CLEARED_KEY)) return 0;
    const raw = localStorage.getItem(BOOK_KEY);
    let removed = 0;
    if (localStorage.getItem(WALLET_KEY)) { localStorage.removeItem(WALLET_KEY); removed++; }   // 財布と買った物も、みんなゼロから（shop.js）
    if (raw) {
      const book = JSON.parse(raw);
      const launch = Release.launchAt.getTime();
      const keep = book.filter(x => !(x.d < launch));   // 12/10 0:00 より前だけ消す
      const gone = book.length - keep.length;
      removed += gone;
      if (gone) {
        localStorage.setItem(BOOK_KEY, JSON.stringify(keep));
        localStorage.removeItem(STATS_KEY);
      }
    }
    localStorage.setItem(EARLY_CLEARED_KEY, "1");   // 消すものがなくても印は残す（もう調べない）
    return removed;
  } catch (e) { return 0; }   // 読めない・書けないときは何もしない（印も残さないので、次の起動でもう一度ためす）
}
// リセットして、何か消したときだけ「リセットしました」と一度出す。消したら true
// （ほかのお知らせ「先行プレイは終了しました…」が出ているときは、それが消えてから出す）
function announceEarlyClear(){
  if (!clearEarlyRecords()) return false;
  const say = () => setTimeout(() => Release.notice(EARLY_CLEARED_TEXT), document.querySelector(".phase-notice") ? 4600 : 0);
  if (document.body) say(); else document.addEventListener("DOMContentLoaded", say);
  return true;
}
announceEarlyClear();

// stats に1枚分を足す（game=遊びのid, t=金額の文字, newYear=新しい回（年）なら true。同じ回の2枚目からは false）
function countPlay(stats, game, t, newYear = true){
  const s = stats[game] = stats[game] || {plays:0, hits:{}};
  if (newYear) s.plays++;
  if (parseInt(t) >= BIG_PRIZE_YEN) s.hits[t] = (s.hits[t] || 0) + 1;
}
