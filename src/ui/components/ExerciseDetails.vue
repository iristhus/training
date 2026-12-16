<script setup lang="ts">
// W-07 (FR-25, A16): the details of an exercise, shared by S3 and S3-T2 (variant 1, B182). For the match:
// the setup and field at the training's number of children and the swap tip at 5 or 7, as on S10 (FR-20).
import { computed } from 'vue';
import type { BundledExercise, BundledMatch, ChildCount } from '../../core/model/types';
import { matchSetup } from '../../core/check/check';
import AppIcon from './AppIcon.vue';
import SketchSvg from './SketchSvg.vue';
import { equipmentLine, field, T, X } from '../texts.nl';

const props = defineProps<{
  id: string;
  exercise?: BundledExercise;
  match?: BundledMatch;
  childCount?: ChildCount;
  /** In S3 the details show "Kinderen:"; in S3-T2 the card already shows the range. */
  players?: boolean;
}>();

const item = computed(() => (props.exercise ?? props.match)!);
const setup = computed(() => (props.match && props.childCount ? matchSetup(props.match, props.childCount) : null));
</script>

<template>
  <div :id="id" class="det full" data-testid="details">
    <p v-if="setup" class="small" data-testid="details-setup">
      <b>{{ T.detailsSetup }}</b> {{ X.matchSetupLine(childCount!, setup.teamA, setup.teamB, field(setup.field)) }}
    </p>
    <SketchSvg :svg="item.sketchSvg" class="alone" />
    <ol class="explanation">
      <li v-for="(line, i) in item.explanation" :key="i">{{ line }}</li>
    </ol>
    <div v-if="setup?.swapTip" class="tip" data-testid="details-tip">
      <b>{{ X.tip }}</b> {{ X.tipText }}
    </div>
    <p class="small">
      <b>{{ X.materials }}</b> {{ equipmentLine(item.equipment) }}
    </p>
    <p v-if="players && exercise" class="small" data-testid="details-players">
      <b>{{ T.detailsPlayers }}</b> {{ T.playersRange(exercise.playersMin, exercise.playersMax) }}
    </p>
    <a class="src" :href="item.sourceUrl" target="_blank" rel="noopener noreferrer"
      >{{ T.sourceKnvb }}<AppIcon name="ext" :size="16"
    /></a>
  </div>
</template>
