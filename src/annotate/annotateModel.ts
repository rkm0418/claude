export type Tool = 'pen' | 'highlighter' | 'text' | 'eraser'

export interface Stroke {
  type: 'stroke'
  tool: 'pen' | 'highlighter'
  points: number[] // x1,y1,x2,y2,...
}
export interface TextItem {
  type: 'text'
  x: number
  y: number
  value: string
}
export type Item = Stroke | TextItem
export interface Model {
  items: readonly Item[]
}

export const TEXT_WIDTH_PER_CHAR = 16
export const TEXT_HEIGHT = 28

export const createModel = (): Model => ({ items: [] })

export const addStroke = (m: Model, s: Omit<Stroke, 'type'>): Model => ({
  items: [...m.items, { type: 'stroke', ...s }],
})

export const addText = (m: Model, t: Omit<TextItem, 'type'>): Model => ({
  items: [...m.items, { type: 'text', ...t }],
})

export const undo = (m: Model): Model => ({ items: m.items.slice(0, -1) })

export const isEmpty = (m: Model): boolean => m.items.length === 0

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1
  const dy = y2 - y1
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2))
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))
}

function touches(item: Item, x: number, y: number, radius: number): boolean {
  if (item.type === 'text') {
    const w = item.value.length * TEXT_WIDTH_PER_CHAR
    return x >= item.x - radius && x <= item.x + w + radius && y >= item.y - radius && y <= item.y + TEXT_HEIGHT + radius
  }
  const p = item.points
  if (p.length === 2) return Math.hypot(x - p[0], y - p[1]) <= radius
  for (let i = 0; i + 3 < p.length; i += 2) {
    if (distToSegment(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]) <= radius) return true
  }
  return false
}

/** (x, y) 반경 radius 안에 닿은 선/글자를 지운다. */
export const eraseAt = (m: Model, x: number, y: number, radius: number): Model => ({
  items: m.items.filter((it) => !touches(it, x, y, radius)),
})
