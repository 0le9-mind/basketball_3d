"use strict";
/* Вигуки глядачів. Голоси синтезуються (форманти), але можна підкласти свої записи:
   sounds/bravo.m4a або .mp3 (чисте, здалеку або збоку), sounds/goal.m4a (звичайне влучання), sounds/miss.m4a (промах) */
const Voices = (() => {
  const U = [330, 750, 2300], O = [520, 920, 2500], A = [780, 1250, 2600], E = [520, 1800, 2550];
  const V = [300, 1100, 2300], M = [220, 800, 2200];
  // відрізок: [тривалість, форманти, гучність]
  const WORDS = {
    uuu:   [[.12, U, .7], [.45, U, 1], [.3, U, .8]],
    bravo: [[.04, M, .15], [.04, A, .9], [.025, V, .15], [.025, A, .8], [.025, V, .15], [.025, A, .8], [.22, A, 1], [.07, V, .35], [.24, O, .9]],
    eee:   [[.12, E, .8], [.5, E, 1], [.35, E, .6]],
  };
  const files = {};
  let loading = false, playing = null;
  function load(ac) {
    if (loading) return;
    loading = true;
    for (const name of ["bravo", "goal", "miss"]) loadOne(ac, name);
  }
  // пробуємо формати по черзі: m4a та mp3 (диктофони телефонів), далі ogg і wav
  async function loadOne(ac, name) {
    for (const ext of ["m4a", "mp3", "ogg", "wav"]) {
      try {
        const r = await fetch(`sounds/${name}.${ext}`);
        if (!r.ok) continue;
        files[name] = await ac.decodeAudioData(await r.arrayBuffer());
        return;
      } catch (e) {}
    }
  }
  function voice(ac, out, word, t, f0, bend, vol) {
    const osc = ac.createOscillator(), amp = ac.createGain(), seg = WORDS[word];
    const len = seg.reduce((s, x) => s + x[0], 0);
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.linearRampToValueAtTime(f0 * (1 + (bend > 0 ? bend : .08)), t + len * .4);
    osc.frequency.linearRampToValueAtTime(f0 * (1 + Math.min(bend, 0)), t + len);
    const filters = [1, .55, .2].map((g, i) => {
      const f = ac.createBiquadFilter(), k = ac.createGain();
      f.type = "bandpass"; f.Q.value = 7 + i * 2; k.gain.value = g;
      osc.connect(f); f.connect(k); k.connect(amp);
      f.frequency.setValueAtTime(seg[0][1][i], t);
      return f;
    });
    amp.gain.setValueAtTime(0, t);
    let at = t;
    for (const [dur, formants, gain] of seg) {
      const ramp = Math.min(.02, dur);
      filters.forEach((f, i) => { f.frequency.setTargetAtTime(formants[i], at, ramp / 2); });
      amp.gain.linearRampToValueAtTime(gain * vol, at + ramp);
      amp.gain.linearRampToValueAtTime(gain * vol, at + dur);
      at += dur;
    }
    amp.gain.linearRampToValueAtTime(0, at + .09);
    amp.connect(out);
    osc.start(t); osc.stop(at + .12);
  }
  // натовп: кілька голосів різної висоти з невеликим розкидом у часі
  function crowdSay(ac, out, word, t, bend = 0, count = 9) {
    for (let i = 0; i < count; i++) {
      const base = [115, 135, 160, 210, 235, 265][i % 6];
      voice(ac, out, word, t + Math.random() * .07, base * (.94 + Math.random() * .12), bend, 2.2 / count);
    }
  }
  function say(ac, out, kind) {
    const t = ac.currentTime + .03;
    if (files[kind]) {
      const s = ac.createBufferSource();
      s.buffer = files[kind]; s.connect(out);
      if (playing) try { playing.stop(); } catch (e) {} // щоб записи не накладалися
      playing = s; s.start(t);
      return;
    }
    if (kind === "miss") return crowdSay(ac, out, "eee", t, -.25);
    crowdSay(ac, out, "uuu", t, .2);
    if (kind === "bravo") { crowdSay(ac, out, "bravo", t + .98); crowdSay(ac, out, "bravo", t + 1.78, .05); }
  }
  return { load, say };
})();
