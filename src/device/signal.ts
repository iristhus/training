// Sound and vibration at the end of a segment (B44, B63; architectuur §5.2; spike part 1).
// Only when the page is visible; never replayed (the caller passes only live ends, timer.liveEnd).
import { reactive } from 'vue';

/** Vibration pattern of architectuur §5.2. */
export const VIBRATION_PATTERN = [400, 150, 400];

export const signalState = reactive({
  /** AudioContext missing, or not running after the tap ("Geluid geblokkeerd, tik om te activeren"). */
  soundBlocked: false,
  vibrationAvailable: typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function',
});

let ctx: AudioContext | null = null;

/** In a tap ("▶ Start", "▶ Doorgaan", or the blocked-sound line): create or resume the AudioContext. */
export function unlockSound(): void {
  const Ctx = window.AudioContext;
  if (!Ctx) {
    signalState.soundBlocked = true;
    return;
  }
  ctx ??= new Ctx();
  void ctx.resume().then(
    () => (signalState.soundBlocked = ctx?.state !== 'running'),
    () => (signalState.soundBlocked = true),
  );
}

function beep(): void {
  if (!ctx || ctx.state !== 'running') {
    signalState.soundBlocked = true;
    return;
  }
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = 880;
  gain.gain.value = 0.6;
  osc.connect(gain);
  gain.connect(ctx.destination);
  const t = ctx.currentTime;
  osc.start(t);
  osc.stop(t + 0.6);
  // A second, shorter tone makes the signal easier to tell apart from other sounds.
  const osc2 = ctx.createOscillator();
  osc2.frequency.value = 880;
  osc2.connect(gain);
  osc2.start(t + 0.8);
  osc2.stop(t + 1.2);
}

/** The signal itself (B44): each channel only when switched on; nothing when the page is hidden (B63). */
export function signal(settings: { sound: boolean; vibration: boolean }): void {
  if (document.visibilityState !== 'visible') return;
  if (settings.sound) beep();
  if (settings.vibration && signalState.vibrationAvailable) navigator.vibrate(VIBRATION_PATTERN);
}
