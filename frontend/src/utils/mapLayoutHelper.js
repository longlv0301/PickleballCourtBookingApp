/**
 * Schema và helper cho Sơ đồ cụm sân Pickleball (Facility Court Map — MVP).
 *
 * Quy ước lưu trữ:
 * - JSON `mapLayout` chỉ lưu `courtId` và thông số hình học/hiển thị.
 * - Tên sân, giá/giờ, trạng thái, loại sân luôn được ghép động từ danh sách `courts`.
 */

export const MAP_LAYOUT_VERSION = 1
export const MAP_LAYOUT_MAX_BYTES = 100 * 1024 // 100 KB

export const DEFAULT_CANVAS = Object.freeze({
  width: 960,
  height: 600,
  gridSize: 20,
  backgroundColor: '#f8fafc',
})

export const DEFAULT_BOUNDARY = Object.freeze({
  x: 20,
  y: 20,
  width: 920,
  height: 560,
  fillColor: '#ffffff',
  strokeColor: '#cbd5e1',
})

export const DEFAULT_COURT_SIZE = Object.freeze({
  width: 180,
  height: 90,
  minWidth: 100,
  minHeight: 50,
  maxWidth: 420,
  maxHeight: 240,
})

export const COURT_COLOR_PRESETS = Object.freeze([
  {
    key: 'tournament-blue',
    name: 'Xanh dương thi đấu',
    fillColor: '#1d4ed8',
    kitchenColor: '#0284c7',
  },
  {
    key: 'classic-green',
    name: 'Xanh lá cổ điển',
    fillColor: '#15803d',
    kitchenColor: '#16a34a',
  },
  {
    key: 'emerald-teal',
    name: 'Xanh ngọc',
    fillColor: '#0f766e',
    kitchenColor: '#0d9488',
  },
  {
    key: 'royal-purple',
    name: 'Tím sân VIP',
    fillColor: '#6d28d9',
    kitchenColor: '#7c3aed',
  },
  {
    key: 'clay-terracotta',
    name: 'Đỏ đất nện',
    fillColor: '#b45309',
    kitchenColor: '#d97706',
  },
])

export const DECORATION_TYPES = Object.freeze({
  PARKING: 'PARKING',
  RECEPTION: 'RECEPTION',
  RESTROOM: 'RESTROOM',
  WALKWAY: 'WALKWAY',
  GATE: 'GATE',
  LABEL: 'LABEL',
})

export const DECORATION_PRESETS = Object.freeze({
  [DECORATION_TYPES.PARKING]: {
    type: DECORATION_TYPES.PARKING,
    label: 'Bãi giữ xe',
    width: 160,
    height: 80,
    fillColor: '#e2e8f0',
    strokeColor: '#64748b',
    textColor: '#1e293b',
  },
  [DECORATION_TYPES.RECEPTION]: {
    type: DECORATION_TYPES.RECEPTION,
    label: 'Quầy lễ tân',
    width: 140,
    height: 60,
    fillColor: '#fef3c7',
    strokeColor: '#d97706',
    textColor: '#92400e',
  },
  [DECORATION_TYPES.RESTROOM]: {
    type: DECORATION_TYPES.RESTROOM,
    label: 'WC / Thay đồ',
    width: 120,
    height: 60,
    fillColor: '#e0f2fe',
    strokeColor: '#0284c7',
    textColor: '#075985',
  },
  [DECORATION_TYPES.WALKWAY]: {
    type: DECORATION_TYPES.WALKWAY,
    label: 'Lối đi',
    width: 220,
    height: 40,
    fillColor: '#f1f5f9',
    strokeColor: '#94a3b8',
    textColor: '#475569',
  },
  [DECORATION_TYPES.GATE]: {
    type: DECORATION_TYPES.GATE,
    label: 'Cổng vào',
    width: 100,
    height: 30,
    fillColor: '#dcfce7',
    strokeColor: '#16a34a',
    textColor: '#166534',
  },
  [DECORATION_TYPES.LABEL]: {
    type: DECORATION_TYPES.LABEL,
    label: 'Nhãn khu vực',
    width: 140,
    height: 36,
    fillColor: 'transparent',
    strokeColor: 'transparent',
    textColor: '#334155',
  },
})

const VALID_DECORATION_TYPE_SET = new Set(Object.values(DECORATION_TYPES))

