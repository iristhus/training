// Screen stays on during execution mode (NFR-08, architectuur §5.1; spike part 1).
// Requested in the tap on "▶ Start"/"▶ Doorgaan", requested again on visibilitychange → visible,
// released when leaving execution mode. Chrome releases it itself when the tab is hidden.
import { reactive } from 'vue';

export const wakeLockState = reactive({
  /** 'on' = scherm blijft aan; 'off' = kan uitgaan; 'unsupported' = API ontbreekt. */
  status: 'off' as 'on' | 'off' | 'unsupported',
});

let sentinel: WakeLockSentinel | null = null;
let wanted = false;

async function request(): Promise<void> {
  if (!('wakeLock' in navigator)) {
    wakeLockState.status = 'unsupported';
    return;
  }
  try {
    sentinel = await navigator.wakeLock.request('screen');
    wakeLockState.status = 'on';
    sentinel.addEventListener('release', () => {
      wakeLockState.status = 'off';
    });
  } catch {
    wakeLockState.status = 'off'; // e.g. denied by battery saver or a low battery (§5.1)
  }
}

function onVisibility(): void {
  if (wanted && document.visibilityState === 'visible' && (sentinel === null || sentinel.released)) void request();
}

/** Call from the tap on "▶ Start" or "▶ Doorgaan". Keeps it during the whole execution mode, also while paused. */
export function holdScreenOn(): void {
  if (!wanted) document.addEventListener('visibilitychange', onVisibility);
  wanted = true;
  if (sentinel === null || sentinel.released) void request();
}

export function releaseScreen(): void {
  wanted = false;
  document.removeEventListener('visibilitychange', onVisibility);
  void sentinel?.release().catch(() => undefined);
  sentinel = null;
  wakeLockState.status = 'off';
}
