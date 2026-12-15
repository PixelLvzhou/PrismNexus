<template>
  <div class="toolbox-page">
    <header class="toolbox-header">
      <div class="header-main">
        <h1 class="toolbox-title">
          工具台
          <span class="title-dot"></span>
        </h1>
        <p class="toolbox-subtitle">实用小工具的集合入口，选择需要的工具进入独立页面</p>
      </div>
      <div class="header-meta">
        <span class="meta-count">{{ availableCount }}</span>
        <span class="meta-sep">/</span>
        <span class="meta-total">{{ tools.length }}</span>
        <span class="meta-label">可用</span>
      </div>
    </header>

    <div class="tool-grid">
      <button
        v-for="tool in tools"
        :key="tool.key"
        type="button"
        class="tool-card"
        :class="{ 'is-locked': !tool.route }"
        :disabled="!tool.route"
        @click="openTool(tool)"
      >
        <span class="card-accent"></span>
        <span class="card-glow"></span>

        <span class="card-head">
          <span class="card-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path v-for="(path, idx) in tool.icon" :key="idx" :d="path" />
            </svg>
          </span>
          <span class="card-badge" :class="{ locked: !tool.route }">
            {{ tool.route ? '可用' : '开发中' }}
          </span>
        </span>

        <span class="card-body">
          <span class="card-name">{{ tool.name }}</span>
          <span class="card-desc">{{ tool.description }}</span>
        </span>

        <span class="card-foot">
          <span class="card-tags">
            <span v-for="tag in tool.tags" :key="tag" class="card-tag">{{ tag }}</span>
          </span>
          <span class="card-arrow">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </span>
        </span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';

interface ToolItem {
  key: string;
  name: string;
  description: string;
  icon: string[];
  tags: string[];
  route?: string;
}

const router = useRouter();

const tools: ToolItem[] = [
  {
    key: 'file-editor',
    name: 'PDF编辑',
    description: '上传 PDF 后按页面编辑文字、图片与色块，导出为标准 PDF',
    icon: [
      'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z',
      'M14 2v6h6',
      'M8 13h8',
      'M8 17h5',
    ],
    tags: ['PDF', '编辑'],
    route: '/home/toolbox/file-editor',
  },
  {
    key: 'image-compress',
    name: '图片压缩',
    description: '批量压缩图片体积，保持可接受的画质表现',
    icon: [
      'M21 15V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h9',
      'M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
      'M21 19H3l5-6 4 5 2-2 3 3z',
    ],
    tags: ['图片'],
  },
  {
    key: 'format-convert',
    name: '格式转换',
    description: '在常见文档与数据格式之间快速转换',
    icon: [
      'M4 8h13',
      'M13 4l4 4-4 4',
      'M20 16H7',
      'M11 12l-4 4 4 4',
    ],
    tags: ['转换'],
  },
  {
    key: 'qrcode',
    name: '二维码生成',
    description: '将文本或链接生成可下载的二维码图片',
    icon: [
      'M4 4h6v6H4z',
      'M14 4h6v6h-6z',
      'M4 14h6v6H4z',
      'M14 14h3v3h-3z',
      'M19 19h1v1h-1z',
    ],
    tags: ['生成'],
  },
];

const availableCount = computed(() => tools.filter(tool => !!tool.route).length);

const openTool = (tool: ToolItem) => {
  if (!tool.route) return;
  router.push(tool.route);
};
</script>

<style scoped>
.toolbox-page {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding-bottom: 18px;
  overflow-y: auto;
}

/* 顶部标题区 */
.toolbox-header {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  padding: 22px 26px 20px;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface-glass);
  backdrop-filter: blur(12px);
  overflow: hidden;
  flex-shrink: 0;
}

.toolbox-header::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    transparent 0%,
    var(--theme-primary) 22%,
    var(--theme-primary) 42%,
    transparent 78%
  );
  opacity: 0.75;
}

.toolbox-header::after {
  content: '';
  position: absolute;
  top: -60%;
  right: -6%;
  width: 260px;
  height: 260px;
  background: radial-gradient(circle, var(--theme-primary-soft) 0%, transparent 68%);
  pointer-events: none;
}

.header-main {
  display: flex;
  flex-direction: column;
  gap: 8px;
  position: relative;
  z-index: 1;
}

.toolbox-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-family: 'Rajdhani', sans-serif;
  font-size: 26px;
  font-weight: 600;
  letter-spacing: 4px;
  color: var(--theme-text);
  line-height: 1.2;
}

