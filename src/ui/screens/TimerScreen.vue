<script setup lang="ts">
// S7/S8 timer (FR-19; B44, B45, B47, B63, B75; K10, K20, K21). The match looks like any segment.
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { segmentOrder } from '../../core/model/types';
import { app } from '../state';
import { nextSegmentNow, run, togglePause, undoLast } from '../run';
import { durationOf, nameOf, timer } from '../runView';
import { signalState, unlockSound } from '../../device/signal';
import { wakeLockState } from '../../device/wakeLock';
import { debugLine, markTimerVisible } from '../debug';
import { mmss, segmentLabel, T, timerText, X } from '../texts.nl';
import { fitTimer, timerFallback } from '../timerFit';
import AppIcon from '../components/AppIcon.vue';

const router = useRouter();
const timeEl = ref<HTMLElement | null>(null);
onMounted(() => {
  if (!run.active) router.replace('/');
  else markTimerVisible();
  if (timeEl.value) void fitTimer(timeEl.value); // K39: once, at the start of the timer screen
});

const t = timer;
const key = computed(() => t.value?.key ?? null);
const nextKey = computed(() => t.value?.nextKey ?? null);
/** B142: DAARNA opens the cheat sheet of the next segment; only blocks and the match have one. */
const nextTappable = computed(() => {
  const n = nextKey.value;
  return n !== null && (n.startsWith('block') || n === 'match');
});
/** Not tappable: "DAARNA Training klaar" at the closing (B105), "Afsluiting · 5:00" during the match. */
const nextText = computed(() => {
  const n = nextKey.value;
  if (!n) return T.nextIsEnd;
  return X.nextSegment(segmentLabel(n), mmss(durationOf(n)));
});
const isMatch = computed(() => key.value === 'match');
/** n: the number of blocks of this training, incl. the match (K43: "Onderdeel x van n"). */
const segmentCount = computed(() => (run.active ? segmentOrder(run.active.snapshot).length : 0));
const soundBlockedShown = computed(() => app.settings.sound && signalState.soundBlocked);
const parts = computed(() =>
  (run.active ? segmentOrder(run.active.snapshot) : [])
    .map((k, i) => ({
      k,
      grow: durationOf(k),
      cls: t.value && i < t.value.index ? 'p-done' : t.value && i === t.value.index ? 'p-now' : 'p-todo',
    }))
    .filter((p) => p.grow > 0),
);
</script>

<template>
  <div v-if="t && key" class="ux-screen">
    <div class="ux-top">
      <div class="ux-progress-wrap">
        <div class="prog" role="img" :aria-label="X.progressLabel(t.index + 1, segmentCount)">
          <div v-for="p in parts" :key="p.k" :class="p.cls" :style="{ flexGrow: p.grow }"></div>
        </div>
        <p class="sec">{{ X.progress(t.index + 1, segmentCount, timerText(t.totalRemainingMs)) }}</p>
      </div>
      <RouterLink class="ubtn" to="/uitvoeren/instellingen" :aria-label="X.settingsLabel"
        ><AppIcon name="gear" :size="28"
      /></RouterLink>
    </div>

    <div class="ux-now">
      <p class="now-label">{{ X.nowLabel(segmentLabel(key)) }}</p>
      <p class="now-name">{{ nameOf(key) }}</p>
      <p
        ref="timeEl"
        class="now-time"
        :class="{ 'tmr--fallback': timerFallback }"
        aria-live="off"
        data-testid="remaining"
      >
        {{ timerText(t.remainingMs) }}
      </p>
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

    <RouterLink
      v-if="nextTappable && nextKey"
      class="kader ux-next daarna"
      :to="`/uitvoeren/spiekbrief/${nextKey}`"
      :aria-label="X.nextAria(segmentLabel(nextKey), nameOf(nextKey), Math.round(durationOf(nextKey) / 60))"
      data-testid="next"
    >
      <span class="daarna-text">
        <span class="next-label">{{ X.nextHead(segmentLabel(nextKey), mmss(durationOf(nextKey))) }}</span>
        <span class="next-text">{{ nameOf(nextKey) }}</span>
        <span class="next-hint">{{ X.nextTapHint }}</span>
      </span>
      <span class="chev"><AppIcon name="chev" /></span>
    </RouterLink>
    <!-- B150: not tappable during the match and the closing: grey-green stripe, no arrow, no "Tik voor" -->
    <div v-else class="kader ux-next off" data-testid="next">
      <span class="daarna-text">
        <span class="next-label">{{ X.next }}</span>
        <span class="next-text">{{ nextText }}</span>
      </span>
    </div>

    <!-- B128 point 1: line 1 sound and vibration, line 2 the screen; "kan uitgaan" in the warning colour (B63). -->
    <div class="sec ux-status" data-testid="status">
      <span class="status-line-1"
        ><AppIcon name="bell" :size="18" />{{ app.settings.sound ? X.soundOn : X.soundOff }} ·
        <AppIcon name="vib" :size="18" />{{
          !app.settings.vibration ? X.vibrationOff : signalState.vibrationAvailable ? X.vibrationOn : X.noVibration
        }}</span
      >
      <span class="status-line-2" :class="{ 'status-warn': wakeLockState.status !== 'on' }"
        ><AppIcon v-if="wakeLockState.status !== 'on'" name="warn" :size="18" />{{
          wakeLockState.status === 'on' ? X.screenOn : X.screenMayGoOff
        }}</span
      >
    </div>
    <!-- B154: while "Geluid geblokkeerd" is there, "Ongedaan maken" takes its place for the 5 s, so
         nothing below moves (B128 point 6); after that the blocked-sound button comes back. -->
    <template v-if="soundBlockedShown">
      <button v-if="run.undo" type="button" class="ubtn ux-wide" @click="undoLast">{{ X.undo }}</button>
      <button v-else type="button" class="ubtn ux-wide warn-btn" @click="unlockSound">
        <AppIcon name="warn" :size="20" />{{ X.soundBlocked }}
      </button>
    </template>
    <p v-if="debugLine" class="sec tiny">{{ debugLine }}</p>

    <div class="ux-buttons">
      <button v-if="run.undo && !soundBlockedShown" type="button" class="ubtn ux-full" @click="undoLast">
        {{ X.undo }}
      </button>
      <button type="button" class="ubtn main" @click="togglePause">
        <AppIcon :name="t.paused ? 'play' : 'pause'" />{{ t.paused ? X.resume : X.pause }}
      </button>
      <button type="button" class="ubtn main" @click="nextSegmentNow">{{ X.nextButton }}<AppIcon name="next" /></button>
      <RouterLink class="ubtn main geel ux-full" to="/uitvoeren/spiekbrief">
        {{ isMatch ? X.cheatSheetMatch : X.cheatSheet }}
      </RouterLink>
    </div>
  </div>
</template>
