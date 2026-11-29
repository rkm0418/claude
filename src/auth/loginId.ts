const LOGIN_ID = /^[a-z0-9_]{3,20}$/

export function validateLoginId(id: string): string | null {
  return LOGIN_ID.test(id) ? null : '아이디는 영문 소문자, 숫자, 밑줄(_)로 3~20자여야 해요'
}

export function toEmail(id: string): string {
  return `${id}@students.invalid`
}
