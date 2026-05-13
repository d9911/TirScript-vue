<template>
  <div class="img-wrapper">
    <div class="controler">
      <input type="file" accept="image/*" @change="handleNewFile" />
      <button v-if="box.w && box.h" @click="saveCrop">save</button>
      <!-- Кнопка для отключения фото и очистки рамки -->
      <button v-if="imageDataUrl" @click="clearAll">clear</button>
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
      <!-- изображение -->
      <img :src="imageDataUrl" ref="imgRef" class="source-img" @load="onImageLoad" />

      <!-- рамка -->
      <div
        v-show="box.w && box.h"
        class="box-selection"
        :style="{
          top: box.y + 'px',
          left: box.x + 'px',
          width: box.w + 'px',
          height: box.h + 'px',
        }"
      >
        <!-- Квадратики теперь внутри рамки и привязаны к её углам -->
        <div class="dot top-left"></div>
        <div class="dot top-right"></div>
        <div class="dot bottom-left"></div>
        <div class="dot bottom-right"></div>
      </div>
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

const box = reactive({ x: 0, y: 0, w: 0, h: 0 })

// down img
const handleNewFile = (e: Event) => {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) {
    imageDataUrl.value = URL.createObjectURL(file)
    box.x = 0
    box.w = 0
  }
}

// отображение выполнено на экране DOM
const onImageLoad = () => {
  if (imgRef.value) {
    originalHeight = imgRef.value.naturalHeight
    originalWidth = imgRef.value.naturalWidth
  }
}

// начало выделения
const startDrag = (e: MouseEvent) => {
  if (!areaRef.value) return
  isDragging.value = true

  // Узнаем, где находится .work-area на экране
  const rectD = areaRef.value.getBoundingClientRect()

  // Высчитываем координаты клика относительно картинки
  startY = e.clientY - rectD.top
  startX = e.clientX - rectD.left

  box.x = startX
  box.y = startY
  box.w = 0
  box.h = 0
}

// процесс перерасчёта рамки
const onDrag = (e: MouseEvent) => {
  if (!isDragging.value || !areaRef.value) return

  const rect = areaRef.value.getBoundingClientRect()

  // Текущая позиция мыши. Ограничиваем её размерами контейнера через Math.max и Math.min
  const currentX = Math.max(0, Math.min(e.clientX - rect.left, rect.width))
  const currentY = Math.max(0, Math.min(e.clientY - rect.top, rect.height))

  // Рисуем рамку в любую сторону
  box.x = Math.min(startX, currentX)
  box.y = Math.min(startY, currentY)
  box.w = Math.abs(currentX - startX)
  box.h = Math.abs(currentY - startY)
}

// отпустили мышь
const stopDrag = () => {
  isDragging.value = false
}

// результат
const saveCrop = () => {
  if (!areaRef.value) return

  // Высчитываем масштаб: во сколько раз реальная картинка больше той, что на экране
  const scaleX = originalWidth / areaRef.value.clientWidth
  const scaleY = originalHeight / areaRef.value.clientHeight

  // Умножаем координаты рамки на масштаб
  emit('save', {
    x: Math.round(box.x * scaleX),
    y: Math.round(box.y * scaleY),
    height: Math.round(box.h * scaleY),
    width: Math.round(box.w * scaleX),
  })
}

// функция для полного отключения картинки и выделения
const clearAll = () => {
  imageDataUrl.value = null
  box.w = 0
  box.h = 0
}
</script>

<style scoped>
.img-wrapper {
  display: flex;
  gap: 15px;
  flex-direction: column;
}

.controler {
  display: flex;
  justify-content: center;
  gap: 10px;
}
.work-area {
  position: relative;
  display: inline-block;
  max-width: 100%;
  max-height: 80svh;
  user-select: none;
  overflow: hidden;
}
.work-area:has(.box-selection.green) {
  overflow: none;
}

.source-img {
  display: block;
  max-width: 100%;
  max-height: 80vh;
  pointer-events: none;
}

.box-selection {
  position: absolute;
  border: 2px solid #000000;
  background-color: transparent;
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.6);
  pointer-events: none;
}

.dot {
  position: absolute;
  width: 10px;
  height: 10px;
  background-color: #87cefa;
  border: 1px solid #000;
  pointer-events: auto;
}


.top-left {
  top: -6px;
  left: -6px;
}
.top-right {
  top: -6px;
  right: -6px;
}
.bottom-left {
  bottom: -6px;
  left: -6px;
}
.bottom-right {
  bottom: -6px;
  right: -6px;
}

.green {
  border: 2px dashed #00ff00;
  background-color: rgba(0, 255, 0, 0.2);
  pointer-events: none;
}
</style>
