<template>
  <div class="page-container">
    <DynamicParticleBackground />
    <DecorationCanvas 
      button-text="返回首页" 
      :button-width="100" 
      @button-click="goBack" 
    />

    <div class="main-content">
      <div v-if="loading" class="loading"><Loader text="加载中..." /></div>
      <div v-else-if="error" class="error">{{ error }}</div>
      <div v-else class="profile-container">
        <div class="profile-card">
          <div class="profile-header">
            <div class="avatar-section">
              <div class="avatar-wrapper" @mouseenter="showUploadOverlay = true" @mouseleave="showUploadOverlay = false">
                <div v-if="userInfo.avatar" class="avatar-image">
                  <img :src="userInfo.avatar" alt="头像" />
                </div>
                <div v-else class="avatar-placeholder">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                    <circle cx="12" cy="7" r="4"></circle>
                  </svg>
                </div>
                
                <div 
                  class="upload-overlay" 
                  :class="{ 'show': showUploadOverlay }"
                  @click="triggerFileInput"
                >
                  <div class="upload-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <line x1="12" y1="5" x2="12" y2="19"></line>
                      <line x1="5" y1="12" x2="19" y2="12"></line>
                    </svg>
                  </div>
                  <span class="upload-text">{{ userInfo.avatar ? '更换头像' : '上传头像' }}</span>
                </div>
                
                <input 
                  ref="fileInputRef"
                  type="file" 
                  accept="image/*" 
                  class="file-input"
                  @change="handleImageUpload"
                />
              </div>
              
              <div class="avatar-toggle">
                <ToggleSwitch v-model="isEditMode" aria-label="编辑资料" />
              </div>
            </div>

            <div class="info-section">
              <div class="form-group">
                <label>账户名称</label>
                <div class="form-row">
                  <div class="form-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                      <circle cx="12" cy="7" r="4"></circle>
                    </svg>
                  </div>
                  <input 
                    v-model="formData.username" 
                    :disabled="!isEditMode"
                    class="form-input"
                    :class="{ 'disabled': !isEditMode }"
                    :maxlength="11"
                    @input="handleUsernameInput"
                    @blur="validateUsername"
                  />
                </div>
                <span v-if="formErrors.username" class="error-message">{{ formErrors.username }}</span>
              </div>
              
              <div class="form-group">
                <label>绿洲・Handle</label>
                <div class="form-row">
                  <div class="form-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <rect x="3" y="5" width="18" height="14" rx="2"></rect>
                      <circle cx="8" cy="11" r="2"></circle>
                      <path d="M14 10h4M14 14h4M5 17c0-1.5 1.5-2.5 3-2.5s3 1 3 2.5"></path>
                    </svg>
                  </div>
                  <input 
                    v-model="formData.account" 
                    :disabled="!isEditMode"
                    class="form-input"
                    :class="{ 'disabled': !isEditMode }"
                    :maxlength="20"
                    placeholder="设置绿洲・Handle"
                    @input="handleAccountInput"
                    @blur="validateAccount"
                  />
                </div>
                <span v-if="formErrors.account" class="error-message">{{ formErrors.account }}</span>
                <span v-else class="form-hint">6-20位，字母开头，可包含字母、数字和下划线，每月仅可修改一次</span>
              </div>

              <div class="form-group">
                <label>邮箱</label>
                <div class="form-row">
                  <div class="form-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                      <polyline points="22,6 12,13 2,6"></polyline>
                    </svg>
                  </div>
                  <input 
                    v-model="formData.email" 
                    disabled
                    class="form-input disabled"
                  />
                </div>
              </div>
              
              <div class="form-group">
                <label>简介</label>
                <div class="form-row">
                  <div class="form-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                      <line x1="16" y1="13" x2="8" y2="13"></line>
                      <line x1="16" y1="17" x2="8" y2="17"></line>
                    </svg>
                  </div>
                  <textarea 
                    v-model="formData.bio" 
                    :disabled="!isEditMode"
                    class="form-textarea"
                    :class="{ 'disabled': !isEditMode }"
                    rows="2"
                    :maxlength="30"
                    @input="handleBioInput"
                    @blur="validateBio"
                  ></textarea>
                </div>
                <span v-if="formErrors.bio" class="error-message">{{ formErrors.bio }}</span>
              </div>
            </div>
          </div>

          <div class="profile-divider"></div>

          <div class="edit-section">
            <span v-if="saveError" class="error-message save-error">{{ saveError }}</span>
            <Transition name="btn-expand">
              <button 
                v-if="isEditMode"
                class="save-btn"
                :class="{ 'loading': isSaving }"
                @click="handleSaveClick"
              >
                <video class="btn-video" autoplay loop muted playsinline>
                  <source src="@/assets/videos/btn-confirmbackground.mp4" type="video/mp4">
                </video>
                <span class="btn-text">{{ isSaving ? '保存中...' : '保存' }}</span>
              </button>
            </Transition>
          </div>
        </div>
      </div>
    </div>

    <ConfirmDialog 
      :visible="showConfirmDialog" 
      message="确定要保存修改吗？" 
      @confirm="saveChanges" 
      @update:visible="showConfirmDialog = $event" 
    />

    <AvatarCropDialog
      :visible="showCropDialog"
      :source="cropSource"
      @confirm="handleCropConfirm"
      @cancel="handleCropCancel"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useTheme } from '@/composables/useTheme';
