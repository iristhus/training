<script setup lang="ts">
// S7c settings during the training (K11: the same settings as S1; B44, B46, B86). Timer keeps running.
import { ref } from 'vue';
import ConfirmDialog from '../components/ConfirmDialog.vue';
import { app, saveSettings } from '../state';
import { countToday, stopTraining } from '../run';
import { timer } from '../runView';
import { T, timerText, X } from '../texts.nl';

const confirming = ref(false);
function set<K extends 'theme' | 'sound' | 'vibration'>(key: K, value: (typeof app.settings)[K]) {
  app.settings[key] = value;
  saveSettings();
}
</script>

<template>
  <div class="ux-screen">
    <header class="uhead">
      <RouterLink class="ubtn" to="/uitvoeren" :aria-label="X.close">✕</RouterLink>
      <h1>{{ X.duringTitle }}</h1>
      <span v-if="timer" class="sec">{{ timerText(timer.remainingMs) }}</span>
    </header>
    <main class="ux-body">
      <div class="tog">
        <span>{{ X.soundAtEnd }}</span>
        <span class="tog-buttons" role="group" :aria-label="X.soundAtEnd">
          <button
            type="button"
            class="ubtn"
            :class="{ go: app.settings.sound }"
            :aria-pressed="app.settings.sound"
            @click="set('sound', true)"
          >
            {{ T.on }}
          </button>
          <button
            type="button"
            class="ubtn"
            :class="{ go: !app.settings.sound }"
            :aria-pressed="!app.settings.sound"
            @click="set('sound', false)"
          >
            {{ T.off }}
          </button>
        </span>
      </div>
      <div class="tog">
        <span>{{ X.vibrationAtEnd }}</span>
        <span class="tog-buttons" role="group" :aria-label="X.vibrationAtEnd">
          <button
            type="button"
            class="ubtn"
            :class="{ go: app.settings.vibration }"
            :aria-pressed="app.settings.vibration"
            @click="set('vibration', true)"
          >
            {{ T.on }}
          </button>
          <button
            type="button"
            class="ubtn"
            :class="{ go: !app.settings.vibration }"
            :aria-pressed="!app.settings.vibration"
            @click="set('vibration', false)"
          >
            {{ T.off }}
          </button>
        </span>
      </div>
      <div class="tog">
        <span>{{ X.theme }}</span>
        <span class="tog-buttons" role="group" :aria-label="X.theme">
          <button
            type="button"
            class="ubtn"
            :class="{ go: app.settings.theme === 'light' }"
            :aria-pressed="app.settings.theme === 'light'"
            @click="set('theme', 'light')"
          >
            {{ T.light }}
          </button>
          <button
            type="button"
            class="ubtn"
            :class="{ go: app.settings.theme === 'dark' }"
            :aria-pressed="app.settings.theme === 'dark'"
            @click="set('theme', 'dark')"
          >
            {{ T.dark }}
          </button>
        </span>
      </div>
      <div class="tog tog-last">
        <span>{{ X.childrenToday(countToday() ?? 0) }}</span>
        <RouterLink class="ubtn" to="/uitvoeren/aantal">{{ X.change }}</RouterLink>
      </div>
      <p class="sec small">{{ X.duringHelp }}</p>
    </main>
    <div class="ux-bottom">
      <button type="button" class="ubtn main ux-full" @click="confirming = true">{{ X.stopTraining }}</button>
    </div>
    <ConfirmDialog
      v-if="confirming"
      :title="X.stopTitle"
      :text="X.stopText"
      :yes="X.stopYes"
      :no="X.stopNo"
      @yes="stopTraining"
      @no="confirming = false"
    />
  </div>
</template>
