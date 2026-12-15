<template>
  <div class="file-editor-page">
    <header class="editor-header">
      <button type="button" class="back-btn" @click="goBack">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
        <span>返回工具台</span>
      </button>

      <div class="header-main">
        <h1 class="editor-title">PDF编辑工具</h1>
        <p class="editor-subtitle">
          {{ docInfo ? `${docInfo.filename} · 共 ${docInfo.pageCount} 页` : '上传 PDF 后进行页面级编辑，导出为标准 PDF' }}
        </p>
      </div>

      <div class="header-actions">
        <button v-if="docInfo" type="button" class="ghost-btn" :disabled="busy" @click="openFilePicker">
          更换文件
        </button>
        <button v-if="docInfo" type="button" class="primary-btn" :disabled="busy" @click="openExportDialog">
          导出下载
        </button>
      </div>
    </header>

    <div class="editor-shell">
      <!-- 空状态：上传区 -->
      <div v-if="!docInfo" class="empty-state">
        <div
          class="drop-zone"
          :class="{ dragging }"
          @dragover.prevent="dragging = true"
          @dragleave.prevent="dragging = false"
          @drop.prevent="handleDrop"
          @click="openFilePicker"
        >
          <div class="drop-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="12" y1="18" x2="12" y2="12" />
              <polyline points="9 15 12 12 15 15" />
            </svg>
          </div>
          <p class="drop-title">拖拽 PDF 到此处，或点击选择文件</p>
          <p class="drop-desc">单文件不超过 {{ MAX_UPLOAD_MB }}MB；加密文档会提示输入密码；扫描版 PDF 暂不支持 OCR</p>

          <div v-if="uploadProgress > 0" class="upload-progress">
            <div class="progress-bar" :style="{ width: `${uploadProgress}%` }"></div>
            <span class="progress-text">{{ uploadProgress }}%</span>
          </div>
        </div>

        <div class="capability-list">
          <span class="capability-tag">页面旋转 / 删除 / 排序</span>
          <span class="capability-tag">多 PDF 合并</span>
          <span class="capability-tag">按区间拆分</span>
          <span class="capability-tag">高亮 / 形状 / 文字 / 图片标注</span>
          <span class="capability-tag">原文本块改写（子集字体会降级遮罩）</span>
          <span class="capability-tag">页面图片替换 / 删除</span>
          <span class="capability-tag">标注可烧录或保留为注释</span>
          <span class="capability-tag">保留书签与链接</span>
          <span class="capability-tag">操作可撤销</span>
        </div>
      </div>

      <!-- 编辑区 -->
      <template v-else>
        <div class="editor-toolbar">
          <div class="toolbar-group mode-switch" :class="`mode-${editorMode}`">
            <span class="mode-thumb" aria-hidden="true"></span>
            <button
              type="button"
              class="mode-btn"
              :class="{ active: editorMode === 'annotate' }"
              @click="setEditorMode('annotate')"
            >
              标注
            </button>
            <button
              type="button"
              class="mode-btn"
              :class="{ active: editorMode === 'element' }"
              @click="setEditorMode('element')"
            >
              元素
            </button>
          </div>
          <span class="toolbar-divider"></span>

          <div class="toolbar-group">
            <button type="button" class="tool-btn" :disabled="busy" @click="openFilePicker">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              </svg>
              <span>打开</span>
            </button>
            <button type="button" class="tool-btn" :disabled="busy" @click="openMergePicker">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                <path d="M16 3h3a2 2 0 0 1 2 2v3" />
                <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
                <line x1="12" y1="8" x2="12" y2="16" />
                <line x1="8" y1="12" x2="16" y2="12" />
              </svg>
              <span>合并</span>
            </button>
            <button type="button" class="tool-btn" :disabled="busy" @click="openSplitDialog">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 3v18" />
                <path d="M5 7l4 5-4 5" />
                <path d="M19 7l-4 5 4 5" />
              </svg>
              <span>拆分</span>
            </button>
            <span class="toolbar-divider"></span>
            <button type="button" class="tool-btn" :disabled="busy || !docInfo?.canUndo" @click="runUndo">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="1 4 1 10 7 10" />
                <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
              </svg>
              <span>上一步</span>
            </button>
            <button type="button" class="tool-btn" :disabled="busy || !docInfo?.canRedo" @click="runRedo">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="23 4 23 10 17 10" />
                <path d="M20.49 15a9 9 0 1 1-2.13-9.36L23 10" />
              </svg>
              <span>下一步</span>
            </button>
            <button type="button" class="tool-btn" :disabled="busy" @click="closeDocument">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
              <span>关闭</span>
            </button>
          </div>

          <div class="toolbar-group page-group">
            <button type="button" class="tool-btn icon-only" :disabled="busy" title="逆时针旋转 90°" @click="rotateSelection(-90)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="9 14 4 9 9 4" />
                <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
              </svg>
            </button>
            <button type="button" class="tool-btn icon-only" :disabled="busy" title="顺时针旋转 90°" @click="rotateSelection(90)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="15 14 20 9 15 4" />
                <path d="M4 20v-7a4 4 0 0 1 4-4h12" />
              </svg>
            </button>
            <button type="button" class="tool-btn icon-only" :disabled="busy || !canReorder" title="上移" @click="moveSelection(-1)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="19" x2="12" y2="5" />
                <polyline points="5 12 12 5 19 12" />
              </svg>
            </button>
            <button type="button" class="tool-btn icon-only" :disabled="busy || !canReorder" title="下移" @click="moveSelection(1)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <polyline points="19 12 12 19 5 12" />
              </svg>
            </button>
            <button type="button" class="tool-btn icon-only danger" :disabled="busy || docInfo.pageCount <= activePages.length" title="删除选中页" @click="removeSelection">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
            </button>
            <button type="button" class="tool-btn icon-only" :disabled="busy" title="全部页面旋转 90°" @click="rotateAllPages">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <rect x="4" y="3" width="16" height="18" rx="1" />
                <polyline points="9 9 12 6 15 9" />
              </svg>
            </button>
          </div>

          <div class="toolbar-group zoom-group">
            <button type="button" class="tool-btn icon-only" title="缩小" @click="zoomBy(-0.15)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>
            <span class="zoom-value">{{ Math.round(scale * 100) }}%</span>
            <button type="button" class="tool-btn icon-only" title="放大" @click="zoomBy(0.15)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>
            <button type="button" class="tool-btn" title="适应宽度" @click="fitWidth">适应宽度</button>
          </div>

          <div class="toolbar-state">
            <span v-if="selectedPages.length" class="state-strong">已选 {{ selectedPages.length }} 页</span>
            <span v-else class="state-strong">第 {{ currentPage }} 页</span>
            <span class="state-muted">v{{ docInfo.version }}</span>
          </div>
        </div>

        <PdfAnnotToolbar
          v-if="pdfDoc && editorMode === 'annotate'"
          :tool="tool"
          :style="annotStyle"
          :selected-id="selectedAnnotId"
          :annotation-count="currentPageAnnotations.length"
          @update:tool="setTool"
          @update:style="applyStyle"
          @delete="deleteSelectedAnnotation"
          @clear="clearPageAnnotations"
        />

        <div v-else-if="pdfDoc" class="element-toolbar">
          <button
            type="button"
            class="tool-btn"
            :class="{ active: elementTool === 'select' }"
            title="点击页面任意位置，就近选中文本行、图片或矢量色块"
            @click="elementTool = 'select'"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 3l14 8-6 1.6L9.6 19z" />
            </svg>
            <span>选择元素</span>
          </button>
          <button
            type="button"
            class="tool-btn"
            :class="{ active: elementTool === 'textbox' }"
            title="在页面上点一个位置写入真实文本"
            @click="startTextbox"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="1" />
              <line x1="7" y1="10" x2="15" y2="10" />
              <line x1="7" y1="14" x2="12" y2="14" />
            </svg>
            <span>新增文本框</span>
          </button>
          <button
            type="button"
            class="tool-btn"
            :class="{ active: elementTool === 'box' }"
            title="按住左键拖动框选多个元素，支持批量删除"
            @click="startBoxSelectTool"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="1" stroke-dasharray="4 3" />
            </svg>
            <span>框选元素</span>
          </button>
          <label class="inline-check">
            <input v-model="showElementBoxes" type="checkbox" />
            <span>显示元素框</span>
          </label>
          <template v-if="selectedElementIndices.length">
            <span class="toolbar-divider"></span>
            <span class="element-summary">已框选 {{ selectedElementIndices.length }} 个元素</span>
            <button type="button" class="tool-btn danger" :disabled="elementBusy" @click="deleteBoxSelection">删除所选</button>
            <button type="button" class="tool-btn" :disabled="elementBusy" @click="selectedElementIndices = []">取消</button>
          </template>
          <span class="toolbar-divider"></span>
          <span class="element-summary">第 {{ currentPage }} 页 · 文本 {{ elementSummary.text }} 行 · 图片 {{ elementSummary.image }} 张 · 色块 {{ elementSummary.shape }} 个</span>
          <span class="element-tip">支持文字 / 图片 / 矢量色块；点击就近选中，或框选批量删除 · 可上一步 / 下一步</span>
        </div>

        <div class="editor-main">
          <aside class="thumb-panel">
            <div class="thumb-panel-head">
              <span>页面</span>
              <button type="button" class="mini-btn" @click="toggleSelectAll">
                {{ selectedPages.length === docInfo.pageCount ? '清空' : '全选' }}
              </button>
            </div>

            <div class="thumb-list">
              <div
                v-for="page in pageList"
                :key="`${docInfo.version}-${page.index}`"
                class="thumb-item"
                :class="{ active: currentPage === page.index, selected: selectedPages.includes(page.index) }"
                @click="jumpToPage(page.index)"
              >
                <span class="thumb-index">{{ page.index }}</span>
                <span class="thumb-check" :class="{ checked: selectedPages.includes(page.index) }" @click.stop="toggleSelect(page.index)">
                  <svg v-if="selectedPages.includes(page.index)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </span>
                <div class="thumb-canvas" :style="{ height: `${page.thumbHeight}px` }">
                  <PdfPageCanvas
                    v-if="pdfDoc"
                    :pdf-doc="pdfDoc"
                    :page-number="page.index"
                    :scale="page.thumbScale"
                  />
                </div>
              </div>
            </div>
          </aside>

          <div ref="scrollEl" class="page-scroll" @scroll.passive="handleScroll">
            <div class="page-scroll-inner">
              <div
                v-for="page in pageList"
                :key="`page-${docInfo.version}-${page.index}`"
                class="page-block"
                :class="{ active: currentPage === page.index }"
                :style="{ width: `${page.width}px`, height: `${page.height}px` }"
                @click="currentPage = page.index"
              >
                <PdfPageCanvas
                  v-if="pdfDoc"
                  :pdf-doc="pdfDoc"
                  :page-number="page.index"
                  :scale="scale"
                />
                <PdfAnnotationLayer
                  v-if="pdfDoc"
                  :pdf-doc="pdfDoc"
                  :page-number="page.index"
                  :display-width="pageSizes[page.index - 1]?.width ?? page.width / scale"
                  :display-height="pageSizes[page.index - 1]?.height ?? page.height / scale"
                  :scale="scale"
                  :annotations="annotationsByPage[page.index] ?? EMPTY_ANNOTATIONS"
                  :tool="tool"
                  :style="annotStyle"
                  :interactive="editorMode === 'annotate' && currentPage === page.index"
                  :selected-id="currentPage === page.index ? selectedAnnotId : null"
                  :image-urls="annotationImageUrls"
                  :snap-lines="snapTextLines"
                  @create="createAnnotation"
                  @update="updateAnnotation"
                  @select="selectAnnotation"
                  @request-image="requestImageAt"
                />
                <PdfElementLayer
                  v-if="pdfDoc && editorMode === 'element'"
                  :pdf-doc="pdfDoc"
                  :page-number="page.index"
                  :display-width="pageSizes[page.index - 1]?.width ?? page.width / scale"
                  :display-height="pageSizes[page.index - 1]?.height ?? page.height / scale"
                  :scale="scale"
                  :elements="currentPage === page.index ? pageElements : EMPTY_ELEMENTS"
                  :selected-index="currentPage === page.index ? selectedElementIndex : null"
                  :selected-indices="currentPage === page.index ? selectedElementIndices : EMPTY_INDICES"
                  :show-boxes="showElementBoxes"
                  :interactive="currentPage === page.index"
                  :tool="elementTool"
                  :pending-rect="currentPage === page.index ? textboxRect : null"
                  @select="selectElement"
                  @request-textbox="openTextbox"
                  @box-select="onBoxSelect"
                />
              </div>
            </div>
          </div>

          <PdfElementPanel
            v-if="editorMode === 'element' && (selectedElement || textboxRect)"
            :mode="panelMode"
            :element="selectedElement"
            :busy="elementBusy"
            :snap-hint="textboxSnapHint"
            :initial-font-size="textboxFontSize"
            @apply-text="applyElementText"
            @insert-textbox="insertTextbox"
            @replace-image="replaceElementImageAction"
            @delete-image="deleteElementImageAction"
            @delete-text="deleteSelectedTextAction"
            @delete-shape="deleteElementShapeAction"
            @fill-shape="fillElementShapeAction"
            @cancel="cancelElementEdit"
          />
        </div>

        <div class="editor-statusbar">
          <span class="status-item">{{ docInfo.filename }}</span>
          <span class="status-item">{{ docInfo.pageCount }} 页</span>
          <span class="status-item">{{ formatSize(docInfo.sizeBytes) }}</span>
          <span class="status-item">书签 {{ docInfo.bookmarkCount }}</span>
          <span class="status-item">{{ docInfo.hasForms ? '含表单域' : '无表单域' }}</span>
          <span class="status-item">标注 {{ annotationTotal }} 条{{ savingAnnotations ? '（保存中）' : '' }}</span>
          <span class="status-item note-item" :title="docInfo.notes.join('\n')">
            {{ docInfo.notes.length ? `安全处理 ${docInfo.notes.length} 项` : '安全校验通过' }}
          </span>
          <span class="status-item status-right">{{ busyText || '就绪' }}</span>
        </div>
      </template>

      <div v-if="loading" class="loading-mask">
        <div class="loading-card">
          <Loader :text="loadingText || '处理中...'" />
        </div>
      </div>
    </div>

    <!-- 密码弹窗 -->
    <div v-if="pendingPassword" class="modal-mask">
      <div class="modal-card">
        <h3 class="modal-title">该 PDF 已加密</h3>
        <p class="modal-desc">{{ pendingPassword.message }}</p>
        <input
          v-model="passwordValue"
          type="password"
          class="modal-input"
          placeholder="请输入打开密码"
          @keyup.enter="submitPassword"
        />
        <div class="modal-actions">
          <button type="button" class="ghost-btn" @click="cancelPassword">取消</button>
          <button type="button" class="primary-btn" :disabled="!passwordValue" @click="submitPassword">解密并打开</button>
        </div>
      </div>
    </div>

    <!-- 拆分弹窗 -->
    <div v-if="showSplit" class="modal-mask">
      <div class="modal-card wide">
        <h3 class="modal-title">按区间拆分</h3>
        <p class="modal-desc">共 {{ totalPages }} 页，支持 <code>1-3,5,7-9</code> 语法，每段会生成一个独立 PDF</p>
        <input v-model="splitRanges" class="modal-input" placeholder="例如 1-3,4-" />
        <div class="modal-actions">
          <button type="button" class="ghost-btn" @click="closeSplitDialog">关闭</button>
          <button type="button" class="primary-btn" :disabled="splitBusy || !splitRanges" @click="runSplit">
            {{ splitBusy ? '拆分中...' : '开始拆分' }}
          </button>
        </div>

        <div v-if="splitParts.length" class="split-result">
          <div v-for="part in splitParts" :key="part.docId" class="split-row">
            <span class="split-name">{{ part.filename }}</span>
            <span class="split-meta">{{ part.pageCount }} 页</span>
            <button type="button" class="mini-btn" @click="downloadPart(part)">下载</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 导出弹窗 -->
    <div v-if="showExport" class="modal-mask">
      <div class="modal-card wide">
        <h3 class="modal-title">导出 PDF</h3>
        <p class="modal-desc">
          当前共 {{ annotationTotal }} 条标注。烧录模式兼容性最好；注释模式在阅读器里仍可继续编辑，但部分阅读器显示可能略有差异。
        </p>

        <div class="export-options">
          <button type="button" class="export-option" :disabled="exportBusy" @click="runExport(true)">
            <span class="option-title">烧录进页面内容（推荐）</span>
            <span class="option-desc">标注变成页面的一部分，任何阅读器、打印机结果一致；导出后不可再单独编辑标注。</span>
          </button>
          <button type="button" class="export-option" :disabled="exportBusy" @click="runExport(false)">
            <span class="option-title">保留可编辑注释</span>
            <span class="option-desc">生成标准 PDF 注释对象（高亮/下划线/方框/线/墨迹）；文字批注与图片始终会烧录。</span>
          </button>
        </div>

        <div class="modal-actions">
          <button type="button" class="ghost-btn" @click="showExport = false">关闭</button>
          <button type="button" class="ghost-btn" :disabled="exportBusy" @click="downloadOriginal">下载无标注原文件</button>
        </div>
        <p v-if="exportBusy" class="export-hint">正在生成文件，请稍候...</p>
      </div>
    </div>

    <!-- 通用确认弹窗 -->
    <div v-if="confirmState" class="modal-mask">
      <div class="modal-card">
        <h3 class="modal-title">{{ confirmState.title }}</h3>
        <p class="modal-desc">{{ confirmState.message }}</p>
        <div class="modal-actions">
          <button type="button" class="ghost-btn" @click="resolveConfirm(false)">取消</button>
          <button type="button" class="primary-btn danger" @click="resolveConfirm(true)">确认</button>
        </div>
      </div>
    </div>

    <input ref="fileInput" type="file" accept="application/pdf" class="hidden-input" @change="onFileInputChange" />
    <input ref="mergeInput" type="file" accept="application/pdf" class="hidden-input" @change="onMergeInputChange" />
    <input ref="imageInput" type="file" accept="image/png,image/jpeg,image/webp" class="hidden-input" @change="onImageInputChange" />

    <Transition name="toast">
      <div v-if="toast" class="toast" :class="toast.type">{{ toast.text }}</div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import PdfPageCanvas from '@/components/pdf/PdfPageCanvas.vue';
