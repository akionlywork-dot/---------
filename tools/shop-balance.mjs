// tools/shop-balance.mjs：お年玉ショップの値段のバランスを試算する道具（サイトでは使わない。自分のパソコンで動かすだけ）
//
// prizes.js の賞金表（GAMES）と、shop.js の値段（SHOP.prices）を読んで、遊びごとに
//   ・ぽち袋1枚の平均獲得額（「もう一回」は引き直し。大当たり込み／なし）
//   ・その遊びだけを遊んで、安い順に能力を買っていくと、何回・何分で買えるか（2000回ためした真ん中の値）
// を表にする。さらに「約30分で全部そろう」値段の案（今の値段の比率のまま、まとめて何倍かにして丸めたもの）も出す。
//
// 使い方（お子図解のフォルダで）：
//   node tools/shop-balance.mjs            … 全部の遊び
//   node tools/shop-balance.mjs wheel      … ルーレットだけ（くわしい表）
//   node tools/shop-balance.mjs --goal 30  … 目標の分数を変える（はじめは 30 分）
// 出てきた値段の案を、shop.js の SHOP.prices に書き写す（自分で調整してもよい）
//
// 時間の決め方（下の PLAY。だいたいの目安。演出の時間は roulette-games.js の TIMING から見積もった）
//   anim=演出の秒数（ふつう）, near=惜しい演出で増える秒数, nearRate=惜しい演出の割合, taps=1回で押す回数
//   人が押すとき：1回目に 1.5秒、2回目から 0.6秒。オートのとき：0.9秒×速さ ＋ 1回 0.25秒
//   高速・スキップは anim に倍率をかける（惜しい演出は短くしすぎない）。「もう一回」は 1.3秒待って引き直し
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const GOAL_MIN = args.includes("--goal") ? +args[args.indexOf("--goal") + 1] : 30;
const only = args.find(a => !a.startsWith("--") && isNaN(+a));

// prizes.js と shop.js を、ブラウザのふりをして読みこむ
const stub = `var Release={saveKey:x=>x,phase:()=>"full",launchAt:new Date(),notice(){},setExtraOpen(){},find(){},dev:false};
var localStorage={getItem(){return null},setItem(){},removeItem(){}};var document={getElementById(){return null},addEventListener(){},querySelector(){return null}};
var window={addEventListener(){}};`;
const ctx = { console };
vm.createContext(ctx);
vm.runInContext(stub + fs.readFileSync(path.join(root, "prizes.js"), "utf8") + "\n" + fs.readFileSync(path.join(root, "shop.js"), "utf8")
  + "\nthis.GAMES=GAMES;this.SHOP=SHOP;this.chances=chances;this.yenOf=yenOf;", ctx);
const { GAMES, SHOP, chances, yenOf } = ctx;

const PLAY = {
  wheel:  { anim: 6.8, near: 4.5, nearRate: .6,  taps: 1 },
  slot:   { anim: 1.5, near: 1.5, nearRate: .45, taps: 4 },
  card:   { anim: 2.0, near: .8,  nearRate: .45, taps: 2 },
  gara:   { anim: 3.1, near: 1.3, nearRate: .4,  taps: 1 },
  kuji:   { anim: 2.6, near: .9,  nearRate: .45, taps: 1 },
  dice:   { anim: 3.4, near: 1.0, nearRate: .5,  taps: 1 },
  kagami: { anim: 3.2, near: .5,  nearRate: .45, taps: 2 },
};
const NAMES = { wheel:"ルーレット", slot:"スロット", card:"カード", gara:"ガラポン", kuji:"おみくじ", dice:"チンチロ", kagami:"鏡開き" };

function stats(game){
  const table = GAMES[game].table, p = chances(table, "normal");
  const pAgain = table.reduce((s, x, i) => s + (x.t === "もう一回" ? p[i] : 0), 0);
  const ev = table.reduce((s, x, i) => s + p[i] * yenOf(x), 0) / (1 - pAgain);
  const evSmall = table.reduce((s, x, i) => s + (yenOf(x) < 3000 ? p[i] * yenOf(x) : 0), 0) / (1 - pAgain);
  return { table, p, pAgain, ev, evSmall };
}

