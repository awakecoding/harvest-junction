const chords = {
  sow: [260, 352], pick: [523, 659, 784], water: [660, 987],
  trade: [659, 880, 1046, 1318], train: [523, 698, 523, 1046],
  build: [392, 494, 587, 784, 988], tap: [410]
};

let audio: AudioContext | undefined;
export function sound(name: keyof typeof chords, muted: boolean) {
  if (muted || !window.AudioContext) return;
  try {
    const ctx = audio ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume().catch(e => console.warn('Sound suspended', e));
    chords[name].forEach((hz, index) => {
      const start = ctx.currentTime + index * (name === 'train' ? .124 : .071);
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = name === 'sow' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz, start);
      osc.frequency.exponentialRampToValueAtTime(hz * (name === 'train' ? 1.12 : 1.025), start + .12);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(.056, start + .012);
      gain.gain.exponentialRampToValueAtTime(.0001, start + .29);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + .3);
    });
  } catch (error) {
    console.warn('Audio output unavailable', error);
  }
}
