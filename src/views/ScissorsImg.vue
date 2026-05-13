<template>
  <div class="img-wrapper">
    <div class="controler">
      <input type="file" accept="image/*" @change="handleNewFile" />
      <button v-if="box.w && box.h" @click="showSaveMenu" class="save-btn">save</button>
      <button v-if="imageDataUrl" @click="clearAll" class="clear-btn">clear</button>
      <button v-if="imageDataUrl" @click="toggleMode" class="mode-btn">
        {{ selectionMode === 'outside' ? 'Mode: Outside' : 'Mode: Inside' }}
      </button>
    </div>

    <div
      v-if="imageDataUrl"
      class="work-area"
      ref="areaRef"
      @mousedown.prevent="startDrag"
      @mousemove="onDrag"
      @mouseup="stopDrag"
      @mouseleave="stopDrag"
    >
      <img :src="imageDataUrl" ref="imgRef" class="source-img" @load="onImageLoad" />

      <div
        v-show="box.w && box.h"
        class="box-selection"
        :class="selectionMode"
        :style="{
          top: box.y + 'px',
          left: box.x + 'px',
          width: box.w + 'px',
          height: box.h + 'px',
        }"
      >
        <div class="dot top-left"></div>
        <div class="dot top-right"></div>
        <div class="dot bottom-left"></div>
        <div class="dot bottom-right"></div>
      </div>
    </div>

    <!-- Меню выбора при сохранении -->
    <div v-if="showMenu" class="save-menu" @click.stop>
      <div class="menu-header">What to save?</div>
      <button @click="saveCoordinates" class="menu-item">
        <span class="icon">📋</span>
        <span>Coordinates & Size</span>
      </button>
      <button @click="saveCroppedImage" class="menu-item">
        <span class="icon">🖼️</span>
        <span>Cropped Image</span>
      </button>
      <button @click="showMenu = false" class="menu-item cancel">
        <span class="icon">✕</span>
        <span>Cancel</span>
      </button>
    </div>

    <!-- Уведомление -->
    <div v-if="notification" class="notification" :class="notification.type">
      {{ notification.message }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'

const emit = defineEmits(['save'])

const imageDataUrl = ref<string | null>(null)
const imgRef = ref<HTMLImageElement | null>(null)
const areaRef = ref<HTMLElement | null>(null)

let originalWidth = 0
let originalHeight = 0

let startX = 0
let startY = 0

const isDragging = ref(false)
const showMenu = ref(false)
const selectionMode = ref<'outside' | 'inside'>('outside')

const box = reactive({ x: 0, y: 0, w: 0, h: 0 })

let animationFrameId: number | null = null

interface Notification {
  message: string
  type: 'success' | 'error'
}

const notification = ref<Notification | null>(null)

const handleNewFile = (e: Event) => {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) {
    imageDataUrl.value = URL.createObjectURL(file)
    box.x = 0
    box.w = 0
  }
}

const onImageLoad = () => {
  if (imgRef.value) {
    originalHeight = imgRef.value.naturalHeight
    originalWidth = imgRef.value.naturalWidth
  }
}

const startDrag = (e: MouseEvent) => {
  if (!areaRef.value) return
  isDragging.value = true

  const rectD = areaRef.value.getBoundingClientRect()

  startY = e.clientY - rectD.top
  startX = e.clientX - rectD.left

  box.x = startX
  box.y = startY
  box.w = 0
  box.h = 0
}

const onDrag = (e: MouseEvent) => {
  if (!isDragging.value || !areaRef.value) return

  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId)
  }

  animationFrameId = requestAnimationFrame(() => {
    const rect = areaRef.value!.getBoundingClientRect()

    const currentX = Math.max(0, Math.min(e.clientX - rect.left, rect.width))
    const currentY = Math.max(0, Math.min(e.clientY - rect.top, rect.height))

    box.x = Math.min(startX, currentX)
    box.y = Math.min(startY, currentY)
    box.w = Math.abs(currentX - startX)
    box.h = Math.abs(currentY - startY)

    animationFrameId = null
  })
}

