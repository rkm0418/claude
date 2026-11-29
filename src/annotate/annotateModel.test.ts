import { addStroke, addText, createModel, eraseAt, isEmpty, undo } from './annotateModel'

const stroke = { tool: 'pen' as const, points: [0, 0, 10, 10] }

test('빈 모델은 isEmpty', () => {
  expect(isEmpty(createModel())).toBe(true)
})

test('선을 그리면 비어있지 않고, 되돌리면 다시 비어있다', () => {
  const m = addStroke(createModel(), stroke)
  expect(isEmpty(m)).toBe(false)
  expect(isEmpty(undo(m))).toBe(true)
})

test('텍스트도 추가하고 되돌릴 수 있다', () => {
  const m = addText(createModel(), { x: 5, y: 5, value: '좋아요' })
  expect(isEmpty(m)).toBe(false)
  expect(isEmpty(undo(m))).toBe(true)
})

test('되돌리기는 마지막 것만 지우고 원본 모델을 바꾸지 않는다', () => {
  const m1 = addStroke(createModel(), stroke)
  const m2 = addText(m1, { x: 1, y: 1, value: 'a' })
  const back = undo(m2)
  expect(back.items).toHaveLength(1)
  expect(m2.items).toHaveLength(2)
})

test('지우개는 닿은 선만 지운다', () => {
  let m = addStroke(createModel(), { tool: 'pen', points: [0, 0, 10, 0] })
  m = addStroke(m, { tool: 'pen', points: [100, 100, 110, 100] })
  const erased = eraseAt(m, 5, 2, 8)
  expect(erased.items).toHaveLength(1)
})
