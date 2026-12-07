// ===== story-video.js：Instagram ストーリー用の共有動画（今はルーレットの結果だけ） =====
// 縦長 1080×1920（9:16）・約8秒・30コマ/秒。音はなし。
// canvas に「時刻 → 1コマ」を描き、canvas.captureStream(30) と MediaRecorder で録画する（実時間で約8秒かかる）。
// 形式は MP4（H.264）→ WebM の順に、使えるものを選ぶ（選んだ形式は画面の小さな文字とコンソールに出る）。
//
// 構成（絵コンテ A：福引き会場を正面から）
//   0〜1.5秒   「お年玉ひろば」のロゴと「10000円は 1/10000」
//   1.5〜5.5秒  ルーレットが回って止まる（実際に回したときの動きの記録 lastSpin をそのまま縮めて再現。惜しい演出も）
//   5.5〜8秒   結果の札：金額・ひとこと・「〇回目の挑戦」・公開URL・「※お金は架空です」
//   確定モードの結果は「ネタモード」、テストの結果は「テスト」と小さく入れる
// 上下 250px は、Instagram のユーザー名や返信欄が重なるので、文字・ロゴ・大事な絵を置かない（STORY.safeTop / safeBottom）
//   出典：https://lifestyle.assist-all.co.jp/instagram-story-ratio-size-guide/
//
// ※ Instagram に直接投稿する方法（instagram-stories:// など）は、アプリ向けの仕組みで、ウェブからは使えないので使わない。
//    作った動画を保存（または共有画面から渡す）→ Instagram のストーリーズで選んでもらう。
//
// 遊びごとの場面は STORY_SCENES に足していく（今は wheel だけ）。
// 読み込み順：… → roulette-extra.js → story-video.js（いちばん最後）

// ============================================================
// 決まった数字
// ============================================================
const STORY = {
  width: 1080, height: 1920,   // 動画の大きさ（ピクセル）
  fps: 30,                     // 1秒のコマ数
  seconds: 8,                  // 長さ
  safeTop: 250, safeBottom: 250,   // 上下の、文字を置かない帯
  intro: [0, 1.5],             // ロゴの場面（秒）
  spin: [1.5, 5.5],            // ルーレットの場面
  result: [5.5, 8],            // 結果の場面
  spinUse: .86,                // ルーレットの場面のうち、回っている記録を見せる割合（残りは止まった盤を見せる）
  bitrate: 2500000,            // 画質（ビット/秒）。8秒で 約2.5MB（50MB よりずっと小さい）
  // 録画の形式：上から順に、使えるものを選ぶ
  types: ["video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"],
};
const STORY_COLOR = { paper: "#fbf3e2", paper2: "#fff8ea", red: "#b3202a", ink: "#3a2a20", gold: "#e0b44a", goldLight: "#f4d77a", navy: "#1f3a5f", gray: "#6b5a48" };
const STORY_FONT = "'Yomogi','Hiragino Maru Gothic ProN',sans-serif";

// ============================================================
// 絵を描く道具
// ============================================================
const clamp01 = x => Math.max(0, Math.min(1, x));
const popIn = p => p <= 0 ? 0 : p >= 1 ? 1 : 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2);   // 少し大きくなってから戻る
function storyText(g, text, x, y, size, color, opts = {}){
  g.save();
  g.font = `${opts.bold ? "bold " : ""}${size}px ${STORY_FONT}`;
  g.fillStyle = color;
  g.textAlign = opts.align || "center";
  g.textBaseline = "middle";
  g.globalAlpha *= opts.alpha === undefined ? 1 : opts.alpha;
  g.fillText(text, x, y, opts.max || STORY.width - 120);
  g.restore();
}
function storyRoundRect(g, x, y, w, h, r){
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
}

