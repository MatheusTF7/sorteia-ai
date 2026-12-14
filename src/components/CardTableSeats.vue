<template>
  <div class="q-mb-lg">
    <div class="text-subtitle1 text-weight-bold">{{ t('teams.table.title') }}</div>
    <p class="text-caption text-grey-6">{{ t('teams.table.hint') }}</p>
    <div class="table-scroll" tabindex="0" :aria-label="t('teams.table.title')">
      <div
        class="table-layout"
        :style="{ width: `${diameter}px`, height: `${diameter}px` }"
        role="list"
        :aria-label="t('teams.table.clockwise')"
      >
        <div class="table-surface" aria-hidden="true">
          <q-icon name="style" size="32px" color="white" />
        </div>
        <div
          v-for="(seat, index) in seats"
          :key="index"
          class="table-seat shadow-1"
          :class="[
            seat.teamIndex === 0 ? 'table-seat--first' : 'table-seat--second',
            { 'table-seat--empty': seat.member === null },
          ]"
          :style="seatPosition(index)"
          role="listitem"
        >
          <div class="text-caption">{{ t('teams.table.seat', { n: index + 1 }) }}</div>
          <div class="text-weight-bold table-seat-name" :title="seat.member ?? undefined">
            {{ seat.member ?? t('teams.table.empty') }}
          </div>
          <div class="text-caption">{{ t('teams.result.team', { n: seat.teamIndex + 1 }) }}</div>
          <div v-if="seat.member !== null && seat.member === starter" class="text-caption">
            <q-icon name="star" color="amber-8" /> {{ t('teams.starterLabel') }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { TableSeat } from 'src/utils/team-table';

const props = defineProps<{ seats: TableSeat[]; starter: string | null }>();
const { t } = useI18n();
const diameter = computed(() => Math.max(260, props.seats.length * 60));

function seatPosition(index: number) {
  const angle = (index / props.seats.length) * Math.PI * 2 - Math.PI / 2;
  return {
    left: `${50 + Math.cos(angle) * 32}%`,
    top: `${50 + Math.sin(angle) * 32}%`,
  };
}
</script>

<style scoped>
.table-scroll {
  overflow-x: auto;
}

.table-layout {
  position: relative;
  margin: 16px auto;
}

.table-surface {
  position: absolute;
  inset: 22%;
  display: grid;
  place-items: center;
  background: #166350;
  border: 6px solid #946338;
  border-radius: 28%;
}

.table-seat {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 88px;
  padding: 6px;
  border: 2px solid;
  border-radius: 12px;
  text-align: center;
}

.table-seat-name {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
}

.table-seat--first {
  background: #e0e7ff;
  border-color: #6366f1;
  color: #312e81;
}

.table-seat--second {
  background: #ffedd5;
  border-color: #f97316;
  color: #7c2d12;
}

.table-seat--empty {
  border-style: dashed;
}
</style>