const stopDrag = () => {
  isDragging.value = false
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId)
    animationFrameId = null
  }
}

const showSaveMenu = () => {
  showMenu.value = true
}

const getRealCoordinates = () => {
  if (!areaRef.value) return null

  const scaleX = originalWidth / areaRef.value.clientWidth
  const scaleY = originalHeight / areaRef.value.clientHeight

  return {
    x: Math.round(box.x * scaleX),
    y: Math.round(box.y * scaleY),
    height: Math.round(box.h * scaleY),
    width: Math.round(box.w * scaleX),
  }
}

const saveCoordinates = async () => {
  const coords = getRealCoordinates()
  if (!coords) return

  const text = `x: ${coords.x}, y: ${coords.y}, width: ${coords.width}, height: ${coords.height}`

  try {
    await navigator.clipboard.writeText(text)
    showNotification('Coordinates copied to clipboard!', 'success')
    emit('save', coords)
  } catch (err) {
    showNotification('Failed to copy coordinates', 'error')
  }

  showMenu.value = false
}

const saveCroppedImage = async () => {
  if (!imgRef.value || !imageDataUrl.value) return

  const coords = getRealCoordinates()
  if (!coords) return

  try {
    const canvas = document.createElement('canvas')
    canvas.width = coords.width
    canvas.height = coords.height

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      showNotification('Failed to create canvas context', 'error')
      showMenu.value = false
      return
    }

    ctx.drawImage(
      imgRef.value,
      coords.x,
      coords.y,
      coords.width,
      coords.height,
      0,
      0,
      coords.width,
      coords.height,
    )

    const blob = await new Promise<Blob>((resolve) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob)
      }, 'image/png')
    })

    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])

    showNotification('Cropped image copied to clipboard!', 'success')
    emit('save', coords)
  } catch (err) {
    showNotification('Failed to copy cropped image', 'error')
  }

  showMenu.value = false
}

const showNotification = (message: string, type: 'success' | 'error') => {
  notification.value = { message, type }
  setTimeout(() => {
    notification.value = null
  }, 3000)
}

const clearAll = () => {
  imageDataUrl.value = null
  box.w = 0
  box.h = 0
}

const toggleMode = () => {
  selectionMode.value = selectionMode.value === 'outside' ? 'inside' : 'outside'
}
</script>

<style scoped>
body {
  background: #ada996; /* fallback for old browsers */
  background: -webkit-linear-gradient(
    to right,
    #eaeaea,
    #dbdbdb,
    #f2f2f2,
    #ada996
  ); /* Chrome 10-25, Safari 5.1-6 */
  background: linear-gradient(
    to right,
    #eaeaea,
    #dbdbdb,
    #f2f2f2,
    #ada996
  ); /* W3C, IE 10+/ Edge, Firefox 16+, Chrome 26+, Opera 12+, Safari 7+ */
}
.img-wrapper {
  display: flex;
  gap: 20px;
  flex-direction: column;
  padding: 20px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 16px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
}

.controler {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: center;
}

.controler input[type='file'] {
  padding: 10px 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.1);
  color: white;
  cursor: pointer;
  transition: all 0.3s ease;
  backdrop-filter: blur(10px);
}

.controler input[type='file']::-webkit-file-upload-button {
  background: rgba(255, 255, 255, 0.2);
  border: none;
  color: white;
  padding: 6px 12px;
  border-radius: 6px;
  cursor: pointer;
  margin-right: 10px;
  transition: all 0.3s ease;
}

.controler input[type='file']::-webkit-file-upload-button:hover {
  background: rgba(255, 255, 255, 0.3);
}

.controler input[type='file']:hover {
  border-color: rgba(255, 255, 255, 0.5);
  background: rgba(255, 255, 255, 0.15);
}

button {
  padding: 10px 20px;
  border: none;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  backdrop-filter: blur(10px);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  font-size: 14px;
}

.save-btn {
  background: linear-gradient(135deg, #00c853 0%, #00e676 100%);
  color: white;
  box-shadow: 0 4px 15px rgba(0, 200, 83, 0.4);
}

.save-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0, 200, 83, 0.6);
}

