import type { Thread } from '../lib/types'

export function KindBadge({ kind }: { kind: Thread['kind'] }) {
  return <span className="badge outline">{kind === 'question' ? '질문' : '풀이'}</span>
}

/** 학생 쪽: 답변 도착 / 답변 완료 / 확인 대기 */
export function StudentStatus({ t }: { t: Thread }) {
  if (t.status === 'answered' && !t.student_seen_reply) {
    return <span className="badge new"><i className="dot" />답변 도착</span>
  }
  if (t.status === 'answered') return <span className="badge">답변 완료</span>
  return <span className="badge wait">확인 대기</span>
}

/** 선생님 쪽: 새 글 / 답변 완료 */
export function TeacherStatus({ t }: { t: Thread }) {
  return t.status === 'new' ? <span className="badge new"><i className="dot" />새 글</span> : <span className="badge">답변 완료</span>
}
