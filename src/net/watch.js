// Watch party: the host's browser sends its Games straight to friends' browsers over
// WebRTC (PeerJS). No account or server of our own: PeerJS's free public broker only
// introduces the browsers to each other, then the data goes peer to peer.
// Messages: { t: 'snap', d: <saved game text> } whenever the story moves on, and
// { t: 'ui', d: { screen, revealed, focusId, launch, ceremony, ... } } for what is on screen.
// PeerJS loads only when a watch party starts, so it stays out of the first download.
let peerLib = null;
const loadPeer = () => (peerLib ||= import('peerjs').then(m => m.default || m.Peer));

const PREFIX = 'hgwatch-';
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const newRoom = () => Array.from({ length: 6 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');

// ?peerhost=localhost:9000 points at a local PeerServer (for testing); otherwise PeerJS cloud.
function peerOptions() {
  const q = new URLSearchParams(window.location.search);
  const h = q.get('peerhost');
  const base = { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } };
  if (!h) return { debug: 0 }; // PeerJS cloud defaults include STUN and a TURN relay
  const [host, port] = h.split(':');
  return { ...base, host, port: Number(port) || 443, path: '/', secure: !/^(localhost|127\.)/.test(host) };
}

export function watchLink(room) {
  const q = new URLSearchParams(window.location.search);
  const extra = q.get('peerhost') ? `&peerhost=${q.get('peerhost')}` : '';
  return `${window.location.origin}${window.location.pathname}?watch=${room}${extra}`;
}

export function roomFromUrl() {
  const m = new URLSearchParams(window.location.search).get('watch');
  return m && /^[a-z2-9]{4,12}$/.test(m) ? m : null;
}

export class WatchHost {
  constructor(onStatus, onData) {
    this.onStatus = onStatus;
    this.onData = onData;
    this.conns = new Set();
    this.snap = null; this.ui = null;
    this.tries = 0;
    this.open();
  }
  status(extra = {}) { this.onStatus?.({ room: this.room, link: this.room ? watchLink(this.room) : '', viewers: this.conns.size, ...this.state, ...extra }); }
  open() {
    this.room = newRoom();
    this.state = { ready: false, error: '' };
    loadPeer().then(Peer => { if (!this.closed) this.attach(new Peer(PREFIX + this.room, peerOptions())); })
      .catch(() => { this.state = { ready: false, error: 'Could not load the watch-party code. Check the connection and try again.' }; this.status(); });
  }
  attach(peer) {
    this.peer = peer;
    peer.on('open', () => { this.state = { ready: true, error: '' }; this.status(); });
    peer.on('connection', conn => {
      conn.on('open', () => {
        this.conns.add(conn);
        if (this.snap) conn.send({ t: 'snap', d: this.snap });
        if (this.ui) conn.send({ t: 'ui', d: this.ui });
        this.status();
      });
      conn.on('data', m => { if (m && typeof m === 'object' && m.t !== 'snap') this.onData?.(conn.peer, m); });
      const drop = () => { this.conns.delete(conn); this.status(); };
      conn.on('close', drop); conn.on('error', drop);
    });
    peer.on('disconnected', () => { if (!this.closed) setTimeout(() => { try { peer.reconnect(); } catch { /* */ } }, 1500); });
    peer.on('error', e => {
      if (e.type === 'unavailable-id' && this.tries++ < 3) { peer.destroy(); this.open(); return; }
      if (e.type === 'peer-unavailable') return;
      this.state = { ready: false, error: e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' ? 'Could not reach the watch-party service. Check the connection and try again.' : `Watch party error: ${e.type || e.message}` };
      this.status();
    });
  }
  send(msg) { this.conns.forEach(c => { try { if (c.open) c.send(msg); } catch { /* */ } }); }
  setSnap(text) { if (text === this.snap) return; this.snap = text; this.send({ t: 'snap', d: text }); }
  setUi(ui) { this.ui = ui; this.send({ t: 'ui', d: ui }); }
  close() { this.closed = true; this.send({ t: 'end' }); setTimeout(() => this.peer?.destroy(), 300); }
}

export function joinWatch(room, { onSnap, onUi, onStatus }) {
  let closed = false;
  let peer = null;
  let retry = 0;
  let live = null;
  const say = s => !closed && onStatus?.(s);
  const connect = () => {
    if (closed) return;
    const conn = peer.connect(PREFIX + room, { reliable: true });
    let opened = false;
    conn.on('open', () => { opened = true; retry = 0; live = conn; say({ state: 'live' }); });
    conn.on('data', m => {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'snap') onSnap?.(m.d);
      else if (m.t === 'ui') onUi?.(m.d);
      else if (m.t === 'end') say({ state: 'ended' });
    });
    conn.on('close', () => { if (closed) return; say({ state: opened ? 'lost' : 'waiting' }); setTimeout(connect, Math.min(10000, 2000 + retry++ * 1500)); });
  };
  const start = async () => {
    let Peer;
    try { Peer = await loadPeer(); } catch { say({ state: 'error', error: 'could not load the watch-party code' }); return; }
    if (closed) return;
    peer = new Peer(undefined, peerOptions());
    peer.on('open', () => { say({ state: 'connecting' }); connect(); });
    peer.on('error', e => {
      if (e.type === 'peer-unavailable') { say({ state: 'waiting' }); if (retry++ < 40) setTimeout(connect, 3000); else say({ state: 'notfound' }); return; }
      say({ state: 'error', error: e.type || e.message });
    });
    peer.on('disconnected', () => { if (!closed) setTimeout(() => { try { peer.reconnect(); } catch { /* */ } }, 1500); });
  };
  start();
  return { close: () => { closed = true; peer?.destroy(); }, send: msg => { try { if (live?.open) live.send(msg); } catch { /* */ } } };
}
