import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button, ButtonGroup } from 'react-bootstrap'
import { Layer, Rect, Stage } from 'react-konva'
import { Maximize2, MousePointerClick, ZoomIn, ZoomOut } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { COURT_STATUS } from '../../utils/constants.js'
import { formatCurrency } from '../../utils/formatCurrency.js'
import { mergeCourtsIntoMapLayout } from '../../utils/mapLayoutHelper.js'
import StatusBadge from '../StatusBadge.jsx'
import CourtShape from './CourtShape.jsx'
import DecorationShape from './DecorationShape.jsx'

const MIN_SCALE = 0.4
const MAX_SCALE = 2.5
const ZOOM_STEP = 1.2
const FIT_PADDING = 24

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

function computeFitTransform(stageWidth, stageHeight, canvasWidth, canvasHeight) {
  if (!stageWidth || !stageHeight || !canvasWidth || !canvasHeight) {
    return { scale: 1, x: 0, y: 0 }
  }
  const availableW = Math.max(stageWidth - FIT_PADDING * 2, 100)
  const availableH = Math.max(stageHeight - FIT_PADDING * 2, 100)
  const scale = clamp(Math.min(availableW / canvasWidth, availableH / canvasHeight), MIN_SCALE, 1.5)
  const x = (stageWidth - canvasWidth * scale) / 2
  const y = (stageHeight - canvasHeight * scale) / 2
  return { scale, x, y }
}

/**
 * Sơ đồ cụm sân tương tác chế độ xem (dùng trên trang `/facilities/:id`).
 * Hỗ trợ zoom/pan, nút "Căn vừa màn hình", tooltip nổi khi hover và click sân chuyển `/courts/:id`.
 */
