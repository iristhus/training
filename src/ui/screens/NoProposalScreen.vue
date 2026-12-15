<script setup lang="ts">
// S3-M: no proposal (FR-23 rule 1, B76, B82; K30). Nothing is replaced.
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { app } from '../state';
import { T } from '../texts.nl';

const router = useRouter();
onMounted(() => {
  if (!app.noProposal) router.replace('/');
});
</script>

<template>
  <div v-if="app.noProposal" class="screen-frame">
    <header class="ph-head">
      <RouterLink class="btn" to="/" :aria-label="T.backHome">←</RouterLink>
      <h1>{{ T.proposal }}</h1>
    </header>
    <main class="ph-body">
      <div class="warn warn-big" role="alert">
        <p class="warn-title">{{ T.noProposalTitle }}</p>
        <template v-if="app.noProposal.reason === 'room'">
          <p>{{ T.noRoom(app.noProposal.room) }}</p>
          <p v-if="app.noProposal.smallestField">{{ T.smallest(app.noProposal.smallestField) }}</p>
        </template>
        <p v-else>{{ T.noCount(app.noProposal.count) }}</p>
      </div>
      <template v-if="app.noProposal.reason === 'room'">
        <RouterLink class="btn prim big full" to="/instellingen">{{ T.changeRoom }}</RouterLink>
        <RouterLink class="btn big full" to="/">{{ T.backHome }}</RouterLink>
      </template>
      <RouterLink v-else class="btn prim big full" to="/">{{ T.otherCount }}</RouterLink>
      <p v-if="app.lastTraining" class="muted">{{ T.nothingReplaced }}</p>
    </main>
  </div>
</template>
