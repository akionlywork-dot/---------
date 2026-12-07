// ===== sound.js：効果音のしくみ（全部のページで、いちばん最初に読み込む） =====
// 使い方：
//   SE.play("tick")              … 名前で鳴らす（名前の一覧は下の SOUNDS）
//   SE.play("chime", {n: 3})     … 音によっては、細かい指定ができる（n=音の数, when=何秒後, index=何番目 など）
//   SE.unlock()                  … 音を使えるようにする（最初のタップで自動で呼ばれる。iPhone で必要）
//   SE.muted = true / false      … 消音（♪ボタン）
//   SE.volume = 0〜1             … 全体の音量
//   SE.useFiles = true / false   … sounds/名前.mp3 があればそれを使うか（false なら、いつも合成音）
//
// 音の出どころは2つ：
//   ① sounds/名前.mp3 があれば、そのファイル（毎回 再生速度を少しずらす）
//   ② なければ、下の SYNTH で作る合成音
// どちらの場合も、毎回「高さ ±3%・大きさ ±10%」ずらして、機械的に聞こえないようにしている。

window.SE = (function () {
  // ============================================================
  // 決まった数字
  // ============================================================
  const PITCH_WOBBLE = 0.03;   // 毎回の音の高さのずれ（0.03 = ±3%）
  const VOLUME_WOBBLE = 0.10;  // 毎回の音の大きさのずれ（0.10 = ±10%）
  const FILE_DIR = "sounds/";  // 効果音ファイルを置くフォルダ
  const FILE_EXT = ".mp3";

  // 効果音の一覧。label=試聴ページに出す名前, max=同時に鳴らせる数（連打でうるさくならないように）, vol=この音の大きさ
  const SOUNDS = {
    tick:       { label: "ルーレットの針「カチッ」",       max: 2, vol: 1 },
    reelStop:   { label: "スロットのリール停止「ガコッ」", max: 3, vol: 1 },
    reach:      { label: "リーチ・惜しい予告",             max: 1, vol: .7 },
    cardFlip:   { label: "カードをめくる「ペラッ」",       max: 2, vol: 1.2 },
    cardOthers: { label: "残りのカードをめくる",           max: 1, vol: 1 },
    garaRattle: { label: "ガラポンの「ガラガラ」",         max: 4, vol: 1 },
    kujiRattle: { label: "おみくじの「カラカラ」",         max: 4, vol: .55 },
    diceRoll:   { label: "サイコロがどんぶりに当たる",     max: 4, vol: .5 },
    suzu:       { label: "鈴「シャラン」",                 max: 2, vol: .45 },
    koto:       { label: "琴の1音",                        max: 6, vol: .7 },
    chime:      { label: "琴の音の並び（n=音の数）",       max: 2, vol: .7 },
    don:        { label: "和太鼓「ドン」",                 max: 3, vol: 1 },
    fanfare:    { label: "大当たり（1000円以上）",         max: 1, vol: .9 },
    sad:        { label: "はずれ（0円）",                  max: 1, vol: .8 },
    firework:   { label: "花火「ドーン、パチパチ」",       max: 3, vol: 1.2 },
    festDrum:   { label: "お祭りの太鼓（index=0,1,2）",    max: 3, vol: .8 },
    mochi:      { label: "鏡餅「ぷるん」",                 max: 1, vol: .7 },
    furin:      { label: "風鈴「チリン」",                 max: 2, vol: .45 },
  };

  // ============================================================
  // 今の状態
  // ============================================================
  let ctx = null;          // 音の装置（AudioContext）。unlock() で作る
  let master = null;       // 全体の音量のつまみ
  let muted = false;
  let volume = 0.8;
  let useFiles = true;
  const buffers = {};      // 読みこんだファイル  { 名前: AudioBuffer }
  const loading = {};      // 読みこみ中・読みこみ済みのしるし
  const playing = {};      // 今鳴っている数      { 名前: 数 }

  // ゲームの乱数（Math.random）をずらさないよう、音のゆらぎには別の乱数を使う（xorshift という作り方）
  let seed = (Date.now() % 2147483647) || 1;
  const rand = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) % 1e6) / 1e6; };
  const between = (min, max) => min + rand() * (max - min);
  const wobble = amount => 1 + (rand() * 2 - 1) * amount;   // 1±amount のランダムな数

  // ============================================================
  // 準備：最初のタップで音の装置を作る（iPhone はタップの中でないと音を出せない）
  // ============================================================
  function unlock(){
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      // 全体の音量 → コンプレッサー（大きすぎる音をおさえて、全体の大きさをそろえる）→ スピーカー
      master = ctx.createGain();
      master.gain.value = muted ? 0 : volume;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 10;
      comp.ratio.value = 4;
      comp.attack.value = .004;
      comp.release.value = .2;
      master.connect(comp).connect(ctx.destination);
      // iPhone 用のおまじない：無音を一瞬鳴らすと、そのあと音が出るようになる
      const silent = ctx.createBufferSource();
      silent.buffer = ctx.createBuffer(1, 1, 22050);
      silent.connect(ctx.destination);
      silent.start(0);
      preload();
    }
    if (ctx.state === "suspended") ctx.resume();
  }
  // 画面のどこかを最初に触ったら unlock（ずっと見張っても軽いので、そのままにしておく）
  ["pointerdown", "touchend", "keydown"].forEach(type => addEventListener(type, unlock, { capture: true, passive: true }));

  // ============================================================
  // ファイル：sounds/名前.mp3 を先読みする（なければ何もしない＝合成音で鳴る）
  // ※ ファイルがないと、ブラウザのコンソールに 404 が出るが、それは「ないので合成音を使う」というだけで、まちがいではない
  // ============================================================
  function preload(){
    if (!ctx || !useFiles || location.protocol === "file:") return;   // file:// で開いたときは読めないので試さない
    Object.keys(SOUNDS).forEach(load);
  }
  function load(name){
    if (!ctx || location.protocol === "file:") return Promise.resolve(false);   // まだ準備前・file:// のときは読まない（覚えもしない）
    if (loading[name]) return loading[name];
    loading[name] = fetch(FILE_DIR + name + FILE_EXT)
      .then(res => res.ok ? res.arrayBuffer() : null)
      .then(data => data && new Promise((ok, ng) => ctx.decodeAudioData(data, ok, ng)))
      .then(buf => { if (buf) buffers[name] = buf; return !!buf; })
      .catch(() => false);
    return loading[name];
  }

  // ============================================================
  // 鳴らす
  // ============================================================
  // opt.vol = その回だけの音の大きさ（1 = いつもどおり。0.3 なら小さく）。opt.when = 何秒後に鳴らすか
  function play(name, opt = {}){
    const def = SOUNDS[name];
    if (!def || muted || !ctx) return;
    if ((playing[name] || 0) >= def.max) return;   // 同時に鳴らす数をこえたら、鳴らさない
    const t = ctx.currentTime + (opt.when || 0) + .005;
    const out = ctx.createGain();
    out.gain.value = def.vol * (opt.vol === undefined ? 1 : opt.vol) * wobble(VOLUME_WOBBLE);
    out.connect(master);
    const pitch = wobble(PITCH_WOBBLE);

    let length;   // 鳴っている長さ（秒）。同時に鳴らす数を数えるのに使う
    if (useFiles && buffers[name]) {
      const src = ctx.createBufferSource();
      src.buffer = buffers[name];
      src.playbackRate.value = pitch;     // 再生速度を少しずらす（高さも少し変わる）
      src.connect(out);
      src.start(t);
      length = buffers[name].duration / pitch;
    } else {
      length = SYNTH[name](t, out, pitch, opt) || .5;
    }
    playing[name] = (playing[name] || 0) + 1;
    setTimeout(() => { playing[name]--; }, ((opt.when || 0) + length) * 1000);   // 鳴り終わったら数を戻す
  }

  // ============================================================
  // 合成音の部品
  // ============================================================
  // 白いノイズ（ザーッという音）を1秒ぶん作っておき、使い回す
  let noiseBuf = null;
  function noiseBuffer(){
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1;
    }
    return noiseBuf;
  }

  // 音量の形（エンベロープ）：attack 秒で peak まで上がり、decay 秒で消える（自然な減衰＝指数カーブ）
  function envelope(param, t, attack, peak, decay){
    param.setValueAtTime(0.0001, t);
    param.exponentialRampToValueAtTime(peak, t + attack);
    param.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  // 音程のある音。freq→freqEnd に高さが動く（太鼓のピッチが下がる動きなど）
  function tone(out, t, { freq, freqEnd, type = "sine", attack = .004, decay = .3, vol = .5, glide }){
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + (glide || attack + decay));
    envelope(g.gain, t, attack, vol, decay);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + attack + decay + .05);
  }

  // フィルタをかけたノイズ。filter="bandpass"（ある高さのあたりだけ）/"lowpass"（低いほう）/"highpass"（高いほう）
  function noise(out, t, { freq = 2000, freqEnd, q = 1, filter = "bandpass", attack = .002, decay = .05, vol = .5 }){
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuffer();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + attack + decay);
    f.Q.value = q;
    envelope(g.gain, t, attack, vol, decay);
    src.connect(f).connect(g).connect(out);
    src.start(t, rand() * .5);   // ノイズの読み始めを毎回ずらす
    src.stop(t + attack + decay + .05);
  }

  // 金属の音：整数倍ではない倍音（ratios）をいくつも重ねる。高い倍音ほど早く消える
  function metal(out, t, { freq, ratios, decay = 1, vol = .3, attack = .002 }){
    ratios.forEach((r, k) => tone(out, t, { freq: freq * r * between(.995, 1.005), attack, decay: decay / (1 + k * .5), vol: vol / (1 + k * .6) }));
    noise(out, t, { freq: freq * 2, q: 3, decay: .02, vol: vol * .6, filter: "highpass" });   // 当たった瞬間の「チッ」
  }

  // 弦をはじいた音（カープラス・ストロング法）：ノイズを短い輪の中で回しながら平均していくと、弦の音になる
  const stringCache = {};
  function pluckBuffer(freq, seconds = 1.6, damp = .996){
    const key = Math.round(freq) + "_" + damp;
    if (stringCache[key]) return stringCache[key];
    const sr = ctx.sampleRate, n = Math.max(2, Math.round(sr / freq));
    const buf = ctx.createBuffer(1, Math.floor(sr * seconds), sr), d = buf.getChannelData(0);
    const ring = new Float32Array(n);
    for (let i = 0; i < n; i++) ring[i] = rand() * 2 - 1;          // はじいた瞬間（ノイズ）
    let prev = 0;
    for (let i = 0; i < d.length; i++) {
      const k = i % n, next = ring[k];
      ring[k] = damp * (next + prev) / 2;                         // となりと平均して少しずつ丸く・小さくなる
      prev = next;
      d[i] = next;
    }
    return (stringCache[key] = buf);
  }
  // 琴の1音：はじいた弦の音＋はじく爪の「ピン」
  function pluck(out, t, freq, vol = .6, seconds = 1.6){
    const src = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    src.buffer = pluckBuffer(freq, seconds);
    f.type = "lowpass";
    f.frequency.value = Math.min(9000, freq * 6);   // 高すぎる成分を少し丸める
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + .003);                      // ほんの少しだけ立ち上がりをつける（プツッと鳴らないように）
    g.gain.setTargetAtTime(0.0001, t + seconds * .5, seconds * .2);    // 後半でゆっくり消す
    src.connect(f).connect(g).connect(out);
    src.start(t);
    noise(out, t, { freq: freq * 3, q: 4, decay: .015, vol: vol * .25 });
    return seconds;
  }

  // 琴の音階（都節：日本らしい響き）。D から上へ
  const KOTO_SCALE = [293.7, 311.1, 392, 440, 466.2, 587.3, 622.3, 784, 880, 932.3, 1174.7];

  // 太鼓の1打：低いサインのピッチが下がる＋皮をたたく「バシッ」（ノイズ）
  function taiko(out, t, { freq = 120, vol = 1, decay = .55 }){
    tone(out, t, { freq: freq * 1.6, freqEnd: freq * .55, attack: .003, decay, vol, glide: .18 });
    tone(out, t, { freq: freq * 2.3, freqEnd: freq, attack: .002, decay: decay * .35, vol: vol * .3, glide: .08 });
    noise(out, t, { filter: "lowpass", freq: 900, freqEnd: 200, decay: .09, vol: vol * .5 });
    return decay + .1;
  }

  // ============================================================
  // 合成音のレシピ（名前ごと）。t=鳴らし始め, out=出口, p=高さのずれ(≈1), opt=細かい指定。戻り値=長さ(秒)
  // ============================================================
  const SYNTH = {
    // 針がピンに当たる：硬くて短い「カチッ」
    tick(t, out, p){
      noise(out, t, { freq: 3800 * p, q: 2, decay: .012, vol: 1 });
      tone(out, t, { freq: 2400 * p, attack: .001, decay: .02, vol: .25 });
      return .05;
    },
    // リールが止まる：重い「ガコッ」（index=何番目のリールか。少しずつ高く）
    reelStop(t, out, p, opt){
      const up = 1 + (opt.index || 0) * .12;
      noise(out, t, { filter: "lowpass", freq: 1400 * up, decay: .06, vol: .8 });
      tone(out, t, { freq: 210 * up * p, freqEnd: 120 * up * p, attack: .002, decay: .09, vol: .55 });
      noise(out, t + .012, { freq: 2600 * p, q: 5, decay: .02, vol: .3 });
      return .2;
    },
    // リーチ：琴を2本はじき（5度ちがい）、鈴をそえる
    reach(t, out, p){
      pluck(out, t, 587.3 * p, .5, 1.2);
      pluck(out, t + .09, 880 * p, .45, 1.2);
      metal(out, t + .05, { freq: 2900 * p, ratios: [1, 1.47, 2.09, 2.56], decay: .5, vol: .12 });
      return 1.3;
    },
    // 紙がこすれる「ペラッ」：高さが動くノイズ
    cardFlip(t, out, p){
      noise(out, t, { freq: 1500 * p, freqEnd: 5000 * p, q: .8, attack: .025, decay: .12, vol: .6 });
      noise(out, t + .1, { filter: "lowpass", freq: 700, decay: .04, vol: .35 });   // 置いたときの「パタ」
      return .25;
    },
    cardOthers(t, out, p){
      SYNTH.cardFlip(t, out, p * .95);
      SYNTH.cardFlip(t + between(.07, .11), out, p * 1.04);
      return .4;
    },
    // ガラポンの中で玉がぶつかる：小さな「コロ・カラ」を不規則に2〜4回
    garaRattle(t, out, p){
      const hits = 2 + Math.floor(rand() * 3);
      for (let k = 0; k < hits; k++) {
        const at = t + between(0, .08), f = between(900, 2400) * p;
        noise(out, at, { freq: f, q: 2.5, decay: between(.015, .035), vol: between(.5, 1) });
        if (rand() < .4) tone(out, at, { freq: f * .5, attack: .001, decay: .03, vol: between(.05, .15) });   // ときどき木の「コン」
      }
      return .12;
    },
    // おみくじの棒が木の箱に当たる：乾いた「カラ」
    kujiRattle(t, out, p){
      const hits = 1 + Math.floor(rand() * 3);
      for (let k = 0; k < hits; k++) {
        const at = t + between(0, .09), f = between(1100, 1900) * p;
        tone(out, at, { freq: f, attack: .001, decay: between(.025, .05), vol: between(.2, .4) });
        noise(out, at, { freq: f * 2.2, q: 4, decay: .012, vol: between(.2, .45) });
      }
      return .13;
    },
    // サイコロがどんぶり（陶器）に当たる「カラン」：整数倍でない倍音の短い音
    diceRoll(t, out, p){
      const f = between(1700, 2600) * p;
      metal(out, t + between(0, .03), { freq: f, ratios: [1, 2.76, 5.4], decay: between(.06, .14), vol: between(.15, .3) });
      return .18;
    },
    // 鈴「シャラン」：小さな鈴をいくつか、少しずつずらして鳴らす
    suzu(t, out, p){
      const count = 3 + Math.floor(rand() * 2);
      for (let k = 0; k < count; k++) {
        metal(out, t + k * between(.03, .06), { freq: between(2500, 3300) * p, ratios: [1, 1.47, 2.09, 2.56, 3.39], decay: between(.35, .6), vol: .22 });
      }
      return .8;
    },
    // 琴の1音（freq=高さ。なければ ラ）
    koto(t, out, p, opt){
      return pluck(out, t, (opt.freq || 440) * p, .6);
    },
    // 琴の音の並び：n 個の音を、都節の音階で少しずつ上へ（間かくを少し不規則に）
    chime(t, out, p, opt){
      const n = opt.n || 5, start = 5;   // ラ(587Hz)あたりから上へ
      let at = t;
      for (let k = 0; k < n; k++) {
        pluck(out, at, KOTO_SCALE[Math.min(start + k, KOTO_SCALE.length - 1)] * p, .55 - k * .03, 1.4);
        at += between(.085, .12);
      }
      return at - t + 1.4;
    },
    // 和太鼓「ドン」
    don(t, out, p){
      return taiko(out, t, { freq: 120 * p, vol: 1 });
    },
    // 大当たり：太鼓「ドドン」→ 琴をかき鳴らす（下から上へ一気に）→ 鈴
    fanfare(t, out, p){
      taiko(out, t, { freq: 115 * p, vol: 1 });
      taiko(out, t + .16, { freq: 125 * p, vol: .9 });
      let at = t + .3;
      KOTO_SCALE.slice(2).forEach((f, k) => { pluck(out, at, f * p, .45, 1.8); at += between(.035, .05); });
      pluck(out, at + .25, 1174.7 * p, .5, 2);
      SYNTH.suzu(at + .1, out, p);
      return at - t + 2;
    },
    // はずれ：低い琴を2音、だんだん下がる（「ポロン…」）
    sad(t, out, p){
      pluck(out, t, 196 * p, .6, 1.8);
      pluck(out, t + .32, 146.8 * p, .6, 2.2);
      tone(out, t + .32, { freq: 150 * p, freqEnd: 110 * p, attack: .04, decay: .9, vol: .12, type: "triangle" });
      return 2.5;
    },
    // 花火：「ドーン」（低いノイズ）のあとに「パチパチ」
    firework(t, out, p){
      noise(out, t, { filter: "lowpass", freq: 600 * p, freqEnd: 120, attack: .006, decay: .5, vol: .9 });
      tone(out, t, { freq: 90 * p, freqEnd: 40, attack: .004, decay: .4, vol: .5 });
      const crackles = 6 + Math.floor(rand() * 6);
      for (let k = 0; k < crackles; k++) noise(out, t + between(.25, .9), { freq: between(2500, 6000), q: 2, decay: .01, vol: between(.1, .3) });
      return 1;
    },
    // お祭りの太鼓：index=0,1 は大太鼓、2 は締太鼓の「カッ」（ふちをたたく高い音）
    festDrum(t, out, p, opt){
      if (opt.index === 2) {
        tone(out, t, { freq: 700 * p, attack: .001, decay: .06, vol: .4 });
        noise(out, t, { freq: 2200, q: 3, decay: .04, vol: .5 });
        return .15;
      }
      return taiko(out, t, { freq: 105 * p, vol: .7, decay: .4 });
    },
    // 鏡餅「ぷるん」：やわらかく下がる音に、ゆれ（ビブラート）をつける
    mochi(t, out, p){
      const osc = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
      osc.frequency.setValueAtTime(420 * p, t);
      osc.frequency.exponentialRampToValueAtTime(150 * p, t + .35);
      lfo.frequency.value = 16;
      depth.gain.value = 18;
      lfo.connect(depth).connect(osc.frequency);
      envelope(g.gain, t, .015, .6, .4);
      osc.connect(g).connect(out);
      [osc, lfo].forEach(o => { o.start(t); o.stop(t + .5); });
      return .5;
    },
    // 風鈴：ガラスの高い音（整数倍でない倍音・長い余韻）を2回
    furin(t, out, p){
      metal(out, t, { freq: 2100 * p, ratios: [1, 2.32, 4.25, 6.63], decay: 1.8, vol: .3 });
      metal(out, t + between(.18, .26), { freq: 2140 * p, ratios: [1, 2.32, 4.25], decay: 1.4, vol: .18 });
      return 2.2;
    },
  };

  // ============================================================
  // 外から使う部品
  // ============================================================
  return {
    play,
    unlock,
    load,                                            // 試聴ページで使う：1つだけ読み直す
    names: Object.keys(SOUNDS),                      // 名前の一覧
    label: name => (SOUNDS[name] || {}).label || name,
    hasFile: name => !!buffers[name],                // ファイルを読めたかどうか
    get muted(){ return muted; },
    set muted(on){ muted = !!on; if (master) master.gain.value = muted ? 0 : volume; },
    get volume(){ return volume; },
    set volume(v){ volume = Math.max(0, Math.min(1, +v || 0)); if (master && !muted) master.gain.value = volume; },
    get useFiles(){ return useFiles; },
    set useFiles(on){ useFiles = !!on; if (useFiles) preload(); },
  };
})();
