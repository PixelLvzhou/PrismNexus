<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useTheme } from '@/composables/useTheme';

const { themeColors } = useTheme();

// 三层星点：尺寸 / 平均密度（每多少平方像素一颗）/ 下落时长 / 亮度，参数对齐 pattern2.vue
const LAYERS = [
  { size: 1, spacing: 26000, duration: '50s', alpha: 0.7 },
  { size: 2, spacing: 38000, duration: '100s', alpha: 0.85 },
  { size: 3, spacing: 62000, duration: '150s', alpha: 1 },
];

const layer1 = ref<HTMLCanvasElement | null>(null);
const layer2 = ref<HTMLCanvasElement | null>(null);
const layer3 = ref<HTMLCanvasElement | null>(null);

// 一次性把星点画进 canvas，之后只靠 CSS 位移滚动，主线程无逐帧开销
const paintStars = () => {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  const canvases = [layer1.value, layer2.value, layer3.value];

  canvases.forEach((canvas, index) => {
    if (!canvas) return;
    const layer = LAYERS[index];
    canvas.width = Math.round(width * dpr);
    // 画两屏高，配合 -50% 位移实现无缝循环
    canvas.height = Math.round(height * 2 * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height * 2);
    ctx.fillStyle = themeColors.value.primaryBright;
    ctx.globalAlpha = layer.alpha;

    const count = Math.max(24, Math.round((width * height) / layer.spacing));
    for (let i = 0; i < count; i += 1) {
      const x = Math.random() * width;
      const y = Math.random() * height;
      ctx.fillRect(x, y, layer.size, layer.size);
      ctx.fillRect(x, y + height, layer.size, layer.size);
    }
  });
};

let resizeFrame = 0;
const handleResize = () => {
  if (resizeFrame) return;
  resizeFrame = window.requestAnimationFrame(() => {
    resizeFrame = 0;
    paintStars();
  });
};

onMounted(() => {
  paintStars();
  window.addEventListener('resize', handleResize);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
  if (resizeFrame) window.cancelAnimationFrame(resizeFrame);
});

// 切换主题时星点颜色要重绘（颜色是画进 canvas 的，不会自动跟随 CSS 变量）
watch(themeColors, paintStars);
</script>

<style scoped>
  .pattern-bg {
    position: fixed;
    inset: 0;
    z-index: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    pointer-events: none;
    background: radial-gradient(
      ellipse at bottom,
      v-bind('themeColors.primarySoft') 0%,
      v-bind('themeColors.background') 100%
    );
  }

  .star-layer {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 200%;
    animation-name: star-drift;
    animation-timing-function: linear;
    animation-iteration-count: infinite;
  }

  .layer-1 {
    animation-duration: v-bind('LAYERS[0].duration');
  }

  .layer-2 {
    animation-duration: v-bind('LAYERS[1].duration');
  }

  .layer-3 {
    animation-duration: v-bind('LAYERS[2].duration');
  }

  @keyframes star-drift {
    from {
      transform: translateY(0);
    }
    to {
      transform: translateY(-50%);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .star-layer {
      animation: none;
    }
  }
</style>

<template>
  <div class="pattern-bg">
    <canvas ref="layer1" class="star-layer layer-1"></canvas>
    <canvas ref="layer2" class="star-layer layer-2"></canvas>
    <canvas ref="layer3" class="star-layer layer-3"></canvas>
  </div>
</template>
