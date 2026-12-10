import { Group, Line, Rect, Text } from 'react-konva'
import { DECORATION_PRESETS, DECORATION_TYPES } from '../../utils/mapLayoutHelper.js'

const TYPE_TAG = {
  [DECORATION_TYPES.PARKING]: 'P',
  [DECORATION_TYPES.RECEPTION]: 'LT',
  [DECORATION_TYPES.RESTROOM]: 'WC',
  [DECORATION_TYPES.GATE]: 'CỔNG',
}

/**
 * Shape vẽ các khối tiện ích / trang trí trên sơ đồ cụm sân (dùng chung cho Viewer & Editor):
 * Bãi giữ xe, Quầy lễ tân, WC/Thay đồ, Lối đi, Cổng vào/Hàng rào, Nhãn chữ.
 */
export function DecorationShape({
  decoration,
  isSelected = false,
  draggable = false,
  interactive = false,
  onClick,
  onDragEnd,
  onTransformEnd,
  shapeRef,
}) {
  const type = decoration.type || DECORATION_TYPES.LABEL
  const preset = DECORATION_PRESETS[type] || DECORATION_PRESETS[DECORATION_TYPES.LABEL]
  const width = Number(decoration.width) || preset.width
  const height = Number(decoration.height) || preset.height
  const rotation = Number(decoration.rotation) || 0
  const label = decoration.label || preset.label
  const fillColor = decoration.fillColor || preset.fillColor
  const strokeColor = isSelected ? '#0d6efd' : decoration.strokeColor || preset.strokeColor
  const textColor = decoration.textColor || preset.textColor

  const isLabelOnly = type === DECORATION_TYPES.LABEL
  const isWalkway = type === DECORATION_TYPES.WALKWAY
  const isGate = type === DECORATION_TYPES.GATE
  const tag = TYPE_TAG[type]

  return (
    <Group
      ref={shapeRef}
      id={decoration.id}
      x={Number(decoration.x) || 0}
      y={Number(decoration.y) || 0}
      width={width}
      height={height}
      rotation={rotation}
      draggable={draggable}
      listening={interactive}
      onClick={(e) => {
        if (onClick) onClick(decoration, e)
      }}
      onTap={(e) => {
        if (onClick) onClick(decoration, e)
      }}
      onDragEnd={(e) => {
        if (onDragEnd) onDragEnd(decoration, e)
      }}
      onTransformEnd={(e) => {
        if (onTransformEnd) onTransformEnd(decoration, e)
      }}
    >
      {/* Khung nền khối tiện ích */}
      <Rect
        x={0}
        y={0}
        width={width}
        height={height}
        fill={isLabelOnly ? 'transparent' : fillColor}
        stroke={isLabelOnly ? (isSelected ? '#0d6efd' : 'transparent') : strokeColor}
        strokeWidth={isSelected ? 2.2 : 1.2}
        dash={isWalkway || (isLabelOnly && isSelected) ? [6, 4] : undefined}
        cornerRadius={isGate ? 4 : 6}
      />

      {/* Đường chỉ dẫn giữa cho lối đi */}
      {isWalkway && (
        <Line
          points={[12, height / 2, Math.max(width - 12, 16), height / 2]}
          stroke={strokeColor}
          strokeWidth={1}
          dash={[8, 6]}
          opacity={0.45}
          listening={false}
        />
      )}

      {/* Trụ cổng hai bên cho khối Cổng vào */}
      {isGate && (
        <>
          <Rect x={0} y={0} width={6} height={height} fill={strokeColor} cornerRadius={2} listening={false} />
          <Rect
            x={Math.max(width - 6, 0)}
            y={0}
            width={6}
            height={height}
            fill={strokeColor}
            cornerRadius={2}
            listening={false}
          />
        </>
      )}

      {/* Ký hiệu nhỏ (P / LT / WC) góc trên trái cho các khối phòng/bãi */}
      {tag && !isGate && width >= 90 && height >= 46 && (
        <>
          <Rect
            x={6}
            y={6}
            width={24}
            height={16}
            fill={strokeColor}
            cornerRadius={4}
            opacity={0.9}
            listening={false}
          />
          <Text
            x={6}
            y={8}
            width={24}
            text={tag}
            fontSize={9}
            fontStyle="bold"
            fill="#ffffff"
            align="center"
            listening={false}
          />
        </>
      )}

      {/* Nhãn mô tả */}
      <Text
        x={8}
        y={0}
        width={Math.max(width - 16, 16)}
        height={height}
        text={label}
        fontSize={isLabelOnly ? 13 : 12}
        fontStyle={isLabelOnly || isGate ? 'bold' : '600'}
        fill={textColor}
        align="center"
        verticalAlign="middle"
        ellipsis
        listening={false}
      />
    </Group>
  )
}

export default DecorationShape