import DynamicParticleBackground from '@/components/DynamicParticleBackground.vue';
import DecorationCanvas from '@/components/DecorationCanvas.vue';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import AvatarCropDialog, { type AvatarCropParams } from '@/components/AvatarCropDialog.vue';
import ToggleSwitch from '@/components/ToggleSwitch.vue';
import Loader from '@/components/Loader.vue';

const { themeColors } = useTheme();

const router = useRouter();

interface UserInfo {
  username: string;
  account: string;
  accountUpdatedMonth: string;
  email: string;
  bio: string;
  avatar: string | null;
}

interface FormErrors {
  username: string;
  account: string;
  bio: string;
}

const ACCOUNT_REGEX = /^[A-Za-z][A-Za-z0-9_]{5,19}$/;

const loading = ref(true);
const error = ref('');
const showUploadOverlay = ref(false);
const isEditMode = ref(false);
const isSaving = ref(false);
const showConfirmDialog = ref(false);
const fileInputRef = ref<HTMLInputElement | null>(null);
const avatarChanged = ref(false);
const showCropDialog = ref(false);
const cropSource = ref<string | null>(null);
// 待提交给后端的原图与裁剪区域参数
const pendingAvatarSource = ref<string | null>(null);
const pendingAvatarCrop = ref<AvatarCropParams | null>(null);

// 头像原图大小与上传前缩放上限（降低传输体积，坐标仍按缩放后的原图计算）
const MAX_AVATAR_FILE_SIZE = 6 * 1024 * 1024;
const MAX_SOURCE_EDGE = 1920;

const formErrors = reactive<FormErrors>({
  username: '',
  account: '',
  bio: ''
});

const handleUsernameInput = () => {
  let value = formData.username;
  const chineseCount = (value.match(/[\u4e00-\u9fa5]/g) || []).length;
  const otherCount = value.replace(/[\u4e00-\u9fa5]/g, '').length;
  
  if (chineseCount > 6) {
    value = value.slice(0, 6);
  } else if (chineseCount === 0 && otherCount > 11) {
    value = value.slice(0, 11);
  } else {
    const maxOther = 11 - chineseCount * (11 / 6);
    if (otherCount > maxOther) {
      value = value.slice(0, value.length - (otherCount - Math.floor(maxOther)));
    }
  }
  
  formData.username = value;
  
  if (formData.username.trim()) {
    formErrors.username = '';
  }
};

const validateUsername = () => {
  if (!formData.username.trim()) {
    formErrors.username = '账户名称不能为空';
  } else {
    formErrors.username = '';
  }
};

