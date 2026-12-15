<script setup lang="ts">
// Cheat sheet of the current segment, in one glance (FR-20, B43, B53; S9, S10, S11a).
// Uses the snapshot of the run (R10). Drink break and closing: name and duration only (B53).
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { check, findingsFor, matchSetup } from '../../core/check/check';
import { CHILD_COUNTS, type BundledExercise, type SegmentKey } from '../../core/model/types';
import SketchSvg from '../components/SketchSvg.vue';
import SketchLegend from '../components/SketchLegend.vue';
import { app } from '../state';
import { run } from '../run';
import { durationOf, exerciseOf, matchOf, nameOf, nextPlayable, setupToday, timer } from '../runView';
import { equipmentLine, field, findingAtSegment, mmss, SEGMENT_LABEL, T, timerText, X } from '../texts.nl';

const router = useRouter();
onMounted(() => {
  if (!run.active) router.replace('/');
});

const key = computed<SegmentKey | null>(() => timer.value?.key ?? null);
const isBlock = computed(() => key.value === 'block1' || key.value === 'block2' || key.value === 'block3');
const isChangeover = computed(() => key.value?.startsWith('changeover') ?? false);
const target = computed(() => (isChangeover.value && key.value ? nextPlayable(key.value) : null));
const exercise = computed<BundledExercise | null>(() => (key.value && isBlock.value ? exerciseOf(key.value) : null));
const prepared = computed(() => (target.value && target.value !== 'match' ? exerciseOf(target.value) : null));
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
</script>

<template>
  <div v-if="key && timer" class="ux-screen sheet">
    <header class="uhead">
      <RouterLink class="ubtn" to="/uitvoeren" :aria-label="X.backToTimerLabel">{{ X.backToTimer }}</RouterLink>
      <h1>
        {{ key === 'match' ? X.matchSheetHeader : X.sheetHeader(SEGMENT_LABEL[key], minutesOf(durationOf(key))) }}
      </h1>
      <span class="sec small" data-testid="sheet-time">⏱ {{ timerText(timer.remainingMs) }}</span>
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
        <p class="small">
          <b>{{ X.materials }}</b> {{ equipmentLine(exercise.equipment) }}
        </p>
        <div
          v-if="exercise.sourceDurationSeconds !== null && exercise.sourceDurationSeconds > durationOf(key)"
          class="kader"
        >
          <b>{{ X.durationShorter(minutesOf(durationOf(key))) }}</b>
          {{ X.sourceLonger(minutesOf(exercise.sourceDurationSeconds)) }}
        </div>
        <p v-else class="small">
          <b>{{ X.duration }}</b>
          {{
            X.durationLine(
              minutesOf(durationOf(key)),
              exercise.sourceDurationSeconds === null ? null : minutesOf(exercise.sourceDurationSeconds),
              exercise.playersMin,
              exercise.playersMax,
            )
          }}
        </p>
        <p v-for="(w, i) in blockWarnings" :key="i" class="uwarn">{{ findingAtSegment(w) }}</p>
        <a class="ulink" :href="exercise.sourceUrl" target="_blank" rel="noopener noreferrer">{{ X.source }}</a>
      </template>
    </main>

    <!-- S10: match -->
    <main v-else-if="key === 'match' && match && setup" class="sheet-body" data-sheet="match">
      <p class="sheet-name">{{ match.name }}</p>
      <p class="sheet-sub">
        {{ X.matchSetupLine(run.active!.countToday, setup.teamA, setup.teamB, field(setup.field)) }}
      </p>
      <p v-for="(w, i) in blockWarnings" :key="i" class="uwarn">{{ findingAtSegment(w) }}</p>
      <div v-if="setup.swapTip" class="kader small" data-testid="swap-tip">
        <b>{{ X.tip }}</b> {{ X.tipText }}
      </div>
      <SketchSvg :svg="match.sketchSvg" class="sketch-match" />
      <SketchLegend :svg="match.sketchSvg" />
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
            <td>{{ n }}{{ n === run.active!.countToday ? ' ◀' : '' }}</td>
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
      <a class="ulink" :href="match.sourceUrl" target="_blank" rel="noopener noreferrer">{{ X.source }}</a>
    </main>

    <!-- S11a: changeover = set up the next block (B53) -->
    <main v-else-if="isChangeover && target" class="sheet-body" data-sheet="changeover">
      <p class="sheet-name">
        {{ target === 'match' ? X.prepareForMatch : X.prepareFor(SEGMENT_LABEL[target]) }}<br />{{
          target === 'match' ? match?.name : nameOf(target)
        }}
      </p>
      <!-- B128 point 12: before the match also today's setup and field -->
      <p v-if="target === 'match' && setup" class="sheet-sub">
        {{ X.matchSetupLine(run.active!.countToday, setup.teamA, setup.teamB, field(setup.field)) }}
      </p>
      <template v-if="target === 'match' ? match : prepared">
        <SketchSvg :svg="(target === 'match' ? match : prepared)!.sketchSvg" />
        <p>
          <b>{{ X.materials }}</b> {{ equipmentLine((target === 'match' ? match : prepared)!.equipment) }}
        </p>
        <a
          class="ulink"
          :href="(target === 'match' ? match : prepared)!.sourceUrl"
          target="_blank"
          rel="noopener noreferrer"
          >{{ X.source }}</a
        >
      </template>
    </main>

    <!-- Drink break and closing: name and duration only (B53) -->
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
