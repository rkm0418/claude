/** "12월 1일 · 오후 4:20" 형태로 보여준다. */
export function formatWhen(iso: string): string {
  const d = new Date(iso)
  const h = d.getHours()
  const period = h < 12 ? '오전' : '오후'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${d.getMonth() + 1}월 ${d.getDate()}일 · ${period} ${h12}:${String(d.getMinutes()).padStart(2, '0')}`
}