// 背景：和紙色。上に紅白幕（上の 250px の帯の下のふちにかける）
function drawStoryBack(g){
  const { width: W, height: H, safeTop } = STORY;
  g.fillStyle = STORY_COLOR.paper;
  g.fillRect(0, 0, W, H);
  // 紅白幕（たて縞）とひも
  const y = safeTop - 10, h = 70, stripe = 90;
  for (let x = 0, k = 0; x < W; x += stripe, k++) { g.fillStyle = k % 2 ? STORY_COLOR.paper2 : STORY_COLOR.red; g.fillRect(x, y, stripe, h); }
  g.lineWidth = 6; g.strokeStyle = STORY_COLOR.ink;
  g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.moveTo(0, y + h); g.lineTo(W, y + h); g.stroke();
  // 下のほうに、うすい金の帯（飾り）
  g.fillStyle = STORY_COLOR.goldLight;
  g.fillRect(0, H - STORY.safeBottom - 30, W, 14);
}

// 「ネタモード」「テスト」の小さな札（右上。上の 250px より下）
function drawStoryMark(g, result){
  const text = result.test ? "テスト" : result.kakutei ? "ネタモード" : "";
  if (!text) return;
  const w = text.length * 34 + 40, x = STORY.width - w - 40, y = STORY.safeTop + 90;
  storyRoundRect(g, x, y, w, 56, 28);
  g.fillStyle = STORY_COLOR.paper2; g.fill();
  g.lineWidth = 4; g.strokeStyle = STORY_COLOR.ink; g.stroke();
  storyText(g, text, x + w / 2, y + 29, 30, STORY_COLOR.red);
}

// ============================================================
// 場面 1：ロゴと確率
// ============================================================
function drawStoryIntro(g, t, data){
  const p = clamp01((t - STORY.intro[0]) / (STORY.intro[1] - STORY.intro[0]));
  const cx = STORY.width / 2, s = popIn(clamp01(p / .35));
  g.save();
  g.translate(cx, 780); g.scale(s, s);
  // ロゴ：赤い丸に「福」＋「お年玉ひろば」
  g.beginPath(); g.arc(0, -150, 90, 0, Math.PI * 2);
  g.fillStyle = STORY_COLOR.red; g.fill(); g.lineWidth = 8; g.strokeStyle = STORY_COLOR.ink; g.stroke();
  g.beginPath(); g.arc(0, -150, 70, 0, Math.PI * 2); g.lineWidth = 6; g.strokeStyle = STORY_COLOR.gold; g.stroke();
  storyText(g, "福", 0, -146, 96, STORY_COLOR.paper2);
  storyText(g, SITE_NAME, 0, 30, 120, STORY_COLOR.red);
  g.restore();
  // 確率（少し遅れて出る）
  const q = popIn(clamp01((p - .3) / .35));
  if (q > 0) {
    g.save(); g.translate(cx, 1040); g.scale(q, q);
    storyRoundRect(g, -410, -80, 820, 160, 30);   // 札の幅 820（文字は内側 740 におさめる）
    g.fillStyle = STORY_COLOR.paper2; g.fill(); g.lineWidth = 6; g.strokeStyle = STORY_COLOR.ink; g.stroke();
    storyText(g, `${data.odds.t}は ${data.odds.text}`, 0, 0, 80, STORY_COLOR.ink, { max: 740 });
    g.restore();
  }
  storyText(g, CATCH_COPY, cx, 1230, 52, STORY_COLOR.red, { alpha: clamp01((p - .5) / .3) });
}

// ============================================================
// 場面 2：ルーレット（wheel）。ゲームごとの場面は STORY_SCENES に足す
// ============================================================
// 盤の位置と大きさ（遊ぶ画面の .stage と同じ比率で描く。盤＝舞台の 88%）
const STORY_WHEEL = { cx: 540, cy: 980, r: 420 };

