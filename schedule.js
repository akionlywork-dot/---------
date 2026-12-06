// ===== schedule.js：サイトの設定と、遊びの公開日（解放のしくみ）・来場スタンプ =====
// 遊びは1つずつ、決まった日に「解放」される（その日の0時から遊べる）。日付はスマホの時計で判定する。
// どのページも sound.js → bg.js → schedule.js の順で、body の最初のほうで読み込む。
//
// ふつうに開くと「一般公開」の動き。開発用の「テストモード」は test.html から入る（どちらも同じファイルで動く）
// 確認用の URL（自分だけで使う。このタブを閉じるまで覚えている）：
//   ?dev=1              … テストモード：作りかけも含めて全部の遊びを開ける・記録は「test-」つきの別の場所に保存
//                         画面の左下に「テスト中」の札が出る。?dev=0 で一般公開の動きに戻る（?preview=1 も同じ意味）
//   ?today=2026-12-15   … 今日がその日だとして表示する（解放の見た目の確認用）。?today=0 でもとに戻る

// ============================================================
// 公開する遊びと日付（この順番で、メニューにも並ぶ）
//   id=遊びの名前（roulette2.html?m=〇〇 の 〇〇）, name=画面に出す名前, ic=アイコンの1文字
//   open=解放する日（"年-月-日"。null は最初から遊べる）, ready=作り終わったか（false なら日付が来ても「準備中」）
// ============================================================
// ============================================================
// サイトの設定（シェアや OGP で使う）
// ============================================================
// SITE_URL：公開したページのURL（例 "https://〇〇.github.io/お子図解/"）。空なら、今開いているページのフォルダを使う
//   ※ index.html の og:url・og:image（2か所）にも同じURLを書くこと
const SITE_URL = "https://akionlywork-dot.github.io/---------/";
const SITE_NAME = "お年玉ひろば";
const CATCH_COPY = "君の手でお年玉をつかみ取れ";
const HASHTAG = "お年玉ひろば";
const siteUrl = () => SITE_URL || new URL("./", location.href).href;   // シェアにつけるURL
// X（旧Twitter）の投稿画面へのリンクを作る
const shareLink = text => "https://x.com/intent/tweet?text=" + encodeURIComponent(text) + "&url=" + encodeURIComponent(siteUrl());

// 来場スタンプ：この期間に来た日に、ハンコを押す（どのページを開いても押される）
const STAMP_FROM = "2026-12-10";
const STAMP_TO = "2026-12-30";
const STAMP_KEY = "otoshidama-stamps";      // 保存する場所の名前。中身は ["2026-12-10", …]
const STAMP_TITLES = [                       // たまった数でもらえる称号（少ない順）
  { count: 7,  title: "福の見習い" },
  { count: 14, title: "福の達人" },
  { count: 21, title: "皆勤賞・お年玉マスター" },
];

const GAME_LIST = [
  { id: "wheel",  name: "ルーレット",   ic: "福", open: null,         ready: true  },   // 12/10 サイト公開
  { id: "slot",   name: "スロット",     ic: "籤", open: "2026-12-12", ready: true  },
  { id: "kuji",   name: "おみくじ",     ic: "吉", open: "2026-12-14", ready: true  },
  { id: "kagami", name: "鏡開き",       ic: "鏡", open: "2026-12-16", ready: false },
  { id: "gara",   name: "ガラポン",     ic: "玉", open: "2026-12-18", ready: true  },
  { id: "mochi",  name: "餅つき",       ic: "餅", open: "2026-12-20", ready: false },
  { id: "card",   name: "カード",       ic: "袋", open: "2026-12-22", ready: true  },
  { id: "daruma", name: "だるま落とし", ic: "達", open: "2026-12-24", ready: false },
  { id: "dice",   name: "チンチロ",     ic: "采", open: "2026-12-26", ready: true  },
  { id: "tako",   name: "凧あげ",       ic: "凧", open: "2026-12-28", ready: false },
  { id: "nenga",  name: "年賀はがき",   ic: "賀", open: "2026-12-30", ready: false },   // 最後の目玉（宝くじのように番号を照らし合わせる）
  { id: "hatsu",  name: "初夢",         ic: "夢", open: "2027-01-01", ready: false },   // 元日の特別回（一富士二鷹三茄子。3つそろうと大当たり）
];