import PdfAnnotationLayer from '@/components/pdf/PdfAnnotationLayer.vue';
import PdfAnnotToolbar from '@/components/pdf/PdfAnnotToolbar.vue';
import PdfElementLayer from '@/components/pdf/PdfElementLayer.vue';
import PdfElementPanel from '@/components/pdf/PdfElementPanel.vue';
import Loader from '@/components/Loader.vue';
import {
  PdfApiError,
  deleteDocument,
  deleteElementImage,
  deleteElementShape,
  deleteElementText,
  deletePages,
  downloadPdf,
  editElementText,
  exportPdf,
  fetchAnnotationImage,
  fetchPdfBytes,
  fillElementShape,
  getAnnotations,
  getPageElements,
  insertElementText,
  mergePdf,
  movePage,
  replaceElementImage,
  redoChange,
  rotatePages,
  saveAnnotations,
  savePdfBlob,
  splitPdf,
  undoChange,
  uploadAnnotationImage,
  uploadPdf,
  type ElementEditResult,
  type PageElement,
  type PdfAnnotation,
  type PdfDocInfo,
  type SplitPart,
} from '@/api/pdf';
import { annotationsOfPage, newAnnotId, type AnnotStyle, type AnnotTool, type Point } from '@/utils/pdfAnnot';
import { loadPdfDocument, readPageSizes, type PageSize, type PDFDocumentProxy } from '@/utils/pdfjs';