// 記録（frames）の時刻 ms の、盤と針の角度（前後のコマのあいだをなめらかにつなぐ）
function spinAt(spin, ms){
  const f = spin.frames;
  if (!f.length) return [spin.final, 0];
  if (ms <= f[0][0]) return [f[0][1], f[0][2]];
  let lo = 0, hi = f.length - 1;
  if (ms >= f[hi][0]) return [f[hi][1], f[hi][2]];
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (f[mid][0] <= ms) lo = mid; else hi = mid; }
  const a = f[lo], b = f[hi], k = (ms - a[0]) / Math.max(1, b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

// 盤の絵（マス・鋲）は1回だけ描いておいて、毎コマ回して貼る
function makeStoryDisc(spin){
  const c = document.createElement("canvas");
  c.width = c.height = WHEEL.size;
  paintDisc(c.getContext("2d"), spin.count, spin.look);
  return c;
}

// 盤・縁・電球・真ん中の飾り・針を描く。angle=盤の角度, ptr=針の角度, glow=止まったマスの光（0〜1）
function drawStoryWheel(g, data, angle, ptr, glow){
  const { cx, cy, r } = STORY_WHEEL, spin = data.spin;
  const S = r * 2 / .88;           // 舞台の大きさ（遊ぶ画面の .stage にあたる）
  // 朱塗りの縁（墨・金・墨の輪）
  g.beginPath(); g.arc(cx, cy, S / 2, 0, Math.PI * 2);
  g.fillStyle = STORY_COLOR.red; g.fill();
  g.lineWidth = 8; g.strokeStyle = STORY_COLOR.ink; g.stroke();
  g.beginPath(); g.arc(cx, cy, S / 2 - 10, 0, Math.PI * 2); g.lineWidth = 6; g.strokeStyle = STORY_COLOR.gold; g.stroke();
  // 電球（平らな丸）
  for (let k = 0; k < WHEEL.bulbs; k++) {
    const a = k * 2 * Math.PI / WHEEL.bulbs - Math.PI / 2, rr = S / 2 - 24;
    g.beginPath(); g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 11, 0, Math.PI * 2);
    g.fillStyle = STORY_COLOR.goldLight; g.fill(); g.lineWidth = 3; g.strokeStyle = STORY_COLOR.ink; g.stroke();
  }
  // 盤（回す）
  g.save();
  g.translate(cx, cy); g.rotate(angle * Math.PI / 180);
  g.drawImage(data.disc, -r, -r, r * 2, r * 2);
  g.restore();
  // 止まったマスの光（遊ぶ画面の .win と同じ範囲：真ん中の輪の外から、外の金の輪の内側まで）
  if (glow > 0) {
    const slice = 360 / spin.count, mid = (spin.final + (spin.i + .5) * slice) * Math.PI / 180, half = slice / 2 * Math.PI / 180;
    g.save();
    g.globalAlpha = glow * .55;
    g.beginPath();
    g.arc(cx, cy, r * .955, mid - half, mid + half);
    g.arc(cx, cy, r * .36, mid + half, mid - half, true);
    g.closePath();
    g.fillStyle = "#fff6c0"; g.fill();
    g.restore();
  }
  // 真ん中の飾り（赤い丸に「福」）
  g.beginPath(); g.arc(cx, cy, S * .13, 0, Math.PI * 2);
  g.fillStyle = STORY_COLOR.red; g.fill(); g.lineWidth = 8; g.strokeStyle = STORY_COLOR.ink; g.stroke();
  g.beginPath(); g.arc(cx, cy, S * .13 - 12, 0, Math.PI * 2); g.lineWidth = 6; g.strokeStyle = STORY_COLOR.gold; g.stroke();
  storyText(g, "福", cx, cy + 4, S * .1, STORY_COLOR.paper2);
  // 針（遊ぶ画面の針の絵と同じ形。軸は金の丸の中心。位置と大きさは WHEEL_SPIN.ptrTop / ptrWidth）
  const W = S * WHEEL_SPIN.ptrWidth / 100, unit = W / 40;
  const pivotY = cy - S / 2 + S * WHEEL_SPIN.ptrTop / 100 + 16 * unit;
  g.save();
  g.translate(cx, pivotY); g.rotate(ptr * Math.PI / 180); g.scale(unit, unit); g.translate(-20, -16);
  g.lineJoin = "round";
  g.beginPath(); g.moveTo(20, 62); g.lineTo(6, 22); g.quadraticCurveTo(20, 14, 34, 22); g.closePath();
  g.fillStyle = "#c4161c"; g.fill(); g.lineWidth = 3; g.strokeStyle = STORY_COLOR.ink; g.stroke();
  g.beginPath(); g.arc(20, 16, 13, 0, Math.PI * 2); g.fillStyle = STORY_COLOR.gold; g.fill(); g.stroke();
  g.beginPath(); g.arc(20, 16, 5, 0, Math.PI * 2); g.fillStyle = STORY_COLOR.paper2; g.fill(); g.lineWidth = 2; g.stroke();
  g.restore();
}

