<script setup lang="ts">
// Cheat sheet in one glance (FR-20, B43; S9, S10). Of the current segment, or via DAARNA of the next
// one (B142, header "Daarna · …"). Uses the snapshot of the run (R10). Closing: name and duration (B53).
// The changeover sheet (S11a) and the drink break fell away with W-02 (B139, B140).
import { computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { check, findingsFor, matchSetup } from '../../core/check/check';
import { CHILD_COUNTS, SEGMENT_ORDER, type BundledExercise, type SegmentKey } from '../../core/model/types';
import SketchSvg from '../components/SketchSvg.vue';
import SketchLegend from '../components/SketchLegend.vue';
import AppIcon from '../components/AppIcon.vue';
import { app } from '../state';
import { run } from '../run';
import { durationOf, exerciseOf, matchOf, nameOf, setupToday, timer } from '../runView';
import { equipmentLine, field, findingAtSegment, mmss, SEGMENT_LABEL, T, timerText, X } from '../texts.nl';

const router = useRouter();
const route = useRoute();
onMounted(() => {
  if (!run.active) router.replace('/');
});

const current = computed<SegmentKey | null>(() => timer.value?.key ?? null);
/**
 * B142: /uitvoeren/spiekbrief/<segment> shows that segment while it is still to come; once the
 * timer has passed it, the current segment is shown again.
 */
const key = computed<SegmentKey | null>(() => {
  const asked = route.params.segment as string | undefined;
  const c = current.value;
  if (!asked || !c || !(SEGMENT_ORDER as readonly string[]).includes(asked)) return c;
  return SEGMENT_ORDER.indexOf(asked as SegmentKey) >= SEGMENT_ORDER.indexOf(c) ? (asked as SegmentKey) : c;
});
const isNext = computed(() => key.value !== null && key.value !== current.value);
const isBlock = computed(() => key.value !== null && key.value.startsWith('block'));
const exercise = computed<BundledExercise | null>(() => (key.value && isBlock.value ? exerciseOf(key.value) : null));
const match = computed(() => matchOf());
const setup = computed(() => setupToday());

/** W4, W5, W7 on the cheat sheet (S9; S10 for the match, S4 note), at today's number (B83). */
const blockWarnings = computed(() => {
  const a = run.active;
  const m = match.value;
  if (!a || !m || !key.value) return [];
  const exercises = a.exercises.filter((e) => e.kind === 'exercise') as BundledExercise[];
  const f = check(a.snapshot, app.settings.room, a.countToday, { exercises, match: m });
  return findingsFor(f, key.value).filter((x) => x.level === 'warning');
});
const minutesOf = (sec: number) => Math.round(sec / 60);
/** K34: the two-line header, "Nu"/"Daarna" over the segment. */
const headTitle = computed(() =>
  key.value === null
    ? ''
    : key.value === 'match'
      ? X.matchSheetHeader
      : X.sheetHeader(SEGMENT_LABEL[key.value], minutesOf(durationOf(key.value))),
);
</script>

<template>
  <div v-if="key && timer" class="ux-screen sheet">
    <header class="uhead">
      <!-- K34: the remaining time of the running timer sits in the back button -->
      <RouterLink class="ubtn back-timer" to="/uitvoeren" :aria-label="X.backToTimerLabel(timer.remainingMs)">
        <span class="back-timer-label"><AppIcon name="back" :size="14" />{{ X.backToTimer }}</span>
        <span class="back-timer-time" data-testid="sheet-time">{{ timerText(timer.remainingMs) }}</span>
      </RouterLink>
      <h1>
        <span class="head-eyebrow">{{ isNext ? X.next : X.now }}</span>
        <span class="head-title" data-testid="sheet-head">{{ headTitle }}</span>
      </h1>
    </header>

    <!-- S9: exercise -->
    <main v-if="isBlock" class="sheet-body" data-sheet="exercise">
      <p class="sheet-name">{{ nameOf(key) }}</p>
      <template v-if="exercise">
        <SketchSvg :svg="exercise.sketchSvg" />
        <SketchLegend :svg="exercise.sketchSvg" />
        <ol class="explanation">
          <li v-for="(line, i) in exercise.explanation" :key="i">{{ line }}</li>
        </ol>
        <p class="meta2">
          <b>{{ X.materials }}</b> {{ equipmentLine(exercise.equipment) }}
        </p>
        <!-- W-03 (B145): planned duration only; the source duration is no longer shown. -->
        <p class="meta2">
          <b>{{ X.duration }}</b>
          {{ X.durationLine(minutesOf(durationOf(key)), exercise.playersMin, exercise.playersMax) }}
        </p>
        <p v-for="(w, i) in blockWarnings" :key="i" class="uwarn">
          <AppIcon name="warn" :size="18" /><span>{{ findingAtSegment(w) }}</span>
        </p>
        <a class="ulink" :href="exercise.sourceUrl" target="_blank" rel="noopener noreferrer"
          >{{ X.source }}<AppIcon name="ext" :size="18"
        /></a>
      </template>
    </main>

    <!-- S10: match -->
    <main v-else-if="key === 'match' && match && setup" class="sheet-body" data-sheet="match">
      <p class="sheet-name">{{ match.name }}</p>
      <p class="sheet-sub">
        {{ X.matchSetupLine(run.active!.countToday, setup.teamA, setup.teamB, field(setup.field)) }}
      </p>
      <p v-for="(w, i) in blockWarnings" :key="i" class="uwarn">
        <AppIcon name="warn" :size="18" /><span>{{ findingAtSegment(w) }}</span>
      </p>
      <div v-if="setup.swapTip" class="tip" data-testid="swap-tip">
        <b>{{ X.tip }}</b> {{ X.tipText }}
      </div>
      <SketchSvg :svg="match.sketchSvg" class="sketch-match" />
      <SketchLegend :svg="match.sketchSvg" class="legend-match" />
      <ol class="explanation small">
        <li v-for="(line, i) in match.explanation" :key="i">{{ line }}</li>
      </ol>
      <table class="ut tight">
        <thead>
          <tr>
            <th>{{ X.tableChildren }}</th>
            <th>{{ X.tableTeams }}</th>
            <th>{{ X.tableField }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="n in CHILD_COUNTS" :key="n" :class="{ today: n === run.active!.countToday }">
            <td>{{ n }}<AppIcon v-if="n === run.active!.countToday" name="here" :size="12" /></td>
            <td>
              {{
                X.tableTeamsCell(matchSetup(match, n).teamA, matchSetup(match, n).teamB, matchSetup(match, n).swapTip)
              }}
            </td>
            <td>{{ matchSetup(match, n).field.length }} x {{ matchSetup(match, n).field.width }}</td>
          </tr>
        </tbody>
      </table>
      <p class="tiny-ux">
        <b>{{ X.shortGamesLabel }}</b> {{ X.shortGamesText }}
      </p>
      <p class="tiny-ux">
        <b>{{ X.materials }}</b> {{ equipmentLine(match.equipment) }}
      </p>
      <a class="ulink" :href="match.sourceUrl" target="_blank" rel="noopener noreferrer"
        >{{ X.source }}<AppIcon name="ext" :size="18"
      /></a>
    </main>

    <!-- Closing: name and duration only (B53) -->
    <main v-else class="sheet-body" data-sheet="simple">
      <p class="sheet-name">{{ SEGMENT_LABEL[key] }} · {{ mmss(durationOf(key)) }}</p>
      <p v-if="timer.nextKey">
        <b>{{ X.thenLabel }}</b> {{ SEGMENT_LABEL[timer.nextKey] }} · {{ mmss(durationOf(timer.nextKey)) }}
      </p>
      <!-- B128 point 13: at the closing, as DAARNA in the timer (B105) -->
      <p v-else>
        <b>{{ X.thenLabel }}</b> {{ T.nextIsEnd }}
      </p>
    </main>
  </div>
</template>
