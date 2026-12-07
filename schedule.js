// ===== schedule.js：サイトの設定と、公開の段階・遊びの解放日・来場スタンプ =====
// どのページも sound.js → bg.js → schedule.js の順で、body の最初のほうで読み込む。
//
// 公開の段階は3つ（Release.phase() で調べる）：
//   "early" 先行プレイ … LAUNCH_AT より前。ルーレットだけ遊べる。ほかの遊びはロック（タイルには「12/10から」）
//                         画面の左下に小さく「先行プレイ」と出る
//   "full"  全面公開   … LAUNCH_AT から。遊びは GAME_LIST の解放日（open）に従って1つずつ開く
//                         先行プレイの表示・案内はなくなる。開いたままの人も、次の操作で切り替わる
//   "test"  テスト     … 全部の遊びが遊べる（日付のロックを無視）。記録は "test-" つきの別の場所。左下に「テスト中」
//                         自分のパソコン（localhost / 127.0.0.1 / ファイルを直接開く）では、ふつうはこれ
//                         合言葉（タイトルを3回タップ → 入力欄）で切り替える：
//                           「てすと」  … テストにする（公開サイトでも。この端末のこのブラウザだけ）
//                           「ほんばん」… 日付で決まる段階（先行プレイ／全面公開）に戻す（自分のパソコンでも）
//                         ※ 合言葉はページのファイルを読めば分かるので、「知らない人が、うっかり全部開けない」ていどの守り
//
// ※ 日付は、見ている人の端末の時計で判定する。端末の日付を変えれば、先行プレイや解放日をずらして見られてしまうが、
//    お金も景品も本物ではないので、それは許している（サーバーがないので、正しい時刻を知る方法がない）。
//
// 自分のパソコンだけで使える確認用の URL（公開サイトでは効かない。このタブを閉じるまで覚えている）：
//   ?today=2026-12-15   … 今がその日の 12:00（日本時間）だとして動く（段階・解放の見た目の確認用）。?today=0 でもとに戻る
//                         テストのままだと全部開くので、日付の確認は合言葉「ほんばん」にしてから使う

// ============================================================
// 日付の設定（ここ1か所にまとめてある。時刻はすべて日本時間 +09:00）
// ============================================================
const LAUNCH_AT = "2026-12-10T00:00:00+09:00";   // 全面公開の日時。これより前は「先行プレイ」
const EARLY_GAMES = ["wheel"];                   // 先行プレイで遊べる遊び
// 遊びごとの解放日は、下の GAME_LIST の open（"年-月-日" → その日の 0:00 日本時間に開く）

// ============================================================
// サイトの設定（シェアや OGP で使う）
// ============================================================
// SITE_URL：公開したページのURL（例 "https://〇〇.github.io/お子図解/"）。空なら、今開いているページのフォルダを使う
//   ※ index.html の og:url・og:image（2か所）にも同じURLを書くこと
const SITE_URL = "https://akionlywork-dot.github.io/otoshidama-hiroba/";
const SITE_NAME = "お年玉ひろば";
const CATCH_COPY = "君の手でお年玉をつかみ取れ";   // 前のキャッチコピー（今はどこにも出していない。戻すとき用）
const SHARE_TITLE = "今年のお年玉は いくら？";      // Xでシェアの文・保存画像・ストーリー動画のタイトル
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

