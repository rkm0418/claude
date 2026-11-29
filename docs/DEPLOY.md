# 배포 안내 (처음 한 번만 하면 돼요)

필요한 것: **Supabase 계정**(데이터·로그인·파일 저장), **Vercel 또는 Netlify 계정**(앱을 인터넷에 올리는 곳). 둘 다 무료로 시작할 수 있어요.

## 1. Supabase 프로젝트 만들기
1. https://supabase.com 에서 가입하고 "New project"를 만듭니다. 지역은 가까운 곳(예: Seoul)을 고르세요.
2. 프로젝트의 **Project Settings → API**에서 두 값을 메모합니다.
   - Project URL (`VITE_SUPABASE_URL`)
   - anon public key (`VITE_SUPABASE_ANON_KEY`)

## 2. 데이터베이스와 함수 올리기
컴퓨터에 Node.js가 있으면 프로젝트 폴더에서:
```bash
npx supabase login
npx supabase link --project-ref <프로젝트 ref>   # 대시보드 주소의 영문 코드
npx supabase db push                              # 테이블과 보안 규칙 만들기
npx supabase functions deploy create-student
npx supabase functions deploy reset-student-password
```
(터미널 사용이 어렵다면 `supabase/migrations/0001_schema.sql` 내용을 대시보드 **SQL Editor**에 붙여 넣어 실행해도 됩니다. 함수는 위 명령이 필요해요.)

## 3. 선생님 계정 만들기
`README.md`의 "선생님 계정 만들기" 순서를 따라 하세요.

## 4. 앱 올리기 (Vercel 기준)
1. 이 저장소를 GitHub에 올려 둔 상태에서 https://vercel.com 에 가입하고 "Add New → Project"로 저장소를 고릅니다.
2. Framework는 Vite로 자동 인식됩니다. **Environment Variables**에 1번에서 메모한 두 값을 넣습니다.
3. Deploy를 누르면 `https://○○○.vercel.app` 주소가 생겨요. 이 주소를 학생들에게 알려 주세요.
(Netlify도 같은 방식이에요. Build command `npm run build`, Publish directory `dist`.)

## 5. 휴대폰 홈 화면에 추가하기
- **아이폰(Safari)**: 주소 열기 → 공유 버튼 → "홈 화면에 추가"
- **안드로이드(Chrome)**: 주소 열기 → 메뉴(⋮) → "홈 화면에 추가" 또는 "앱 설치"
그러면 앱처럼 아이콘으로 열 수 있어요.

## 6. 학생 계정 나눠 주기
선생님 계정으로 로그인 → **학생 관리**에서 아이디(영문 소문자/숫자/밑줄 3~20자)와 임시 비밀번호를 만들어 학생에게 알려 주세요. 학생은 **내 정보**에서 비밀번호를 바꿀 수 있어요.

## 문제가 생기면
- 로그인이 안 돼요 → 아이디/비밀번호 확인, 선생님 계정이 README 순서대로 만들어졌는지 확인.
- 사진이 안 올라가요 → Supabase 대시보드 Storage에 `files` 버킷이 있는지 확인(`db push`가 만들어요).
