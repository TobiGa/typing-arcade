/**
 * Locally synthesized arcade cues.
 *
 * @copyright 2026 ISB Bayern
 * @author Tobias Garske
 * @license GPL-3.0-or-later
 */
const notes = {
    hit: [523, 784],
    miss: [220, 147],
    clear: [523, 659, 784, 1047],
    won: [523, 659, 784, 1047, 784, 1047, 1319],
    timeout: [330, 294, 220, 165],
};

let context: AudioContext | undefined;

export function sound(enabled: boolean) {
    if (enabled) {
        context = new AudioContext();
        cue('hit');
    } else {
        void context?.close();
        context = undefined;
    }
}

export function cue(name: keyof typeof notes) {
    const audio = context;
    if (!audio) {
        return;
    }
    const length = name === 'hit' ? 0.065 : 0.12;
    notes[name].forEach((frequency, i) => {
        const start = audio.currentTime + i * length;
        const tone = audio.createOscillator();
        const volume = audio.createGain();
        tone.frequency.value = frequency;
        tone.type = 'triangle';
        volume.gain.setValueAtTime(0, start);
        volume.gain.linearRampToValueAtTime(0.15, start + 0.007);
        volume.gain.exponentialRampToValueAtTime(0.001, start + length);
        tone.connect(volume).connect(audio.destination);
        tone.start(start);
        tone.stop(start + length);
    });
}
