/* Plays your song (GARDEN.song). If that file is missing, it plays a small
   original music-box waltz instead, so the garden is never silent. */
const Music = (() => {
  const el = new Audio(); let failed = false, ctx, master, timer, muted = false, mode = '';
  el.loop = true; el.preload = 'auto'; el.onerror = () => { failed = true; if (mode === 'song') box(); };
  el.src = GARDEN.song;

  const f = n => 440 * 2 ** ((n - 69) / 12);
  // [bass, two chord notes] for every bar, then the melody as [beat, note, length]
  const bars = [[53,60,69],[50,57,65],[46,58,65],[48,58,64],[53,60,69],[45,60,64],[46,58,65],[48,55,64],
                [50,57,65],[46,58,62],[53,60,65],[48,58,64],[50,57,65],[46,58,65],[48,58,64],[53,60,65]];
  const tune = [[0,81,2],[2,79,1],[3,77,2],[5,76,1],[6,74,2],[8,77,1],[9,79,3],[12,84,2],[14,81,1],[15,79,1],[16,76,2],
                [18,77,1],[19,74,2],[21,72,3],[24,74,1],[25,77,1],[26,81,1],[27,82,2],[29,81,1],[30,79,1],[31,77,1],[32,72,1],[33,76,3],
                [36,77,2],[38,81,1],[39,86,2],[41,82,1],[42,81,1],[43,79,1],[44,76,1],[45,77,3]];
  const BEAT = .62, LEN = bars.length * 3;
  function pluck(n, t, v, d) {
    for (const [m, a, k] of [[1, 1, 1], [3.01, .16, .35], [5.4, .05, .15]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f(n) * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .006);
      g.gain.exponentialRampToValueAtTime(.0001, t + d * k); o.connect(g).connect(master); o.start(t); o.stop(t + d * k + .05);
    }
  }
  function box() {
    if (mode === 'box') return; mode = 'box';
    const ir = ctx.createBuffer(2, ctx.sampleRate * 2.6, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * (1 - i / b.length) ** 3; }
    const rev = ctx.createConvolver(), wet = ctx.createGain(); rev.buffer = ir; wet.gain.value = .5;
    master = ctx.createGain(); master.gain.value = muted ? 0 : .5; master.connect(ctx.destination); master.connect(rev).connect(wet).connect(ctx.destination);
    const ev = []; bars.forEach(([a, b, c], i) => ev.push([i * 3, a, .2, 2.4], [i * 3 + 1, b, .09, 1.4], [i * 3 + 2, c, .09, 1.4]));
    tune.forEach(([b, n, l]) => ev.push([b, n, .2, 1.2 + l * .7])); ev.sort((a, b) => a[0] - b[0]);
    let i = 0, loop = 0; const t0 = ctx.currentTime + .4;
    timer = setInterval(() => {
      for (;;) { const e = ev[i], t = t0 + (e[0] + loop * LEN) * BEAT; if (t > ctx.currentTime + .5) break;
        if (t > ctx.currentTime - .05) pluck(e[1], Math.max(t, ctx.currentTime), e[2], e[3]); if (++i === ev.length) { i = 0; loop++; } }
    }, 120);
  }
  function mute(m) { muted = m; el.muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : .5, ctx.currentTime, .15); }
  document.addEventListener('visibilitychange', () => {   // stay quiet when the page is hidden
    if (!mode) return; if (mode === 'song') document.hidden ? el.pause() : el.play().catch(() => {}); else document.hidden ? ctx.suspend() : ctx.resume();
  });
  return {
    start() {                                           // must be called from a tap
      ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume();
      if (failed) return box();
      mode = 'song'; if (GARDEN.songStartsAt) el.currentTime = GARDEN.songStartsAt;
      el.volume = 0; el.play().then(() => { let v = 0; const h = setInterval(() => { v = Math.min(1, v + .04); el.volume = v; if (v === 1) clearInterval(h); }, 100); }).catch(() => box());
    },
    toggle() { mute(!muted); return !muted; }
  };
})();
