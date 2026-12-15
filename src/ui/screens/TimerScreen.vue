<script setup lang="ts">
// S7/S8 timer (FR-19; B44, B45, B47, B63, B75; K10, K20, K21). The match looks like any segment.
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { SEGMENT_ORDER } from '../../core/model/types';
import { app } from '../state';
import { nextSegmentNow, run, togglePause, undoLast } from '../run';
import { durationOf, exerciseOf, nameOf, timer } from '../runView';
import { signalState, unlockSound } from '../../device/signal';
import { wakeLockState } from '../../device/wakeLock';
import { debugLine, markTimerVisible } from '../debug';
import { mmss, SEGMENT_LABEL, T, timerText, X } from '../texts.nl';

const router = useRouter();
onMounted(() => {
  if (!run.active) router.replace('/');
  else markTimerVisible();
});

const t = timer;
const key = computed(() => t.value?.key ?? null);
const nextKey = computed(() => t.value?.nextKey ?? null);
const nextText = computed(() => {
  const n = nextKey.value;
  if (!n) return T.nextIsEnd; // B105: "DAARNA Training klaar"
  const e = exerciseOf(n);
  if (e) return X.nextBlock(SEGMENT_LABEL[n], e.name, mmss(durationOf(n)));
  // B128 point 4: before the match DAARNA shows the same as the big name in S8 ("Partij · 3 tegen 2 · 15:00").
  if (n === 'match') return X.nextBlock(SEGMENT_LABEL.match, nameOf('match'), mmss(durationOf(n)));
  return X.nextSegment(SEGMENT_LABEL[n], mmss(durationOf(n)));
});
const isMatch = computed(() => key.value === 'match');
const parts = computed(() =>
  SEGMENT_ORDER.map((k, i) => ({
    k,
    grow: durationOf(k),
    cls: t.value && i < t.value.index ? 'p-done' : t.value && i === t.value.index ? 'p-now' : 'p-todo',
  })).filter((p) => p.grow > 0),
);
</script>

<template>
  <div v-if="t && key" class="ux-screen">
    <div class="ux-top">
      <div class="ux-progress-wrap">
        <div class="prog" role="img" :aria-label="X.progressLabel(t.index + 1)">
          <div v-for="p in parts" :key="p.k" :class="p.cls" :style="{ flexGrow: p.grow }"></div>
        </div>
        <p class="sec small">{{ X.progress(t.index + 1, timerText(t.totalRemainingMs)) }}</p>
      </div>
      <RouterLink class="ubtn" to="/uitvoeren/instellingen" :aria-label="X.settingsLabel">⚙</RouterLink>
    </div>

    <div class="ux-now">
      <p class="now-label">{{ X.nowLabel(SEGMENT_LABEL[key]) }}</p>
      <p class="now-name">{{ nameOf(key) }}</p>
      <p class="now-time" aria-live="off" data-testid="remaining">{{ timerText(t.remainingMs) }}</p>
      <p class="sec now-sub">
        {{
          t.paused
            ? X.pausedOf(mmss(durationOf(key)))
            : nextKey
              ? X.ofAuto(mmss(durationOf(key)))
              : X.ofDone(mmss(durationOf(key)))
        }}
      </p>
    </div>

    <div class="kader ux-next">
      <p class="next-label">{{ X.next }}</p>
      <p class="next-text" data-testid="next">{{ nextText }}</p>
    </div>

    <!-- B128 point 1: line 1 sound and vibration, line 2 the screen; "kan uitgaan" in the warning colour (B63). -->
    <div class="sec small ux-status" data-testid="status">
      <span class="status-line-1"
        >{{ app.settings.sound ? X.soundOn : X.soundOff }} ·
        {{
          !app.settings.vibration ? X.vibrationOff : signalState.vibrationAvailable ? X.vibrationOn : X.noVibration
        }}</span
      >
      <span class="status-line-2" :class="{ 'status-warn': wakeLockState.status !== 'on' }">{{
        wakeLockState.status === 'on' ? X.screenOn : X.screenMayGoOff
      }}</span>
    </div>
    <button
      v-if="app.settings.sound && signalState.soundBlocked"
      type="button"
      class="ubtn ux-wide warn-btn"
      @click="unlockSound"
    >
      {{ X.soundBlocked }}
    </button>
    <p v-if="debugLine" class="sec tiny">{{ debugLine }}</p>

    <div class="ux-buttons">
      <button v-if="run.undo" type="button" class="ubtn ux-full" @click="undoLast">{{ X.undo }}</button>
      <button type="button" class="ubtn main" @click="togglePause">{{ t.paused ? X.resume : X.pause }}</button>
      <button type="button" class="ubtn main" @click="nextSegmentNow">{{ X.nextButton }}</button>
      <RouterLink class="ubtn main geel ux-full" to="/uitvoeren/spiekbrief">
        {{ isMatch ? X.cheatSheetMatch : X.cheatSheet }}
      </RouterLink>
    </div>
  </div>
</template>
