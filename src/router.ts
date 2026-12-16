// Routing in the fragment (#/screen), so GitHub Pages never has to serve unknown paths
// (architectuur §2.1). No secret and no entered value in the URL (B66, AC-43).
import { createRouter, createWebHashHistory } from 'vue-router';
import { installDialogHistory } from './ui/dialogHistory';
import HomeScreen from './ui/screens/HomeScreen.vue';
import SettingsScreen from './ui/screens/SettingsScreen.vue';
import HelpScreen from './ui/screens/HelpScreen.vue';
import ProposalScreen from './ui/screens/ProposalScreen.vue';
import ReplaceScreen from './ui/screens/ReplaceScreen.vue';
import NoProposalScreen from './ui/screens/NoProposalScreen.vue';
import TimerScreen from './ui/screens/TimerScreen.vue';
import CheatSheetScreen from './ui/screens/CheatSheetScreen.vue';
import RunSettingsScreen from './ui/screens/RunSettingsScreen.vue';
import CountScreen from './ui/screens/CountScreen.vue';
import DoneScreen from './ui/screens/DoneScreen.vue';
import ContinueScreen from './ui/screens/ContinueScreen.vue';

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeScreen },
    { path: '/instellingen', name: 'settings', component: SettingsScreen },
    // S13 (W-06, B176, A15): its own route, so Android's back button returns to the start screen by itself.
    { path: '/uitleg', name: 'help', component: HelpScreen },
    { path: '/training', name: 'proposal', component: ProposalScreen },
    { path: '/training/vervang/:block(block[1-5])', name: 'replace', component: ReplaceScreen },
    { path: '/geen-training', name: 'no-proposal', component: NoProposalScreen },
    // Execution mode S6–S12: the theme applies here (B86).
    { path: '/uitvoeren', name: 'run', component: TimerScreen, meta: { execution: true } },
    // B142: /uitvoeren/spiekbrief/<segment> = the cheat sheet of the next segment via DAARNA.
    {
      path: '/uitvoeren/spiekbrief/:segment(block[1-5]|match)?',
      name: 'cheat-sheet',
      component: CheatSheetScreen,
      meta: { execution: true },
    },
    { path: '/uitvoeren/instellingen', name: 'run-settings', component: RunSettingsScreen, meta: { execution: true } },
    { path: '/uitvoeren/aantal', name: 'count-today', component: CountScreen, meta: { execution: true } },
    { path: '/klaar', name: 'done', component: DoneScreen, meta: { execution: true } },
    { path: '/doorgaan', name: 'continue', component: ContinueScreen, meta: { execution: true } },
    // Unknown addresses go to the start screen; so do the old ones of before W-04 (#/voorstel,
    // #/geen-voorstel, #/voorstel/vervang/…), for example from a bookmark (B169).
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  // B176: opening or closing a dialog (only the query `dialoog` changes) keeps the scroll position.
  scrollBehavior: (to, from, saved) => (to.path === from.path ? false : (saved ?? { top: 0 })),
});
installDialogHistory(router);
