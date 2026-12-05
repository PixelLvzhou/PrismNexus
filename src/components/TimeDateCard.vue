<template>
  <div class="time-date-card">
    <div class="card-title">当前日期和时间</div>
    <div class="card-time">
      <span class="time-digit">{{ hours[0] }}</span>
      <span class="time-digit">{{ hours[1] }}</span>
      <span class="time-separator">:</span>
      <span class="time-digit">{{ minutes[0] }}</span>
      <span class="time-digit">{{ minutes[1] }}</span>
      <span class="time-separator">:</span>
      <span class="time-digit">{{ seconds[0] }}</span>
      <span class="time-digit">{{ seconds[1] }}</span>
    </div>
    <div class="card-date">
      <span class="date-corner date-corner-tr"></span>
      <span class="date-corner date-corner-bl"></span>
      {{ currentDate }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';

const hours = ref(['0', '0']);
const minutes = ref(['0', '0']);
const seconds = ref(['0', '0']);
const currentDate = ref('');
let timer: number | null = null;

const weekDays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

const updateTime = () => {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  
  hours.value = [h[0], h[1]];
  minutes.value = [m[0], m[1]];
  seconds.value = [s[0], s[1]];

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const weekDay = weekDays[now.getDay()];
  currentDate.value = `${year}-${month}-${day} ${weekDay}`;
};

onMounted(() => {
  updateTime();
  timer = window.setInterval(updateTime, 1000);
});

onUnmounted(() => {
  if (timer) {
    clearInterval(timer);
  }
});
</script>

<style scoped>
.time-date-card {
  width: 100%;
  background-color: var(--theme-surface);
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: 10px;
  margin-bottom: 10px;
  position: relative;
  box-shadow: var(--theme-shadow);
}

.time-date-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 12px;
  height: 12px;
  border-top: 1px solid var(--theme-primary);
  border-left: 1px solid var(--theme-primary);
}

.time-date-card::after {
  content: '';
  position: absolute;
  bottom: 0;
  right: 0;
  width: 12px;
  height: 12px;
  border-bottom: 1px solid var(--theme-primary);
  border-right: 1px solid var(--theme-primary);
}

.card-title {
  font-size: 14px;
  color: var(--theme-text);
  align-self: flex-start;
}

.card-time {
  font-family: 'Orbitron', monospace;
  font-size: 36px;
  font-weight: 700;
  color: var(--theme-primary);
  margin-bottom: 8px;
  display: flex;
  align-items: center;
}

.time-digit {
  display: inline-block;
  width: 0.8em;
  text-align: center;
}

.time-separator {
  margin: 0 2px;
}

.card-date {
  font-size: 16px;
  color: var(--theme-text-muted);
  position: relative;
  padding: 2px 4px;
  line-height: 1;
}

.card-date::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 4px;
  height: 4px;
  border-top: 1px solid var(--theme-secondary);
  border-left: 1px solid var(--theme-secondary);
  box-sizing: border-box;
}

.card-date::after {
  content: '';
  position: absolute;
  bottom: 0;
  right: 0;
  width: 4px;
  height: 4px;
  border-bottom: 1px solid var(--theme-secondary);
  border-right: 1px solid var(--theme-secondary);
  box-sizing: border-box;
}

.date-corner {
  position: absolute;
  width: 4px;
  height: 4px;
  box-sizing: border-box;
}

.date-corner-tr {
  top: 0;
  right: 0;
  border-top: 1px solid var(--theme-secondary);
  border-right: 1px solid var(--theme-secondary);
}

.date-corner-bl {
  bottom: 0;
  left: 0;
  border-bottom: 1px solid var(--theme-secondary);
  border-left: 1px solid var(--theme-secondary);
}
</style>