// 1つの遊びで、値段 prices のとき、安い順に買っていく試算。戻り値 [{name, price, t:秒, ops:回}]（2000回の真ん中の値）
function simulate(game, prices, runs = 2000){
  const { table, p } = stats(game), play = PLAY[game];
  const shop = [];
  prices.speed.forEach((v, k) => shop.push({ name:`高速Lv${k + 1}`, price:v, apply: s => s.speed = SHOP.speedRate[k + 1] }));
  prices.kin.forEach((v, k) => shop.push({ name:`親戚：${SHOP.kin[k].name}`, price:v, apply: s => s.n = k + 2 }));
  shop.push({ name:"オート回し", price:prices.auto, apply: s => s.auto = true });
  shop.push({ name:"演出スキップ", price:prices.skip, apply: s => s.skip = true });
  // 同じ種類は順番を守る（Lv2 は Lv1 のあと）。そのうえで安い順
  const order = shop.map((x, i) => ({ ...x, i })).sort((a, b) => a.price - b.price || a.i - b.i);
  const draw = () => { let r = Math.random(); for (let i = 0; i < table.length; i++) if ((r -= p[i]) < 0) return table[i]; return table.at(-1); };
  const opTime = s => {
    const rate = s.skip ? SHOP.skipRate : s.speed, teaseRate = s.skip ? SHOP.skipTease : Math.max(s.speed, SHOP.teaseMin);
    const anim = play.anim * rate + (Math.random() < play.nearRate ? play.near * teaseRate : 0);
    const taps = s.auto ? SHOP.autoGap / 1000 * rate + .25 * play.taps : 1.5 + .6 * (play.taps - 1);
    return anim + taps;
  };
  const results = order.map(() => ({ t: [], ops: [] }));
  for (let r = 0; r < runs; r++) {
    const s = { n:1, speed:1, skip:false, auto:false };
    let wallet = 0, t = 0, ops = 0, k = 0;
    while (k < order.length && t < 6 * 3600) {
      t += opTime(s); ops++;
      for (let j = 0; j < s.n; j++) {
        let x = draw();
        while (x.t === "もう一回") { t += s.skip ? .1 : 1.3; x = draw(); }   // 引き直し
        wallet += yenOf(x);
      }
      while (k < order.length && wallet >= order[k].price) { wallet -= order[k].price; order[k].apply(s); results[k].t.push(t); results[k].ops.push(ops); k++; }
    }
  }
  const median = a => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : Infinity;
  return order.map((x, k) => ({ name:x.name, price:x.price, t: median(results[k].t), ops: median(results[k].ops) }));
}

// 値段を切りのいい数字に丸める（1000円まで 100円きざみ、1万円まで 1000円、10万円まで 5000円、その上は 1万円きざみ）
const nice = v => { const d = v < 1000 ? 100 : v < 10000 ? 1000 : v < 100000 ? 5000 : 10000; return Math.max(100, Math.round(v / d) * d); };
const scaled = (prices, k) => ({ speed: prices.speed.map(v => nice(v * k)), kin: prices.kin.map(v => nice(v * k)), auto: nice(prices.auto * k), skip: nice(prices.skip * k) });
const total = rows => rows.at(-1).t;

const games = only ? [only] : Object.keys(SHOP.prices);
const suggest = {};
for (const game of games) {
  const st = stats(game), now = simulate(game, SHOP.prices[game], 800);
  // 目標の分数になる倍率を、二分法でさがす（試算はばらつくので、だいたい）
  let lo = .05, hi = 20;
  for (let i = 0; i < 14; i++) { const mid = Math.sqrt(lo * hi); if (total(simulate(game, scaled(SHOP.prices[game], mid), 300)) / 60 < GOAL_MIN) lo = mid; else hi = mid; }
  const plan = scaled(SHOP.prices[game], Math.sqrt(lo * hi)), rows = simulate(game, plan);
  suggest[game] = plan;
  console.log(`\n■ ${NAMES[game] || game}（${game}）  ぽち袋1枚の平均 ${st.ev.toFixed(1)}円（大当たりなし ${st.evSmall.toFixed(1)}円）  「もう一回」${(st.pAgain * 100).toFixed(0)}%`);
  console.log(`  今の値段で全部そろうまで：約${(total(now) / 60).toFixed(1)}分 ／ 案の値段で：約${(total(rows) / 60).toFixed(1)}分`);
  console.log("  案の値段\t\t買えるまで");
  rows.forEach(r => console.log(`  ${r.name.padEnd(8, "　")}\t${String(r.price).padStart(6)}円\t${r.ops}回・${(r.t / 60).toFixed(1)}分`));
}
console.log("\n// ↓ shop.js の SHOP.prices に書き写す案（約" + GOAL_MIN + "分で全部そろう）");
for (const [g, p] of Object.entries(suggest)) console.log(`    ${(g + ":").padEnd(7)} { speed:[${p.speed.join(", ")}], kin:[${p.kin.join(", ")}], auto:${p.auto}, skip:${p.skip} },`);