const handleAccountInput = () => {
  formData.account = formData.account.replace(/[^A-Za-z0-9_]/g, '').slice(0, 20);
  if (formErrors.account) {
    formErrors.account = '';
  }
};

const validateAccount = () => {
  const value = formData.account.trim();
  if (!value) {
    formErrors.account = '绿洲・Handle不能为空';
  } else if (!ACCOUNT_REGEX.test(value)) {
    formErrors.account = '绿洲・Handle需为6-20位，以字母开头，只能包含字母、数字和下划线';
  } else {
    formErrors.account = '';
  }
};

const handleBioInput = () => {
  if (formData.bio.trim()) {
    formErrors.bio = '';
  }
};

const validateBio = () => {
  if (!formData.bio.trim()) {
    formErrors.bio = '简介不能为空';
  } else {
    formErrors.bio = '';
  }
};

const validateForm = (): boolean => {
  formErrors.username = '';
  formErrors.account = '';
  formErrors.bio = '';
  
  let isValid = true;
  
  if (!formData.username.trim()) {
    formErrors.username = '账户名称不能为空';
    isValid = false;
  }

  const accountValue = formData.account.trim();
  if (!accountValue) {
    formErrors.account = '绿洲・Handle不能为空';
    isValid = false;
  } else if (!ACCOUNT_REGEX.test(accountValue)) {
    formErrors.account = '绿洲・Handle需为6-20位，以字母开头，只能包含字母、数字和下划线';
    isValid = false;
  }
  
  if (!formData.bio.trim()) {
    formErrors.bio = '简介不能为空';
    isValid = false;
  }
  
  return isValid;
};

const handleSaveClick = () => {
  if (validateForm()) {
    showConfirmDialog.value = true;
  }
};

const userInfo = reactive<UserInfo>({
  username: '',
  account: '',
  accountUpdatedMonth: '',
  email: '',
  bio: '',
  avatar: null
});

const formData = reactive<UserInfo>({
  username: '',
  account: '',
  accountUpdatedMonth: '',
  email: '',
  bio: '',
  avatar: null
});

const hasChanges = ref(false);
const saveError = ref('');

watch([() => formData.username, () => formData.account, () => formData.bio], () => {
  hasChanges.value =
    formData.username !== userInfo.username ||
    formData.account.trim() !== userInfo.account ||
    formData.bio !== userInfo.bio;
});

const goBack = () => {
  router.push('/');
};

const triggerFileInput = () => {
  fileInputRef.value?.click();
};

const readFileAsDataUrl = (file: File): Promise<string | null> =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });

// 超大图片先等比压缩，保证请求体积可控且不影响裁剪坐标计算
const shrinkSourceImage = (dataUrl: string): Promise<string> =>
  new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const maxEdge = Math.max(image.naturalWidth, image.naturalHeight);
      if (maxEdge <= MAX_SOURCE_EDGE) {
        resolve(dataUrl);
        return;
      }

      const ratio = MAX_SOURCE_EDGE / maxEdge;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.naturalWidth * ratio);
      canvas.height = Math.round(image.naturalHeight * ratio);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }

      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.92));
    };
    image.onerror = () => resolve(dataUrl);
    image.src = dataUrl;
  });

const handleImageUpload = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = '';
  
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    saveError.value = '请选择图片文件';
    return;
  }

  if (file.size > MAX_AVATAR_FILE_SIZE) {
    saveError.value = '图片大小不能超过 6MB';
    return;
  }

  saveError.value = '';
  const dataUrl = await readFileAsDataUrl(file);
  if (!dataUrl) {
    saveError.value = '图片读取失败，请更换图片重试';
    return;
  }

  cropSource.value = await shrinkSourceImage(dataUrl);
  showCropDialog.value = true;
};

// 确认裁剪后先本地预览，真正保存时再把原图与裁剪参数提交给后端
const handleCropConfirm = ({ dataUrl, crop }: { dataUrl: string; crop: AvatarCropParams }) => {
  formData.avatar = dataUrl;
  userInfo.avatar = dataUrl;
  pendingAvatarSource.value = cropSource.value;
  pendingAvatarCrop.value = crop;
  avatarChanged.value = true;
  hasChanges.value = true;
  showCropDialog.value = false;
};