const Release = (function () {
  const DAY = 24 * 60 * 60 * 1000;

  // 確認用の URL を覚えておく（sessionStorage：このタブを閉じると忘れる）
  const params = new URLSearchParams(location.search);
  const remember = (key, value) => {
    try {
      if (value === "0") sessionStorage.removeItem(key);
      else if (value) sessionStorage.setItem(key, value);
      return sessionStorage.getItem(key);
    } catch (e) { return value && value !== "0" ? value : null; }
  };
  if (params.get("preview")) params.set("dev", params.get("preview"));   // 前の名前 ?preview= も使えるように
  const dev = remember("dev", params.get("dev")) === "1";               // テストモードかどうか
  const preview = dev;                                                  // 前の名前（ほかのファイルが使っていても動くように）
  // 保存する場所の名前。テストモードでは "test-" をつけて、一般公開の記録とまざらないようにする
  const saveKey = name => dev ? "test-" + name : name;
  const fakeToday = remember("today", params.get("today"));

  // "2026-12-12" → その日の0時（スマホの時刻で）
  const dateOf = text => { const [y, m, d] = text.split("-").map(Number); return new Date(y, m - 1, d); };
  // 今日の0時
  function today(){
    const now = fakeToday && /^\d{4}-\d{2}-\d{2}$/.test(fakeToday) ? dateOf(fakeToday) : new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  const find = id => GAME_LIST.find(g => g.id === id);

  // 遊べるかどうか（作り終わっていて、公開日が来ている）
  function isOpen(id){
    const g = find(id);
    if (!g) return false;
    if (dev) return true;                 // テストモードは、作りかけ（ready:false）も日付前も全部開ける
    return g.ready && (!g.open || today() >= dateOf(g.open));
  }
  // 公開日まであと何日か（今日なら 0）
  function daysUntil(id){
    const g = find(id);
    if (!g || !g.open) return 0;
    return Math.max(0, Math.round((dateOf(g.open) - today()) / DAY));
  }
  // "12/12" の形の公開日
  function dateText(id){
    const g = find(id);
    if (!g || !g.open) return "";
    const d = dateOf(g.open);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }
  // まだ遊べない遊びの説明（例：「12/12 解放」「あと2日」「準備中」）
  function lockText(id){
    if (isOpen(id)) return "";
    const days = daysUntil(id);
    if (days === 0) return "準備中";                    // 日付は来たのに、まだ作り終わっていない
    return id === nextId() ? `あと${days}日` : `${dateText(id)} 解放`;
  }
  // 次に解放される遊び（なければ null）
  function nextId(){
    const g = GAME_LIST.find(x => !isOpen(x.id) && daysUntil(x.id) > 0);
    return g ? g.id : null;
  }
  // 遊びを開くURL
  const href = id => "roulette2.html?m=" + id;

  // 解放されたばかりの遊び（解放日とその次の日）。なければ null
  function newest(){
    const g = GAME_LIST.slice().reverse().find(x => {
      const since = x.open ? (today() - dateOf(x.open)) / DAY : -1;   // 解放日から何日たったか
      return isOpen(x.id) && since >= 0 && since < 2;
    });
    return g ? g.id : null;
  }

  // ============================================================
  // 来場スタンプ
  // ============================================================
  const key = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;   // 日付 → "2026-12-10"
  // スタンプを押す日の一覧（STAMP_FROM〜STAMP_TO）
  function stampDays(){
    const days = [];
    for (let d = dateOf(STAMP_FROM); d <= dateOf(STAMP_TO); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) days.push(key(d));
    return days;
  }
  function readStamps(){
    try { return JSON.parse(localStorage.getItem(saveKey(STAMP_KEY)) || "[]"); } catch (e) { return []; }
  }
  // 今日のスタンプを押す（期間の外や、?today= で確認しているときは押さない）
  function stampToday(){
    if (fakeToday) return;
    const today_ = key(today());
    if (!stampDays().includes(today_)) return;
    const stamps = readStamps();
    if (stamps.includes(today_)) return;
    stamps.push(today_);
    try { localStorage.setItem(saveKey(STAMP_KEY), JSON.stringify(stamps)); } catch (e) {}
  }
  stampToday();

  // テストモードのときは、左下に「テスト中」の札を出す（押すとテスト用の部屋 test.html へ）
  if (dev) {
    const putBadge = () => {
      const a = document.createElement("a");
      a.className = "dev-badge";
      a.href = "test.html";
      a.textContent = "🛠 テスト中" + (fakeToday ? "（" + fakeToday.slice(5).replace("-", "/") + "）" : "");
      document.body.appendChild(a);
    };
    if (document.body) putBadge(); else document.addEventListener("DOMContentLoaded", putBadge);
  }

  return { isOpen, daysUntil, dateText, lockText, nextId, newest, href, find, preview, dev, saveKey, fakeToday,
           today, todayKey: () => key(today()), stampDays, readStamps };
})();