const router = useRouter();

const MAX_UPLOAD_MB = 100;
const THUMB_WIDTH = 104;
const PAGE_GAP = 16;
const SCROLL_PADDING = 24;

const fileInput = ref<HTMLInputElement | null>(null);
const mergeInput = ref<HTMLInputElement | null>(null);
const scrollEl = ref<HTMLElement | null>(null);

const docInfo = ref<PdfDocInfo | null>(null);
const pdfDoc = shallowRef<PDFDocumentProxy | null>(null);
const pageSizes = ref<PageSize[]>([]);

const scale = ref(1);
const currentPage = ref(1);
const selectedPages = ref<number[]>([]);

const loading = ref(false);
const loadingText = ref('');
const busy = ref(false);
const busyText = ref('');
const uploadProgress = ref(0);
const dragging = ref(false);

const toast = ref<{ text: string; type: 'info' | 'error' } | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | null = null;

const pendingPassword = ref<{ type: 'upload' | 'merge'; file: File; message: string } | null>(null);
const passwordValue = ref('');

const showSplit = ref(false);
const splitRanges = ref('');
const splitParts = ref<SplitPart[]>([]);
const splitBusy = ref(false);

const confirmState = ref<{ title: string; message: string; resolve: (ok: boolean) => void } | null>(null);

// ------------------------------------------------------------ 标注层状态

const EMPTY_ANNOTATIONS: PdfAnnotation[] = [];

const imageInput = ref<HTMLInputElement | null>(null);
const tool = ref<AnnotTool>('select');
const annotStyle = reactive<AnnotStyle>({ color: '#ffd54f', strokeWidth: 2, opacity: 1, fontSize: 14 });
const annotations = ref<PdfAnnotation[]>([]);
const selectedAnnotId = ref<string | null>(null);
const annotationImageUrls = ref<Record<string, string>>({});
const savingAnnotations = ref(false);

const showExport = ref(false);
const exportBusy = ref(false);

let pendingImagePoint: Point | null = null;
let annotSaveTimer: ReturnType<typeof setTimeout> | null = null;
const objectUrls: string[] = [];

const annotationsByPage = computed(() => {
  const map: Record<number, PdfAnnotation[]> = {};
  for (const item of annotations.value) {
    (map[item.page] ??= []).push(item);
  }
  return map;
});

const annotationTotal = computed(() => annotations.value.length);

const currentPageAnnotations = computed(() => annotationsOfPage(annotations.value, currentPage.value));

// ------------------------------------------------------------ 元素编辑状态

const EMPTY_ELEMENTS: PageElement[] = [];
const EMPTY_INDICES: number[] = [];

const editorMode = ref<'annotate' | 'element'>('annotate');
const elementTool = ref<'select' | 'textbox' | 'box'>('select');
const pageElements = ref<PageElement[]>([]);
const selectedElementIndex = ref<number | null>(null);
const selectedElementIndices = ref<number[]>([]);
const elementBusy = ref(false);
const showElementBoxes = ref(true);
const textboxRect = ref<[number, number, number, number] | null>(null);
const textboxFontSize = ref(12);
const textboxSnapHint = ref('');

const selectedElement = computed<PageElement | null>(() => {
  const index = selectedElementIndex.value;
  if (index === null) return null;
  return pageElements.value[index] ?? null;
});

const panelMode = computed<'element' | 'textbox'>(() => (textboxRect.value ? 'textbox' : 'element'));

const snapTextLines = computed(() =>
  pageElements.value.filter((item): item is Extract<PageElement, { kind: 'text' }> => item.kind === 'text')
);

const elementSummary = computed(() => ({
  text: pageElements.value.filter((item) => item.kind === 'text').length,
  image: pageElements.value.filter((item) => item.kind === 'image').length,
  shape: pageElements.value.filter((item) => item.kind === 'shape').length,
}));

const totalPages = computed(() => docInfo.value?.pageCount ?? 0);

const pageList = computed(() =>
  pageSizes.value.map((size, index) => {
    const thumbScale = THUMB_WIDTH / size.width;
    return {
      index: index + 1,
      width: size.width * scale.value,
      height: size.height * scale.value,
      thumbScale,
      thumbHeight: Math.round(size.height * thumbScale),
    };
  })
);

/** 有勾选则作用于勾选页，否则作用于当前页 */
const activePages = computed(() => (selectedPages.value.length ? [...selectedPages.value].sort((a, b) => a - b) : [currentPage.value]));
const canReorder = computed(() => activePages.value.length === 1);

const pageOffsets = computed(() => {
  const offsets: number[] = [];
  let cursor = SCROLL_PADDING;
  for (const page of pageList.value) {
    offsets.push(cursor);
    cursor += page.height + PAGE_GAP;
  }
  return offsets;
});

const showToast = (text: string, type: 'info' | 'error' = 'info', duration = 3200) => {
  toast.value = { text, type };
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.value = null;
  }, duration);
};

const formatSize = (bytes: number) => {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
};

const goBack = () => {
  void router.push('/home/toolbox');
};

// ------------------------------------------------------------ 文档加载

const disposePdf = () => {
  if (pdfDoc.value) {
    pdfDoc.value.destroy();
    pdfDoc.value = null;
  }
  pageSizes.value = [];
  annotations.value = [];
  selectedAnnotId.value = null;
  releaseAnnotationImages();
};

const loadDocument = async (info: PdfDocInfo, announceNotes = false, preserveView = false) => {
  loading.value = true;
  loadingText.value = '解析文档...';
  try {
    const bytes = await fetchPdfBytes(info.docId);
    loadingText.value = '渲染准备...';
    const doc = await loadPdfDocument(bytes);

    const previousPage = currentPage.value;
    const previousScale = scale.value;
    disposePdf();
    pdfDoc.value = doc;
    pageSizes.value = await readPageSizes(doc);

    docInfo.value = info;
    currentPage.value = Math.min(Math.max(1, previousPage), info.pageCount);
    selectedPages.value = selectedPages.value.filter((page) => page <= info.pageCount);

    await nextTick();
    if (info.pageCount !== pageSizes.value.length) {
      showToast('页数信息与渲染结果不一致，请重新上传', 'error', 5000);
    }
    if (preserveView) {
      // 元素编辑是"就地改一处"，重置缩放会让用户丢失位置
      scale.value = previousScale;
    } else {
      // 新文档按 100% 显示（1 显示单位 = 1pt），缩放交给用户自己控制
      scale.value = 1;
    }
    scrollToPage(currentPage.value);
    await refreshAnnotations(info.docId);
    if (editorMode.value === 'element') {
      await refreshElements();
    }
    if (announceNotes && info.notes.length) {
      showToast(info.notes.join('；'), 'info', 5000);
    }
  } finally {
    loading.value = false;
    loadingText.value = '';
  }
};

