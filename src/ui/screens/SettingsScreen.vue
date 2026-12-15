<script setup lang="ts">
// S1 settings: room, theme, signal (FR-16, FR-22, B44, B46, B86). Every change is remembered at once.
import { RouterLink } from 'vue-router';
import { app, catalog, firstTap, saveSettings } from '../state';
import { T } from '../texts.nl';
import AppIcon from '../components/AppIcon.vue';

function setRoom(dim: 'length' | 'width', delta: number) {
  firstTap();
  app.settings.room[dim] = Math.max(1, app.settings.room[dim] + delta);
  saveSettings();
}
function set<K extends 'theme' | 'sound' | 'vibration'>(key: K, value: (typeof app.settings)[K]) {
  firstTap();
  app.settings[key] = value;
  saveSettings();
}
</script>

<template>
  <div class="screen-frame">
    <header class="ph-head">
      <RouterLink class="ib" to="/" :aria-label="T.backHome"><AppIcon name="back" :size="26" /></RouterLink>
      <h1>{{ T.settings }}</h1>
    </header>
    <main class="ph-body">
      <h2 class="h2">{{ T.roomTitle }}</h2>
      <p class="hint">{{ T.roomHelp }}</p>
      <div class="set-card">
        <div class="set">
          <span class="set-label">{{ T.length }}</span>
          <span class="stepper" role="group" :aria-label="T.length">
            <button type="button" :aria-label="T.meterShorter" @click="setRoom('length', -1)">
              <AppIcon name="minus" />
            </button>
            <span class="stepper-value" aria-live="polite">{{ T.metres(app.settings.room.length) }}</span>
            <button type="button" :aria-label="T.meterLonger" @click="setRoom('length', 1)">
              <AppIcon name="plus" />
            </button>
          </span>
        </div>
        <div class="set">
          <span class="set-label">{{ T.width }}</span>
          <span class="stepper" role="group" :aria-label="T.width">
            <button type="button" :aria-label="T.meterNarrower" @click="setRoom('width', -1)">
              <AppIcon name="minus" />
            </button>
            <span class="stepper-value" aria-live="polite">{{ T.metres(app.settings.room.width) }}</span>
            <button type="button" :aria-label="T.meterWider" @click="setRoom('width', 1)">
              <AppIcon name="plus" />
            </button>
          </span>
        </div>
      </div>

      <!-- B144: the theme applies to the whole app; the old "Alleen voor de timer …" line is gone (v5 S1). -->
      <h2 class="h2">{{ T.themeTitle }}</h2>
      <div class="set-card">
        <div class="set">
          <span class="set-label"><AppIcon name="theme" :size="20" />{{ T.themeTitle }}</span>
          <span class="seg" role="group" :aria-label="T.themeTitle">
            <button
              type="button"
              class="btn"
              :class="{ prim: app.settings.theme === 'light' }"
              :aria-pressed="app.settings.theme === 'light'"
              @click="set('theme', 'light')"
            >
              {{ T.light }}
            </button>
            <button
              type="button"
              class="btn"
              :class="{ prim: app.settings.theme === 'dark' }"
              :aria-pressed="app.settings.theme === 'dark'"
              @click="set('theme', 'dark')"
            >
              {{ T.dark }}
            </button>
          </span>
        </div>
      </div>

      <h2 class="h2">{{ T.signalTitle }}</h2>
      <div class="set-card">
        <div v-for="k in ['sound', 'vibration'] as const" :key="k" class="set">
          <span class="set-label"
            ><AppIcon :name="k === 'sound' ? 'bell' : 'vib'" :size="20" />{{
              k === 'sound' ? T.sound : T.vibration
            }}</span
          >
          <span class="seg" role="group" :aria-label="k === 'sound' ? T.sound : T.vibration">
            <button
              type="button"
              class="btn"
              :class="{ prim: app.settings[k] }"
              :aria-pressed="app.settings[k]"
              @click="set(k, true)"
            >
              {{ T.on }}
            </button>
            <button
              type="button"
              class="btn"
              :class="{ prim: !app.settings[k] }"
              :aria-pressed="!app.settings[k]"
              @click="set(k, false)"
            >
              {{ T.off }}
            </button>
          </span>
        </div>
      </div>
      <p class="hint">{{ T.signalHelp }}</p>
      <p class="hint">{{ T.localOnly }}</p>
      <p class="hint">{{ T.catalogVersion(catalog.version) }}</p>
    </main>
  </div>
</template>
