// B176 (ontwerp A15): Android's back button closes an open dialog, as "Nee", instead of leaving the screen
// or the app. A dialog gets its own place in the history: the query `?dialoog=1` on the same route (vue-router,
// hash history). Back removes it again → the dialog closes and nothing happens. No entered value goes into the
// address (AC-43). Applies to all four dialogs (K38): S2c, "Nieuwe training", "Training stoppen?" and
// "Er loopt nog een training".
import { onMounted, reactive, watch, type WatchSource } from 'vue';
import { useRoute, useRouter, type Router } from 'vue-router';

export const DIALOG_KEY = 'dialoog';

/** How many dialogs are open now (one at a time in practice). */
const open = reactive({ count: 0 });

/**
 * A place in the history that no dialog belongs to any more, e.g. after "Ja" went to another screen and the
 * trainer came back: drop the query, so no empty dialog state stays behind.
 */
export function installDialogHistory(router: Router): void {
  router.afterEach((to) => {
    if (to.query[DIALOG_KEY] !== undefined && open.count === 0) {
      const query = { ...to.query };
      delete query[DIALOG_KEY];
      void router.replace({ path: to.path, query });
    }
  });
}

/**
 * For one dialog. `isOpen`: whether it shows. `onBack`: what the back button does (close as "Nee", without
 * navigating). Returns `close()`: for a button that closes the dialog and stays on the same screen; it removes
 * the place in the history again. A button that goes to another screen needs nothing extra.
 */
export function useDialogHistory(isOpen: WatchSource<boolean>, onBack: () => void): { close: () => void } {
  const route = useRoute();
  const router = useRouter();
  const has = () => route.query[DIALOG_KEY] !== undefined;
  let counted = false;
  const setCounted = (v: boolean) => {
    if (v === counted) return;
    counted = v;
    open.count += v ? 1 : -1;
  };

  watch(
    isOpen,
    (now) => {
      setCounted(now);
      if (now && !has()) void router.push({ path: route.path, query: { ...route.query, [DIALOG_KEY]: '1' } });
    },
    { flush: 'sync' },
  );
  // The back button took the place away while the dialog is open: close it, as "Nee".
  watch(
    () => route.query[DIALOG_KEY],
    (q, before) => {
      if (q === undefined && before !== undefined && counted) {
        setCounted(false);
        onBack();
      }
    },
  );
  onMounted(() => {
    // the component is (re)created while the address already has the query: the dialog is not open
    if (has() && !counted) void router.replace({ path: route.path, query: withoutKey(route.query) });
  });

  return {
    close() {
      setCounted(false);
      if (has()) router.back();
    },
  };
}

function withoutKey(q: Record<string, unknown>) {
  const out = { ...q } as Record<string, never>;
  delete out[DIALOG_KEY];
  return out;
}