const handleCropCancel = () => {
  showCropDialog.value = false;
};

const fetchUserInfo = async () => {
  const token = localStorage.getItem('token');
  if (!token) {
    error.value = '请先登录';
    loading.value = false;
    return;
  }

  try {
    const response = await fetch('/api/auth/me', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (response.ok) {
      const data = await response.json();
      if (data.user) {
        userInfo.username = data.user.username || '';
        userInfo.account = data.user.account || '';
        userInfo.accountUpdatedMonth = data.user.accountUpdatedMonth || '';
        userInfo.email = data.user.email || '';
        userInfo.bio = data.user.bio || '';
        userInfo.avatar = data.user.avatar_url || null;
        
        formData.username = userInfo.username;
        formData.account = userInfo.account;
        formData.accountUpdatedMonth = userInfo.accountUpdatedMonth;
        formData.email = userInfo.email;
        formData.bio = userInfo.bio;
        formData.avatar = userInfo.avatar;
      }
    } else {
      const errData = await response.json();
      error.value = errData.error || '获取用户信息失败';
    }
  } catch (err) {
    error.value = '网络错误';
  } finally {
    loading.value = false;
  }
};

const saveChanges = async () => {
  if (!hasChanges.value) return;

  isSaving.value = true;
  saveError.value = '';
  const token = localStorage.getItem('token');
  
  if (!token) {
    alert('请先登录');
    isSaving.value = false;
    return;
  }

  const nextAccount = formData.account.trim();
  const accountChanged = nextAccount !== userInfo.account;

  try {
    const updateData: {
      username?: string;
      account?: string;
      bio?: string;
      avatar_base64?: string;
      avatar_crop?: AvatarCropParams;
    } = {};
    
    if (formData.username !== userInfo.username) {
      updateData.username = formData.username;
    }
    if (accountChanged) {
      updateData.account = nextAccount;
    }
    if (formData.bio !== userInfo.bio) {
      updateData.bio = formData.bio;
    }
    if (avatarChanged.value && formData.avatar) {
      // 后端依据裁剪参数从原图生成最终头像文件
      updateData.avatar_base64 = pendingAvatarSource.value || formData.avatar;
      if (pendingAvatarCrop.value) {
        updateData.avatar_crop = pendingAvatarCrop.value;
      }
    }

    const response = await fetch('/api/auth/update-profile', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(updateData)
    });

    if (response.ok) {
      userInfo.username = formData.username;
      userInfo.bio = formData.bio;
      if (avatarChanged.value || accountChanged) {
        await fetchUserInfo();
      }
      avatarChanged.value = false;
      hasChanges.value = false;
      isEditMode.value = false;
    } else {
      const errData = await response.json().catch(() => ({}));
      const message = errData.error || '保存失败，请稍后重试';
      if (accountChanged) {
        formErrors.account = message;
      } else {
        saveError.value = message;
      }
    }
  } catch (err) {
    saveError.value = '网络错误，请稍后重试';
  } finally {
    isSaving.value = false;
  }
};

onMounted(() => {
  fetchUserInfo();
});
</script>

<style scoped>
.page-container {
  min-height: 100vh;
  width: 100%;
  position: relative;
  overflow-x: hidden;
}

.main-content {
  position: relative;
  z-index: 1;
  padding: 40px;
  display: flex;
  justify-content: flex-start;
  align-items: flex-start;
  min-height: calc(100vh - 120px);
}

.loading {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
  color: v-bind('themeColors.secondary');
}

.error {
  text-align: left;
  padding: 20px;
  color: v-bind('themeColors.secondary');
}

.profile-container {
  width: 100%;
  max-width: 600px;
}

.profile-card {
  padding-top: 0;
  padding-bottom: 0;
  height: auto;
}

.profile-header {
  display: flex;
  gap: 30px;
  align-items: flex-start;
}