.title-dot {
  width: 6px;
  height: 6px;
  background: var(--theme-primary-text);
  box-shadow: 0 0 10px var(--theme-primary);
  transform: translateY(1px);
}

.toolbox-subtitle {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.5px;
  color: var(--theme-text-muted);
}

.header-meta {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: baseline;
  gap: 4px;
  padding: 6px 14px;
  border: 1px solid var(--theme-border);
  background: var(--theme-primary-soft);
  color: var(--theme-primary-text);
  font-family: 'Rajdhani', sans-serif;
  letter-spacing: 1px;
}

.meta-count {
  font-size: 18px;
  font-weight: 700;
}

.meta-sep,
.meta-total {
  font-size: 13px;
  opacity: 0.7;
}

.meta-label {
  margin-left: 6px;
  font-size: 12px;
  opacity: 0.85;
}

/* 工具卡片网格 */
.tool-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 16px;
}

.tool-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 196px;
  padding: 20px 20px 18px;
  text-align: left;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface-glass);
  backdrop-filter: blur(12px);
  color: var(--theme-text);
  cursor: pointer;
  overflow: hidden;
  transition:
    transform 0.4s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.35s ease,
    box-shadow 0.35s ease;
}

.tool-card:hover:not(.is-locked) {
  transform: translateY(-6px);
  border-color: var(--theme-primary);
  box-shadow: var(--theme-glow);
}

.card-accent {
  position: absolute;
  top: 0;
  left: 0;
  width: 2px;
  height: 100%;
  background: var(--theme-primary);
  transform: scaleY(0);
  transform-origin: top;
  transition: transform 0.4s cubic-bezier(0.22, 1, 0.36, 1);
}

.tool-card:hover:not(.is-locked) .card-accent {
  transform: scaleY(1);
}

.card-glow {
  position: absolute;
  right: -40px;
  bottom: -60px;
  width: 160px;
  height: 160px;
  background: radial-gradient(circle, var(--theme-primary-soft) 0%, transparent 70%);
  opacity: 0;
  transition: opacity 0.4s ease;
  pointer-events: none;
}

.tool-card:hover:not(.is-locked) .card-glow {
  opacity: 1;
}

.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.card-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border: 1px solid var(--theme-border);
  background: var(--theme-primary-soft);
  color: var(--theme-primary-text);
  transition:
    border-color 0.35s ease,
    transform 0.4s cubic-bezier(0.22, 1, 0.36, 1);
}

.card-icon svg {
  width: 22px;
  height: 22px;
}

.tool-card:hover:not(.is-locked) .card-icon {
  border-color: var(--theme-primary);
  transform: translateY(-2px);
}

.card-badge {
  padding: 2px 8px;
  font-size: 11px;
  letter-spacing: 1px;
  color: var(--theme-primary-text);
  border: 1px solid var(--theme-primary);
  background: var(--theme-primary-soft);
  white-space: nowrap;
}

.card-badge.locked {
  color: var(--theme-text-muted);
  border-color: var(--theme-border);
  background: transparent;
}

.card-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
}

.card-name {
  font-family: 'Rajdhani', sans-serif;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 1.5px;
}

.card-desc {
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--theme-text-muted);
}

.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--theme-border);
}

.card-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.card-tag {
  padding: 1px 7px;
  font-size: 11px;
  letter-spacing: 0.5px;
  color: var(--theme-text-muted);
  border: 1px solid var(--theme-border);
}

.card-arrow {
  display: grid;
  place-items: center;
  color: var(--theme-text-muted);
  transition:
    transform 0.35s cubic-bezier(0.22, 1, 0.36, 1),
    color 0.35s ease;
}

.card-arrow svg {
  width: 16px;
  height: 16px;
}

.tool-card:hover:not(.is-locked) .card-arrow {
  transform: translateX(4px);
  color: var(--theme-primary-text);
}

/* 未上线工具 */
.tool-card.is-locked {
  cursor: not-allowed;
  opacity: 0.45;
  border-style: dashed;
}

.tool-card.is-locked .card-icon {
  background: transparent;
  color: var(--theme-text-muted);
}

@media (max-width: 1024px) {
  .tool-grid {
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  }
}

@media (max-width: 768px) {
  .toolbox-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
  }

  .toolbox-title {
    font-size: 22px;
  }

  .tool-grid {
    grid-template-columns: 1fr;
  }
}
</style>
