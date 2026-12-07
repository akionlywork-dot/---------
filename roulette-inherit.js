// ===== roulette-inherit.js：遺産相続チャンス（どの遊びでも起こる、ひみつのイベント） =====
// 流れ：
//   1. 結果が出たあと、ごくまれに（prizes.js の INHERIT.oneIn）画面が暗くなり「遺産相続チャンス！」
//   2. 会ったことのない遠い親戚（INHERIT.people から1人）から、遺産が届いたと知らせる
//   3. 遺産ルーレットが回る → 止まった遺産の金額が財布に入る（もちろん架空のお金）
//   4. 「うけとる」で閉じる
// ・起こる条件：確定モードではない・どれか1つの遊びで能力を全部そろえた（INHERIT.afterAllAbilities）
// ・オート回しは止める（遺産のルーレットをちゃんと見せるため）
// ・記録：お年玉帳に、その回と同じ時刻 d で1行足す（何年分かは増えない）。挑戦の記録の大当たりにも数える
// ・テストモードでは、ショップの隠し操作「遺産を起こす」で、次の1回に必ず起こせる（条件も無視）
// 見た目は roulette.css のいちばん下（#inherit）
// 読み込み順：roulette-grandma.js → roulette-inherit.js → roulette-extra.js

const INHERIT_TIME = {
  intro: 2400,     // 「遺産相続チャンス！」と、だれからの遺産かを見せる時間
  spin: 6000,      // 遺産ルーレットが止まるまで
};
let inheriting = false;   // 遺産相続の画面が出ているあいだ true（オート回しや次の回を始めない）

// どれか1つの遊びで、能力（高速Lv3・親戚4人・オート・スキップ）を全部そろえたか
function hasAllAbilities(){
  return Object.keys(SHOP.prices).some(g => Shop.own(g, "speed") >= 3 && Shop.own(g, "kin") >= SHOP.kin.length && Shop.own(g, "auto") && Shop.own(g, "skip"));
}
// 遺産相続が起こるかどうか（1回の操作の結果が出たときに1回だけ聞く。roulette-core.js の award）
function inheritComes(){
  if (isKakutei()) return false;
  if (Release.dev) {
    try { if (sessionStorage.getItem("inherit") === "1") { sessionStorage.removeItem("inherit"); return true; } } catch (e) {}
  }
  if (INHERIT.afterAllAbilities && !hasAllAbilities()) return false;
  return Math.random() < 1 / INHERIT.oneIn;
}
// 遺産をえらぶ（w の比率で）
function drawInherit(){
  const sum = INHERIT.table.reduce((a, x) => a + x.w, 0);
  let r = Math.random() * sum;
  for (let i = 0; i < INHERIT.table.length; i++) if ((r -= INHERIT.table[i].w) < 0) return i;
  return 0;
}

// 遺産相続の画面を出して、ルーレットを回す。d=その回の時刻（お年玉帳に同じ時刻で残す）
function startInherit(d){
  inheriting = true;
  Shop.stopAuto();
  const list = INHERIT.table, n = list.length, slice = 360 / n;
  const who = pickOne(INHERIT.people);
  const k = drawInherit(), item = list[k];
  const box = document.createElement("div");
  box.id = "inherit";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "遺産相続チャンス");
  // 盤：紺と金を交互に。マスの名前は外側に、金額は内側に
  const colors = list.map((x, i) => `${i % 2 ? "#f1dca0" : "#1f3a5f"} ${i * slice}deg ${(i + 1) * slice}deg`).join(",");
  const labels = list.map((x, i) => `<span class="iw-label ${i % 2 ? "light" : ""}" style="--a:${(i + .5) * slice}deg"><b>${x.name.length > 7 ? x.name.slice(0, 6) + "…" : x.name}</b>${manYen(x.t)}</span>`).join("");
  box.innerHTML = `<div class="ih-card">
    <p class="ih-title">遺産相続チャンス！</p>
    <p class="ih-who">${who}から、あなたに遺産が届きました</p>
    <div class="iw"><div class="iw-rot" style="background:conic-gradient(${colors})">${labels}</div><div class="iw-ptr" aria-hidden="true"></div><div class="iw-hub" aria-hidden="true">遺</div></div>
    <p class="ih-res" aria-live="polite">どの遺産が出る？</p>
    <button class="ih-ok" hidden>うけとる</button>
    <p class="ih-note">※お金はすべて架空です（ゲームのネタです）</p></div>`;
  document.body.appendChild(box);
  SE.play("reach");
  const rot = box.querySelector(".iw-rot");
  // 止める角度：マス k の真ん中を、上の針に合わせる（少しだけずらして、ぴったり真ん中にしない）
  const target = 360 * 6 - (k + .5) * slice + (Math.random() - .5) * slice * .6;
  setTimeout(() => {
    rot.style.transition = `transform ${INHERIT_TIME.spin}ms cubic-bezier(.12,.8,.2,1)`;
    rot.style.transform = `rotate(${target}deg)`;
    const tick = setInterval(() => SE.play("tick", { vol: .4 }), 180);
    setTimeout(() => {
      clearInterval(tick);
      payInherit(item, d);
      box.querySelector(".ih-res").innerHTML = `📜${item.name}　<b>${manYen(item.t)}！</b>`;
      SE.play("fanfare");
      confetti(CELEBRATE.big.confetti); fireworks(CELEBRATE.big.fireworks); rainFuku(CELEBRATE.big.fuku);
      const ok = box.querySelector(".ih-ok");
      ok.hidden = false;
      ok.focus();
      ok.onclick = () => { box.remove(); inheriting = false; };
    }, INHERIT_TIME.spin + 100);
  }, INHERIT_TIME.intro);
}

// 遺産を記録して、財布に入れる（お年玉帳には、その回と同じ時刻 d で1行。何年分かは増えない）
function payInherit(item, d){
  const yen = yenOf(item);
  try {
    const stats = readStats();
    countPlay(stats, mode, item.t, false);   // 年は増やさず、大当たりとして数える
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    const book = readBook();
    book.push({ d, t:item.t, m:mode, s:0 });
    localStorage.setItem(BOOK_KEY, JSON.stringify(book.slice(-BOOK_MAX)));
  } catch (e) {}
  totalYen += yen;
  Shop.add(yen);
  updateStatus();
  // シェア・保存画像・ストーリー動画は、遺産の結果にする
  if (lastResult) {
    lastResult.t = item.t;
    lastResult.label = `遺産 ${item.name}　${manYen(item.t)}`;
    lastResult.word = "遺産相続チャンス！";
  }
  onChange.forEach(fn => fn());
}