// ------------------------------------------------------------ 上传 / 合并

const openFilePicker = () => {
  if (busy.value) return;
  fileInput.value?.click();
};

const onFileInputChange = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) void startUpload(file);
};

const handleDrop = (event: DragEvent) => {
  dragging.value = false;
  const file = event.dataTransfer?.files?.[0];
  if (file) void startUpload(file);
};

const startUpload = async (file: File, password?: string) => {
  if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
    showToast('只支持 PDF 文件', 'error');
    return;
  }
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
    showToast(`文件超过 ${MAX_UPLOAD_MB}MB 上限`, 'error');
    return;
  }

  busy.value = true;
  busyText.value = '上传中...';
  uploadProgress.value = 0;
  try {
    const previousDocId = docInfo.value?.docId;
    const info = await uploadPdf(file, password, (percent) => {
      uploadProgress.value = percent;
    });
    await loadDocument(info, true);
    if (previousDocId) {
      void deleteDocument(previousDocId).catch(() => undefined);
    }
    showToast(`已载入《${info.filename}》，共 ${info.pageCount} 页`);
  } catch (error) {
    if (error instanceof PdfApiError && error.code === 'PASSWORD_REQUIRED') {
      pendingPassword.value = { type: 'upload', file, message: error.message };
      passwordValue.value = '';
      return;
    }
    showToast((error as Error)?.message || '打开失败', 'error', 5000);
  } finally {
    busy.value = false;
    busyText.value = '';
    uploadProgress.value = 0;
  }
};

const openMergePicker = () => {
  if (busy.value) return;
  mergeInput.value?.click();
};

const onMergeInputChange = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) void startMerge(file);
};

const startMerge = async (file: File, password?: string) => {
  if (!docInfo.value) return;
  if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
    showToast('只支持合并 PDF 文件', 'error');
    return;
  }

  busy.value = true;
  busyText.value = '合并中...';
  try {
    const info = await mergePdf(docInfo.value.docId, file, password);
    await loadDocument(info, true);
    showToast(`合并完成，当前共 ${info.pageCount} 页`);
  } catch (error) {
    if (error instanceof PdfApiError && error.code === 'PASSWORD_REQUIRED') {
      pendingPassword.value = { type: 'merge', file, message: error.message };
      passwordValue.value = '';
      return;
    }
    showToast((error as Error)?.message || '合并失败', 'error', 5000);
  } finally {
    busy.value = false;
    busyText.value = '';
  }
};

// ------------------------------------------------------------ 密码

const submitPassword = async () => {
  const pending = pendingPassword.value;
  const password = passwordValue.value;
  if (!pending || !password) return;
  pendingPassword.value = null;
  passwordValue.value = '';
  if (pending.type === 'upload') await startUpload(pending.file, password);
  else await startMerge(pending.file, password);
};

const cancelPassword = () => {
  pendingPassword.value = null;
  passwordValue.value = '';
};

// ------------------------------------------------------------ 页面操作

const runOperation = async (action: () => Promise<PdfDocInfo>, successText: string): Promise<boolean> => {
  if (!docInfo.value || busy.value) return false;
  busy.value = true;
  busyText.value = '处理中...';
  try {
    // 页面操作会触发后端重映射标注页码，先落盘避免旧页码覆盖
    await flushAnnotSave();
    const info = await action();
    await loadDocument(info);
    showToast(successText);
    return true;
  } catch (error) {
    showToast((error as Error)?.message || '操作失败', 'error', 5000);
    return false;
  } finally {
    busy.value = false;
    busyText.value = '';
  }
};

const rotateSelection = (degrees: number) => {
  if (!docInfo.value) return;
  const pages = activePages.value;
  void runOperation(() => rotatePages(docInfo.value!.docId, pages, degrees), `已旋转 ${pages.length} 页`);
};

const rotateAllPages = () => {
  if (!docInfo.value) return;
  void runOperation(() => rotatePages(docInfo.value!.docId, [], 90), '已旋转全部页面');
};

const moveSelection = async (direction: -1 | 1) => {
  if (!docInfo.value || !canReorder.value) return;
  const from = activePages.value[0];
  const to = from + direction;
  if (to < 1 || to > totalPages.value) {
    showToast(direction < 0 ? '已经是第一页' : '已经是最后一页', 'info');
    return;
  }
  const ok = await runOperation(() => movePage(docInfo.value!.docId, from, to), '页面顺序已更新');
  if (ok) {
    currentPage.value = to;
    selectedPages.value = [to];
    await nextTick();
    scrollToPage(to);
  }
};

const removeSelection = async () => {
  if (!docInfo.value) return;
  const pages = activePages.value;
  if (pages.length >= docInfo.value.pageCount) {
    showToast('至少需要保留一页', 'error');
    return;
  }
  const ok = await askConfirm('删除页面', `确认删除第 ${pages.join('、')} 页？该操作可通过“撤销”恢复。`);
  if (!ok) return;
  await runOperation(() => deletePages(docInfo.value!.docId, pages), `已删除 ${pages.length} 页`);
  selectedPages.value = [];
};

const runUndo = () => {
  if (!docInfo.value) return;
  void runOperation(() => undoChange(docInfo.value!.docId), '已回到上一步');
};

const runRedo = () => {
  if (!docInfo.value) return;
  void runOperation(() => redoChange(docInfo.value!.docId), '已前进到下一步');
};

const closeDocument = async () => {
  if (!docInfo.value) return;
  const ok = await askConfirm('关闭文档', '关闭后当前编辑状态会被清除（临时文件保留至过期自动清理）。');
  if (!ok) return;
  const docId = docInfo.value.docId;
  void deleteDocument(docId).catch(() => undefined);
  disposePdf();
  docInfo.value = null;
  selectedPages.value = [];
  currentPage.value = 1;
};

const downloadPart = (part: SplitPart) => {
  void downloadPdf(part.docId, part.filename).catch((error) => {
    showToast((error as Error)?.message || '下载失败', 'error');
  });
};

// ------------------------------------------------------------ 标注层

const releaseAnnotationImages = () => {
  objectUrls.forEach((url) => URL.revokeObjectURL(url));
  objectUrls.length = 0;
  annotationImageUrls.value = {};
};

const ensureAnnotationImages = async (docId: string, items: PdfAnnotation[]) => {
  const missing = items.filter((item) => item.type === 'image' && item.imageId && !annotationImageUrls.value[item.imageId]);
  if (!missing.length) return;
  const next = { ...annotationImageUrls.value };
  await Promise.all(
    missing.map(async (item) => {
      try {
        const blob = await fetchAnnotationImage(docId, item.imageId as string);
        const url = URL.createObjectURL(blob);
        objectUrls.push(url);
        next[item.imageId as string] = url;
      } catch {
        // 单张图片取不到时保留占位框，不阻断其余标注
      }
    })
  );
  annotationImageUrls.value = next;
};

const refreshAnnotations = async (docId: string) => {
  selectedAnnotId.value = null;
  try {
    const items = await getAnnotations(docId);
    annotations.value = items;
    await ensureAnnotationImages(docId, items);
  } catch (error) {
    annotations.value = [];
    showToast((error as Error)?.message || '标注读取失败', 'error');
  }
};

const flushAnnotSave = async (docId?: string) => {
  if (annotSaveTimer) {
    clearTimeout(annotSaveTimer);
    annotSaveTimer = null;
  }
  const info = docInfo.value;
  if (!info) return;
  // 文档已切换时丢弃旧文档的待保存数据，避免写串
  if (docId && docId !== info.docId) return;
  savingAnnotations.value = true;
  try {
    await saveAnnotations(info.docId, annotations.value);
  } catch (error) {
    showToast((error as Error)?.message || '标注保存失败', 'error', 5000);
  } finally {
    savingAnnotations.value = false;
  }
};

/** 标注改动统一防抖落盘，避免拖动过程中频繁请求 */
const scheduleAnnotSave = () => {
  const docId = docInfo.value?.docId;
  if (!docId) return;
  if (annotSaveTimer) clearTimeout(annotSaveTimer);
  annotSaveTimer = setTimeout(() => {
    annotSaveTimer = null;
    void flushAnnotSave(docId);
  }, 450);
};

