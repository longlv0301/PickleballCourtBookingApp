import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Badge,
  Button,
  ButtonGroup,
  Card,
  Col,
  Form,
  ListGroup,
  Row,
} from 'react-bootstrap'
import { Layer, Line, Rect, Stage, Transformer } from 'react-konva'
import {
  CheckCircle2,
  Grid3X3,
  LayoutGrid,
  Maximize2,
  Plus,
  RotateCcw,
  RotateCw,
  Save,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { formatCurrency } from '../../utils/formatCurrency.js'
import {
  COURT_COLOR_PRESETS,
  DECORATION_PRESETS,
  DECORATION_TYPES,
  DEFAULT_COURT_SIZE,
  mergeCourtsIntoMapLayout,
  snapToGrid,
} from '../../utils/mapLayoutHelper.js'
import StatusBadge from '../StatusBadge.jsx'
import CourtShape from './CourtShape.jsx'
import DecorationShape from './DecorationShape.jsx'

const MIN_SCALE = 0.4
const MAX_SCALE = 2.0
const ZOOM_STEP = 1.15
const FIT_PADDING = 20

const DECORATION_TYPE_LIST = [
  DECORATION_TYPES.PARKING,
  DECORATION_TYPES.RECEPTION,
  DECORATION_TYPES.RESTROOM,
  DECORATION_TYPES.WALKWAY,
  DECORATION_TYPES.GATE,
  DECORATION_TYPES.LABEL,
]

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

function normalizeOrientation(rotation) {
  const num = Number(rotation) || 0
  const normalized = ((Math.round(num / 90) * 90) % 360 + 360) % 360
  return normalized === 90 || normalized === 270 ? 90 : 0
}

function computeFitTransform(stageWidth, stageHeight, canvasWidth, canvasHeight) {
  if (!stageWidth || !stageHeight || !canvasWidth || !canvasHeight) {
    return { scale: 1, x: 0, y: 0 }
  }
  const availableW = Math.max(stageWidth - FIT_PADDING * 2, 100)
  const availableH = Math.max(stageHeight - FIT_PADDING * 2, 100)
  const scale = clamp(Math.min(availableW / canvasWidth, availableH / canvasHeight), MIN_SCALE, 1.2)
  const x = (stageWidth - canvasWidth * scale) / 2
  const y = (stageHeight - canvasHeight * scale) / 2
  return { scale, x, y }
}

/**
 * Trình thiết kế sơ đồ cụm sân MVP bằng `react-konva` (dùng trên `/owner/facilities/:id/map`).
 * Hỗ trợ: gắn sân theo courtId (chống trùng), kéo thả snap-to-grid, resize & xoay 0°/90° qua Transformer,
 * đổi màu mặt sân, thêm khối tiện ích, tự động xếp lưới, xóa phần tử/reset và lưu sơ đồ.
 */
export function FacilityMapEditor({
  layout,
  courts = [],
  onChange,
  onSave,
  onAutoLayout,
  onRequestReset,
  saving = false,
  isDirty = false,
}) {
  const containerRef = useRef(null)
  const stageRef = useRef(null)
  const transformerRef = useRef(null)
  const shapeRefs = useRef(new Map())

  const [snapEnabled, setSnapEnabled] = useState(true)
  const [selected, setSelected] = useState(null) // { kind: 'court' | 'decoration', id: string } | null
  const [stageSize, setStageSize] = useState({ width: 680, height: 480 })
  const [view, setView] = useState(() =>
    computeFitTransform(680, 480, layout?.canvas?.width || 960, layout?.canvas?.height || 600),
  )

  const mergedLayout = useMemo(
    () => mergeCourtsIntoMapLayout(layout, courts),
    [layout, courts],
  )

  const canvasWidth = mergedLayout?.canvas?.width || 960
  const canvasHeight = mergedLayout?.canvas?.height || 600
  const gridSize = mergedLayout?.canvas?.gridSize || 20

  const placedCourtIdSet = useMemo(
    () => new Set((layout?.courts || []).map((item) => String(item.courtId))),
    [layout?.courts],
  )

  const selectedCourt = useMemo(() => {
    if (!selected || selected.kind !== 'court' || !mergedLayout) return null
    return mergedLayout.courts.find((item) => item.id === selected.id) || null
  }, [selected, mergedLayout])

  const selectedDecoration = useMemo(() => {
    if (!selected || selected.kind !== 'decoration' || !mergedLayout) return null
    return mergedLayout.decorations.find((item) => item.id === selected.id) || null
  }, [selected, mergedLayout])

  const fitToView = useCallback(
    (targetW = stageSize.width, targetH = stageSize.height) => {
      setView(computeFitTransform(targetW, targetH, canvasWidth, canvasHeight))
    },
    [stageSize.width, stageSize.height, canvasWidth, canvasHeight],
  )

  useEffect(() => {
    const node = containerRef.current
    if (!node) return undefined

    const updateSize = (width) => {
      const nextWidth = Math.max(Math.floor(width), 280)
      const aspectRatio = canvasHeight / canvasWidth
      const nextHeight = clamp(Math.round(nextWidth * aspectRatio), 360, 560)
      setStageSize({ width: nextWidth, height: nextHeight })
      setView(computeFitTransform(nextWidth, nextHeight, canvasWidth, canvasHeight))
    }

    updateSize(node.clientWidth)

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          updateSize(entry.contentRect.width)
        }
      })
      observer.observe(node)
      return () => observer.disconnect()
    }

    return undefined
  }, [canvasWidth, canvasHeight])

  // Gắn Konva.Transformer vào phần tử đang chọn
  useEffect(() => {
    const tr = transformerRef.current
    if (!tr) return

    if (!selected) {
      tr.nodes([])
      tr.getLayer()?.batchDraw()
      return
    }

    const node = shapeRefs.current.get(selected.id)
    if (node) {
      tr.nodes([node])
      tr.getLayer()?.batchDraw()
    } else {
      tr.nodes([])
      tr.getLayer()?.batchDraw()
    }
  }, [selected, layout])

  const setShapeRef = useCallback((id, node) => {
    if (node) {
      shapeRefs.current.set(id, node)
    } else {
      shapeRefs.current.delete(id)
    }
  }, [])

  const applySnap = useCallback(
    (val) => (snapEnabled ? snapToGrid(val, gridSize) : Math.round(val)),
    [snapEnabled, gridSize],
  )

  const handleUpdateCourt = useCallback(
    (id, patch) => {
      if (!layout || !onChange) return
      const nextCourts = (layout.courts || []).map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      )
      onChange({ ...layout, courts: nextCourts })
    },
    [layout, onChange],
  )

  const handleUpdateDecoration = useCallback(
    (id, patch) => {
      if (!layout || !onChange) return
      const nextDecorations = (layout.decorations || []).map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      )
      onChange({ ...layout, decorations: nextDecorations })
    },
    [layout, onChange],
  )

  const handleDeleteSelected = useCallback(() => {
    if (!selected || !layout || !onChange) return
    if (selected.kind === 'court') {
      onChange({
        ...layout,
        courts: (layout.courts || []).filter((item) => item.id !== selected.id),
      })
    } else {
      onChange({
        ...layout,
        decorations: (layout.decorations || []).filter((item) => item.id !== selected.id),
      })
    }
    setSelected(null)
  }, [selected, layout, onChange])

  // Hỗ trợ phím Delete / Backspace để xóa phần tử đang chọn
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!selected) return
      const tag = event.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault()
        handleDeleteSelected()
      } else if (event.key === 'Escape') {
        setSelected(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selected, handleDeleteSelected])

  const handleAddCourtToMap = useCallback(
    (court) => {
      if (!layout || !onChange || !court) return
      if (placedCourtIdSet.has(String(court.id))) {
        const existing = (layout.courts || []).find(
          (item) => String(item.courtId) === String(court.id),
        )
        if (existing) {
          setSelected({ kind: 'court', id: existing.id })
        }
        return
      }

      const index = (layout.courts || []).length
      const offset = (index % 5) * 40
      const numericId = Number(court.id)
      const courtId = Number.isFinite(numericId) ? numericId : String(court.id)
      const shortLabel =
        typeof court.name === 'string' && court.name.trim()
          ? court.name.trim().split('-')[0].trim().slice(0, 24)
          : `Sân ${index + 1}`

      const newItem = {
        id: `court-item-${String(courtId)}`,
        courtId,
        label: shortLabel,
        x: applySnap(clamp(80 + offset, 20, canvasWidth - DEFAULT_COURT_SIZE.width - 20)),
        y: applySnap(clamp(80 + offset, 20, canvasHeight - DEFAULT_COURT_SIZE.height - 20)),
        width: DEFAULT_COURT_SIZE.width,
        height: DEFAULT_COURT_SIZE.height,
        rotation: 0,
        fillColor: COURT_COLOR_PRESETS[0].fillColor,
        kitchenColor: COURT_COLOR_PRESETS[0].kitchenColor,
      }

      onChange({
        ...layout,
        courts: [...(layout.courts || []), newItem],
      })
      setSelected({ kind: 'court', id: newItem.id })
    },
    [layout, onChange, placedCourtIdSet, applySnap, canvasWidth, canvasHeight],
  )

  const handleAddDecoration = useCallback(
    (type) => {
      if (!layout || !onChange) return
      const preset = DECORATION_PRESETS[type] || DECORATION_PRESETS[DECORATION_TYPES.LABEL]
      const uniqueSuffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`
      const newDecoration = {
        id: `dec-${type.toLowerCase()}-${uniqueSuffix}`,
        type,
        label: preset.label,
        x: applySnap(clamp((canvasWidth - preset.width) / 2, 20, canvasWidth - preset.width - 20)),
        y: applySnap(
          clamp((canvasHeight - preset.height) / 2, 20, canvasHeight - preset.height - 20),
        ),
        width: preset.width,
        height: preset.height,
        rotation: 0,
        fillColor: preset.fillColor,
        strokeColor: preset.strokeColor,
        textColor: preset.textColor,
      }

      onChange({
        ...layout,
        decorations: [...(layout.decorations || []), newDecoration],
      })
      setSelected({ kind: 'decoration', id: newDecoration.id })
    },
    [layout, onChange, applySnap, canvasWidth, canvasHeight],
  )

  const handleCourtDragEnd = useCallback(
    (court, event) => {
      const node = event.target
      const x = applySnap(clamp(node.x(), 0, canvasWidth - 40))
      const y = applySnap(clamp(node.y(), 0, canvasHeight - 40))
      node.position({ x, y })
      handleUpdateCourt(court.id, { x, y })
    },
    [applySnap, canvasWidth, canvasHeight, handleUpdateCourt],
  )

  const handleCourtTransformEnd = useCallback(
    (court, event) => {
      const node = event.target
      const scaleX = node.scaleX()
      const scaleY = node.scaleY()
      node.scaleX(1)
      node.scaleY(1)

      const nextWidth = applySnap(
        clamp(
          (Number(court.width) || DEFAULT_COURT_SIZE.width) * scaleX,
          DEFAULT_COURT_SIZE.minWidth,
          DEFAULT_COURT_SIZE.maxWidth,
        ),
      )
      const nextHeight = applySnap(
        clamp(
          (Number(court.height) || DEFAULT_COURT_SIZE.height) * scaleY,
          DEFAULT_COURT_SIZE.minHeight,
          DEFAULT_COURT_SIZE.maxHeight,
        ),
      )
      const nextRotation = normalizeOrientation(node.rotation())
      const x = applySnap(clamp(node.x(), 0, canvasWidth - 40))
      const y = applySnap(clamp(node.y(), 0, canvasHeight - 40))

      node.position({ x, y })
      node.rotation(nextRotation)

      handleUpdateCourt(court.id, {
        x,
        y,
        width: nextWidth,
        height: nextHeight,
        rotation: nextRotation,
      })
    },
    [applySnap, canvasWidth, canvasHeight, handleUpdateCourt],
  )

  const handleDecorationDragEnd = useCallback(
    (decoration, event) => {
      const node = event.target
      const x = applySnap(clamp(node.x(), 0, canvasWidth - 30))
      const y = applySnap(clamp(node.y(), 0, canvasHeight - 20))
      node.position({ x, y })
      handleUpdateDecoration(decoration.id, { x, y })
    },
    [applySnap, canvasWidth, canvasHeight, handleUpdateDecoration],
  )

  const handleDecorationTransformEnd = useCallback(
    (decoration, event) => {
      const node = event.target
      const scaleX = node.scaleX()
      const scaleY = node.scaleY()
      node.scaleX(1)
      node.scaleY(1)

      const nextWidth = applySnap(clamp((Number(decoration.width) || 120) * scaleX, 40, 1000))
      const nextHeight = applySnap(clamp((Number(decoration.height) || 50) * scaleY, 24, 600))
      const nextRotation = normalizeOrientation(node.rotation())
      const x = applySnap(clamp(node.x(), 0, canvasWidth - 30))
      const y = applySnap(clamp(node.y(), 0, canvasHeight - 20))

      node.position({ x, y })
      node.rotation(nextRotation)

      handleUpdateDecoration(decoration.id, {
        x,
        y,
        width: nextWidth,
        height: nextHeight,
        rotation: nextRotation,
      })
    },
    [applySnap, canvasWidth, canvasHeight, handleUpdateDecoration],
  )

  const handleZoomByFactor = useCallback(
    (factor) => {
      setView((prev) => {
        const nextScale = clamp(prev.scale * factor, MIN_SCALE, MAX_SCALE)
        const centerX = stageSize.width / 2
        const centerY = stageSize.height / 2
        const pointTo = {
          x: (centerX - prev.x) / prev.scale,
          y: (centerY - prev.y) / prev.scale,
        }
        return {
          scale: nextScale,
          x: centerX - pointTo.x * nextScale,
          y: centerY - pointTo.y * nextScale,
        }
      })
    },
    [stageSize.width, stageSize.height],
  )

  const handleStageMouseDown = useCallback((event) => {
    const target = event.target
    if (target === event.target.getStage() || target.name() === 'map-background') {
      setSelected(null)
    }
  }, [])

  // Lưới nền canvas
  const gridLines = useMemo(() => {
    if (!snapEnabled || gridSize < 10) return []
    const lines = []
    for (let x = gridSize; x < canvasWidth; x += gridSize) {
      lines.push({ key: `vx-${x}`, points: [x, 0, x, canvasHeight] })
    }
    for (let y = gridSize; y < canvasHeight; y += gridSize) {
      lines.push({ key: `hy-${y}`, points: [0, y, canvasWidth, y] })
    }
    return lines
  }, [snapEnabled, gridSize, canvasWidth, canvasHeight])

  if (!mergedLayout) {
    return null
  }

  const boundary = mergedLayout.boundary
  const zoomPercent = Math.round(view.scale * 100)

  return (
    <div className="facility-map-editor">
      {/* Thanh công cụ trên cùng */}
      <Card className="border-0 shadow-sm mb-3">
        <Card.Body className="py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex flex-wrap align-items-center gap-3">
            <Form.Check
              type="switch"
              id="map-snap-grid-switch"
              checked={snapEnabled}
              onChange={(e) => setSnapEnabled(e.target.checked)}
              label={
                <span className="small fw-medium d-inline-flex align-items-center gap-1">
                  <Grid3X3 size={14} className="text-primary" />
                  <span>Bám lưới ({gridSize}px)</span>
                </span>
              }
            />

            <ButtonGroup size="sm" aria-label="Phóng to thu nhỏ">
              <Button
                type="button"
                variant="outline-secondary"
                title="Thu nhỏ"
                onClick={() => handleZoomByFactor(1 / ZOOM_STEP)}
                disabled={view.scale <= MIN_SCALE + 0.01}
              >
                <ZoomOut size={14} />
              </Button>
              <Button
                type="button"
                variant="outline-secondary"
                disabled
                className="text-dark fw-medium px-2"
                style={{ minWidth: 52 }}
              >
                {zoomPercent}%
              </Button>
              <Button
                type="button"
                variant="outline-secondary"
                title="Phóng to"
                onClick={() => handleZoomByFactor(ZOOM_STEP)}
                disabled={view.scale >= MAX_SCALE - 0.01}
              >
                <ZoomIn size={14} />
              </Button>
            </ButtonGroup>

            <Button
              type="button"
              variant="outline-secondary"
              size="sm"
              className="d-inline-flex align-items-center gap-1"
              onClick={() => fitToView()}
            >
              <Maximize2 size={14} />
              <span>Căn vừa</span>
            </Button>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <Button
              type="button"
              variant="outline-primary"
              size="sm"
              className="d-inline-flex align-items-center gap-1"
              onClick={() => {
                setSelected(null)
                if (onAutoLayout) onAutoLayout()
              }}
              disabled={courts.length === 0 || saving}
            >
              <LayoutGrid size={14} />
              <span>Tự động xếp lưới</span>
            </Button>

            <Button
              type="button"
              variant="outline-danger"
              size="sm"
              className="d-inline-flex align-items-center gap-1"
              onClick={() => {
                setSelected(null)
                if (onRequestReset) onRequestReset()
              }}
              disabled={
                saving ||
                (mergedLayout.courts.length === 0 && mergedLayout.decorations.length === 0)
              }
            >
              <RotateCcw size={14} />
              <span>Xóa trắng</span>
            </Button>

            <Button
              type="button"
              variant="primary"
              size="sm"
              className="d-inline-flex align-items-center gap-1"
              onClick={onSave}
              disabled={saving}
            >
              <Save size={14} />
              <span>{saving ? 'Đang lưu...' : 'Lưu sơ đồ'}</span>
              {isDirty && !saving && (
                <Badge bg="warning" text="dark" className="ms-1">
                  Chưa lưu
                </Badge>
              )}
            </Button>
          </div>
        </Card.Body>
      </Card>

      <Row className="g-3">
        {/* Cột trái: Danh sách sân + Thư viện tiện ích */}
        <Col lg={3}>
          <Card className="border-0 shadow-sm mb-3">
            <Card.Header className="bg-white py-2 px-3 d-flex align-items-center justify-content-between">
              <span className="fw-semibold small">Sân thuộc cơ sở</span>
              <Badge bg="light" text="dark" className="border">
                {placedCourtIdSet.size}/{courts.length} đã gắn
              </Badge>
            </Card.Header>
            <ListGroup variant="flush" style={{ maxHeight: 280, overflowY: 'auto' }}>
              {courts.length === 0 ? (
                <ListGroup.Item className="small text-muted py-3 text-center">
                  Cơ sở này chưa có sân nào. Hãy thêm sân ở mục Quản lý sân trước.
                </ListGroup.Item>
              ) : (
                courts.map((court) => {
                  const isPlaced = placedCourtIdSet.has(String(court.id))
                  const isCurrentSelected =
                    selectedCourt && String(selectedCourt.courtId) === String(court.id)
                  return (
                    <ListGroup.Item
                      key={court.id}
                      action={isPlaced}
                      active={Boolean(isCurrentSelected)}
                      onClick={() => {
                        if (isPlaced) {
                          const existing = (layout.courts || []).find(
                            (item) => String(item.courtId) === String(court.id),
                          )
                          if (existing) setSelected({ kind: 'court', id: existing.id })
                        }
                      }}
                      className="px-3 py-2 d-flex align-items-center justify-content-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="small fw-semibold text-truncate" title={court.name}>
                          {court.name}
                        </div>
                        <div className="d-flex align-items-center gap-1 mt-1">
                          <StatusBadge status={court.status} type="court" />
                        </div>
                      </div>

                      {isPlaced ? (
                        <span
                          className={`small d-inline-flex align-items-center gap-1 flex-shrink-0 ${
                            isCurrentSelected ? 'text-white' : 'text-success'
                          }`}
                          title="Sân đã được gắn trên sơ đồ"
                        >
                          <CheckCircle2 size={14} />
                          <span>Đã gắn</span>
                        </span>
                      ) : (
                        <Button
                          type="button"
                          variant="outline-primary"
                          size="sm"
                          className="d-inline-flex align-items-center gap-1 flex-shrink-0 py-0 px-2"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleAddCourtToMap(court)
                          }}
                        >
                          <Plus size={13} />
                          <span>Thêm</span>
                        </Button>
                      )}
                    </ListGroup.Item>
                  )
                })
              )}
            </ListGroup>
          </Card>

          <Card className="border-0 shadow-sm">
            <Card.Header className="bg-white py-2 px-3 fw-semibold small">
              Khối tiện ích
            </Card.Header>
            <Card.Body className="p-2">
              <div className="d-grid gap-2" style={{ gridTemplateColumns: '1fr 1fr' }}>
                {DECORATION_TYPE_LIST.map((type) => {
                  const preset = DECORATION_PRESETS[type]
                  return (
                    <Button
                      key={type}
                      type="button"
                      variant="outline-secondary"
                      size="sm"
                      className="text-start d-flex align-items-center gap-1 px-2 py-1"
                      onClick={() => handleAddDecoration(type)}
                    >
                      <Plus size={13} className="flex-shrink-0" />
                      <span className="small text-truncate">{preset.label}</span>
                    </Button>
                  )
                })}
              </div>
            </Card.Body>
          </Card>
        </Col>

        {/* Cột giữa: Canvas Konva */}
        <Col lg={6}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Body className="p-2 d-flex flex-column">
              <div
                ref={containerRef}
                className="position-relative border rounded-3 overflow-hidden flex-grow-1"
                style={{
                  backgroundColor: mergedLayout.canvas.backgroundColor || '#f8fafc',
                  minHeight: 360,
                }}
              >
                <Stage
                  ref={stageRef}
                  width={stageSize.width}
                  height={stageSize.height}
                  scaleX={view.scale}
                  scaleY={view.scale}
                  x={view.x}
                  y={view.y}
                  onMouseDown={handleStageMouseDown}
                  onTouchStart={handleStageMouseDown}
                >
                  <Layer>
                    {/* Nền khung cơ sở */}
                    {boundary && (
                      <Rect
                        name="map-background"
                        x={boundary.x}
                        y={boundary.y}
                        width={boundary.width}
                        height={boundary.height}
                        fill={boundary.fillColor || '#ffffff'}
                        stroke={boundary.strokeColor || '#cbd5e1'}
                        strokeWidth={2}
                        cornerRadius={12}
                      />
                    )}

                    {/* Lưới nền khi bật Snap-to-Grid */}
                    {gridLines.map((line) => (
                      <Line
                        key={line.key}
                        points={line.points}
                        stroke="#e2e8f0"
                        strokeWidth={0.75}
                        listening={false}
                      />
                    ))}

                    {/* Các khối tiện ích */}
                    {mergedLayout.decorations.map((decoration) => (
                      <DecorationShape
                        key={decoration.id}
                        decoration={decoration}
                        draggable
                        interactive
                        isSelected={
                          selected?.kind === 'decoration' && selected?.id === decoration.id
                        }
                        shapeRef={(node) => setShapeRef(decoration.id, node)}
                        onClick={() => setSelected({ kind: 'decoration', id: decoration.id })}
                        onDragEnd={handleDecorationDragEnd}
                        onTransformEnd={handleDecorationTransformEnd}
                      />
                    ))}

                    {/* Các sân Pickleball */}
                    {mergedLayout.courts.map((court) => (
                      <CourtShape
                        key={court.id}
                        court={court}
                        draggable
                        interactive
                        isSelected={selected?.kind === 'court' && selected?.id === court.id}
                        shapeRef={(node) => setShapeRef(court.id, node)}
                        onClick={() => setSelected({ kind: 'court', id: court.id })}
                        onDragEnd={handleCourtDragEnd}
                        onTransformEnd={handleCourtTransformEnd}
                      />
                    ))}

                    {/* Khung kéo resize & xoay của phần tử đang chọn */}
                    <Transformer
                      ref={transformerRef}
                      rotateEnabled
                      rotationSnaps={[0, 90, 180, 270]}
                      rotationSnapTolerance={45}
                      keepRatio={false}
                      boundBoxFunc={(oldBox, newBox) => {
                        if (newBox.width < 40 || newBox.height < 24) {
                          return oldBox
                        }
                        return newBox
                      }}
                    />
                  </Layer>
                </Stage>
              </div>
              <div className="small text-muted mt-2 px-1 d-flex flex-wrap justify-content-between gap-2">
                <span>Kéo thả để di chuyển · Kéo góc để thay đổi kích thước</span>
                <span>Phím Delete để xóa phần tử đang chọn</span>
              </div>
            </Card.Body>
          </Card>
        </Col>

        {/* Cột phải: Thanh thuộc tính phần tử đang chọn */}
        <Col lg={3}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Header className="bg-white py-2 px-3 fw-semibold small">
              Thuộc tính phần tử
            </Card.Header>
            <Card.Body className="p-3">
              {selectedCourt ? (
                <div className="d-flex flex-column gap-3">
                  <div>
                    <div className="small text-muted mb-1">Sân đã liên kết</div>
                    <div className="fw-semibold small text-dark">{selectedCourt.name}</div>
                    <div className="d-flex flex-wrap align-items-center gap-2 mt-1">
                      <StatusBadge status={selectedCourt.status} type="court" />
                      <span className="small text-primary fw-medium">
                        {formatCurrency(selectedCourt.pricePerHour)}/giờ
                      </span>
                    </div>
                  </div>

                  <Form.Group controlId="editor-court-label">
                    <Form.Label className="small fw-medium mb-1">Nhãn hiển thị trên sơ đồ</Form.Label>
                    <Form.Control
                      size="sm"
                      type="text"
                      maxLength={40}
                      value={selectedCourt.label || ''}
                      placeholder="VD: Sân A1"
                      onChange={(e) =>
                        handleUpdateCourt(selectedCourt.id, { label: e.target.value })
                      }
                    />
                  </Form.Group>

                  <div>
                    <Form.Label className="small fw-medium mb-1 d-block">Màu mặt sân</Form.Label>
                    <div className="d-flex flex-wrap gap-2">
                      {COURT_COLOR_PRESETS.map((preset) => {
                        const isActiveColor = selectedCourt.fillColor === preset.fillColor
                        return (
                          <button
                            key={preset.key}
                            type="button"
                            title={preset.name}
                            aria-label={preset.name}
                            onClick={() =>
                              handleUpdateCourt(selectedCourt.id, {
                                fillColor: preset.fillColor,
                                kitchenColor: preset.kitchenColor,
                              })
                            }
                            className="btn p-0 border rounded-2"
                            style={{
                              width: 30,
                              height: 24,
                              backgroundColor: preset.fillColor,
                              outline: isActiveColor ? '2px solid #0d6efd' : 'none',
                              outlineOffset: 2,
                            }}
                          />
                        )
                      })}
                    </div>
                  </div>

                  <Row className="g-2">
                    <Col xs={6}>
                      <Form.Group controlId="editor-court-width">
                        <Form.Label className="small fw-medium mb-1">Rộng (px)</Form.Label>
                        <Form.Control
                          size="sm"
                          type="number"
                          min={DEFAULT_COURT_SIZE.minWidth}
                          max={DEFAULT_COURT_SIZE.maxWidth}
                          step={gridSize}
                          value={selectedCourt.width}
                          onChange={(e) => {
                            const val = Number(e.target.value)
                            if (Number.isFinite(val)) {
                              handleUpdateCourt(selectedCourt.id, {
                                width: clamp(
                                  val,
                                  DEFAULT_COURT_SIZE.minWidth,
                                  DEFAULT_COURT_SIZE.maxWidth,
                                ),
                              })
                            }
                          }}
                        />
                      </Form.Group>
                    </Col>
                    <Col xs={6}>
                      <Form.Group controlId="editor-court-height">
                        <Form.Label className="small fw-medium mb-1">Cao (px)</Form.Label>
                        <Form.Control
                          size="sm"
                          type="number"
                          min={DEFAULT_COURT_SIZE.minHeight}
                          max={DEFAULT_COURT_SIZE.maxHeight}
                          step={gridSize}
                          value={selectedCourt.height}
                          onChange={(e) => {
                            const val = Number(e.target.value)
                            if (Number.isFinite(val)) {
                              handleUpdateCourt(selectedCourt.id, {
                                height: clamp(
                                  val,
                                  DEFAULT_COURT_SIZE.minHeight,
                                  DEFAULT_COURT_SIZE.maxHeight,
                                ),
                              })
                            }
                          }}
                        />
                      </Form.Group>
                    </Col>
                  </Row>

                  <div>
                    <Form.Label className="small fw-medium mb-1 d-block">Hướng sân</Form.Label>
                    <ButtonGroup size="sm" className="w-100">
                      <Button
                        type="button"
                        variant={selectedCourt.rotation === 0 ? 'primary' : 'outline-secondary'}
                        onClick={() => handleUpdateCourt(selectedCourt.id, { rotation: 0 })}
                      >
                        Ngang (0°)
                      </Button>
                      <Button
                        type="button"
                        variant={selectedCourt.rotation === 90 ? 'primary' : 'outline-secondary'}
                        onClick={() => handleUpdateCourt(selectedCourt.id, { rotation: 90 })}
                      >
                        <RotateCw size={13} className="me-1" />
                        Dọc (90°)
                      </Button>
                    </ButtonGroup>
                  </div>

                  <Button
                    type="button"
                    variant="outline-danger"
                    size="sm"
                    className="d-inline-flex align-items-center justify-content-center gap-1 mt-1"
                    onClick={handleDeleteSelected}
                  >
                    <Trash2 size={14} />
                    <span>Gỡ sân khỏi sơ đồ</span>
                  </Button>
                </div>
              ) : selectedDecoration ? (
                <div className="d-flex flex-column gap-3">
                  <div>
                    <div className="small text-muted mb-1">Loại khối tiện ích</div>
                    <Badge bg="secondary">
                      {DECORATION_PRESETS[selectedDecoration.type]?.label || selectedDecoration.type}
                    </Badge>
                  </div>

                  <Form.Group controlId="editor-dec-label">
                    <Form.Label className="small fw-medium mb-1">Nhãn hiển thị</Form.Label>
                    <Form.Control
                      size="sm"
                      type="text"
                      maxLength={60}
                      value={selectedDecoration.label || ''}
                      onChange={(e) =>
                        handleUpdateDecoration(selectedDecoration.id, { label: e.target.value })
                      }
                    />
                  </Form.Group>

                  <Row className="g-2">
                    <Col xs={6}>
                      <Form.Group controlId="editor-dec-width">
                        <Form.Label className="small fw-medium mb-1">Rộng (px)</Form.Label>
                        <Form.Control
                          size="sm"
                          type="number"
                          min={40}
                          max={1000}
                          step={gridSize}
                          value={selectedDecoration.width}
                          onChange={(e) => {
                            const val = Number(e.target.value)
                            if (Number.isFinite(val)) {
                              handleUpdateDecoration(selectedDecoration.id, {
                                width: clamp(val, 40, 1000),
                              })
                            }
                          }}
                        />
                      </Form.Group>
                    </Col>
                    <Col xs={6}>
                      <Form.Group controlId="editor-dec-height">
                        <Form.Label className="small fw-medium mb-1">Cao (px)</Form.Label>
                        <Form.Control
                          size="sm"
                          type="number"
                          min={24}
                          max={600}
                          step={gridSize}
                          value={selectedDecoration.height}
                          onChange={(e) => {
                            const val = Number(e.target.value)
                            if (Number.isFinite(val)) {
                              handleUpdateDecoration(selectedDecoration.id, {
                                height: clamp(val, 24, 600),
                              })
                            }
                          }}
                        />
                      </Form.Group>
                    </Col>
                  </Row>

                  <div>
                    <Form.Label className="small fw-medium mb-1 d-block">Hướng khối</Form.Label>
                    <ButtonGroup size="sm" className="w-100">
                      <Button
                        type="button"
                        variant={selectedDecoration.rotation === 0 ? 'primary' : 'outline-secondary'}
                        onClick={() => handleUpdateDecoration(selectedDecoration.id, { rotation: 0 })}
                      >
                        Ngang (0°)
                      </Button>
                      <Button
                        type="button"
                        variant={selectedDecoration.rotation === 90 ? 'primary' : 'outline-secondary'}
                        onClick={() => handleUpdateDecoration(selectedDecoration.id, { rotation: 90 })}
                      >
                        <RotateCw size={13} className="me-1" />
                        Dọc (90°)
                      </Button>
                    </ButtonGroup>
                  </div>

                  <Button
                    type="button"
                    variant="outline-danger"
                    size="sm"
                    className="d-inline-flex align-items-center justify-content-center gap-1 mt-1"
                    onClick={handleDeleteSelected}
                  >
                    <Trash2 size={14} />
                    <span>Xóa khối tiện ích</span>
                  </Button>
                </div>
              ) : (
                <div className="small text-muted d-flex flex-column gap-2">
                  <p className="mb-1">
                    Chọn một <strong>sân</strong> hoặc <strong>khối tiện ích</strong> trên sơ đồ để
                    chỉnh nhãn, kích thước, màu sắc và hướng xoay.
                  </p>
                  <ul className="ps-3 mb-0">
                    <li>Bấm <strong>Thêm</strong> ở danh sách sân bên trái để gắn sân vào sơ đồ.</li>
                    <li>Dùng <strong>Tự động xếp lưới</strong> để bố trí nhanh toàn bộ sân.</li>
                    <li>Sau khi lưu, người chơi có thể xem sơ đồ trực tiếp tại trang chi tiết cơ sở.</li>
                  </ul>
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </div>
  )
}

export default FacilityMapEditor