// ============================================================
// 公開する遊びと解放日（この順番で、ホームのタイルにも並ぶ）
//   id=遊びの名前（roulette2.html?m=〇〇 の 〇〇）, name=画面に出す名前, ic=アイコンの1文字
//   open=解放する日（"年-月-日"。その日の 0:00 日本時間から。null は全面公開と同時）
//   ready=作り終わったか（false なら日付が来ても「準備中」）
// ============================================================
const GAME_LIST = [
  { id: "wheel",  name: "ルーレット",   ic: "福", open: null,         ready: true  },   // 12/10 サイト公開
  { id: "slot",   name: "スロット",     ic: "籤", open: "2026-12-12", ready: true  },
  { id: "kuji",   name: "おみくじ",     ic: "吉", open: "2026-12-14", ready: true  },
  { id: "kagami", name: "鏡開き",       ic: "鏡", open: "2026-12-16", ready: true  },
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
  const JST = 9 * 60 * 60 * 1000;   // 日本時間は 世界標準時 +9時間

  // ── テストかどうか（ページを開いたときに1回だけ決める。合言葉で変えたときは、ページを開き直す） ──
  const MODE_KEY = "otoshidama-site-mode";   // localStorage。"test"=テスト / "live"=日付で決まる段階（合言葉で書く）
  const local = location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);   // 自分のパソコンで開いている
  let saved = null;
  try { saved = localStorage.getItem(MODE_KEY); } catch (e) {}
  const dev = saved === "test" || (saved !== "live" && local);   // テストかどうか
  const preview = dev;                                          // 前の名前（ほかのファイルが使っていても動くように）
  // 合言葉「てすと」「ほんばん」で呼ぶ：test=true でテスト、false で日付で決まる段階に戻す（ページを開き直すと効く）
  function setTestMode(test){ try { localStorage.setItem(MODE_KEY, test ? "test" : "live"); } catch (e) {} }
  // 保存する場所の名前。テストでは "test-" をつけて、本番の記録（お年玉帳など）とまざらないようにする
  const saveKey = name => dev ? "test-" + name : name;

  // ── 確認用の仮の日付 ?today=（自分のパソコンだけ。このタブを閉じるまで覚えている） ──
  let fakeToday = null;
  if (local) {
    const value = new URLSearchParams(location.search).get("today");
    try {
      if (value === "0") sessionStorage.removeItem("today");
      else if (value) sessionStorage.setItem("today", value);
      fakeToday = sessionStorage.getItem("today");
    } catch (e) { fakeToday = value && value !== "0" ? value : null; }
    if (fakeToday && !/^\d{4}-\d{2}-\d{2}$/.test(fakeToday)) fakeToday = null;
  }

  // ── 時刻（すべて日本時間で考える） ──
  // "2026-12-12" → その日の 0:00（日本時間）
  const dateOf = text => new Date(text + "T00:00:00+09:00");
  // 今の時刻（仮の日付があれば、その日の 12:00 日本時間）
  const now = () => fakeToday ? new Date(fakeToday + "T12:00:00+09:00") : new Date();
  // 日付 → "2026-12-10"（日本時間の日付）
  const key = date => new Date(date.getTime() + JST).toISOString().slice(0, 10);
  // 今日の 0:00（日本時間）
  const today = () => dateOf(key(now()));
  const launchAt = new Date(LAUNCH_AT);
  const launchText = (d => `${d.getUTCMonth() + 1}/${d.getUTCDate()}`)(new Date(launchAt.getTime() + 9 * 3600e3));   // 全面公開の月日（日本時間）"12/10"
  const find = id => GAME_LIST.find(g => g.id === id);

  // ── 今の段階："test" / "early"（先行プレイ）/ "full"（全面公開）。呼ぶたびに時計を見る ──
  const phase = () => dev ? "test" : now() < launchAt ? "early" : "full";

  // 遊べるかどうか
  function isOpen(id){
    const g = find(id);
    if (!g) return false;
    const p = phase();
    if (p === "test") return true;                       // テストは、作りかけ（ready:false）も日付前も全部開ける
    if (p === "early") return EARLY_GAMES.includes(id);  // 先行プレイは、ルーレットだけ
    return g.ready && (!g.open || now() >= dateOf(g.open) || extraOpen(id));   // extraOpen：お金で先に解放した遊び（shop.js）
  }
  // 日付の前でも開く遊びを決める関数（shop.js が「先に解放」で登録する）。全面公開のときだけ効く
  let extraOpen = () => false;
  const setExtraOpen = fn => { extraOpen = fn; };
  // 解放日まであと何日か（今日なら 0）
  function daysUntil(id){
    const g = find(id);
    if (!g || !g.open) return 0;
    return Math.max(0, Math.round((dateOf(g.open) - today()) / DAY));
  }
  // "12/12" の形の解放日
  function dateText(id){
    const g = find(id);
    if (!g || !g.open) return "";
    const [, m, d] = g.open.split("-").map(Number);
    return `${m}/${d}`;
  }
  // まだ遊べない遊びの短い説明（例：「12/12 解放」「あと2日」「準備中」「12/10から」（先行プレイ中））
  function lockText(id){
    if (isOpen(id)) return "";
    if (phase() === "early") return launchText + "から";   // 例「12/10から」（タイルにおさまる短さ）
    const days = daysUntil(id);
    if (days === 0) return "準備中";                    // 日付は来たのに、まだ作り終わっていない
    return id === nextId() ? `あと${days}日` : `${dateText(id)} 解放`;
  }
  // ロック中の遊びを開こうとしたときの案内（遊ぶ画面で使う）
  function lockMessage(id){
    if (phase() === "early") return "先行プレイ中は、ルーレットだけ遊べます（ほかの遊びは全面公開のあと、順次解放）";
    const days = daysUntil(id);
    return days === 0 ? "この遊びは準備中です" : `次の遊びは ${dateText(id)} に解放！`;
  }
  // 次に解放される遊び（なければ null。先行プレイ中は出さない）
  function nextId(){
    if (phase() !== "full") return null;
    const g = GAME_LIST.find(x => !isOpen(x.id) && daysUntil(x.id) > 0);
    return g ? g.id : null;
  }
  // 遊びを開くURL
  const href = id => "roulette2.html?m=" + id;

  // 解放されたばかりの遊び（解放日とその次の日）。なければ null（全面公開のときだけ）
  function newest(){
    if (phase() !== "full") return null;
    const g = GAME_LIST.slice().reverse().find(x => {
      const since = x.open ? (today() - dateOf(x.open)) / DAY : -1;   // 解放日から何日たったか
      return isOpen(x.id) && since >= 0 && since < 2;
    });
    return g ? g.id : null;
  }

  // ── 段階の札（左下）と、段階が変わったときの切り替え ──
  // テスト：「🛠 テスト中」（押すとテスト用の部屋 test.html へ） ／ 先行プレイ：「先行プレイ」 ／ 全面公開：なし
  let shownPhase = null;
  const listeners = [];
  function putBadge(){
    const old = document.querySelector(".dev-badge");
    if (old) old.remove();
    const p = phase();
    shownPhase = p;
    if (p === "full") return;
    const a = document.createElement(p === "test" ? "a" : "span");
    a.className = "dev-badge" + (p === "early" ? " early" : "");
    if (p === "test") a.href = "test.html";
    a.textContent = p === "test" ? "🛠 テスト中" + (fakeToday ? "（" + fakeToday.slice(5).replace("-", "/") + "）" : "") : "先行プレイ";
    document.body.appendChild(a);
  }
  // 小さな お知らせ（上のほうに数秒出る）
  function notice(text){
    const el = document.createElement("div");
    el.className = "phase-notice";
    el.setAttribute("role", "status");
    el.textContent = text;
    el.style.cssText = "position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:60;max-width:min(90vw,380px);padding:8px 16px;" +
      "background:#fff8ea;color:#3a2a20;border:3px solid #3a2a20;border-radius:12px;font-size:15px;text-align:center;line-height:1.4";
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 4500);
  }
  // 段階が変わっていないか調べる（ページを開いたとき・遊ぶ操作の直前に呼ぶ）。変わっていたら true
  //   先行プレイ → 全面公開：札を消し、「先行プレイは終了しました。全面公開中です」と出して、各ページの切り替え（onChange）を呼ぶ
  function refresh(){
    if (!document.body || shownPhase === phase()) return false;
    const before = shownPhase;
    putBadge();
    if (before === "early" && shownPhase === "full") notice("先行プレイは終了しました。全面公開中です");
    listeners.forEach(fn => { try { fn(shownPhase, before); } catch (e) {} });
    return before !== null;
  }
  const onChange = fn => listeners.push(fn);
  if (document.body) putBadge(); else document.addEventListener("DOMContentLoaded", putBadge);
  // 画面に戻ってきたときにも調べる（開いたまま 12/10 0:00 をまたいだ人のため）
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });

  // ============================================================
  // 来場スタンプ
  // ============================================================
  // スタンプを押す日の一覧（STAMP_FROM〜STAMP_TO）
  function stampDays(){
    const days = [];
    for (let d = dateOf(STAMP_FROM); d <= dateOf(STAMP_TO); d = new Date(d.getTime() + DAY)) days.push(key(d));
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

  return { isOpen, daysUntil, dateText, lockText, lockMessage, nextId, newest, href, find, preview, dev, saveKey, fakeToday,
           phase, refresh, onChange, notice, setTestMode, local, launchAt, launchText, setExtraOpen,
           today, todayKey: () => key(today()), stampDays, readStamps };
})();