// 吹き出し（「5000円 ！？」など）
function drawStoryBubble(g, text, p){
  const s = popIn(clamp01(p / .25));
  if (s <= 0) return;
  g.save(); g.translate(STORY.width / 2, 470); g.scale(s, s);
  storyRoundRect(g, -300, -60, 600, 120, 30);
  g.fillStyle = STORY_COLOR.paper2; g.fill(); g.lineWidth = 6; g.strokeStyle = STORY_COLOR.ink; g.stroke();
  storyText(g, text, 0, 2, 70, STORY_COLOR.red);
  g.restore();
}

const STORY_SCENES = {
  // ルーレット：記録した動きを、場面の長さに縮めて再生する
  wheel(g, t, data){
    const [a, b] = STORY.spin, spin = data.spin;
    const total = spin.frames.length ? spin.frames[spin.frames.length - 1][0] : 0;
    const p = clamp01((t - a) / ((b - a) * STORY.spinUse));      // 0→1 で記録の最初から最後まで
    const ms = p * total;
    const [angle, ptr] = t >= b ? spinAt(spin, total) : spinAt(spin, ms);
    const stopped = p >= 1;
    const resultFade = t > STORY.result[0] ? clamp01((t - STORY.result[0]) / .4) : 0;
    g.save();
    g.globalAlpha = 1 - resultFade * .6;      // 結果の場面では、盤をうすくする
    storyText(g, "お年玉 福引き大会", STORY.width / 2, 470, 64, STORY_COLOR.red, { alpha: t < b ? 1 : 1 - resultFade });
    drawStoryWheel(g, data, angle, ptr, stopped ? .5 + .5 * Math.round((t * 4) % 1) : 0);
    g.restore();
    // 惜しい演出の「！？」（記録の中で出た時刻から、止まるまで）
    if (t < STORY.result[0]) spin.events.forEach(([evMs, text]) => { if (text && ms >= evMs && !stopped) drawStoryBubble(g, text, (ms - evMs) / 1000); });
  },
};

