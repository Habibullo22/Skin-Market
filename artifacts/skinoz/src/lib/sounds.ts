let _ctx: AudioContext | null = null;
function ctx() {
  if (!_ctx) _ctx = new AudioContext();
  if (_ctx.state === "suspended") _ctx.resume();
  return _ctx;
}

export function playTick(vol = 0.07) {
  try {
    const c = ctx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.connect(gain);
    gain.connect(c.destination);
    osc.type = "square";
    osc.frequency.value = 600 + Math.random() * 200;
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.06);
    osc.start();
    osc.stop(c.currentTime + 0.06);
  } catch {}
}

export function playWin() {
  try {
    const c = ctx();
    const freqs = [523.25, 659.25, 783.99, 1046.5];
    freqs.forEach((freq, i) => {
      const t = c.currentTime + i * 0.12;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.connect(gain);
      gain.connect(c.destination);
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  } catch {}
}

export function playLose() {
  try {
    const c = ctx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.connect(gain);
    gain.connect(c.destination);
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(280, c.currentTime);
    osc.frequency.exponentialRampToValueAtTime(90, c.currentTime + 0.55);
    gain.gain.setValueAtTime(0.18, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.55);
    osc.start();
    osc.stop(c.currentTime + 0.6);
  } catch {}
}

export function playUpgradeSpin() {
  try {
    const c = ctx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.connect(gain);
    gain.connect(c.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(120, c.currentTime);
    osc.frequency.linearRampToValueAtTime(400, c.currentTime + 0.3);
    gain.gain.setValueAtTime(0.15, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.4);
    osc.start();
    osc.stop(c.currentTime + 0.4);
  } catch {}
}

export function scheduleRollTicks(totalMs: number, cardCount: number) {
  try {
    const c = ctx();
    const times: number[] = [];
    for (let i = 0; i < cardCount; i++) {
      const t = (i / cardCount) ** 0.45;
      times.push(t * totalMs);
    }
    times.forEach((ms) => {
      const vol = ms < totalMs * 0.7 ? 0.1 : 0.06;
      setTimeout(() => playTick(vol), ms);
    });
  } catch {}
}