// ============================================================
// アプリの中のブラウザ（インスタ・Facebook・LINE・TikTok などからリンクを開いたとき）
// ============================================================
// アプリの中のブラウザでは、ダウンロードや共有画面が使えず、「画像で保存」「ストーリー用の動画」が保存できないことが多い。
//   ① 開いたとき：上に「外部ブラウザで開いてね」の案内を出す（× で閉じると、そのタブでは もう出さない）
//   ② 保存ボタンを押したとき：画像を大きく出して「長押しで保存」と案内する（InApp.saveHelp）。動画はできないので、静止画をすすめる
// 自分のパソコンで見た目を確かめるときは ?inapp=1 をつけて開く
const InApp = (() => {
  const ua = navigator.userAgent || "";
  const name = /Instagram/i.test(ua) ? "インスタ" : /FBAN|FBAV/i.test(ua) ? "Facebook" : /\bLine\//i.test(ua) ? "LINE"
    : /musical_ly|BytedanceWebview|TikTok/i.test(ua) ? "TikTok" : (Release.local && /[?&]inapp=1/.test(location.search)) ? "インスタ" : "";
  const on = !!name;
  const android = /Android/i.test(ua);
  const how = android
    ? "右上の「︙」から「外部ブラウザで開く（Chromeで開く）」"
    : "右上の「…」から「外部ブラウザで開く（Safariで開く）」";
  // Android は、Chrome で開くボタンも出す（うまく開かない端末もあるので、文の案内も残す）
  const chromeLink = () => "intent://" + location.href.replace(/^https?:\/\//, "") + "#Intent;scheme=https;package=com.android.chrome;end";
  const CARD = "background:#fff8ea;color:#3a2a20;border:3px solid #3a2a20;border-radius:14px;";
  const BTN = "font:inherit;font-size:16px;padding:8px 18px;border:3px solid #3a2a20;border-radius:999px;cursor:pointer;";
  const chromeBtn = () => android ? `<a href="${chromeLink()}" style="${BTN}display:inline-block;background:#b3202a;color:#fff;text-decoration:none;margin:4px">Chromeで開く</a>` : "";

  // ① 開いたときの案内
  function banner(){
    try { if (sessionStorage.getItem("inapp-closed")) return; } catch (e) {}
    const el = document.createElement("div");
    el.className = "inapp-banner";
    el.setAttribute("role", "note");
    el.style.cssText = CARD + "position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:70;width:min(92vw,400px);box-sizing:border-box;" +
      "padding:10px 40px 10px 14px;font-size:14px;line-height:1.5";
    el.innerHTML = `<b style="color:#b3202a">${name}の中で開いています</b><br>` +
      `このままだと「画像で保存」「ストーリー用の動画」が保存できないことがあります。${how}を選んでから遊んでください。` +
      `${android ? `<div style="text-align:center;margin-top:6px">${chromeBtn()}</div>` : ""}` +
      `<button aria-label="閉じる" style="position:absolute;right:6px;top:4px;font:inherit;font-size:22px;background:none;border:0;color:#3a2a20;cursor:pointer">×</button>`;
    el.querySelector("button").onclick = () => { el.remove(); try { sessionStorage.setItem("inapp-closed", "1"); } catch (e) {} };
    document.body.appendChild(el);
  }

  // ② 保存の代わりの画面。image=画像のBlob（なければ文だけ）、still=静止画を作る関数（動画のときに「かわりに静止画」ボタンを出す）
  //   画像は data: のURLにして出す（アプリの中のブラウザでは、blob: より長押しで保存しやすい）
  async function saveHelp(image, still){
    const url = image ? await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(""); r.readAsDataURL(image); }) : "";
    const box = document.createElement("div");
    box.className = "inapp-save";
    box.style.cssText = "position:fixed;inset:0;z-index:90;background:rgba(20,16,12,.82);display:grid;place-items:center;padding:16px;overflow:auto";
    box.innerHTML = `<div style="${CARD}width:min(92vw,400px);box-sizing:border-box;padding:14px;text-align:center;font-size:15px;line-height:1.6">` +
      (image
        ? `<b style="color:#b3202a;font-size:18px">画像を長押しして保存してください</b>` +
          `<img src="${url}" alt="保存する画像" style="display:block;width:100%;max-height:58vh;object-fit:contain;margin:10px 0;border:2px solid #3a2a20;border-radius:8px">`
        : `<b style="color:#b3202a;font-size:18px">${name}の中では、動画を保存できません</b><br>`) +
      `<small>うまく保存できないときは、${how}を選んで開き直してから、もう一度遊んでください（今の結果は引きつげません）</small>` +
      `<div style="margin-top:10px">${!image && still ? `<button data-still style="${BTN}background:#b3202a;color:#fff;margin:4px">かわりに静止画を出す</button>` : ""}` +
      `${chromeBtn()}<button data-close style="${BTN}background:#fff8ea;color:#3a2a20;margin:4px">閉じる</button></div></div>`;
    const close = () => box.remove();
    box.querySelector("[data-close]").onclick = close;
    box.onclick = e => { if (e.target === box) close(); };
    const stillBtn = box.querySelector("[data-still]");
    if (stillBtn) stillBtn.onclick = async () => { close(); saveHelp(await still()); };
    document.body.appendChild(box);
  }

  if (on) { if (document.body) banner(); else document.addEventListener("DOMContentLoaded", banner); }
  return { on, name, saveHelp };
})();