// ============================================================
// 場面 3：結果の札
// ============================================================
const STORY_KIND_COLOR = { big: STORY_COLOR.red, win: STORY_COLOR.red, near: STORY_COLOR.red, lose: STORY_COLOR.gray };
function drawStoryResult(g, t, data){
  const [a] = STORY.result, r = data.result;
  const s = popIn(clamp01((t - a) / .45));
  if (s <= 0) return;
  const cx = STORY.width / 2, top = 1010, w = 900, h = 470;
  g.save();
  g.translate(cx, top + h / 2); g.scale(s, s); g.rotate((1 - s) * -.08); g.translate(-cx, -(top + h / 2));
  // のし紙のような札：和紙色＋上の帯（惜しいは紅白）
  storyRoundRect(g, cx - w / 2, top, w, h, 18);
  g.fillStyle = r.kakutei || /大当たり|所持品/.test(r.word) ? STORY_COLOR.goldLight : STORY_COLOR.paper2; g.fill();
  g.lineWidth = 8; g.strokeStyle = STORY_COLOR.ink; g.stroke();
  g.save(); storyRoundRect(g, cx - w / 2, top, w, h, 18); g.clip();
  if (/惜しい/.test(r.word)) for (let x = cx - w / 2, k = 0; x < cx + w / 2; x += 40, k++) { g.fillStyle = k % 2 ? STORY_COLOR.paper2 : STORY_COLOR.red; g.fillRect(x, top, 40, 26); }
  else { g.fillStyle = r.t === "0円" ? STORY_COLOR.gray : STORY_COLOR.red; g.fillRect(cx - w / 2, top, w, 26); }
  g.restore();
  g.beginPath(); g.moveTo(cx - w / 2, top + 26); g.lineTo(cx + w / 2, top + 26); g.lineWidth = 5; g.stroke();
  // 中身
  storyText(g, `${r.gameName}の結果`, cx, top + 80, 44, STORY_COLOR.ink);
  storyText(g, r.label || r.t, cx, top + 190, r.label && r.label.length > 8 ? 96 : 140, r.t === "0円" ? STORY_COLOR.gray : STORY_COLOR.red, { max: w - 60 });
  if (r.word) storyText(g, r.word, cx, top + 305, 50, STORY_COLOR.red, { max: w - 60 });
  storyText(g, r.kakutei ? "★ネタモード（回数には数えない）" : `${r.tryNo}回目の挑戦`, cx, top + 400, 50, STORY_COLOR.ink);
  g.restore();
  // URL と注意書き（下の 250px より上）
  const q = clamp01((t - a - .5) / .4);
  storyText(g, siteUrl().replace(/^https?:\/\//, "").replace(/\/$/, ""), cx, STORY.height - STORY.safeBottom - 150, 40, STORY_COLOR.ink, { alpha: q });
  storyText(g, "※お金は架空です", cx, STORY.height - STORY.safeBottom - 85, 40, STORY_COLOR.ink, { alpha: q });
}

// ============================================================
// 1コマを描く（時刻 t 秒と、ゲームの状態 data から）
//   data = { result:lastResult, spin:記録, disc:盤の絵, odds:{t,text} }
// ============================================================
function drawStoryFrame(g, t, data){
  drawStoryBack(g);
  if (t < STORY.intro[1]) drawStoryIntro(g, t, data);
  else {
    const scene = STORY_SCENES[data.result.game];
    if (scene) scene(g, t, data);
    drawStoryResult(g, t, data);
  }
  drawStoryMark(g, data.result);
}

// 今の結果で、動画を作れるか（今はルーレットだけ）
const storyReady = () => !!(lastResult && lastResult.game === "wheel" && lastResult.spin && lastResult.spin.frames.length > 1);

// ============================================================
// 録画
// ============================================================
// 使える形式を選ぶ（MP4 → WebM）。なければ ""
function storyMimeType(){
  if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return "";
  return STORY.types.find(type => MediaRecorder.isTypeSupported(type)) || "";
}

// 動画を作る。onProgress(0〜1) で進み具合。戻り値は { stop() }（やめる）。できたら done({blob, type})、失敗は fail(文)
function recordStory(canvas, data, { onProgress, done, fail }){
  const type = storyMimeType();
  console.log("[story] 録画の形式：", type || "（使える形式なし）");
  if (!type || !canvas.captureStream) { fail("この端末のブラウザでは、動画を作れませんでした"); return { stop(){} }; }
  const g = canvas.getContext("2d");
  const stream = canvas.captureStream(STORY.fps);
  let recorder;
  try { recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: STORY.bitrate }); }
  catch (e) { fail("動画を作る準備ができませんでした"); return { stop(){} }; }
  const chunks = [];
  let canceled = false, raf = 0;
  recorder.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  recorder.onstop = () => {
    stream.getTracks().forEach(track => track.stop());
    if (canceled) return;
    const blob = new Blob(chunks, { type: type.split(";")[0] });
    // 中身が空（0バイト）の動画は渡さない（端末によっては、エラーなしで空になることがある）
    if (!blob.size) { console.warn("[story] 録画が空でした：", type); fail("この端末では、動画を作れませんでした"); return; }
    done({ blob, type });
  };
  drawStoryFrame(g, 0, data);
  recorder.start(500);
  const t0 = performance.now();
  (function frame(now){
    const t = (now - t0) / 1000;
    drawStoryFrame(g, Math.min(t, STORY.seconds), data);
    onProgress(Math.min(1, t / STORY.seconds));
    if (t < STORY.seconds + .15) raf = requestAnimationFrame(frame);
    else recorder.stop();
  })(t0);
  return { stop(){ canceled = true; cancelAnimationFrame(raf); if (recorder.state !== "inactive") recorder.stop(); } };
}