function toFiniteNumber(value, fallback) {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

function normalizeColor(value, fallback) {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  return trimmed || fallback
}

function normalizeRotation(value) {
  const num = toFiniteNumber(value, 0)
  const normalized = ((Math.round(num / 90) * 90) % 360 + 360) % 360
  return normalized === 90 || normalized === 270 ? 90 : 0
}

/**
 * Làm tròn tọa độ/kích thước theo bước lưới (snap-to-grid).
 */
export function snapToGrid(value, gridSize = DEFAULT_CANVAS.gridSize) {
  const step = toFiniteNumber(gridSize, DEFAULT_CANVAS.gridSize)
  if (step <= 1) return Math.round(toFiniteNumber(value, 0))
  return Math.round(toFiniteNumber(value, 0) / step) * step
}

/**
 * Tạo một layout trống hợp lệ theo schema chuẩn.
 */
export function createEmptyMapLayout(options = {}) {
  const width = clamp(toFiniteNumber(options.width, DEFAULT_CANVAS.width), 400, 3000)
  const height = clamp(toFiniteNumber(options.height, DEFAULT_CANVAS.height), 300, 2000)
  const gridSize = clamp(toFiniteNumber(options.gridSize, DEFAULT_CANVAS.gridSize), 5, 100)

  return {
    version: MAP_LAYOUT_VERSION,
    canvas: {
      width,
      height,
      gridSize,
      backgroundColor: normalizeColor(options.backgroundColor, DEFAULT_CANVAS.backgroundColor),
    },
    boundary: {
      x: DEFAULT_BOUNDARY.x,
      y: DEFAULT_BOUNDARY.y,
      width: Math.max(width - DEFAULT_BOUNDARY.x * 2, 100),
      height: Math.max(height - DEFAULT_BOUNDARY.y * 2, 100),
      fillColor: DEFAULT_BOUNDARY.fillColor,
      strokeColor: DEFAULT_BOUNDARY.strokeColor,
    },
    courts: [],
    decorations: [],
  }
}

function normalizeCourtItem(item, index) {
  if (!item || typeof item !== 'object') return null
  if (item.courtId === undefined || item.courtId === null || item.courtId === '') return null

  const rawCourtId = item.courtId
  const numericCourtId = Number(rawCourtId)
  const courtId = Number.isFinite(numericCourtId) ? numericCourtId : String(rawCourtId).trim()
  if (courtId === '') return null

  const defaultPreset = COURT_COLOR_PRESETS[0]
  const id =
    typeof item.id === 'string' && item.id.trim()
      ? item.id.trim()
      : `court-item-${String(courtId)}-${index + 1}`

  return {
    id,
    courtId,
    label: typeof item.label === 'string' ? item.label.trim().slice(0, 40) : '',
    x: Math.round(toFiniteNumber(item.x, 40)),
    y: Math.round(toFiniteNumber(item.y, 40)),
    width: Math.round(
      clamp(
        toFiniteNumber(item.width, DEFAULT_COURT_SIZE.width),
        DEFAULT_COURT_SIZE.minWidth,
        DEFAULT_COURT_SIZE.maxWidth,
      ),
    ),
    height: Math.round(
      clamp(
        toFiniteNumber(item.height, DEFAULT_COURT_SIZE.height),
        DEFAULT_COURT_SIZE.minHeight,
        DEFAULT_COURT_SIZE.maxHeight,
      ),
    ),
    rotation: normalizeRotation(item.rotation),
    fillColor: normalizeColor(item.fillColor, defaultPreset.fillColor),
    kitchenColor: normalizeColor(item.kitchenColor, defaultPreset.kitchenColor),
  }
}

function normalizeDecorationItem(item, index) {
  if (!item || typeof item !== 'object') return null

  const type = VALID_DECORATION_TYPE_SET.has(item.type) ? item.type : DECORATION_TYPES.LABEL
  const preset = DECORATION_PRESETS[type]
  const id =
    typeof item.id === 'string' && item.id.trim()
      ? item.id.trim()
      : `dec-${type.toLowerCase()}-${index + 1}`

  return {
    id,
    type,
    label:
      typeof item.label === 'string' && item.label.trim()
        ? item.label.trim().slice(0, 60)
        : preset.label,
    x: Math.round(toFiniteNumber(item.x, 40)),
    y: Math.round(toFiniteNumber(item.y, 40)),
    width: Math.round(clamp(toFiniteNumber(item.width, preset.width), 30, 1200)),
    height: Math.round(clamp(toFiniteNumber(item.height, preset.height), 20, 800)),
    rotation: normalizeRotation(item.rotation),
    fillColor: normalizeColor(item.fillColor, preset.fillColor),
    strokeColor: normalizeColor(item.strokeColor, preset.strokeColor),
    textColor: normalizeColor(item.textColor, preset.textColor),
  }
}

/**
 * Parse và chuẩn hóa `mapLayout` một cách an toàn (nhận object hoặc chuỗi JSON).
 * Trả về `null` nếu dữ liệu rỗng hoặc không hợp lệ (không ném lỗi).
 */
export function parseMapLayout(rawLayout) {
  if (rawLayout === null || rawLayout === undefined || rawLayout === '') {
    return null
  }

  let parsed = rawLayout
  if (typeof rawLayout === 'string') {
    const trimmed = rawLayout.trim()
    if (!trimmed) return null
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      return null
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null
  }

  const rawCanvas = parsed.canvas && typeof parsed.canvas === 'object' ? parsed.canvas : {}
  const canvasWidth = clamp(toFiniteNumber(rawCanvas.width, DEFAULT_CANVAS.width), 400, 3000)
  const canvasHeight = clamp(toFiniteNumber(rawCanvas.height, DEFAULT_CANVAS.height), 300, 2000)
  const gridSize = clamp(toFiniteNumber(rawCanvas.gridSize, DEFAULT_CANVAS.gridSize), 5, 100)

  const rawBoundary =
    parsed.boundary && typeof parsed.boundary === 'object' ? parsed.boundary : {}
  const boundary = {
    x: Math.round(toFiniteNumber(rawBoundary.x, DEFAULT_BOUNDARY.x)),
    y: Math.round(toFiniteNumber(rawBoundary.y, DEFAULT_BOUNDARY.y)),
    width: Math.round(
      clamp(
        toFiniteNumber(rawBoundary.width, Math.max(canvasWidth - DEFAULT_BOUNDARY.x * 2, 100)),
        100,
        canvasWidth,
      ),
    ),
    height: Math.round(
      clamp(
        toFiniteNumber(rawBoundary.height, Math.max(canvasHeight - DEFAULT_BOUNDARY.y * 2, 100)),
        100,
        canvasHeight,
      ),
    ),
    fillColor: normalizeColor(rawBoundary.fillColor, DEFAULT_BOUNDARY.fillColor),
    strokeColor: normalizeColor(rawBoundary.strokeColor, DEFAULT_BOUNDARY.strokeColor),
  }

  const rawCourts = Array.isArray(parsed.courts) ? parsed.courts : []
  const seenCourtIds = new Set()
  const courts = []
  for (let i = 0; i < rawCourts.length; i += 1) {
    const normalized = normalizeCourtItem(rawCourts[i], i)
    if (!normalized) continue
    const key = String(normalized.courtId)
    if (seenCourtIds.has(key)) continue
    seenCourtIds.add(key)
    courts.push(normalized)
  }

  const rawDecorations = Array.isArray(parsed.decorations) ? parsed.decorations : []
  const decorations = []
  for (let i = 0; i < rawDecorations.length; i += 1) {
    const normalized = normalizeDecorationItem(rawDecorations[i], i)
    if (normalized) {
      decorations.push(normalized)
    }
  }

  return {
    version: toFiniteNumber(parsed.version, MAP_LAYOUT_VERSION),
    canvas: {
      width: Math.round(canvasWidth),
      height: Math.round(canvasHeight),
      gridSize: Math.round(gridSize),
      backgroundColor: normalizeColor(rawCanvas.backgroundColor, DEFAULT_CANVAS.backgroundColor),
    },
    boundary,
    courts,
    decorations,
  }
}

/**
 * Kiểm tra tính hợp lệ của `mapLayout` trước khi gửi lên API.
 * Trả về `{ valid: boolean, errors: string[] }`.
 */
export function validateMapLayout(rawLayout) {
  const errors = []

  if (rawLayout === null) {
    return { valid: true, errors: [] }
  }

  let parsed = rawLayout
  if (typeof rawLayout === 'string') {
    try {
      parsed = JSON.parse(rawLayout)
    } catch {
      return { valid: false, errors: ['Chuỗi JSON mapLayout không hợp lệ'] }
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, errors: ['Dữ liệu mapLayout phải là một object JSON hợp lệ'] }
  }

  if (parsed.version !== undefined && !Number.isFinite(Number(parsed.version))) {
    errors.push('Trường version của mapLayout phải là số')
  }

  if (!parsed.canvas || typeof parsed.canvas !== 'object') {
    errors.push('Thiếu cấu hình canvas trong mapLayout')
  } else {
    const w = Number(parsed.canvas.width)
    const h = Number(parsed.canvas.height)
    if (!Number.isFinite(w) || w < 400 || w > 3000) {
      errors.push('Chiều rộng canvas phải nằm trong khoảng 400–3000px')
    }
    if (!Number.isFinite(h) || h < 300 || h > 2000) {
      errors.push('Chiều cao canvas phải nằm trong khoảng 300–2000px')
    }
  }

  if (!Array.isArray(parsed.courts)) {
    errors.push('Trường courts trong mapLayout phải là một mảng')
  } else {
    const seenIds = new Set()
    parsed.courts.forEach((courtItem, idx) => {
      if (!courtItem || typeof courtItem !== 'object') {
        errors.push(`Phần tử sân thứ ${idx + 1} không hợp lệ`)
        return
      }
      if (courtItem.courtId === undefined || courtItem.courtId === null || courtItem.courtId === '') {
        errors.push(`Phần tử sân thứ ${idx + 1} thiếu courtId`)
        return
      }
      const key = String(courtItem.courtId)
      if (seenIds.has(key)) {
        errors.push(`Sân có courtId=${key} bị gắn trùng trên sơ đồ`)
      } else {
        seenIds.add(key)
      }
    })
  }

  if (parsed.decorations !== undefined && !Array.isArray(parsed.decorations)) {
    errors.push('Trường decorations trong mapLayout phải là một mảng')
  }

  try {
    const jsonString = JSON.stringify(parsed)
    const byteLength = new TextEncoder().encode(jsonString).length
    if (byteLength > MAP_LAYOUT_MAX_BYTES) {
      errors.push('Kích thước dữ liệu sơ đồ vượt quá giới hạn 100 KB')
    }
  } catch {
    errors.push('Không thể tuần tự hóa dữ liệu sơ đồ sang JSON')
  }

  return {
    valid: errors.length === 0,
    errors,
  }
}

/**
 * Chuẩn hóa `mapLayout` thành payload thuần (loại bỏ các trường động đã ghép từ `courts`)
 * để gửi lên `PUT /owner/facilities/{id}/map`.
 */
export function serializeMapLayout(rawLayout) {
  if (rawLayout === null) return null
  return parseMapLayout(rawLayout)
}

/**
 * Ghép động thông tin sân thật (`name`, `pricePerHour`, `status`, `courtType`, `surface`, `imageUrl`)
 * từ danh sách `courts` vào các phần tử sân trong `mapLayout` theo `courtId`.
 *
 * Trả về `null` nếu `rawLayout` không hợp lệ/trống.
 */
export function mergeCourtsIntoMapLayout(rawLayout, courts = []) {
  const layout = parseMapLayout(rawLayout)
  if (!layout) return null

  const courtList = Array.isArray(courts) ? courts : []
  const courtMap = new Map()
  for (const court of courtList) {
    if (court && court.id !== undefined && court.id !== null) {
      courtMap.set(String(court.id), court)
    }
  }

  const placedCourtIds = new Set()
  const enrichedCourts = layout.courts.map((item) => {
    const key = String(item.courtId)
    const matched = courtMap.get(key)
    if (matched) {
      placedCourtIds.add(key)
    }

    const courtType =
      matched?.type ||
      matched?.courtTypeName ||
      (typeof matched?.courtType === 'string' ? matched.courtType : matched?.courtType?.name) ||
      ''

    return {
      ...item,
      name: matched?.name || item.label || `Sân #${item.courtId}`,
      pricePerHour: matched ? Number(matched.pricePerHour) || 0 : 0,
      status: matched?.status || 'UNKNOWN',
      courtType,
      surface: matched?.surface || '',
      imageUrl: matched?.imageUrl || '',
      isOrphan: !matched,
    }
  })

  const unplacedCourts = courtList.filter(
    (court) => court && !placedCourtIds.has(String(court.id)),
  )

  return {
    ...layout,
    courts: enrichedCourts,
    unplacedCourts,
  }
}

/**
 * Tự động xếp lưới các sân của cơ sở vào sơ đồ (dùng cho nút "Tự động xếp lưới"
 * trong FacilityMapEditor và khởi tạo nhanh sơ đồ mẫu).
 */
export function generateAutoLayout(courts = [], options = {}) {
  const courtList = Array.isArray(courts) ? courts : []
  const gridSize = clamp(toFiniteNumber(options.gridSize, DEFAULT_CANVAS.gridSize), 5, 100)
  const courtWidth = snapToGrid(
    toFiniteNumber(options.courtWidth, DEFAULT_COURT_SIZE.width),
    gridSize,
  )
  const courtHeight = snapToGrid(
    toFiniteNumber(options.courtHeight, DEFAULT_COURT_SIZE.height),
    gridSize,
  )
  const gapX = snapToGrid(toFiniteNumber(options.gapX, 40), gridSize)
  const gapY = snapToGrid(toFiniteNumber(options.gapY, 40), gridSize)
  const paddingX = snapToGrid(toFiniteNumber(options.paddingX, 60), gridSize)
  const paddingY = snapToGrid(toFiniteNumber(options.paddingY, 60), gridSize)

  const columns =
    options.columns && Number(options.columns) > 0
      ? Math.floor(Number(options.columns))
      : Math.min(Math.max(courtList.length, 1), 3)

  const rows = Math.max(Math.ceil(courtList.length / columns), 1)
  const neededWidth = paddingX * 2 + columns * courtWidth + Math.max(columns - 1, 0) * gapX
  const neededHeight = paddingY * 2 + rows * courtHeight + Math.max(rows - 1, 0) * gapY

  const canvasWidth = snapToGrid(Math.max(DEFAULT_CANVAS.width, neededWidth + 40), gridSize)
  const canvasHeight = snapToGrid(Math.max(DEFAULT_CANVAS.height, neededHeight + 40), gridSize)

  const defaultPreset = COURT_COLOR_PRESETS[0]
  const courtItems = courtList.map((court, index) => {
    const col = index % columns
    const row = Math.floor(index / columns)
    const numericId = Number(court.id)
    const courtId = Number.isFinite(numericId) ? numericId : String(court.id)
    const shortLabel =
      typeof court.name === 'string' && court.name.trim()
        ? court.name.trim().split('-')[0].trim().slice(0, 24)
        : `Sân ${index + 1}`

    return {
      id: `court-item-${String(courtId)}`,
      courtId,
      label: shortLabel,
      x: snapToGrid(paddingX + col * (courtWidth + gapX), gridSize),
      y: snapToGrid(paddingY + row * (courtHeight + gapY), gridSize),
      width: courtWidth,
      height: courtHeight,
      rotation: 0,
      fillColor: defaultPreset.fillColor,
      kitchenColor: defaultPreset.kitchenColor,
    }
  })

  return {
    version: MAP_LAYOUT_VERSION,
    canvas: {
      width: canvasWidth,
      height: canvasHeight,
      gridSize,
      backgroundColor: DEFAULT_CANVAS.backgroundColor,
    },
    boundary: {
      x: DEFAULT_BOUNDARY.x,
      y: DEFAULT_BOUNDARY.y,
      width: canvasWidth - DEFAULT_BOUNDARY.x * 2,
      height: canvasHeight - DEFAULT_BOUNDARY.y * 2,
      fillColor: DEFAULT_BOUNDARY.fillColor,
      strokeColor: DEFAULT_BOUNDARY.strokeColor,
    },
    courts: courtItems,
    decorations: [],
  }
}

/**
 * Kiểm tra nhanh cơ sở có sơ đồ hợp lệ để hiển thị hay không.
 */
export function hasRenderableMapLayout(rawLayout) {
  const parsed = parseMapLayout(rawLayout)
  if (!parsed) return false
  return parsed.courts.length > 0 || parsed.decorations.length > 0
}
