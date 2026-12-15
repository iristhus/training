import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';
import { initRun } from './ui/run';

export async function mount(): Promise<void> {
  // A running training goes first: S12 (B57); one that is over is closed silently (B100).
  const first = initRun(router);
  if (first) await router.replace(first);
  createApp(App).use(router).mount('#app');
}
