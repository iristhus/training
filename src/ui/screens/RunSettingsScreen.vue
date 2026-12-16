<script setup lang="ts">
// S7c settings during the training (K11: the same settings as S1; B44, B46, B86). Timer keeps running.
import { ref } from 'vue';
import ConfirmDialog from '../components/ConfirmDialog.vue';
import { useDialogHistory } from '../dialogHistory';
import AppIcon from '../components/AppIcon.vue';
import { app, saveSettings } from '../state';
import { countToday, stopTraining } from '../run';
import { timer } from '../runView';
import { T, timerText, X } from '../texts.nl';

const confirming = ref(false);
// B176: Android's back button closes "Training stoppen?" as "Nee, ga door".
const dialog = useDialogHistory(
  () => confirming.value,
  () => (confirming.value = false),
);
function keepGoing() {
  confirming.value = false;
  dialog.close();
}
function set<K extends 'theme' | 'sound' | 'vibration'>(key: K, value: (typeof app.settings)[K]) {
  app.settings[key] = value;
  saveSettings();
}
</script>

<template>
  <div class="ux-screen">
    <header class="uhead">
      <RouterLink class="ubtn" to="/uitvoeren" :aria-label="X.close"><AppIcon name="close" :size="26" /></RouterLink>
      <h1>{{ X.duringTitle }}</h1>
      <span v-if="timer" class="head-time">{{ timerText(timer.remainingMs) }}</span>
    </header>
    <main class="ux-body tight">
      <div class="tog">
        <span class="tog-label"><AppIcon name="bell" :size="22" />{{ X.soundAtEnd }}</span>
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
        <span class="tog-label"><AppIcon name="vib" :size="22" />{{ X.vibrationAtEnd }}</span>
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
        <span class="tog-label"><AppIcon name="theme" :size="22" />{{ X.theme }}</span>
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
        <span class="tog-label">{{ X.childrenToday(countToday() ?? 0) }}</span>
        <RouterLink class="ubtn" to="/uitvoeren/aantal">{{ X.change }}<AppIcon name="chev" :size="20" /></RouterLink>
      </div>
      <p class="sec">{{ X.duringHelp }}</p>
    </main>
    <div class="ux-bottom">
      <button type="button" class="ubtn main ux-full" @click="confirming = true">
        <AppIcon name="stop" :size="22" />{{ X.stopTraining }}
      </button>
    </div>
    <!-- K38: "Nee, ga door" is the green button; going on is the safe choice -->
    <ConfirmDialog
      v-if="confirming"
      :title="X.stopTitle"
      :text="X.stopText"
      :yes="X.stopYes"
      :no="X.stopNo"
      green="no"
      execution
      yes-icon="stop"
      @yes="stopTraining"
      @no="keepGoing"
    />
  </div>
</template>
