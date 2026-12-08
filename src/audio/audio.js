// Audio: one master switch + volume. Browsers block sound until the first user
// gesture, so unlock() is called on the first click anywhere on the page.
const base = import.meta.env.BASE_URL;
export const TRACKS = {
  cannon: `${base}assets/audio/cannon.mp3`,
  fallen: `${base}assets/audio/fallen-tributes-music.mp3`,
  parade: `${base}assets/audio/chariot-parade-music.mp3`,
  rebellion: `${base}assets/audio/rebellion-hanging-tree.mp3`,
};

// A few milliseconds of silence, used to unlock the shared music players inside the first gesture
// (iOS only lets an element play later if it already played once during a tap).
function silentWav() {
  const n = 64, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (o, str) => [...str].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 44100, true); v.setUint32(28, 88200, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  let bin = ''; new Uint8Array(buf).forEach(b => { bin += String.fromCharCode(b); });
  return `data:audio/wav;base64,${btoa(bin)}`;
}

class AudioManager {
  constructor() {
    this.enabled = JSON.parse(localStorage.getItem('hg-audio-enabled') ?? 'true');
    this.volume = Number(localStorage.getItem('hg-audio-volume') ?? 0.7);
    this.unlocked = false;
    this.music = null;
    this.musicKey = null;
    this.cannonPool = [];
    this.cannonQueue = Promise.resolve();
    this.listeners = new Set();
    this.players = [];
    this.pendingPreload = null;
  }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { this.listeners.forEach(fn => fn(this)); }

  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    // Only the cannon (100 KB) loads now. Music loads when its scene is near (preload / playMusic).
    for (let i = 0; i < 4; i++) {
      const a = new Audio(TRACKS.cannon); a.preload = 'auto'; this.cannonPool.push(a);
      if (i === 0) { a.muted = true; a.play().then(() => { a.pause(); a.currentTime = 0; a.muted = false; }).catch(() => { a.muted = false; }); }
    }
    // Two shared music players, unlocked inside this gesture and reused for every track.
    const silent = silentWav();
    this.players = [0, 1].map(() => {
      const a = new Audio(silent); a.muted = true;
      a.play().then(() => { a.pause(); a.muted = false; }).catch(() => { a.muted = false; });
      return a;
    });
    this.ctx();
    if (this.pendingPreload) this.preload(this.pendingPreload);
    this.emit();
  }

  setEnabled(v) {
    this.enabled = v; localStorage.setItem('hg-audio-enabled', JSON.stringify(v));
    if (this.music) this.music.volume = v ? this.volume : 0;
    this.emit();
  }
  setVolume(v) {
    this.volume = v; localStorage.setItem('hg-audio-volume', String(v));
    if (this.music && this.enabled) this.music.volume = v;
    this.emit();
  }

  // Fire one cannon now. Returns a promise for chaining.
  cannon() {
    if (!this.enabled || !this.unlocked) return;
    let a = this.cannonPool.find(x => x.paused || x.ended);
    if (!a) { a = new Audio(TRACKS.cannon); this.cannonPool.push(a); }
    a.currentTime = 0; a.volume = Math.min(1, this.volume * 1.1);
    a.play().catch(() => {});
  }

  // Synthesised sounds (no file needed): the launch countdown ticks and the gong.
  ctx() {
    if (!this.ac) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; this.ac = new AC(); }
    if (this.ac.state === 'suspended') this.ac.resume().catch(() => {});
    return this.ac;
  }
  tick(final = false) {
    if (!this.enabled || !this.unlocked) return;
    const ac = this.ctx(); if (!ac) return;
    const t = ac.currentTime;
    const o = ac.createOscillator(); const gn = ac.createGain();
    o.type = 'square'; o.frequency.value = final ? 880 : 1320;
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(this.volume * (final ? 0.22 : 0.08), t + 0.005);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + (final ? 0.18 : 0.05));
    o.connect(gn).connect(ac.destination); o.start(t); o.stop(t + 0.25);
  }
  // A big bronze gong: a low strike, inharmonic partials that shimmer and decay slowly.
  gong() {
    if (!this.enabled || !this.unlocked) return;
    const ac = this.ctx(); if (!ac) return;
    const t = ac.currentTime;
    const master = ac.createGain(); master.gain.value = Math.min(1, this.volume * 1.2);
    const comp = ac.createDynamicsCompressor(); master.connect(comp).connect(ac.destination);
    const base = 82;
    [[1, 0.55, 7], [1.48, 0.35, 6], [2.03, 0.3, 5], [2.74, 0.22, 4.2], [3.31, 0.16, 3.5], [4.17, 0.1, 2.6], [5.43, 0.07, 2], [6.8, 0.05, 1.5]].forEach(([ratio, amp, dur], i) => {
      const o = ac.createOscillator(); const gn = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(base * ratio * 1.012, t);
      o.frequency.exponentialRampToValueAtTime(base * ratio, t + 0.6); // the pitch settles after the strike
      const lfo = ac.createOscillator(); const lg = ac.createGain(); // shimmer
      lfo.frequency.value = 3 + i * 0.7; lg.gain.value = amp * 0.25; lfo.connect(lg).connect(gn.gain);
      gn.gain.setValueAtTime(0.0001, t);
      gn.gain.exponentialRampToValueAtTime(amp, t + 0.02 + i * 0.01);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(gn).connect(master); o.start(t); lfo.start(t); o.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
    });
    // The mallet hitting bronze: a short burst of filtered noise.
    const len = Math.floor(ac.sampleRate * 0.25);
    const buf = ac.createBuffer(1, len, ac.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const n = ac.createBufferSource(); n.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 450; f.Q.value = 0.8;
    const ng = ac.createGain(); ng.gain.value = 0.6;
    n.connect(f).connect(ng).connect(master); n.start(t);
  }

  // Queue cannons so several deaths in one moment are each heard.
  cannons(count, gap = 900) {
    for (let i = 0; i < count; i++) {
      this.cannonQueue = this.cannonQueue.then(() => { this.cannon(); return new Promise(res => setTimeout(res, gap)); });
    }
  }

  // A free player, preferring one that already holds this track.
  player(key) {
    const free = this.players.filter(p => p !== this.music);
    if (!free.length) return new Audio();
    return free.find(p => p._src === TRACKS[key]) || free.find(p => p !== this.lastStopped) || free[0];
  }
  setTrack(a, key) {
    if (a._src === TRACKS[key]) return;
    a._src = TRACKS[key]; a.src = TRACKS[key]; a.preload = 'auto';
    try { a.load(); } catch { /* ignore */ }
  }
  // Start downloading a track shortly before its scene: the parade, the first night, the rebellion.
  preload(key) {
    if (!TRACKS[key]) return;
    if (!this.unlocked) { this.pendingPreload = key; return; }
    this.pendingPreload = null;
    if (this.musicKey === key || this.players.some(p => p._src === TRACKS[key])) return;
    const a = this.player(key);
    if (a !== this.music) this.setTrack(a, key);
  }

  playMusic(key, { loop = false, fadeMs = 800, start = 0 } = {}) {
    if (this.musicKey === key && this.music && !this.music.paused) return;
    this.stopMusic(300);
    const a = this.player(key);
    a._token = (a._token || 0) + 1;
    a.pause();
    this.setTrack(a, key);
    a.muted = false; a.loop = loop; a.volume = 0;
    try { a.currentTime = start || 0; } catch { /* not seekable yet */ }
    if (start) { try { a.currentTime = start; } catch { /* not seekable yet */ } a.addEventListener('loadedmetadata', () => { if (a.currentTime < start - 1) a.currentTime = start; }, { once: true }); }
    this.music = a; this.musicKey = key;
    if (!this.enabled || !this.unlocked) return;
    a.play().catch(() => {});
    this.fade(a, this.volume, fadeMs);
  }

  stopMusic(fadeMs = 1200) {
    const a = this.music;
    this.music = null; this.musicKey = null;
    if (!a) return;
    const token = a._token;
    this.lastStopped = a;
    this.fade(a, 0, fadeMs, () => { if (a._token === token) a.pause(); });
  }

  fade(a, to, ms, done) {
    const from = a.volume; const start = performance.now();
    const id = (a._fadeId || 0) + 1; a._fadeId = id; // a newer fade on the same player wins
    const step = now => {
      if (a._fadeId !== id) return;
      const k = Math.min(1, (now - start) / ms);
      a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k < 1) requestAnimationFrame(step); else done?.();
    };
    requestAnimationFrame(step);
  }
}

export const audio = new AudioManager();