// 同じ構図の静止画（結果の場面の 1コマ。WebM しか作れない端末のかわり）
function storyStill(data){
  const c = document.createElement("canvas");
  c.width = STORY.width; c.height = STORY.height;
  drawStoryFrame(c.getContext("2d"), STORY.seconds - .3, data);
  return new Promise(ok => c.toBlob(ok, "image/png"));
}

// ============================================================
// 画面（「ストーリー用の動画を作る」ボタンと、作っている間・できたあとの画面）
// ============================================================
// 保存か共有（共有画面が使えればそれ、だめならダウンロード）
async function shareOrDownload(blob, name){
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === "AbortError") return; }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
}

function openStory(){
  if (!storyReady()) return;
  const box = $("story");
  const data = {
    result: Object.assign({}, lastResult),
    spin: lastResult.spin,
    disc: makeStoryDisc(lastResult.spin),
    odds: bigPrizeOdds(GAMES.wheel.table, "normal")[0],
  };
  const canvas = $("storyCanvas");
  canvas.width = STORY.width; canvas.height = STORY.height;
  box.hidden = false;
  $("storyMaking").hidden = false;
  $("storyDone").hidden = true;
  $("storyVideo").removeAttribute("src");
  $("storyBar").style.width = "0%";
  $("storyStatus").textContent = "動画を作っています（約8秒）。この画面を開いたままにしてください";
  $("storyInfo").textContent = "形式：" + (storyMimeType() || "なし");
  let job = null;
  const close = () => { if (job) job.stop(); box.hidden = true; };
  $("storyCancel").onclick = close;
  $("storyClose").onclick = close;
  document.fonts.load(`40px ${STORY_FONT}`).catch(() => {}).then(() => {
    job = recordStory(canvas, data, {
      onProgress: p => { $("storyBar").style.width = Math.round(p * 100) + "%"; },
      fail: async text => {
        $("storyMaking").hidden = true;
        showStoryDone(null, "", data, text);
      },
      done: ({ blob, type }) => {
        job = null;
        $("storyMaking").hidden = true;
        showStoryDone(blob, type, data, "");
      },
    });
  });
}

// できあがりの画面：プレビュー・保存（共有）・手順。WebM しか作れないときは、静止画と画面収録の案内
function showStoryDone(blob, type, data, failText){
  const mp4 = /mp4/.test(type);
  const ext = mp4 ? "mp4" : "webm";
  $("storyDone").hidden = false;
  $("storyInfo").textContent = blob ? `形式：${type}　大きさ：${(blob.size / 1024 / 1024).toFixed(1)}MB` : "形式：なし";
  console.log("[story] できた動画：", type, blob ? blob.size + " bytes" : "");
  const video = $("storyVideo");
  video.hidden = !blob;
  if (blob) { video.src = URL.createObjectURL(blob); video.play().catch(() => {}); }
  $("storySave").hidden = !blob;
  $("storySave").onclick = () => shareOrDownload(blob, `otoshidama-story.${ext}`);
  $("storyStill").onclick = async () => shareOrDownload(await storyStill(data), "otoshidama-story.png");
  // MP4 が作れたとき：ふつうの手順 ／ WebM だけ・作れなかったとき：静止画と画面収録の案内
  $("storySteps").hidden = !mp4;
  $("storyWebm").hidden = mp4;
  $("storyWebmText").textContent = failText || "この端末ではInstagramで選べない可能性があります（MP4 が作れず、WebM になりました）。";
}

// ボタン：結果が出て、ルーレットの動きの記録があるときだけ見せる
if ($("storyBtn")) {
  $("storyBtn").onclick = openStory;
  const refreshStoryBtn = () => { $("storyBtn").hidden = !storyReady(); };
  onChange.push(refreshStoryBtn);
  refreshStoryBtn();
}
