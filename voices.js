"use strict";
/* Вигуки глядачів — лише живі записи з папки sounds:
   bravo.m4a — чисте влучання, складні ракурси, перемога
   goal.m4a  — звичайне влучання
   miss.m4a  — промах (за бажанням ще miss2.m4a, miss3.m4a: гра обирає випадковий)
   Формати: m4a, mp3, ogg, wav. Оплески гра додає сама. */
const Voices = (() => {
  const files = {};
  let loading = false, playing = null;
  const NAMES = { bravo: ["bravo"], goal: ["goal"], miss: ["miss", "miss2", "miss3"] };
  function load(ac) {
    if (loading) return;
    loading = true;
    for (const kind in NAMES) for (const name of NAMES[kind]) loadOne(ac, kind, name);
  }
  async function loadOne(ac, kind, name) {
    for (const ext of ["m4a", "mp3", "ogg", "wav"]) {
      try {
        const r = await fetch(`sounds/${name}.${ext}`);
        if (!r.ok) continue;
        (files[kind] = files[kind] || []).push(await ac.decodeAudioData(await r.arrayBuffer()));
        return;
      } catch (e) {}
    }
  }
  function say(ac, out, kind) {
    const list = files[kind];
    if (!list || !list.length) return;
    const s = ac.createBufferSource();
    s.buffer = list[Math.floor(Math.random() * list.length)];
    s.connect(out);
    if (playing) try { playing.stop(); } catch (e) {} // щоб записи не накладалися
    playing = s; s.start(ac.currentTime + .03);
  }
  return { load, say };
})();