.avatar-section {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.avatar-wrapper {
  position: relative;
  width: 150px;
  height: 150px;
  cursor: pointer;
}

.avatar-image {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.avatar-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-placeholder {
  width: 100%;
  height: 100%;
  border: 2px dashed var(--theme-border);
  background: var(--theme-surface-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--theme-text-muted);
}

.avatar-placeholder svg {
  width: 50px;
  height: 50px;
}

.upload-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--theme-overlay);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  opacity: 0;
  visibility: hidden;
  transition: all 0.3s ease;
}

.upload-overlay.show {
  opacity: 1;
  visibility: visible;
}

.upload-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  margin-bottom: 8px;
}

.upload-icon svg {
  width: 30px;
  height: 30px;
}

.upload-text {
  color: #fff;
  font-size: 12px;
  font-family: 'Rajdhani', sans-serif;
}

.file-input {
  display: none;
}

.avatar-toggle {
  width: 150px;
}

.info-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
  border-bottom: 2px solid v-bind('themeColors.primary');
}

.form-group label {
  color: v-bind('themeColors.primaryText');
  font-size: 14px;
  font-weight: 600;
  font-family: 'Rajdhani', sans-serif;
}

.form-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 10px;
}

.form-icon {
  width: 20px;
  height: 20px;
  color: v-bind('themeColors.primaryText');
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.form-icon svg {
  width: 100%;
  height: 100%;
}

.form-input {
  width: 100%;
  padding: 6px 0;
  background: transparent;
  border: none;
  color: var(--theme-text);
  font-size: 14px;
  font-family: 'Rajdhani', sans-serif;
  outline: none;
}

.form-input.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.form-textarea {
  width: 100%;
  padding: 6px 0;
  background: transparent;
  border: none;
  color: var(--theme-text);
  font-size: 14px;
  font-family: 'Rajdhani', sans-serif;
  outline: none;
  resize: none;
  min-height: 40px;
}

.form-textarea.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.error-message {
  color: #ef4444;
  font-size: 12px;
  font-family: 'Rajdhani', sans-serif;
  margin-top: 4px;
  display: block;
}

.form-hint {
  color: var(--theme-text-muted);
  font-size: 11px;
  font-family: 'Rajdhani', sans-serif;
  margin-top: 2px;
  display: block;
}

.save-error {
  margin-right: auto;
  align-self: center;
}

.profile-divider {
  height: auto;
  background: var(--theme-border);
  margin: 25px 0;
}

.edit-section {
  display: flex;
  justify-content: flex-end;
  align-items: center;
}

.save-btn {
  padding: 10px 50px;
  background: var(--theme-surface);
  color: v-bind('themeColors.primaryText');
  border: none;
  border-radius: 0;
  font-size: 16px;
  font-weight: 600;
  font-family: 'Rajdhani', sans-serif;
  width: 420px;
  height: 50px;
  letter-spacing: 10px;
  text-indent: 10px;
  cursor: pointer;
  position: relative;
  overflow: hidden;
  box-shadow: inset 0 0 0 0.5px v-bind('themeColors.primary'), 0 3px 0 0 v-bind('themeColors.primary');
}

.btn-video {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.4s ease;
}

.save-btn:hover:not(:disabled) .btn-video {
  opacity: 0.7;
}

.btn-text {
  position: relative;
  z-index: 1;
}

.save-btn::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: v-bind('themeColors.primary');
  opacity: 0;
  transition: opacity 0.3s ease;
  pointer-events: none;
  z-index: 0;
}

.save-btn:hover:not(:disabled)::before {
  opacity: 0.3;
}

.save-btn:hover:not(:disabled) {
  color: #ffffff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);
}

.save-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-expand-enter-active {
  animation: btn-expand-in 0.3s ease forwards;
}

.btn-expand-leave-active {
  animation: btn-expand-out 0.3s ease forwards;
}

@keyframes btn-expand-in {
  0% {
    opacity: 0;
    transform: scaleX(0);
  }
  100% {
    opacity: 1;
    transform: scaleX(1);
  }
}

@keyframes btn-expand-out {
  0% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
</style>