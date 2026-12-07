// tools/set-site-url.mjs：公開URLを、ほかのファイルにも書き写す道具（サイトでは使わない。自分のパソコンで1回動かすだけ）
//
// 公開URLを書くのは schedule.js の SITE_URL の1か所だけ。
// ただし、HTML の <head>・sitemap.xml・robots.txt は JS が動かないところで読まれるので、URLをそのまま書いておく必要がある。
// そこで、SITE_URL を書きかえたあと、この道具で ほかのファイルにも同じURLを書き写す。
//
// 使い方（お子図解のフォルダで）：
//   node tools/set-site-url.mjs
// 前のURL（index.html の canonical に書いてあるもの）を、SITE_URL のURLに置きかえる。何か所変えたかを表示する。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");

// 新しいURL：schedule.js の SITE_URL
const next = (read("schedule.js").match(/const SITE_URL = "([^"]+)"/) || [])[1];
// 前のURL：index.html の canonical
const prev = (read("index.html").match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
if (!next || !next.endsWith("/")) { console.error("schedule.js の SITE_URL が見つからないか、最後が / で終わっていません"); process.exit(1); }
if (!prev) { console.error("index.html の canonical が見つかりません"); process.exit(1); }
if (prev === next) { console.log("もう同じURLです：", next); process.exit(0); }

// URLを書いてあるファイル
const FILES = ["index.html", "roulette2.html", "home.html", "sitemap.xml", "robots.txt"];
let total = 0;
for (const name of FILES) {
  const text = read(name);
  const count = text.split(prev).length - 1;
  if (!count) continue;
  fs.writeFileSync(path.join(root, name), text.split(prev).join(next));
  console.log(`${name}：${count}か所`);
  total += count;
}
console.log(`${prev} → ${next}（合計 ${total}か所）`);