const createAnnotation = (payload: Omit<PdfAnnotation, 'id' | 'createdAt'>) => {
  const item: PdfAnnotation = { ...payload, id: newAnnotId(), createdAt: Date.now() };
  annotations.value = [...annotations.value, item];
  selectedAnnotId.value = item.id;
  scheduleAnnotSave();
};

const updateAnnotation = (id: string, patch: Partial<PdfAnnotation>) => {
  annotations.value = annotations.value.map((item) => (item.id === id ? { ...item, ...patch } : item));
  scheduleAnnotSave();
};

const selectAnnotation = (id: string | null) => {
  selectedAnnotId.value = id;
};

const deleteSelectedAnnotation = () => {
  const id = selectedAnnotId.value;
  if (!id) return;
  annotations.value = annotations.value.filter((item) => item.id !== id);
  selectedAnnotId.value = null;
  scheduleAnnotSave();
};

const clearPageAnnotations = async () => {
  const page = currentPage.value;
  const items = annotationsOfPage(annotations.value, page);
  if (!items.length) return;
  const ok = await askConfirm('清空标注', `确认删除第 ${page} 页的 ${items.length} 条标注？`);
  if (!ok) return;
  const ids = new Set(items.map((item) => item.id));
  annotations.value = annotations.value.filter((item) => !ids.has(item.id));
  selectedAnnotId.value = null;
  scheduleAnnotSave();
};

const setTool = (next: AnnotTool) => {
  tool.value = next;
  if (next !== 'select') selectedAnnotId.value = null;
};

/** 样式改动同时作用于已选中的标注，符合“先选中再调样式”的直觉 */
const applyStyle = (patch: Partial<AnnotStyle>) => {
  Object.assign(annotStyle, patch);
  const id = selectedAnnotId.value;
  if (!id) return;
  const selected = annotations.value.find((item) => item.id === id);
  if (!selected) return;
  const extra: Partial<PdfAnnotation> = {};
  if (patch.color && (selected.type !== 'image' || !selected.imageId)) extra.color = patch.color;
  if (patch.strokeWidth !== undefined) extra.strokeWidth = patch.strokeWidth;
  if (patch.opacity !== undefined) extra.opacity = patch.opacity;
  if (patch.fontSize !== undefined && selected.type === 'text') extra.fontSize = patch.fontSize;
  if (Object.keys(extra).length) updateAnnotation(id, extra);
};

const requestImageAt = (point: Point) => {
  if (!docInfo.value) return;
  pendingImagePoint = point;
  const input = imageInput.value;
  if (input) {
    input.value = '';
    input.click();
  }
};

const onImageInputChange = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  const info = docInfo.value;
  const point = pendingImagePoint;
  pendingImagePoint = null;
  if (!file || !info || !point) return;

  busy.value = true;
  busyText.value = '插入图片...';
  try {
    const image = await uploadAnnotationImage(info.docId, file);
    const blob = await fetchAnnotationImage(info.docId, image.imageId);
    const url = URL.createObjectURL(blob);
    objectUrls.push(url);
    annotationImageUrls.value = { ...annotationImageUrls.value, [image.imageId]: url };

    const pageWidth = pageSizes.value[currentPage.value - 1]?.width ?? 595;
    const maxWidth = Math.min(220, pageWidth * 0.5);
    const ratio = image.width ? image.height / image.width : 1;
    const width = Math.min(maxWidth, image.width || maxWidth);
    const height = width * ratio;

    createAnnotation({
      type: 'image',
      page: currentPage.value,
      rect: [point[0] - width / 2, point[1] - height / 2, width, height],
      color: '#0ea66b',
      strokeWidth: 1,
      opacity: 1,
      imageId: image.imageId,
    });
    setTool('select');
  } catch (error) {
    showToast((error as Error)?.message || '图片插入失败', 'error', 5000);
  } finally {
    busy.value = false;
    busyText.value = '';
  }
};

const handleKeydown = (event: KeyboardEvent) => {
  const target = event.target as HTMLElement | null;
  if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
  if (!docInfo.value) return;

  if (editorMode.value === 'element') {
    if (event.key === 'Escape') cancelElementEdit();
    return;
  }

  if ((event.key === 'Delete' || event.key === 'Backspace') && selectedAnnotId.value) {
    event.preventDefault();
    deleteSelectedAnnotation();
    return;
  }
  if (event.key === 'Escape') {
    setTool('select');
    selectedAnnotId.value = null;
  }
};

// ------------------------------------------------------------ 元素编辑

const refreshElements = async () => {
  const info = docInfo.value;
  if (!info) {
    pageElements.value = [];
    return;
  }
  const page = currentPage.value;
  try {
    const result = await getPageElements(info.docId, page);
    pageElements.value = result.elements;
    selectedElementIndex.value = null;
    selectedElementIndices.value = [];
  } catch (error) {
    pageElements.value = [];
    selectedElementIndices.value = [];
    showToast((error as Error)?.message || '元素解析失败', 'error');
  }
};

const setEditorMode = (mode: 'annotate' | 'element') => {
  if (editorMode.value === mode) return;
  editorMode.value = mode;
  textboxRect.value = null;
  selectedElementIndex.value = null;
  selectedElementIndices.value = [];
  if (mode === 'element') {
    void refreshElements();
  }
};

const startTextbox = () => {
  elementTool.value = 'textbox';
  textboxRect.value = null;
  textboxSnapHint.value = '';
  selectedElementIndex.value = null;
  selectedElementIndices.value = [];
};

const startBoxSelectTool = () => {
  elementTool.value = 'box';
  textboxRect.value = null;
  selectedElementIndex.value = null;
  selectedElementIndices.value = [];
};

const onBoxSelect = (indices: number[]) => {
  selectedElementIndices.value = indices;
  selectedElementIndex.value = null;
  textboxRect.value = null;
};

/**
 * 新增文本框取点：点击位置若落在某一行文本附近，就吸附到该行的左边界与行高，
 * 这样新写的文字与原文对齐，而不是"飘"在页面上。
 */
const openTextbox = (point: Point) => {
  if (elementTool.value !== 'textbox') return;
  selectedElementIndex.value = null;

  const [px, py] = point;
  let best: Extract<PageElement, { kind: 'text' }> | null = null;
  let bestDistance = Infinity;
  for (const line of snapTextLines.value) {
    const [x0, y0, x1, y1] = line.rect;
    const insideY = py >= y0 - 4 && py <= y1 + 4;
    const insideX = px >= x0 - 24 && px <= x1 + 24;
    if (!insideY || !insideX) continue;
    const distance = Math.abs(py - y1) + Math.abs(px - x0) * 0.2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = line;
    }
  }

  if (best) {
    const [x0, y0, , y1] = best.rect;
    textboxRect.value = [x0, y0, x0 + Math.max(60, best.width), y1];
    textboxFontSize.value = best.fontSize || 12;
    textboxSnapHint.value = `已吸附到文本行（左边界 ${x0.toFixed(1)}pt，行高 ${best.lineHeight.toFixed(1)}pt）`;
    return;
  }

  const pageWidth = pageSizes.value[currentPage.value - 1]?.width ?? 595;
  const fallbackFont = 12;
  textboxRect.value = [px, py, px + Math.min(320, Math.max(120, pageWidth * 0.5)), py + fallbackFont * 2.4];
  textboxFontSize.value = fallbackFont;
  textboxSnapHint.value = '未吸附（附近没有文本行）';
};

const selectElement = (index: number | null) => {
  selectedElementIndex.value = index;
  selectedElementIndices.value = [];
  textboxRect.value = null;
  if (index !== null) elementTool.value = 'select';
};

const cancelElementEdit = () => {
  selectedElementIndex.value = null;
  selectedElementIndices.value = [];
  textboxRect.value = null;
  textboxSnapHint.value = '';
  elementTool.value = 'select';
};

// 翻页后元素框必须重新解析：xref 与文本行都是版本相关的
watch(currentPage, () => {
  textboxRect.value = null;
  if (editorMode.value !== 'element') return;
  void refreshElements();
});

// 标注里的高亮/下划线/删除线需要文字行做吸附
watch([currentPage, tool, editorMode], () => {
  const needSnap = editorMode.value === 'annotate' && ['highlight', 'underline', 'strikeout'].includes(tool.value);
  if (needSnap) void refreshElements();
});

/** 元素操作成功后统一收尾：刷新预览（保留缩放与页码）并提示实际采用的方式 */
const applyElementResult = async (info: PdfDocInfo, edit: ElementEditResult, prefix: string) => {
  const parts = [prefix];
  if (edit.mode === 'inplace') parts.push('原地改写');
  if (edit.mode === 'mask') parts.push('背景遮盖');
  if (edit.lines && edit.lines > 1) parts.push(`共 ${edit.lines} 行`);
  if (edit.notes?.length) parts.push(...edit.notes);
  // 改完后元素索引会随内容流变化，先清空选中态，避免面板指向另一行文字
  selectedElementIndex.value = null;
  selectedElementIndices.value = [];
  textboxRect.value = null;
  textboxSnapHint.value = '';
  await loadDocument(info, false, true);
  showToast(parts.join('；'), 'info', 6000);
};

