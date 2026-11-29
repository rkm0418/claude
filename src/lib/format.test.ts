import { formatWhen } from './format'

test('날짜와 시각을 한국어로 보여준다', () => {
  expect(formatWhen(new Date(2026, 11, 1, 16, 20).toISOString())).toBe('12월 1일 · 오후 4:20')
  expect(formatWhen(new Date(2026, 11, 1, 0, 5).toISOString())).toBe('12월 1일 · 오전 12:05')
  expect(formatWhen(new Date(2026, 11, 1, 12, 0).toISOString())).toBe('12월 1일 · 오후 12:00')
})
