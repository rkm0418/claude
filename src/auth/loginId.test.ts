import { validateLoginId, toEmail } from './loginId'

test('영문 소문자/숫자/밑줄 3~20자 아이디는 통과', () => {
  expect(validateLoginId('kim_01')).toBeNull()
  expect(validateLoginId('abc')).toBeNull()
  expect(validateLoginId('a'.repeat(20))).toBeNull()
})

test.each(['김민수', 'ab', 'Kim', 'a b', 'a'.repeat(21), ''])('"%s" 아이디는 한국어 오류 문구로 거절', (id) => {
  const msg = validateLoginId(id)
  expect(msg).toBe('아이디는 영문 소문자, 숫자, 밑줄(_)로 3~20자여야 해요')
})

test('아이디를 로그인용 이메일로 바꾼다', () => {
  expect(toEmail('kim_01')).toBe('kim_01@students.invalid')
})
