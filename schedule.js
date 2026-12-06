// ===== schedule.js：遊びの公開日（解放のしくみ） =====
// 遊びは1つずつ、決まった日に「解放」される（その日の0時から遊べる）。日付はスマホの時計で判定する。
// どのページも sound.js → bg.js → schedule.js の順で、body の最初のほうで読み込む。
//
// 確認用の URL（自分だけで使う）：
//   ?preview=1          … 全部の遊びを解放して見る（このタブを閉じるまで続く）。?preview=0 でもとに戻る
//   ?today=2026-12-15   … 今日がその日だとして表示する（解放の見た目の確認用）。?today=0 でもとに戻る

// ============================================================
// 公開する遊びと日付（この順番で、メニューにも並ぶ）
//   id=遊びの名前（roulette2.html?m=〇〇 の 〇〇）, name=画面に出す名前, ic=アイコンの1文字
//   open=解放する日（"年-月-日"。null は最初から遊べる）, ready=作り終わったか（false なら日付が来ても「準備中」）
// ============================================================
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
  const preview = remember("preview", params.get("preview")) === "1";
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
    if (preview) return true;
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
  // 遊びを開くURL（ルーレットは入り口のページ）
  const href = id => id === "wheel" ? "index.html" : "roulette2.html?m=" + id;

  // 遊びの一覧（入り口のページの下に出す）を el の中に作る。here=今いる遊び
  function renderLineup(el, here){
    if (!el) return;
    el.innerHTML = GAME_LIST.map(g => {
      const inner = `<span class="lu-ic">${isOpen(g.id) ? g.ic : "🔒"}</span><span class="lu-name">${g.name}</span>`;
      if (isOpen(g.id)) return g.id === here
        ? `<div class="lu here">${inner}<small>いまここ</small></div>`
        : `<a class="lu" href="${href(g.id)}">${inner}<small>あそべる</small></a>`;
      return `<div class="lu locked${g.id === nextId() ? " next" : ""}">${inner}<small>${lockText(g.id)}</small></div>`;
    }).join("");
  }

  return { isOpen, daysUntil, dateText, lockText, nextId, href, renderLineup, find, preview };
})();
