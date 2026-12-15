<script setup lang="ts">
// S3-M: no proposal (FR-23 rule 1, B76, B82; K30). Nothing is replaced.
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { app } from '../state';
import { T } from '../texts.nl';
import AppIcon from '../components/AppIcon.vue';

const router = useRouter();
onMounted(() => {
  if (!app.noProposal) router.replace('/');
});
</script>

<template>
  <div v-if="app.noProposal" class="screen-frame">
    <header class="ph-head">
      <RouterLink class="ib" to="/" :aria-label="T.backHome"><AppIcon name="back" :size="26" /></RouterLink>
      <h1>{{ T.proposal }}</h1>
    </header>
    <main class="ph-body">
      <div class="warn warn-big" role="alert">
        <p class="warn-title"><AppIcon name="warn" :size="24" />{{ T.noProposalTitle }}</p>
        <template v-if="app.noProposal.reason === 'room'">
          <p>{{ T.noRoom(app.noProposal.room) }}</p>
          <p v-if="app.noProposal.smallestField">{{ T.smallest(app.noProposal.smallestField) }}</p>
        </template>
        <p v-else>{{ T.noCount(app.noProposal.count) }}</p>
      </div>
      <template v-if="app.noProposal.reason === 'room'">
        <RouterLink class="btn prim big" to="/instellingen">{{ T.changeRoom }}</RouterLink>
        <RouterLink class="btn big" to="/">{{ T.backHome }}</RouterLink>
      </template>
      <RouterLink v-else class="btn prim big" to="/">{{ T.otherCount }}</RouterLink>
      <p v-if="app.lastTraining" class="hint">{{ T.nothingReplaced }}</p>
    </main>
  </div>
</template>
