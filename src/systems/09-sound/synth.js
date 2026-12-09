/* 코드로 만든 칩튠 소리. 외부 소리 파일 0. 캡처(자동 검사) 모드와 AudioContext 가 없는 곳에서는 소리를 내지 않는다.
 * 사람 기기에서 소리가 나는 것은 사용자가 화면을 한 번 누르거나 키를 눌러 소리가 허락된 뒤부터다. */
const NOTE = (n) => 440 * 2 ** ((n - 69) / 12);

export function createSynth({ silent }) {
  let ac = null, master = null, noiseBuf = null, muted = false, musicOn = false, timer = null, step = 0, nextT = 0;
  let volume = 0.28;

  function ensure() {
    if (silent || ac) return ac;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = muted ? 0 : volume;
    master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    let seed = 12345; // 소리 재료용 난수(규칙과 무관한 고정 시드)
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; d[i] = (seed / 2147483648) - 1; }
    return ac;
  }

  const tone = (freq, dur, type = 'square', vol = 0.1, to = 0, delay = 0, bus = master) => {
    if (!ac) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
  };
  const noise = (dur, vol = 0.1, hp = 800, delay = 0) => {
    if (!ac) return;
    const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = hp;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.02);
  };

  const SOUNDS = {
    cast: () => tone(440, 0.07, 'square', 0.07, 700),
    hit: () => noise(0.04, 0.06, 2500),
    kill: () => { tone(330, 0.08, 'square', 0.07, 110); noise(0.05, 0.05, 1500); },
    bigkill: () => { tone(220, 0.3, 'triangle', 0.16, 45); noise(0.18, 0.1, 400); tone(110, 0.25, 'square', 0.08, 40, 0.04); },
    levelup: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'square', 0.08, 0, i * 0.07)),
    hurt: () => { tone(200, 0.2, 'sawtooth', 0.12, 55); noise(0.12, 0.08, 600); },
    buy: () => { tone(880, 0.06, 'square', 0.07); tone(1320, 0.1, 'square', 0.07, 0, 0.06); },
    deny: () => { tone(150, 0.08, 'square', 0.08); tone(120, 0.1, 'square', 0.08, 0, 0.1); },
    open: () => tone(500, 0.12, 'triangle', 0.1, 900),
    bits: () => tone(1250, 0.04, 'square', 0.04),
    dead: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, 0, i * 0.2)),
    warn: () => tone(760, 0.08, 'square', 0.04, 520),
    block: () => { tone(300, 0.05, 'square', 0.05, 200); noise(0.03, 0.04, 3000); },
    queen: () => { tone(80, 0.6, 'sawtooth', 0.12, 60); tone(83, 0.6, 'sawtooth', 0.1, 63); },
  };

  // 배경음: 8음 반복. 낮은 베이스(삼각파)와 짧은 리드(사각파), 아주 작게.
  const LEAD = [69, 0, 72, 0, 76, 0, 72, 0, 69, 0, 71, 0, 74, 0, 71, 0];
  const BASS = [45, 45, 45, 45, 41, 41, 41, 41, 43, 43, 43, 43, 40, 40, 40, 40];
  function schedule() {
    if (!ac || !musicOn || muted) return;
    const beat = 0.19;
    while (nextT < ac.currentTime + 0.4) {
      const i = step % 16, d = nextT - ac.currentTime;
      if (LEAD[i]) tone(NOTE(LEAD[i]), beat * 1.6, 'square', 0.022, 0, Math.max(0, d));
      if (i % 2 === 0) tone(NOTE(BASS[i]), beat * 1.8, 'triangle', 0.05, 0, Math.max(0, d));
      nextT += beat; step++;
    }
  }

  return {
    names: Object.keys(SOUNDS),
    get running() { return !!ac && ac.state === 'running'; },
    /* 사용자가 화면을 눌렀거나 키를 눌렀을 때 부른다 */
    resume() {
      const a = ensure();
      if (a && a.state !== 'running') a.resume();
    },
    play(name) { if (ac && !muted) SOUNDS[name]?.(); },
    music(on) {
      musicOn = on;
      if (on && ac && !timer) { nextT = ac.currentTime + 0.1; timer = setInterval(schedule, 120); }
      if (!on && timer) { clearInterval(timer); timer = null; }
    },
    setVolume(v) { volume = v; if (master && !muted) master.gain.value = v; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : volume;
      return muted;
    },
  };
}
