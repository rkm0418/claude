# 국어 숙제 관리 앱

학생별 주간 플래너, 질문/제출물, 선생님 답변과 첨삭을 한곳에서 관리하는 웹앱(PWA).
설계: `docs/superpowers/specs/`, 구현 계획: `docs/superpowers/plans/`.

## 개발
```bash
npm install
cp .env.example .env   # Supabase 주소/키 입력
npm run dev            # 개발 서버
npm test               # 화면/로직 테스트
npm run test:db        # DB 보안 규칙(RLS) 테스트
```

## DB 보안 테스트
`supabase/tests/run.sh`는 Docker 없이 임시 로컬 Postgres 16을 띄워 `supabase/migrations/*.sql`과
`supabase/tests/rls.test.sql`을 실행합니다. Supabase의 `auth`/`storage` 스키마는 `stubs.sql`의 테스트용
대역입니다(Docker를 쓸 수 있으면 `npx supabase test db`도 가능). 이 테스트가 학생끼리 서로의 질문, 제출물,
플래너, 파일을 볼 수 없다는 것을 확인합니다.

배포 방법은 `docs/DEPLOY.md`를 보세요.

## 선생님 계정 만들기 (최초 1회)
1. Supabase 대시보드 → Authentication → Users → "Add user"에서 이메일 `아이디@students.invalid`(예: `teacher@students.invalid`)와 비밀번호를 입력하고 "Auto Confirm User"를 켭니다.
2. SQL Editor에서 실행합니다(`<USER_ID>`는 방금 만든 사용자의 ID):
```sql
insert into profiles (id, role, display_name, login_id)
values ('<USER_ID>', 'teacher', '선생님', 'teacher');
```
학생 계정은 앱의 "학생 관리" 화면에서 만듭니다. 학생 아이디는 영문 소문자/숫자/밑줄 3~20자입니다.