.save-btn:active {
  transform: translateY(0);
}

.clear-btn {
  background: linear-gradient(135deg, #ff5252 0%, #ff1744 100%);
  color: white;
  box-shadow: 0 4px 15px rgba(255, 82, 82, 0.4);
}

.clear-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(255, 82, 82, 0.6);
}

.clear-btn:active {
  transform: translateY(0);
}

.mode-btn {
  background: linear-gradient(135deg, #4fc3f7 0%, #29b6f6 100%);
  color: white;
  box-shadow: 0 4px 15px rgba(79, 195, 247, 0.4);
}

.mode-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(79, 195, 247, 0.6);
}

.mode-btn:active {
  transform: translateY(0);
}

.work-area {
  position: relative;
  display: inline-block;
  max-width: 100%;
  max-height: 80svh;
  user-select: none;
  overflow: hidden;
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
  background: rgba(0, 0, 0, 0.2);
}

.source-img {
  display: block;
  max-width: 100%;
  max-height: 80vh;
  pointer-events: none;
  border-radius: 12px;
}

.box-selection {
  position: absolute;
  border: 3px solid #00e676;
  background-color: rgba(0, 230, 118, 0.1);
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.7);
  pointer-events: none;
  border-radius: 4px;
  backdrop-filter: blur(2px);
}

.box-selection.outside {
  border: 3px solid #4fc3f7;
  background-color: transparent;
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.5);
  backdrop-filter: none;
}

.box-selection.inside {
  border: 3px solid #00e676;
  background-color: rgba(0, 230, 118, 0.2);
  box-shadow: none;
  backdrop-filter: blur(2px);
}

.dot {
  position: absolute;
  width: 14px;
  height: 14px;
  background: linear-gradient(135deg, #00e676 0%, #00c853 100%);
  border: 2px solid white;
  border-radius: 50%;
  pointer-events: auto;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
  transition: transform 0.2s ease;
}

.box-selection.outside .dot {
  width: 12px;
  height: 12px;
  background: #4fc3f7;
  border-radius: 2px;
  border: 2px solid white;
}

.box-selection.inside .dot {
  border-radius: 50%;
  background: linear-gradient(135deg, #00e676 0%, #00c853 100%);
}

.dot:hover {
  transform: scale(1.2);
}

.top-left {
  top: -8px;
  left: -8px;
}

.top-right {
  top: -8px;
  right: -8px;
}

.bottom-left {
  bottom: -8px;
  left: -8px;
}

.bottom-right {
  bottom: -8px;
  right: -8px;
}

.save-menu {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(20px);
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.4);
  z-index: 1000;
  min-width: 280px;
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.9);
  }
  to {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
}

.menu-header {
  font-size: 18px;
  font-weight: 700;
  color: #333;
  margin-bottom: 16px;
  text-align: center;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 14px 16px;
  margin-bottom: 8px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
}

.menu-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(102, 126, 234, 0.5);
}

.menu-item:active {
  transform: translateY(0);
}

.menu-item.cancel {
  background: linear-gradient(135deg, #ff5252 0%, #ff1744 100%);
  box-shadow: 0 4px 12px rgba(255, 82, 82, 0.3);
}

.menu-item.cancel:hover {
  box-shadow: 0 6px 16px rgba(255, 82, 82, 0.5);
}

.icon {
  font-size: 20px;
}

.notification {
  position: fixed;
  bottom: 30px;
  left: 50%;
  transform: translateX(-50%);
  padding: 16px 24px;
  border-radius: 12px;
  font-weight: 600;
  font-size: 14px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
  z-index: 1001;
  animation: slideUp 0.3s ease;
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateX(-50%) translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
}

.notification.success {
  background: linear-gradient(135deg, #00c853 0%, #00e676 100%);
  color: white;
}

.notification.error {
  background: linear-gradient(135deg, #ff5252 0%, #ff1744 100%);
  color: white;
}
</style>
