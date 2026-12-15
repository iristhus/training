<script setup lang="ts">
// S1 settings: room, theme, signal (FR-16, FR-22, B44, B46, B86). Every change is remembered at once.
import { RouterLink } from 'vue-router';
import { app, catalog, firstTap, saveSettings } from '../state';
import { T } from '../texts.nl';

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
      <RouterLink class="btn" to="/" :aria-label="T.backHome">←</RouterLink>
      <h1>{{ T.settings }}</h1>
    </header>
    <main class="ph-body">
      <h2 class="sec-title">{{ T.roomTitle }}</h2>
      <p class="muted small">{{ T.roomHelp }}</p>
      <table class="t tight">
        <tbody>
          <tr>
            <td>{{ T.length }}</td>
            <td class="right">
              <span class="stepper" role="group" :aria-label="T.length">
                <button type="button" :aria-label="T.meterShorter" @click="setRoom('length', -1)">−</button>
                <span class="stepper-value" aria-live="polite">{{ T.metres(app.settings.room.length) }}</span>
                <button type="button" :aria-label="T.meterLonger" @click="setRoom('length', 1)">+</button>
              </span>
            </td>
          </tr>
          <tr>
            <td>{{ T.width }}</td>
            <td class="right">
              <span class="stepper" role="group" :aria-label="T.width">
                <button type="button" :aria-label="T.meterNarrower" @click="setRoom('width', -1)">−</button>
                <span class="stepper-value" aria-live="polite">{{ T.metres(app.settings.room.width) }}</span>
                <button type="button" :aria-label="T.meterWider" @click="setRoom('width', 1)">+</button>
              </span>
            </td>
          </tr>
        </tbody>
      </table>

      <h2 class="sec-title">{{ T.themeTitle }}</h2>
      <p class="muted small">{{ T.themeHelp }}</p>
      <div class="seg" role="group" :aria-label="T.themeTitle">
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
      </div>

      <h2 class="sec-title">{{ T.signalTitle }}</h2>
      <table class="t tight">
        <tbody>
          <tr v-for="k in ['sound', 'vibration'] as const" :key="k">
            <td>{{ k === 'sound' ? T.sound : T.vibration }}</td>
            <td class="right">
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
            </td>
          </tr>
        </tbody>
      </table>
      <p class="small">{{ T.signalHelp }}</p>
      <p class="muted small">{{ T.localOnly }}</p>
      <p class="muted small">{{ T.catalogVersion(catalog.version) }}</p>
    </main>
  </div>
</template>
