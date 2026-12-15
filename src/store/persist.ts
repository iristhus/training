// navigator.storage.persist() once, after the first tap (architectuur §2.2). The app does not rely
// on the outcome; it is only kept for the debug line (step 8).
let asked = false;
export let persistResult: boolean | 'n/a' | null = null;

export function askPersistOnce(storage: { persist?: () => Promise<boolean> } | undefined = navigator.storage): void {
  if (asked) return;
  asked = true;
  if (!storage?.persist) {
    persistResult = 'n/a';
    return;
  }
  storage.persist().then(
    (r) => (persistResult = r),
    () => (persistResult = false),
  );
}
