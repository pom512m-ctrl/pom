// Pom's music, for a piece that moves with it (D, 10 Dec 2026: "I want him always in his reels generate music - the
// moving image should be synced with the music"). He writes a score (music.json next to the piece, guide:
// library/music.md); for a reel the recorder renders it (tools/music/pom_reel.py → FluidSynth) and hands every note to
// the page before it starts, in seconds, exactly as the audio plays them. The page's clock is the recorder's clock, so
// a picture that reads Music.now() is in sync to the frame.
//   <script src="/lib/seed.js"></script> <script src="/lib/music.js"></script>   then, in draw():
//   const t = Music.now();                        // seconds since the music started
//   const kick = Music.hit('drums', t, 0.25);     // 1 at a drum hit, falling to 0 in 0.25 s
//   const sec = Music.section(t);                 // {name: "B", index: 2, p: 0.4} (p = how far into the section)
//   for (const n of Music.playing(t, 'melody')) … // notes sounding now: {t0, t1, pitch, vel, role, track}
// Outside a reel (his previews, the gallery) there is no score: Music.real is false and a plain stand-in (90 bpm, a hit
// on every beat, a few notes) keeps the piece moving, so it still draws. Served read-only at /lib/music.js.
(() => {
  const data = window.__pomMusicData;
  const stand = () => {
    const tempo = 90, beat = 60 / tempo, bars = 8, notes = [], sections = [];
    const scale = [0, 2, 3, 5, 7, 9, 10];
    for (let b = 0; b < bars * 4; b++) {
      notes.push({ t0: b * beat, t1: b * beat + 0.1, pitch: b % 2 ? 38 : 36, vel: b % 4 ? 70 : 100, role: 'drums', track: 'drums' });
      if (b % 4 === 0) notes.push({ t0: b * beat, t1: (b + 2) * beat, pitch: 38 + scale[(b / 4) % 7], vel: 90, role: 'bass', track: 'bass' });
      notes.push({ t0: b * beat, t1: (b + 0.9) * beat, pitch: 62 + scale[(b * 3) % 7] + (b % 8 > 4 ? 12 : 0), vel: 60 + (b % 3) * 15, role: 'melody', track: 'melody' });
    }
    for (let s = 0; s < 4; s++) sections.push({ name: 'AABA'[s], t0: s * 8 * beat, t1: (s + 1) * 8 * beat });
    return { title: 'stand-in', tempo, beats_per_bar: 4, key: 'D', scale: 'dorian', seconds: bars * 4 * beat, sections, notes };
  };
  const d = data && Array.isArray(data.notes) ? data : stand();
  const notes = d.notes.slice().sort((a, b) => a.t0 - b.t0), beat = 60 / d.tempo;
  const pitches = notes.filter((n) => n.role !== 'drums').map((n) => n.pitch);
  const lo = pitches.length ? Math.min(...pitches) : 36, hi = pitches.length ? Math.max(...pitches) : 84;
  // who: a role ("melody", "chords", "pad", "bass", "drums"), a track name, a drum number (36 kick, 38 snare…),
  // a function (note → true), or nothing for every note
  const match = (who) => who == null ? () => true : typeof who === 'function' ? who
    : typeof who === 'number' ? (n) => n.pitch === who && n.role === 'drums' : (n) => n.role === who || n.track === who;
  const real = !!(data && Array.isArray(data.notes));
  const now = () => { const t = performance.now() / 1000; return real ? t : t % d.seconds; };
  const M = {
    real, title: d.title, tempo: d.tempo, beat, bpb: d.beats_per_bar, key: d.key, scale: d.scale, seconds: d.seconds,
    notes, sections: d.sections, low: lo, high: hi,
    now,
    // notes sounding at t
    playing: (t = now(), who) => { const f = match(who); return notes.filter((n) => n.t0 <= t && t < n.t1 && f(n)); },
    // notes that started in (from, to]: "what just happened since my last frame"
    onsets: (from, to, who) => { const f = match(who); return notes.filter((n) => n.t0 > from && n.t0 <= to && f(n)); },
    // 0..1: the loudest recent start, falling away over `decay` seconds (a hit, a pulse)
    hit: (who, t = now(), decay = 0.25) => {
      const f = match(who); let v = 0;
      for (const n of notes) { if (n.t0 > t) break; const age = t - n.t0; if (age < decay * 4 && f(n)) v = Math.max(v, (n.vel / 127) * Math.exp(-age / decay)); }
      return v;
    },
    // 0..1-ish: how much is sounding (velocities added up)
    level: (who, t = now()) => M.playing(t, who).reduce((s, n) => s + n.vel / 127, 0),
    // the section at t: {name, index, t0, t1, p}
    section: (t = now()) => {
      const ss = d.sections; let i = ss.findIndex((s) => t >= s.t0 && t < s.t1); if (i < 0) i = t < (ss[0]?.t0 ?? 0) ? 0 : ss.length - 1;
      const s = ss[i] ?? { name: 'A', t0: 0, t1: d.seconds };
      return { name: s.name, index: i, t0: s.t0, t1: s.t1, p: Math.max(0, Math.min(1, (t - s.t0) / Math.max(1e-6, s.t1 - s.t0))) };
    },
    beatAt: (t = now()) => t / beat,                       // beats since the start (1.5 = halfway through beat 2)
    beatPhase: (t = now()) => (t / beat) % 1,              // 0 on the beat … 1
    bar: (t = now()) => Math.floor(t / beat / d.beats_per_bar),
    pitchNorm: (p) => (p - lo) / Math.max(1, hi - lo),     // 0 = the lowest note of the piece, 1 = the highest
    progress: (t = now()) => Math.max(0, Math.min(1, t / d.seconds)),
  };
  window.Music = M;
})();