const applyElementText = async (payload: {
  text: string;
  fontSize: number;
  color: string;
  skew: number;
  autoWrap: boolean;
}) => {
  const info = docInfo.value;
  const element = selectedElement.value;
  if (!info || !element || element.kind !== 'text' || elementBusy.value) return;

  elementBusy.value = true;
  busyText.value = '改写文本...';
  try {
    const { info: next, edit } = await editElementText(info.docId, {
      page: currentPage.value,
      rect: element.rect,
      text: payload.text,
      fontSize: payload.fontSize,
      color: payload.color,
      skew: payload.skew,
      autoWrap: payload.autoWrap,
      lineHeight: element.lineHeight,
    });
    await applyElementResult(next, edit, '文本已改写');
  } catch (error) {
    showToast((error as Error)?.message || '文本改写失败', 'error', 6000);
  } finally {
    elementBusy.value = false;
    busyText.value = '';
  }
};

const insertTextbox = async (payload: { text: string; fontSize: number; color: string; autoWrap: boolean }) => {
  const info = docInfo.value;
  const rect = textboxRect.value;
  if (!info || !rect || elementBusy.value) return;

  elementBusy.value = true;
  busyText.value = '写入文本框...';
  try {
    const { info: next, edit } = await insertElementText(info.docId, {
      page: currentPage.value,
      rect,
      text: payload.text,
      fontSize: payload.fontSize,
      color: payload.color,
      autoWrap: payload.autoWrap,
    });
    await applyElementResult(next, edit, '文本框已写入');
  } catch (error) {
    showToast((error as Error)?.message || '文本框写入失败', 'error', 6000);
  } finally {
    elementBusy.value = false;
    busyText.value = '';
  }
};

const replaceElementImageAction = async (file: File) => {
  const info = docInfo.value;
  const element = selectedElement.value;
  if (!info || !element || element.kind !== 'image' || elementBusy.value) return;

  elementBusy.value = true;
  busyText.value = '替换图片...';
  try {
    const { info: next, edit } = await replaceElementImage(info.docId, currentPage.value, element.xref, file);
    await applyElementResult(next, edit, '图片已替换');
  } catch (error) {
    showToast((error as Error)?.message || '图片替换失败', 'error', 6000);
  } finally {
    elementBusy.value = false;
    busyText.value = '';
  }
};

const deleteElementImageAction = async () => {
  const info = docInfo.value;
  const element = selectedElement.value;
  if (!info || !element || element.kind !== 'image' || elementBusy.value) return;

  const ok = await askConfirm('删除图片', '删除后该区域会变为空白，确认继续？');
  if (!ok) return;

  elementBusy.value = true;
  busyText.value = '删除图片...';
  try {
    const { info: next, edit } = await deleteElementImage(info.docId, currentPage.value, element.xref);
    await applyElementResult(next, edit, '图片已删除');
  } catch (error) {
    showToast((error as Error)?.message || '图片删除失败', 'error', 6000);
  } finally {
    elementBusy.value = false;
    busyText.value = '';
  }
};

/** 面板里删除单个文本块：可选把下方同列行上移收拢，整体一次快照可撤销 */
const deleteSelectedTextAction = async (payload: { shiftUp: boolean }) => {
  const info = docInfo.value;
  const element = selectedElement.value;
  if (!info || !element || element.kind !== 'text' || elementBusy.value) return;

  const ok = await askConfirm(
    '删除文本块',
    payload.shiftUp
      ? '将删除该文本行，并尝试把下方相邻行上移填补空隙。操作可撤销，确认继续？'
      : '将删除该文本行，原位置会留下空白。操作可撤销，确认继续？'
  );
  if (!ok) return;

  elementBusy.value = true;
  busyText.value = '删除文本块...';
  try {
    const { info: next, edit } = await deleteElementText(info.docId, currentPage.value, [element.rect], payload.shiftUp);
    await applyElementResult(next, edit, '文本块已删除');
  } catch (error) {
    showToast((error as Error)?.message || '文本删除失败', 'error', 6000);
  } finally {
    elementBusy.value = false;
    busyText.value = '';
  }
};

/** 框选批量删除：文本/色块各合并成一次请求，图片逐个删除 */
const deleteBoxSelection = async () => {
  const info = docInfo.value;
  if (!info || elementBusy.value || !selectedElementIndices.value.length) return;

  const chosen = selectedElementIndices.value
    .map((index) => pageElements.value[index])
    .filter((item): item is PageElement => Boolean(item));
  const texts = chosen.filter((item): item is Extract<PageElement, { kind: 'text' }> => item.kind === 'text');
  const images = chosen.filter((item): item is Extract<PageElement, { kind: 'image' }> => item.kind === 'image');
  const shapes = chosen.filter((item): item is Extract<PageElement, { kind: 'shape' }> => item.kind === 'shape');
  if (!chosen.length) return;

  const parts = [
    texts.length ? `${texts.length} 个文本块` : '',
    images.length ? `${images.length} 张图片` : '',
    shapes.length ? `${shapes.length} 个色块` : '',
  ].filter(Boolean);
  const ok = await askConfirm('批量删除元素', `确认删除选中的 ${parts.join('、')}？可通过上一步恢复。`);
  if (!ok) return;

  elementBusy.value = true;
  busyText.value = '批量删除元素...';
  try {
    let next = info;
    let notes: string[] = [];
    if (texts.length) {
      // 框选批量删除同样把下方同列内容上移收拢，避免留下成片空白
      const result = await deleteElementText(info.docId, currentPage.value, texts.map((item) => item.rect), true);
      next = result.info;
      notes = result.edit.notes ?? [];
    }
    if (shapes.length) {
      const result = await deleteElementShape(info.docId, currentPage.value, shapes.map((item) => item.rect));
      next = result.info;
      notes = [...notes, ...(result.edit.notes ?? [])];
    }
    for (const image of images) {
      const result = await deleteElementImage(info.docId, currentPage.value, image.xref);
      next = result.info;
    }
    selectedElementIndices.value = [];
    await applyElementResult(next, { notes }, `已删除 ${chosen.length} 个元素`);
  } catch (error) {
    showToast((error as Error)?.message || '批量删除失败', 'error', 6000);
  } finally {
    elementBusy.value = false;
    busyText.value = '';
  }
};

/** 删除选中的矢量色块（只移除被完全覆盖的图形，保留文字） */
const deleteElementShapeAction = async () => {
  const info = docInfo.value;
  const element = selectedElement.value;
  if (!info || !element || element.kind !== 'shape' || elementBusy.value) return;

  const ok = await askConfirm('删除色块', '将删除该背景色块，上层文字会保留。操作可撤销，确认继续？');
  if (!ok) return;

  elementBusy.value = true;
  busyText.value = '删除色块...';
  try {
    const { info: next, edit } = await deleteElementShape(info.docId, currentPage.value, [element.rect]);
    await applyElementResult(next, edit, '色块已删除');
  } catch (error) {
    showToast((error as Error)?.message || '色块删除失败', 'error', 6000);
  } finally {
    elementBusy.value = false;
    busyText.value = '';
  }
};

/** 修改色块填充色：底层重绘，不会盖住上面的文字 */
const fillElementShapeAction = async (payload: { color: string }) => {
  const info = docInfo.value;
  const element = selectedElement.value;
  if (!info || !element || element.kind !== 'shape' || elementBusy.value) return;

  elementBusy.value = true;
  busyText.value = '更新色块颜色...';
  try {
    const { info: next, edit } = await fillElementShape(info.docId, currentPage.value, element.rect, payload.color);
    await applyElementResult(next, edit, '色块颜色已更新');
  } catch (error) {
    showToast((error as Error)?.message || '色块改色失败', 'error', 6000);
  } finally {
    elementBusy.value = false;
    busyText.value = '';
  }
};

// ------------------------------------------------------------ 导出

const openExportDialog = () => {  if (!docInfo.value) return;
  showExport.value = true;
};

const runExport = async (flatten: boolean) => {
  const info = docInfo.value;
  if (!info || exportBusy.value) return;
  exportBusy.value = true;
  try {
    await flushAnnotSave();
    const { blob, stats } = await exportPdf(info.docId, flatten, annotations.value);
    const stem = info.filename.replace(/\.pdf$/i, '');
    savePdfBlob(blob, `${stem}_标注.pdf`);
    showExport.value = false;
    const notes = stats?.notes?.length ? `；${stats.notes.join('；')}` : '';
    showToast(`已导出 ${stats?.rendered ?? annotations.value.length} 条标注${notes}`, 'info', 5000);
  } catch (error) {
    showToast((error as Error)?.message || '导出失败', 'error', 5000);
  } finally {
    exportBusy.value = false;
  }
};

