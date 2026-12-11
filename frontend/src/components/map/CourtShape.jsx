import { Group, Line, Rect, Text } from 'react-konva'
import { COURT_STATUS } from '../../utils/constants.js'

const KITCHEN_RATIO = 7 / 44 // Chuẩn sân Pickleball: 7ft mỗi bên trên tổng chiều dài 44ft

/**
 * Shape vẽ một sân Pickleball trên Konva Stage (dùng chung cho Viewer & Editor).
 * Gồm: khung sân, 2 khu vực kitchen (non-volley zone), vạch lưới giữa, ô giao bóng và badge tên sân.
 */
export function CourtShape({
  court,
  isHovered = false,
  isSelected = false,
  draggable = false,
  interactive = true,
  onClick,
  onMouseEnter,
  onMouseLeave,
  onDragEnd,
  onTransformEnd,
  shapeRef,
}) {
  const width = Number(court.width) || 180
  const height = Number(court.height) || 90
  const rotation = Number(court.rotation) || 0
  const isMaintenance = court.status === COURT_STATUS.MAINTENANCE
  const isOrphan = Boolean(court.isOrphan)

  const baseFill = isMaintenance
    ? '#64748b'
    : isOrphan
      ? '#94a3b8'
      : court.fillColor || '#1d4ed8'
  const kitchenFill = isMaintenance
    ? '#94a3b8'
    : isOrphan
      ? '#cbd5e1'
      : court.kitchenColor || '#0284c7'

  const pad = Math.max(4, Math.min(width, height) * 0.06)
  const innerX = pad
  const innerY = pad
  const innerW = Math.max(width - pad * 2, 20)
  const innerH = Math.max(height - pad * 2, 16)

  const midX = innerX + innerW / 2
  const midY = innerY + innerH / 2
  const kitchenHalfW = innerW * KITCHEN_RATIO
  const kitchenLeft = midX - kitchenHalfW
  const kitchenRight = midX + kitchenHalfW

  const displayLabel = court.label || court.name || `Sân #${court.courtId}`
  const badgeMaxW = Math.max(width - 16, 48)
  const badgeW = Math.min(badgeMaxW, Math.max(66, displayLabel.length * 7.2 + 20))
  const badgeH = isMaintenance ? 34 : 22
  const badgeX = (width - badgeW) / 2
  const badgeY = (height - badgeH) / 2

  const outerStroke = isSelected
    ? '#0d6efd'
    : isHovered
      ? '#facc15'
      : isMaintenance
        ? '#f59e0b'
        : 'rgba(15, 23, 42, 0.2)'
  const outerStrokeWidth = isSelected || isHovered ? 3 : isMaintenance ? 2 : 1.2

  return (
    <Group
      ref={shapeRef}
      id={court.id}
      x={Number(court.x) || 0}
      y={Number(court.y) || 0}
      width={width}
      height={height}
      rotation={rotation}
      draggable={draggable}
      listening={interactive}
      opacity={isMaintenance ? 0.85 : 1}
      onClick={(e) => {
        if (onClick) onClick(court, e)
      }}
      onTap={(e) => {
        if (onClick) onClick(court, e)
      }}
      onMouseEnter={(e) => {
        if (onMouseEnter) onMouseEnter(court, e)
      }}
      onMouseLeave={(e) => {
        if (onMouseLeave) onMouseLeave(court, e)
      }}
      onDragEnd={(e) => {
        if (onDragEnd) onDragEnd(court, e)
      }}
      onTransformEnd={(e) => {
        if (onTransformEnd) onTransformEnd(court, e)
      }}
    >
      {/* Viền sân ngoài (apron) */}
      <Rect
        x={0}
        y={0}
        width={width}
        height={height}
        fill={baseFill}
        cornerRadius={6}
        stroke={outerStroke}
        strokeWidth={outerStrokeWidth}
        shadowColor="rgba(15, 23, 42, 0.25)"
        shadowBlur={isHovered || isSelected ? 12 : 4}
        shadowOffsetY={isHovered || isSelected ? 4 : 2}
      />

      {/* Mặt sân chơi bên trong */}
      <Rect
        x={innerX}
        y={innerY}
        width={innerW}
        height={innerH}
        fill={baseFill}
        stroke="#ffffff"
        strokeWidth={1.6}
        listening={false}
      />

      {/* Khu vực Kitchen (Non-Volley Zone) ở giữa sân */}
      <Rect
        x={kitchenLeft}
        y={innerY}
        width={kitchenHalfW * 2}
        height={innerH}
        fill={kitchenFill}
        stroke="#ffffff"
        strokeWidth={1.4}
        listening={false}
      />

      {/* Vạch chia ô giao bóng bên trái */}
      <Line
        points={[innerX, midY, kitchenLeft, midY]}
        stroke="#ffffff"
        strokeWidth={1.3}
        listening={false}
      />

      {/* Vạch chia ô giao bóng bên phải */}
      <Line
        points={[kitchenRight, midY, innerX + innerW, midY]}
        stroke="#ffffff"
        strokeWidth={1.3}
        listening={false}
      />

      {/* Vạch lưới giữa sân */}
      <Line
        points={[midX, innerY - 2, midX, innerY + innerH + 2]}
        stroke="#fef08a"
        strokeWidth={2}
        dash={[4, 3]}
        listening={false}
      />

      {/* Nhãn tên sân ở trung tâm */}
      <Rect
        x={badgeX}
        y={badgeY}
        width={badgeW}
        height={badgeH}
        fill="rgba(15, 23, 42, 0.8)"
        cornerRadius={6}
        listening={false}
      />
      <Text
        x={badgeX + 4}
        y={badgeY + (isMaintenance ? 4 : 5)}
        width={badgeW - 8}
        text={displayLabel}
        fontSize={11}
        fontStyle="bold"
        fill="#ffffff"
        align="center"
        ellipsis
        wrap="none"
        listening={false}
      />
      {isMaintenance && (
        <Text
          x={badgeX + 4}
          y={badgeY + 18}
          width={badgeW - 8}
          text="ĐANG BẢO TRÌ"
          fontSize={9}
          fontStyle="bold"
          fill="#fbbf24"
          align="center"
          ellipsis
          wrap="none"
          listening={false}
        />
      )}
    </Group>
  )
}

export default CourtShape
