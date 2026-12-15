<template>
  <div class="starfield" :style="backgroundStyle">
    <canvas ref="canvasRef" class="starfield-canvas"></canvas>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useTheme } from '@/composables/useTheme';

const { themeColors } = useTheme();

const canvasRef = ref<HTMLCanvasElement | null>(null);

// 星点一次性绘制到画布，之后只做 GPU 合成的位移动画，避免逐帧重绘
let resizeFrame = 0;

const toRgba = (hex: string, alpha: number) => {
  const value = hex.replace('#', '');
  const full =
    value.length === 3
      ? value
          .split('')
          .map((char) => char + char)
          .join('')
      : value;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const backgroundStyle = computed(() => {
  const primary = themeColors.value.primary;
  return {
    // 底部光晕 + 全局主题色薄雾，深浅色主题共用一套结构、配色随主题区分
    background: [
      `radial-gradient(ellipse at bottom, ${toRgba(primary, 0.3)} 0%, ${toRgba(primary, 0)} 75%)`,
      `linear-gradient(180deg, ${toRgba(primary, 0.08)} 0%, ${toRgba(primary, 0.15)} 100%)`,
      themeColors.value.background,
    ].join(', '),
  };
});

const paint = () => {
  const canvas = canvasRef.value;
  const width = window.innerWidth;
  const height = window.innerHeight;
  if (!canvas || !width || !height) return;

  // 星点很小，按 1 倍像素绘制即可，画布高度取 2 屏用于无缝循环
  canvas.width = width;
  canvas.height = height * 2;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height * 2}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height * 2);

  const primary = themeColors.value.primary;
  const bright = themeColors.value.primaryBright;
  const colors = [
    toRgba(bright, 1),
    toRgba(bright, 0.85),
    toRgba(primary, 1),
    toRgba(primary, 0.85),
  ];

  const area = width * height;
  const layers = [
    { count: Math.min(Math.round(area / 5000), 900), size: 1.8, glow: 0 },
    { count: Math.min(Math.round(area / 14000), 340), size: 2.8, glow: 6 },
    { count: Math.min(Math.round(area / 40000), 120), size: 4, glow: 12 },
  ];

  layers.forEach((layer) => {
    // 较大的星点加荧光晕，让亮点在浅色背景上更醒目
    ctx.shadowBlur = layer.glow;
    ctx.shadowColor = toRgba(bright, 0.95);
    for (let index = 0; index < layer.count; index++) {
      const x = Math.random() * width;
      const y = Math.random() * height;
      ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
      // 上下各画一次，配合 -50% 位移实现无缝滚动
      ctx.fillRect(x, y, layer.size, layer.size);
      ctx.fillRect(x, y + height, layer.size, layer.size);
    }
  });
  ctx.shadowBlur = 0;
};

const handleResize = () => {
  if (resizeFrame) return;
  resizeFrame = window.requestAnimationFrame(() => {
    resizeFrame = 0;
    paint();
  });
};

// 切换主题时重绘，星点与底色跟随主题变化
watch(
  () => themeColors.value.scheme,
  () => paint()
);

onMounted(() => {
  paint();
  window.addEventListener('resize', handleResize, { passive: true });
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
  if (resizeFrame) {
    window.cancelAnimationFrame(resizeFrame);
  }
});
</script>

<style scoped>
.starfield {
  position: fixed;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.starfield-canvas {
  display: block;
  animation: starfield-drift 90s linear infinite;
  will-change: transform;
  transform: translate3d(0, 0, 0);
  backface-visibility: hidden;
}

@keyframes starfield-drift {
  from {
    transform: translate3d(0, 0, 0);
  }
  to {
    transform: translate3d(0, -50%, 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .starfield-canvas {
    animation: none;
  }
}
</style>
