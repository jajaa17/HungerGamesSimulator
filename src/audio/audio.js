// Audio: one master switch + volume. Browsers block sound until the first user
// gesture, so unlock() is called on the first click anywhere on the page.
const base = import.meta.env.BASE_URL;
export const TRACKS = {
  cannon: `${base}assets/audio/cannon.mp3`,
  fallen: `${base}assets/audio/fallen-tributes-music.mp3`,
  parade: `${base}assets/audio/chariot-parade-music.mp3`,
};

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
  }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { this.listeners.forEach(fn => fn(this)); }

  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    // Prime one element per track inside the user gesture.
    Object.values(TRACKS).forEach(src => {
      const a = new Audio(src); a.muted = true; a.preload = 'auto';
      a.play().then(() => { a.pause(); a.currentTime = 0; }).catch(() => {});
    });
    for (let i = 0; i < 4; i++) { const a = new Audio(TRACKS.cannon); a.preload = 'auto'; this.cannonPool.push(a); }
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

  // Queue cannons so several deaths in one moment are each heard.
  cannons(count, gap = 900) {
    for (let i = 0; i < count; i++) {
      this.cannonQueue = this.cannonQueue.then(() => { this.cannon(); return new Promise(res => setTimeout(res, gap)); });
    }
  }

  playMusic(key, { loop = false, fadeMs = 800 } = {}) {
    if (this.musicKey === key && this.music && !this.music.paused) return;
    this.stopMusic(300);
    const a = new Audio(TRACKS[key]);
    a.loop = loop; a.volume = 0;
    this.music = a; this.musicKey = key;
    if (!this.enabled || !this.unlocked) return;
    a.play().catch(() => {});
    this.fade(a, this.volume, fadeMs);
  }

  stopMusic(fadeMs = 1200) {
    const a = this.music;
    this.music = null; this.musicKey = null;
    if (!a) return;
    this.fade(a, 0, fadeMs, () => a.pause());
  }

  fade(a, to, ms, done) {
    const from = a.volume; const start = performance.now();
    const step = now => {
      const k = Math.min(1, (now - start) / ms);
      a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k < 1) requestAnimationFrame(step); else done?.();
    };
    requestAnimationFrame(step);
  }
}

export const audio = new AudioManager();