const downloadOriginal = () => {
  const info = docInfo.value;
  if (!info) return;
  void downloadPdf(info.docId, info.filename).catch((error) => {
    showToast((error as Error)?.message || '下载失败', 'error');
  });
};

// ------------------------------------------------------------ 拆分

const openSplitDialog = () => {
  if (!docInfo.value) return;
  showSplit.value = true;
  splitParts.value = [];
  const half = Math.ceil(totalPages.value / 2);
  splitRanges.value = totalPages.value > 1 ? `1-${half},${half + 1}-${totalPages.value}` : '1';
};

const closeSplitDialog = () => {
  showSplit.value = false;
};

const runSplit = async () => {
  if (!docInfo.value || splitBusy.value) return;
  splitBusy.value = true;
  try {
    const result = await splitPdf(docInfo.value.docId, splitRanges.value);
    splitParts.value = result.parts;
    showToast(`已拆分为 ${result.parts.length} 份`);
  } catch (error) {
    showToast((error as Error)?.message || '拆分失败', 'error', 5000);
  } finally {
    splitBusy.value = false;
  }
};

// ------------------------------------------------------------ 视图交互

const zoomBy = (delta: number) => {
  const next = Math.min(4, Math.max(0.2, Number((scale.value + delta).toFixed(2))));
  if (next === scale.value) return;
  scale.value = next;
  void nextTick(() => scrollToPage(currentPage.value));
};

const fitWidth = () => {
  const el = scrollEl.value;
  const first = pageSizes.value[0];
  if (!el || !first) return;
  const available = el.clientWidth - SCROLL_PADDING * 2 - 8;
  scale.value = Math.min(3, Math.max(0.2, Number((available / first.width).toFixed(3))));
};

const scrollToPage = (page: number) => {
  const el = scrollEl.value;
  const offset = pageOffsets.value[page - 1];
  if (!el || offset === undefined) return;
  el.scrollTop = Math.max(0, offset - SCROLL_PADDING);
};

const jumpToPage = (page: number) => {
  currentPage.value = page;
  scrollToPage(page);
};

let scrollFrame = 0;
const handleScroll = () => {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    const el = scrollEl.value;
    if (!el || !pageOffsets.value.length) return;
    const y = el.scrollTop + SCROLL_PADDING + 80;
    let low = 0;
    let high = pageOffsets.value.length - 1;
    let found = 0;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (pageOffsets.value[mid] <= y) {
        found = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    const page = found + 1;
    if (page !== currentPage.value) currentPage.value = page;
  });
};

const toggleSelect = (page: number) => {
  const index = selectedPages.value.indexOf(page);
  if (index >= 0) selectedPages.value.splice(index, 1);
  else selectedPages.value.push(page);
};

const toggleSelectAll = () => {
  if (!docInfo.value) return;
  if (selectedPages.value.length === docInfo.value.pageCount) {
    selectedPages.value = [];
  } else {
    selectedPages.value = Array.from({ length: docInfo.value.pageCount }, (_, idx) => idx + 1);
  }
};

const askConfirm = (title: string, message: string) =>
  new Promise<boolean>((resolve) => {
    confirmState.value = { title, message, resolve };
  });

const resolveConfirm = (ok: boolean) => {
  confirmState.value?.resolve(ok);
  confirmState.value = null;
};

const handleResize = () => {
  if (!docInfo.value) return;
  const el = scrollEl.value;
  const first = pageSizes.value[0];
  if (!el || !first) return;
  // 只在明显溢出/过窄时自动修正，避免覆盖用户手动缩放
  const renderedWidth = first.width * scale.value;
  if (renderedWidth > el.clientWidth - 8) fitWidth();
};

onMounted(() => {
  window.addEventListener('resize', handleResize);
  window.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
  window.removeEventListener('keydown', handleKeydown);
  if (scrollFrame) cancelAnimationFrame(scrollFrame);
  if (toastTimer) clearTimeout(toastTimer);
  if (annotSaveTimer) clearTimeout(annotSaveTimer);
  disposePdf();
  if (docInfo.value) {
    const docId = docInfo.value.docId;
    void deleteDocument(docId).catch(() => undefined);
  }
});
</script>

<style scoped>
.file-editor-page {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 15px;
  padding-bottom: 18px;
}

/* 顶部 */
.editor-header {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 14px 20px;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface-glass);
  backdrop-filter: blur(12px);
  flex-shrink: 0;
}

.back-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  font-size: 12.5px;
  letter-spacing: 1px;
  color: var(--theme-text-muted);
  border: 1px solid var(--theme-border);
  background: transparent;
  cursor: pointer;
  transition: color 0.3s ease, border-color 0.3s ease, background 0.3s ease;
}

.back-btn svg {
  width: 14px;
  height: 14px;
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

.back-btn:hover {
  color: var(--theme-primary-text);
  border-color: var(--theme-primary);
  background: var(--theme-primary-soft);
}

.back-btn:hover svg {
  transform: translateX(-3px);
}

.header-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.editor-title {
  margin: 0;
  font-family: 'Rajdhani', sans-serif;
  font-size: 19px;
  font-weight: 600;
  letter-spacing: 2px;
  color: var(--theme-text);
  line-height: 1.2;
}

.editor-subtitle {
  margin: 0;
  font-size: 12.5px;
  color: var(--theme-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 60vw;
}

.header-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 10px;
}

/* 通用按钮 */
.ghost-btn,
.primary-btn {
  padding: 7px 16px;
  font-size: 12.5px;
  letter-spacing: 1px;
  border: 1px solid var(--theme-border);
  background: transparent;
  color: var(--theme-text-muted);
  cursor: pointer;
  transition: all 0.3s ease;
}

.ghost-btn:hover:not(:disabled) {
  color: var(--theme-primary-text);
  border-color: var(--theme-primary);
  background: var(--theme-primary-soft);
}

.primary-btn {
  color: var(--theme-button-text);
  background: var(--theme-primary);
  border-color: var(--theme-primary);
  font-weight: 600;
}

.primary-btn:hover:not(:disabled) {
  filter: brightness(1.08);
  box-shadow: var(--theme-glow);
}

.primary-btn.danger {
  background: #d9534f;
  border-color: #d9534f;
  color: #fff;
}

.ghost-btn:disabled,
.primary-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* 外壳 */
.editor-shell {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface-glass);
  backdrop-filter: blur(12px);
  overflow: hidden;
}

/* 空状态 */
.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 22px;
  padding: 40px;
}

.drop-zone {
  width: min(640px, 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 48px 36px;
  border: 1px dashed var(--theme-border);
  background: color-mix(in srgb, var(--theme-primary-soft) 35%, transparent);
  cursor: pointer;
  transition: border-color 0.3s ease, transform 0.3s ease, background 0.3s ease;
}

.drop-zone:hover,
.drop-zone.dragging {
  border-color: var(--theme-primary);
  transform: translateY(-3px);
  background: var(--theme-primary-soft);
}

.drop-icon {
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  color: var(--theme-primary-text);
  border: 1px solid var(--theme-border);
  background: var(--theme-surface-glass);
}

.drop-icon svg {
  width: 26px;
  height: 26px;
}

.drop-title {
  margin: 6px 0 0;
  font-family: 'Rajdhani', sans-serif;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 1.5px;
  color: var(--theme-text);
}

.drop-desc {
  margin: 0;
  font-size: 12.5px;
  color: var(--theme-text-muted);
  text-align: center;
  line-height: 1.7;
}

.upload-progress {
  position: relative;
  margin-top: 10px;
  width: 70%;
  height: 4px;
  background: var(--theme-border);
}

.progress-bar {
  height: 100%;
  background: var(--theme-primary);
  transition: width 0.2s ease;
}

.progress-text {
  position: absolute;
  right: 0;
  top: 10px;
  font-size: 11px;
  color: var(--theme-text-muted);
}

.capability-list {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.capability-tag {
  padding: 3px 10px;
  font-size: 11.5px;
  letter-spacing: 0.5px;
  color: var(--theme-text-muted);
  border: 1px solid var(--theme-border);
}

/* 工具栏 */
.editor-toolbar {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 9px 14px;
  border-bottom: 1px solid var(--theme-border);
  flex-shrink: 0;
  flex-wrap: wrap;
}

.toolbar-group {
  display: flex;
  align-items: center;
  gap: 6px;
}

.toolbar-divider {
  width: 1px;
  height: 18px;
  background: var(--theme-border);
  margin: 0 4px;
}

.tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 11px;
  font-size: 12.5px;
  letter-spacing: 0.6px;
  color: var(--theme-text-muted);
  border: 1px solid var(--theme-border);
  background: transparent;
  cursor: pointer;
  transition: all 0.25s ease;
}

.tool-btn svg {
  width: 14px;
  height: 14px;
}

.tool-btn.icon-only {
  padding: 6px 8px;
}

.tool-btn:hover:not(:disabled) {
  color: var(--theme-primary-text);
  border-color: var(--theme-primary);
  background: var(--theme-primary-soft);
}

.tool-btn.danger {
  color: #d64545;
}

.tool-btn.danger:hover:not(:disabled) {
  color: #d64545;
  border-color: #d64545;
  background: rgba(214, 69, 69, 0.12);
}

.tool-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.tool-btn.active {
  color: var(--theme-primary-text);
  border-color: var(--theme-primary);
  background: var(--theme-primary-soft);
  box-shadow: var(--theme-glow);
}

.zoom-group {
  padding-left: 6px;
  border-left: 1px solid var(--theme-border);
}

.zoom-value {
  min-width: 46px;
  text-align: center;
  font-family: 'Rajdhani', sans-serif;
  font-size: 13px;
  letter-spacing: 0.6px;
  color: var(--theme-text);
}

.toolbar-state {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  letter-spacing: 0.6px;
}

.state-strong {
  color: var(--theme-primary-text);
}

.state-muted {
  color: var(--theme-text-muted);
}

/* 主体 */
.editor-main {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
}

/* 标注 / 元素 模式切换：滑块式开关，视觉与原 active 样式一致，只是多了滑动过渡 */
.mode-switch {
  position: relative;
  gap: 0;
  border: 1px solid var(--theme-border);
}

.mode-thumb {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 50%;
  background: var(--theme-primary-soft);
  box-shadow: inset 0 0 0 1px var(--theme-primary);
  transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1);
  pointer-events: none;
}