export function FacilityMapViewer({ mapLayout, courts = [], onCourtClick }) {
  const navigate = useNavigate()
  const containerRef = useRef(null)
  const stageRef = useRef(null)

  const mergedLayout = useMemo(
    () => mergeCourtsIntoMapLayout(mapLayout, courts),
    [mapLayout, courts],
  )

  const canvasWidth = mergedLayout?.canvas?.width || 960
  const canvasHeight = mergedLayout?.canvas?.height || 600

  const [stageSize, setStageSize] = useState({ width: 800, height: 460 })
  const [view, setView] = useState(() => computeFitTransform(800, 460, canvasWidth, canvasHeight))
  const [hoveredInfo, setHoveredInfo] = useState(null)
  const [cursor, setCursor] = useState('grab')

  const fitToView = useCallback(
    (targetWidth = stageSize.width, targetHeight = stageSize.height) => {
      setView(computeFitTransform(targetWidth, targetHeight, canvasWidth, canvasHeight))
    },
    [stageSize.width, stageSize.height, canvasWidth, canvasHeight],
  )

  useEffect(() => {
    const node = containerRef.current
    if (!node) return undefined

    const updateSize = (width) => {
      const nextWidth = Math.max(Math.floor(width), 280)
      const aspectRatio = canvasHeight / canvasWidth
      const nextHeight = clamp(Math.round(nextWidth * aspectRatio), 300, 520)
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

  const handleWheel = useCallback((event) => {
    event.evt.preventDefault()
    const stage = stageRef.current
    if (!stage) return
    const pointer = stage.getPointerPosition()
    if (!pointer) return

    const direction = event.evt.deltaY > 0 ? 1 / ZOOM_STEP : ZOOM_STEP
    setView((prev) => {
      const nextScale = clamp(prev.scale * direction, MIN_SCALE, MAX_SCALE)
      const mousePointTo = {
        x: (pointer.x - prev.x) / prev.scale,
        y: (pointer.y - prev.y) / prev.scale,
      }
      return {
        scale: nextScale,
        x: pointer.x - mousePointTo.x * nextScale,
        y: pointer.y - mousePointTo.y * nextScale,
      }
    })
  }, [])

  const handleStageDragEnd = useCallback((event) => {
    if (event.target !== stageRef.current) return
    setView((prev) => ({
      ...prev,
      x: event.target.x(),
      y: event.target.y(),
    }))
    setCursor('grab')
  }, [])

  const handleCourtMouseEnter = useCallback((court, event) => {
    const stage = event.target.getStage()
    const pointer = stage?.getPointerPosition()
    setCursor(court.isOrphan ? 'default' : 'pointer')
    setHoveredInfo({
      court,
      x: pointer ? pointer.x : 0,
      y: pointer ? pointer.y : 0,
    })
  }, [])

  const handleCourtMouseLeave = useCallback(() => {
    setCursor('grab')
    setHoveredInfo(null)
  }, [])

  const handleStageMouseMove = useCallback((event) => {
    setHoveredInfo((prev) => {
      if (!prev) return null
      const stage = event.target.getStage()
      const pointer = stage?.getPointerPosition()
      if (!pointer) return prev
      return { ...prev, x: pointer.x, y: pointer.y }
    })
  }, [])

  const handleCourtSelect = useCallback(
    (court) => {
      if (!court || court.isOrphan || !court.courtId) return
      if (onCourtClick) {
        onCourtClick(court.courtId, court)
        return
      }
      navigate(`/courts/${court.courtId}`)
    },
    [navigate, onCourtClick],
  )

  if (!mergedLayout) {
    return null
  }

  const boundary = mergedLayout.boundary
  const zoomPercent = Math.round(view.scale * 100)

  const tooltipLeft = hoveredInfo
    ? clamp(hoveredInfo.x + 14, 12, Math.max(stageSize.width - 252, 12))
    : 0
  const tooltipTop = hoveredInfo
    ? clamp(hoveredInfo.y - 12, 12, Math.max(stageSize.height - 136, 12))
    : 0

  return (
    <div className="facility-map-viewer">
      {/* Thanh chú thích & điều khiển zoom */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="d-flex flex-wrap align-items-center gap-3 small text-secondary">
          <span className="d-inline-flex align-items-center gap-1">
            <span
              className="d-inline-block rounded-1"
              style={{ width: 14, height: 14, backgroundColor: '#1d4ed8' }}
            />
            <span>Sân hoạt động</span>
          </span>
          <span className="d-inline-flex align-items-center gap-1">
            <span
              className="d-inline-block rounded-1 border border-warning"
              style={{ width: 14, height: 14, backgroundColor: '#64748b' }}
            />
            <span>Đang bảo trì</span>
          </span>
          <span className="d-inline-flex align-items-center gap-1 text-primary">
            <MousePointerClick size={14} />
            <span>Bấm vào sân để xem chi tiết &amp; đặt lịch</span>
          </span>
        </div>

        <div className="d-flex align-items-center gap-2">
          <ButtonGroup size="sm" aria-label="Điều khiển phóng to thu nhỏ sơ đồ">
            <Button
              type="button"
              variant="outline-secondary"
              title="Thu nhỏ"
              onClick={() => handleZoomByFactor(1 / ZOOM_STEP)}
              disabled={view.scale <= MIN_SCALE + 0.01}
            >
              <ZoomOut size={15} />
            </Button>
            <Button
              type="button"
              variant="outline-secondary"
              disabled
              className="text-dark fw-medium px-2"
              style={{ minWidth: 54 }}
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
              <ZoomIn size={15} />
            </Button>
          </ButtonGroup>

          <Button
            type="button"
            variant="outline-primary"
            size="sm"
            className="d-inline-flex align-items-center gap-1"
            onClick={() => fitToView()}
          >
            <Maximize2 size={14} />
            <span>Căn vừa màn hình</span>
          </Button>
        </div>
      </div>

      {/* Khung Canvas Konva */}
      <div
        ref={containerRef}
        className="position-relative border rounded-3 overflow-hidden"
        style={{
          backgroundColor: mergedLayout.canvas.backgroundColor || '#f8fafc',
          cursor,
          touchAction: 'none',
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
          draggable
          onWheel={handleWheel}
          onDragStart={() => {
            setCursor('grabbing')
            setHoveredInfo(null)
          }}
          onDragEnd={handleStageDragEnd}
          onMouseMove={handleStageMouseMove}
          onMouseLeave={handleCourtMouseLeave}
        >
          <Layer>
            {/* Nền khu đất cơ sở */}
            {boundary && (
              <Rect
                x={boundary.x}
                y={boundary.y}
                width={boundary.width}
                height={boundary.height}
                fill={boundary.fillColor || '#ffffff'}
                stroke={boundary.strokeColor || '#cbd5e1'}
                strokeWidth={2}
                cornerRadius={12}
                listening={false}
              />
            )}

            {/* Các khối tiện ích (bãi xe, lễ tân, WC, lối đi, cổng, nhãn) */}
            {mergedLayout.decorations.map((decoration) => (
              <DecorationShape
                key={decoration.id}
                decoration={decoration}
                interactive={false}
              />
            ))}

            {/* Các sân Pickleball */}
            {mergedLayout.courts.map((court) => (
              <CourtShape
                key={court.id}
                court={court}
                isHovered={hoveredInfo?.court?.id === court.id}
                interactive={!court.isOrphan}
                onClick={handleCourtSelect}
                onMouseEnter={handleCourtMouseEnter}
                onMouseLeave={handleCourtMouseLeave}
              />
            ))}
          </Layer>
        </Stage>

        {/* Tooltip nổi khi hover vào sân */}
        {hoveredInfo?.court && (
          <div
            className="position-absolute bg-white border rounded-3 shadow p-2"
            style={{
              left: tooltipLeft,
              top: tooltipTop,
              width: 240,
              pointerEvents: 'none',
              zIndex: 10,
            }}
          >
            <div className="d-flex align-items-start justify-content-between gap-2 mb-1">
              <div className="fw-semibold small text-dark text-truncate">
                {hoveredInfo.court.name}
              </div>
              {hoveredInfo.court.status && hoveredInfo.court.status !== 'UNKNOWN' && (
                <StatusBadge status={hoveredInfo.court.status} type="court" />
              )}
            </div>

            <div className="small text-secondary d-flex flex-column gap-1">
              {hoveredInfo.court.courtType && (
                <div>
                  Loại sân:{' '}
                  <span className="text-dark fw-medium">{hoveredInfo.court.courtType}</span>
                </div>
              )}
              <div>
                Giá thuê:{' '}
                <span className="text-primary fw-semibold">
                  {formatCurrency(hoveredInfo.court.pricePerHour)}/giờ
                </span>
              </div>
            </div>

            <div className="mt-2 pt-1 border-top text-muted" style={{ fontSize: '0.75rem' }}>
              {hoveredInfo.court.status === COURT_STATUS.MAINTENANCE
                ? 'Sân đang bảo trì — bấm để xem thông tin'
                : 'Bấm để xem lịch trống & đặt sân'}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default FacilityMapViewer
