import { weekDays, ymd } from './week'

test('수요일을 주면 월요일부터 일요일까지 7일을 돌려준다', () => {
  const days = weekDays(new Date(2026, 11, 2)).map(ymd)
  expect(days).toEqual([
    '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06',
  ])
})

test('일요일은 그 주의 마지막 날이다', () => {
  const days = weekDays(new Date(2026, 11, 6)).map(ymd)
  expect(days[0]).toBe('2026-11-30')
  expect(days[6]).toBe('2026-12-06')
})