.mode-switch.mode-element .mode-thumb {
  transform: translateX(100%);
}

.mode-btn {
  position: relative;
  z-index: 1;
  flex: 1;
  padding: 4px 12px;
  font-size: 11.5px;
  letter-spacing: 0.6px;
  color: var(--theme-text-muted);
  background: transparent;
  border: none;
  cursor: pointer;
  transition: color 0.25s ease;
}

.mode-btn.active {
  color: var(--theme-primary-text);
}

/* 元素编辑工具栏 */
.element-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface-glass);
  backdrop-filter: blur(12px);
}

.inline-check {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--theme-text-muted);
  letter-spacing: 0.4px;
  cursor: pointer;
}

.inline-check input {
  accent-color: var(--theme-primary);
}

.element-summary {
  font-size: 11px;
  color: var(--theme-primary-text);
  letter-spacing: 0.4px;
}

.element-tip {
  margin-left: auto;
  font-size: 11px;
  color: var(--theme-text-muted);
}

.thumb-panel {
  width: 152px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--theme-border);
  min-height: 0;
}

.thumb-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  font-size: 12px;
  letter-spacing: 1px;
  color: var(--theme-text-muted);
  border-bottom: 1px solid var(--theme-border);
  flex-shrink: 0;
}

.mini-btn {
  padding: 2px 8px;
  font-size: 11px;
  color: var(--theme-text-muted);
  border: 1px solid var(--theme-border);
  background: transparent;
  cursor: pointer;
  transition: all 0.25s ease;
}

.mini-btn:hover {
  color: var(--theme-primary-text);
  border-color: var(--theme-primary);
  background: var(--theme-primary-soft);
}

.thumb-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.thumb-item {
  position: relative;
  padding: 8px 4px 4px;
  border: 1px solid transparent;
  cursor: pointer;
  transition: border-color 0.25s ease, background 0.25s ease;
}

.thumb-item:hover {
  background: var(--theme-hover);
}

.thumb-item.active {
  border-color: var(--theme-primary);
  background: var(--theme-primary-soft);
}

.thumb-index {
  display: block;
  margin-bottom: 4px;
  text-align: center;
  font-size: 11px;
  color: var(--theme-text-muted);
}

.thumb-item.active .thumb-index {
  color: var(--theme-primary-text);
}

.thumb-check {
  position: absolute;
  top: 10px;
  left: 8px;
  z-index: 2;
  width: 16px;
  height: 16px;
  display: grid;
  place-items: center;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface);
  color: var(--theme-button-text);
}

.thumb-check.checked {
  background: var(--theme-primary);
  border-color: var(--theme-primary);
}

.thumb-check svg {
  width: 10px;
  height: 10px;
}

.thumb-canvas {
  width: 100%;
  overflow: hidden;
  border: 1px solid var(--theme-border);
  background: #fff;
}

.page-scroll {
  flex: 1;
  min-width: 0;
  overflow: auto;
  background: var(--theme-surface-muted);
}

.page-scroll-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  align-items: safe center;
  gap: 16px;
  padding: 24px;
  min-width: fit-content;
}

.page-block {
  position: relative;
  flex-shrink: 0;
  background: #fff;
  box-shadow: var(--theme-shadow);
  border: 1px solid transparent;
  transition: border-color 0.25s ease;
}

.page-block.active {
  border-color: var(--theme-primary);
}

/* 状态栏 */
.editor-statusbar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 7px 16px;
  border-top: 1px solid var(--theme-border);
  font-size: 11.5px;
  letter-spacing: 0.5px;
  color: var(--theme-text-muted);
  flex-shrink: 0;
  overflow: hidden;
  white-space: nowrap;
}

.status-item {
  overflow: hidden;
  text-overflow: ellipsis;
}

.status-right {
  margin-left: auto;
  color: var(--theme-primary-text);
}

.note-item {
  cursor: help;
  text-decoration: underline dotted;
}

/* 加载遮罩 */
.loading-mask {
  position: absolute;
  inset: 0;
  z-index: 30;
  display: grid;
  place-items: center;
  background: var(--theme-overlay);
  backdrop-filter: blur(3px);
}

.loading-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 20px;
  min-width: 300px;
  font-size: 12.5px;
  letter-spacing: 1px;
  color: var(--theme-text);
  border: 1px solid var(--theme-border);
  background: var(--theme-surface);
}

/* 弹窗 */
.modal-mask {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: grid;
  place-items: center;
  background: var(--theme-overlay);
  backdrop-filter: blur(4px);
}

.modal-card {
  width: min(420px, 90vw);
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 22px;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface);
  box-shadow: var(--theme-shadow);
}

.modal-card.wide {
  width: min(560px, 92vw);
}

.modal-title {
  margin: 0;
  font-family: 'Rajdhani', sans-serif;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 1.5px;
  color: var(--theme-text);
}

.modal-desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--theme-text-muted);
}

.modal-input {
  width: 100%;
  padding: 9px 12px;
  font-size: 13px;
  color: var(--theme-text);
  border: 1px solid var(--theme-border);
  background: var(--theme-surface-muted);
  outline: none;
  transition: border-color 0.25s ease;
}

.modal-input:focus {
  border-color: var(--theme-primary);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 4px;
}

.split-result {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 220px;
  overflow-y: auto;
  padding-top: 8px;
  border-top: 1px solid var(--theme-border);
}

.split-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--theme-text);
}

.split-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.split-meta {
  color: var(--theme-text-muted);
}

/* 导出方式选择 */
.export-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.export-option {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px;
  text-align: left;
  border: 1px solid var(--theme-border);
  background: transparent;
  cursor: pointer;
  transition: border-color 0.25s ease, background 0.25s ease;
}

.export-option:hover {
  border-color: var(--theme-primary);
  background: var(--theme-primary-soft);
}

.export-option:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.option-title {
  font-size: 13px;
  color: var(--theme-primary-text);
  letter-spacing: 0.6px;
}

.option-desc {
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--theme-text-muted);
}

.export-hint {
  margin: 0;
  font-size: 11.5px;
  color: var(--theme-text-muted);
}

.hidden-input {
  display: none;
}

/* 提示条 */
.toast {
  position: fixed;
  left: 50%;
  bottom: 34px;
  transform: translateX(-50%);
  z-index: 2100;
  max-width: 70vw;
  padding: 9px 18px;
  font-size: 12.5px;
  letter-spacing: 0.5px;
  color: var(--theme-text);
  border: 1px solid var(--theme-primary);
  background: var(--theme-surface);
  box-shadow: var(--theme-shadow);
}

.toast.error {
  border-color: #d9534f;
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 10px);
}

@media (max-width: 1100px) {
  .thumb-panel {
    width: 120px;
  }

  .editor-subtitle {
    max-width: 40vw;
  }
}

@media (max-width: 768px) {
  .editor-header {
    flex-wrap: wrap;
    gap: 10px;
  }

  .header-actions {
    margin-left: 0;
  }

  .thumb-panel {
    display: none;
  }

  .editor-toolbar {
    gap: 8px;
  }
}
</style>
