<script setup lang="ts">
// W-07 (FR-25, K45, B184): the round button that opens the details of an exercise in S3 and S3-T2.
// The name changes with the state ("tonen"/"verbergen"); the open state fills the circle (stijl §11).
import { nextTick, ref } from 'vue';
import AppIcon from './AppIcon.vue';
import { T } from '../texts.nl';

defineProps<{ name: string; expanded: boolean; controls: string }>();
const emit = defineEmits<{ toggle: [] }>();
const el = ref<HTMLButtonElement | null>(null);

/** AC-70, ontwerp S3: the tapped button stays where it is, also when an open card above it closes. */
async function onClick() {
  const before = el.value?.getBoundingClientRect().top;
  emit('toggle');
  await nextTick();
  const after = el.value?.getBoundingClientRect().top;
  if (before !== undefined && after !== undefined && Math.abs(after - before) >= 1) window.scrollBy(0, after - before);
}
</script>

<template>
  <button
    ref="el"
    type="button"
    class="tgT"
    :aria-expanded="expanded"
    :aria-controls="controls"
    :aria-label="expanded ? T.detailsHide(name) : T.detailsShow(name)"
    @click="onClick"
  >
    <AppIcon name="expand" :size="28" />
  </button>
</template>
