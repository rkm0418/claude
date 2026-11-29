# 국어 학원 숙제 관리 앱 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 강사 1명이 학생별 주간 숙제 플래너, 질문/제출물, 텍스트+첨삭 답변을 관리하는 한국어 웹앱(PWA).

**Architecture:** Vite + React + TypeScript 단일 페이지 앱을 PWA로 배포한다. 로그인, Postgres(행 단위 보안 RLS), 파일 저장은 Supabase를 쓴다. 학생 계정 생성/비밀번호 재설정은 서비스 키가 필요하므로 Supabase Edge Function으로 만든다. 학생 데이터 분리는 앱 코드가 아니라 RLS와 Storage 정책이 보장한다.

**Tech Stack:** React 18, TypeScript, Vite, vite-plugin-pwa, Supabase (Auth/Postgres/Storage/Edge Functions), cropperjs (자르기), react-konva (첨삭), pdfjs-dist (PDF를 쪽별 이미지로), Vitest + Testing Library, `supabase test db` (pgTAP).

**Spec:** `docs/superpowers/specs/2026-11-29-homework-manager-design.md`

## Global Constraints

- UI 문구는 전부 한국어.
- 휴대폰과 컴퓨터 브라우저에서 모두 사용 가능(반응형), PWA 홈 화면 추가 지원.
- 로그인 필수. 학생은 본인 데이터(플래너, 질문/제출물, 답변, 파일)만 읽고 쓸 수 있다. 강사 계정은 1개.
- 푸시 알림 없음: 앱 안 "새 글"/"답변 도착" 표시로 대체.
- 앱 안 PDF 뷰어에서 영역 드래그 선택 기능은 만들지 않는다. 수업 자료는 다운로드로 제공.
- 사진 선택 후 화면 아래 **연필 모양 버튼**을 눌러야 자르기·회전 편집 화면이 열린다(사진 자체를 다시 눌러 편집하지 않는다). 편집 없이 그대로 올릴 수 있다.
- 올릴 수 있는 것: 사진(찍은 그대로 포함)과 PDF.
- 답변은 텍스트가 기본. 첨삭은 선택 사항: 펜, 형광펜, 텍스트 상자, 지우개/되돌리기. 컴퓨터 화면에서 텍스트 상자가 눈에 띄는 기본 도구.
- 강사는 학생이 올린 사진/PDF뿐 아니라 자기가 올린 아무 사진 위에도 첨삭해 답변으로 보낼 수 있다.
- 학생 계정은 강사가 아이디/임시 비밀번호로 직접 생성. 강사는 재설정 가능, 학생은 본인 비밀번호 변경 가능.

## Review Focus

1. 한 학생이 다른 학생의 질문·제출물·플래너·첨부 파일(저장소 경로 직접 접근 포함)을 읽거나 쓰는 시도: 모두 거부. (Task 1)
2. 한글이나 공백이 든 학생 아이디: 영문 소문자/숫자/밑줄 3~20자만 허용하고 한국어 오류 문구로 거절. (Task 2)
3. 휴대폰 원본 사진(10MB 이상, 4000px대): 긴 변 2048px 이하 JPEG로 줄여 올림. (Task 4)
4. 읽을 수 없는 파일(깨진 사진, 지원 안 하는 형식, 20MB 초과 PDF): 앱이 멈추지 않고 한국어 안내. (Task 4)
5. 텍스트도 첨삭도 없는 빈 답변: 보내기 비활성/거절. 첨삭 이미지를 보냈는데 텍스트가 없는 경우는 허용. (Task 6)

---

### Task 1: 프로젝트 골격 + 데이터베이스/보안 정책

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx` (Vite React TS 기본 골격 + Vitest 설정)
- Create: `supabase/migrations/0001_schema.sql`
- Create: `supabase/tests/rls.test.sql`
- Create: `src/lib/supabase.ts`, `src/lib/types.ts`
- Create: `README.md` (실행 방법, Supabase 가입/연결 안내)

**Interfaces:**
- Produces (SQL 테이블): `profiles(id uuid pk → auth.users, role text check in ('teacher','student'), display_name text, login_id text unique)`, `planner_items(id, student_id, due_date date, title, description, material_id null, done bool default false)`, `materials(id, title, file_path, created_at)`, `threads(id, student_id, kind text check in ('question','submission'), body text, status text check in ('new','answered') default 'new', created_at, last_reply_at null, student_seen_reply bool default true)`, `attachments(id, thread_id, reply_id null, file_path, mime, page_index int default 0)`, `replies(id, thread_id, body text, created_at)`.
- Produces (TS): `src/lib/supabase.ts` exports `supabase: SupabaseClient`; `src/lib/types.ts` exports row types `Profile`, `PlannerItem`, `Material`, `Thread`, `Reply`, `Attachment` matching the tables.
- Produces (Storage): 비공개 버킷 `files`, 경로 규칙 `{student_id}/{uuid}.{ext}` (학생/첨삭 파일), `materials/{uuid}.pdf` (수업 자료).
- Produces (SQL 함수): `is_teacher() returns boolean`.

- [ ] **Step 1: Vite React TS 골격 생성, Vitest와 Testing Library 설정, `npm test`가 빈 테스트로 통과하는 것 확인.**
- [ ] **Step 2: `rls.test.sql`(pgTAP)에 실패하는 테스트 작성.** 학생 A, 학생 B, 강사 시드 후: A는 `planner_items`/`threads`/`replies`/`attachments`에서 본인 행만 select, B의 행 select는 0건, B 행에 insert/update 시도는 오류, 강사는 전부 select 가능. 저장소: A는 `files` 버킷의 `{B_id}/…` 객체 select 0건, `{A_id}/…`는 가능, `materials/…`는 로그인 사용자 모두 읽기 가능하고 쓰기는 강사만.
- [ ] **Step 2b: 실행해서 실패 확인.** Run: `npx supabase test db` Expected: FAIL (테이블 없음). Docker를 못 쓰는 환경이면 로컬 Postgres에 같은 마이그레이션과 테스트를 적용해 확인하고 그 사실을 README에 적는다.
- [ ] **Step 3: `0001_schema.sql` 작성.** 위 테이블 생성, 모든 테이블 RLS 켜기, 정책: 학생은 `student_id = auth.uid()`(replies/attachments는 thread 소유로 판단) 행만 select, 학생이 쓸 수 있는 것은 `planner_items.done` 갱신과 `threads`/`attachments` 본인 insert만, 강사(`is_teacher()`)는 전부 허용. Storage 정책도 같은 migration에 포함.
- [ ] **Step 4: 다시 실행해 통과 확인.** Run: `npx supabase test db` Expected: PASS
- [ ] **Step 5: `supabase.ts`, `types.ts`, README 작성 후 커밋.**

```bash
git add -A && git commit -m "feat: scaffold app and database with RLS"
```

### Task 2: 로그인, 계정 생성, 비밀번호

**Files:**
- Create: `supabase/functions/create-student/index.ts`, `supabase/functions/reset-student-password/index.ts`
- Create: `src/auth/loginId.ts`, `src/auth/AuthProvider.tsx`, `src/auth/LoginPage.tsx`, `src/auth/ChangePasswordPage.tsx`
- Create: `src/teacher/StudentsPage.tsx`
- Test: `src/auth/loginId.test.ts`, `src/auth/LoginPage.test.tsx`, `src/teacher/StudentsPage.test.tsx`

**Interfaces:**
- Consumes: Task 1 `supabase`, `Profile`.
- Produces: `validateLoginId(id: string): string | null` (유효하면 null, 아니면 한국어 오류 문구); `toEmail(id: string): string` (`{id}@students.invalid`); `useAuth(): { profile: Profile | null; loading: boolean; signIn(id: string, pw: string): Promise<string | null>; signOut(): Promise<void> }`; Edge Function `create-student` body `{ login_id, display_name, password }` → `{ id }`, `reset-student-password` body `{ student_id, password }`; 두 함수는 호출자가 강사가 아니면 403.
- 강사 계정은 README의 일회성 SQL/CLI 절차로 만들고 `profiles.role='teacher'`로 둔다.

- [ ] **Step 1: 실패하는 테스트.** `validateLoginId('kim_01')` → `null`; `'김민수'`, `'ab'`, `'Kim'`, `'a b'`, 21자 → 각각 null이 아닌 문구. `LoginPage`: 틀린 비밀번호면 "아이디 또는 비밀번호가 맞지 않아요" 표시. `StudentsPage`: 폼 제출 시 `create-student` 호출, 잘못된 아이디면 호출하지 않고 오류 표시, 성공하면 목록에 학생과 임시 비밀번호 안내 표시.
- [ ] **Step 2: 실행해 실패 확인.** Run: `npx vitest run src/auth src/teacher/StudentsPage.test.tsx` Expected: FAIL
- [ ] **Step 3: 구현.** `validateLoginId` 정규식 `^[a-z0-9_]{3,20}$`. Edge Function은 service role로 `auth.admin.createUser`(email_confirm true) 후 `profiles` insert, 호출자 JWT의 role이 teacher인지 확인. `AuthProvider`가 세션과 profile을 제공, 역할별 라우팅 훅(`teacher`는 `/teacher`, `student`는 `/me`). 학생 `ChangePasswordPage`는 `supabase.auth.updateUser` 사용.
- [ ] **Step 4: 통과 확인.** Run: `npx vitest run src/auth src/teacher/StudentsPage.test.tsx` Expected: PASS
- [ ] **Step 5: 커밋.**

```bash
git add -A && git commit -m "feat: login, teacher-issued student accounts, password change"
```

### Task 3: 주간 플래너

**Files:**
- Create: `src/lib/week.ts`, `src/planner/StudentPlanner.tsx`, `src/planner/TeacherPlanner.tsx`, `src/planner/plannerApi.ts`
- Test: `src/lib/week.test.ts`, `src/planner/StudentPlanner.test.tsx`, `src/planner/TeacherPlanner.test.tsx`

**Interfaces:**
- Consumes: Task 1 `PlannerItem`, `supabase`; Task 2 `useAuth`.
- Produces: `weekDays(anchor: Date): Date[]` (월요일 시작 7일); `listItems(studentId: string, weekStart: Date): Promise<PlannerItem[]>`; `addItem(item: Omit<PlannerItem,'id'|'done'>): Promise<PlannerItem>`; `setDone(id: string, done: boolean): Promise<void>`.

- [ ] **Step 1: 실패하는 테스트.** `weekDays(new Date('2026-12-02'))` → 2026-11-30(월)~2026-12-06(일). `StudentPlanner`: 항목 체크 시 `setDone(id, true)` 호출, 이전/다음 주 이동. `TeacherPlanner`: 학생 선택 드롭다운으로 학생별 주간 표시, 항목 추가 폼(날짜, 제목, 설명, 선택적 수업 자료 연결), 학생을 바꾸면 그 학생의 항목만 표시.
- [ ] **Step 2: 실행해 실패 확인.** Run: `npx vitest run src/lib/week.test.ts src/planner` Expected: FAIL
- [ ] **Step 3: 구현.** 모바일에서는 요일별 세로 목록, 넓은 화면에서는 7열.
- [ ] **Step 4: 통과 확인.** Same command. Expected: PASS
- [ ] **Step 5: 커밋.**

```bash
git add -A && git commit -m "feat: weekly planner for students and teacher"
```

### Task 4: 사진/PDF 올리기 화면 (연필 버튼 편집)

**Files:**
- Create: `src/upload/prepareImage.ts`, `src/upload/Uploader.tsx`, `src/upload/PhotoEditor.tsx`, `src/upload/storage.ts`
- Test: `src/upload/prepareImage.test.ts`, `src/upload/Uploader.test.tsx`

**Interfaces:**
- Consumes: Task 1 `supabase`, 버킷 `files`.
- Produces: `prepareImage(file: File): Promise<Blob>` (긴 변 2048px 이하, JPEG; 읽을 수 없으면 `Error('읽을 수 없는 사진이에요')`); `validateFile(file: File): string | null` (사진 mime 또는 PDF만, PDF는 20MB 이하, 아니면 한국어 문구); `uploadFile(path: string, blob: Blob | File, mime: string): Promise<void>`; `<Uploader value: PendingFile[] onChange(v: PendingFile[]) />` 여러 장 선택, 썸네일 목록; `PendingFile = { id: string; file: File | Blob; name: string; mime: string }`; `<PhotoEditor src: Blob onDone(blob: Blob) onCancel() />` 자르기 + 90도 회전.

- [ ] **Step 1: 실패하는 테스트.** `validateFile`: 20MB 초과 PDF, `.docx`, 빈 파일이 각각 문구 반환, jpg/png/heic/pdf 통과. `prepareImage`: 4000x3000 입력이 2048x1536 이하 JPEG Blob이 되고, 깨진 데이터는 위 오류를 던짐(jsdom에서는 이미지 디코드를 모킹). `Uploader`: 사진 선택 후 썸네일 아래 연필 버튼이 보이고, 사진 자체를 눌러도 편집기가 열리지 않으며, 연필 버튼을 누르면 `PhotoEditor`가 열림; 편집 없이도 그대로 목록에 남음; PDF는 연필 버튼이 없고 파일명 칩으로 표시; 잘못된 파일은 오류 문구 표시 후 목록에 추가되지 않음.
- [ ] **Step 2: 실행해 실패 확인.** Run: `npx vitest run src/upload` Expected: FAIL
- [ ] **Step 3: 구현.** `PhotoEditor`는 cropperjs를 쓰고 확인 시 잘라낸 canvas를 Blob으로 반환. 카메라 촬영도 `<input type="file" accept="image/*,application/pdf" multiple>`로 받는다(휴대폰에서 카메라/앨범 선택 제공).
- [ ] **Step 4: 통과 확인.** Same command. Expected: PASS
- [ ] **Step 5: 커밋.**

```bash
git add -A && git commit -m "feat: photo/PDF uploader with pencil-button crop editor"
```

### Task 5: 질문/제출물 (학생) 과 받은 편지함 (강사)

**Files:**
- Create: `src/threads/threadsApi.ts`, `src/threads/NewThreadPage.tsx`, `src/threads/StudentThreads.tsx`, `src/teacher/Inbox.tsx`, `src/threads/ThreadView.tsx`
- Test: `src/threads/threadsApi.test.ts`, `src/threads/NewThreadPage.test.tsx`, `src/teacher/Inbox.test.tsx`

**Interfaces:**
- Consumes: Task 4 `Uploader`, `PendingFile`, `prepareImage`, `uploadFile`; Task 1 types; Task 2 `useAuth`.
- Produces: `createThread(input: { kind: 'question' | 'submission'; body: string; files: PendingFile[] }): Promise<Thread>` (파일은 `{student_id}/{uuid}.{ext}`로 올리고 `attachments` 기록); `listMyThreads(): Promise<Thread[]>`; `listInbox(filter: 'new' | 'all', studentId?: string): Promise<Array<Thread & { student_name: string }>>`; `getThread(id: string): Promise<{ thread: Thread; attachments: Attachment[]; replies: Reply[] }>`; `signedUrl(path: string): Promise<string>`; `<ThreadView threadId: string role: 'student' | 'teacher' />` 은 첨부 이미지와 대화를 표시하고 Task 6이 답변 영역을 슬롯으로 끼운다.

- [ ] **Step 1: 실패하는 테스트.** `createThread`: 파일 2개면 업로드 2회와 attachments 2행 기록, 본문이 비고 파일도 없으면 `Error`. `NewThreadPage`: 글만으로도 제출 가능, 사진만으로도 가능, 아무것도 없으면 버튼 비활성, 성공하면 목록으로 이동. `Inbox`: 상태 `new`인 글이 위에 "새 글" 배지로 표시, 학생 이름 필터로 해당 학생만 표시, 항목 클릭 시 `ThreadView`로 이동. `StudentThreads`: 답변이 있고 `student_seen_reply=false`면 "답변 도착" 표시, 열람하면 해제.
- [ ] **Step 2: 실행해 실패 확인.** Run: `npx vitest run src/threads src/teacher/Inbox.test.tsx` Expected: FAIL
- [ ] **Step 3: 구현.** 이미지 표시는 `signedUrl`(1시간 유효). PDF는 새 탭으로 열기/다운로드 링크.
- [ ] **Step 4: 통과 확인.** Same command. Expected: PASS
- [ ] **Step 5: 커밋.**

```bash
git add -A && git commit -m "feat: student questions/submissions and teacher inbox"
```

### Task 6: 강사 답변과 첨삭

**Files:**
- Create: `src/annotate/AnnotationEditor.tsx`, `src/annotate/pdfToImages.ts`, `src/annotate/annotateModel.ts`, `src/threads/ReplyBox.tsx`, `src/threads/repliesApi.ts`
- Test: `src/annotate/annotateModel.test.ts`, `src/annotate/pdfToImages.test.ts`, `src/threads/ReplyBox.test.tsx`

**Interfaces:**
- Consumes: Task 4 `Uploader`, `PendingFile`, `prepareImage`, `uploadFile`; Task 5 `getThread`, `signedUrl`, `ThreadView`; Task 1 types.
- Produces: `pdfToImages(file: Blob): Promise<Blob[]>` (쪽별 PNG/JPEG); `type Tool = 'pen' | 'highlighter' | 'text' | 'eraser'`; `annotateModel`: `createModel(): Model`, `addStroke(m, stroke): Model`, `addText(m, text: { x: number; y: number; value: string }): Model`, `undo(m): Model`, `isEmpty(m): boolean` (순수 함수, 불변 갱신); `<AnnotationEditor src: Blob onDone(blob: Blob) onCancel() />` 가 도구 모음(펜, 형광펜, 텍스트 상자, 지우개, 되돌리기)을 가지며 컴퓨터 폭에서는 텍스트 상자가 첫 번째 기본 선택; `sendReply(input: { threadId: string; body: string; annotated: Blob[] }): Promise<Reply>` 은 `replies` insert, 첨삭 이미지를 `{student_id}/{uuid}.jpg`로 올려 `attachments(reply_id)`에 기록, thread를 `answered`로 바꾸고 `last_reply_at`/`student_seen_reply=false` 갱신.
- `<ReplyBox threadId />` 에서 강사는 (a) 텍스트만, (b) 학생이 올린 이미지를 골라 첨삭(PDF는 `pdfToImages` 후 쪽 선택), (c) `Uploader`로 자기 사진을 올려 첨삭, 중에서 선택할 수 있다.

- [ ] **Step 1: 실패하는 테스트.** `annotateModel`: 빈 모델은 `isEmpty` true, `addStroke` 후 false, `undo` 후 다시 true, 텍스트 추가/되돌리기 동일. `pdfToImages`: 3쪽 PDF 픽스처가 Blob 3개(pdfjs는 테스트에서 모킹 가능). `ReplyBox`: 텍스트도 첨삭도 없으면 "보내기" 비활성; 텍스트만 입력하면 `sendReply`가 `annotated: []`로 호출; 첨삭 이미지만 있어도 보내기 가능(텍스트 비어 있어도); 강사가 `Uploader`로 올린 사진도 첨삭 대상으로 선택 가능.
- [ ] **Step 2: 실행해 실패 확인.** Run: `npx vitest run src/annotate src/threads/ReplyBox.test.tsx` Expected: FAIL
- [ ] **Step 3: 구현.** `AnnotationEditor`는 react-konva, 터치/마우스 입력, 완료 시 stage를 JPEG Blob으로 내보낸다. 원본 이미지는 덮어쓰지 않고 첨삭본을 별도 파일로 저장.
- [ ] **Step 4: 통과 확인.** Same command. Expected: PASS
- [ ] **Step 5: 커밋.**

```bash
git add -A && git commit -m "feat: teacher text replies and image annotation"
```

### Task 7: 수업 자료 올리기/다운로드

**Files:**
- Create: `src/materials/materialsApi.ts`, `src/materials/TeacherMaterials.tsx`, `src/materials/StudentMaterials.tsx`
- Test: `src/materials/materialsApi.test.ts`, `src/materials/Materials.test.tsx`

**Interfaces:**
- Consumes: Task 4 `validateFile`, `uploadFile`; Task 5 `signedUrl`; Task 1 `Material`.
- Produces: `uploadMaterial(title: string, file: File): Promise<Material>` (PDF만, `materials/{uuid}.pdf`); `listMaterials(): Promise<Material[]>`; `downloadUrl(m: Material): Promise<string>`.

- [ ] **Step 1: 실패하는 테스트.** PDF가 아닌 파일은 거절, 제목이 비면 거절, 학생 화면은 업로드 폼이 없고 목록과 "다운로드" 버튼만 있음, 강사 화면은 업로드 폼 있음.
- [ ] **Step 2: 실행해 실패 확인.** Run: `npx vitest run src/materials` Expected: FAIL
- [ ] **Step 3: 구현.** 플래너 항목에서 자료를 연결할 수 있도록 Task 3 폼의 자료 선택이 `listMaterials()`를 쓰게 연결.
- [ ] **Step 4: 통과 확인.** Same command. Expected: PASS
- [ ] **Step 5: 커밋.**

```bash
git add -A && git commit -m "feat: class materials upload and download"
```

### Task 8: 화면 틀, PWA, 배포 안내

**Files:**
- Create: `src/layout/StudentShell.tsx`, `src/layout/TeacherShell.tsx`, `src/routes.tsx`
- Modify: `src/App.tsx`, `vite.config.ts` (vite-plugin-pwa), `README.md`
- Create: `public/icons/` (192, 512 아이콘), `docs/DEPLOY.md`
- Test: `src/routes.test.tsx`

**Interfaces:**
- Consumes: 앞 모든 Task의 페이지 컴포넌트.
- Produces: 학생 하단 탭(플래너 / 질문하기 / 내 질문 / 수업 자료 / 내 정보), 강사 탭(받은 글 / 플래너 / 학생 관리 / 수업 자료). 로그인 전에는 `LoginPage`만, 학생이 강사 경로(`/teacher/*`)에 접근하면 `/me`로 이동, 강사가 학생 경로에 가면 `/teacher`로.

- [ ] **Step 1: 실패하는 테스트.** `routes.test.tsx`: 비로그인 `/me` → 로그인 화면; 학생이 `/teacher/inbox` → `/me`; 강사가 `/me` → `/teacher`; 학생 셸에 위 5개 탭이 있고 강사 셸에 4개 탭이 있음.
- [ ] **Step 2: 실행해 실패 확인.** Run: `npx vitest run src/routes.test.tsx` Expected: FAIL
- [ ] **Step 3: 구현.** manifest(이름, 한국어, 아이콘, `display: standalone`), 모바일 하단 탭 / 데스크톱 상단 탭. `docs/DEPLOY.md`에 Supabase 프로젝트 생성, migration/함수 배포(`supabase db push`, `supabase functions deploy`), 환경변수(`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), 강사 계정 만들기, Vercel 또는 Netlify 무료 배포, 폰 홈 화면에 추가하는 방법을 한국어로 단계별 정리.
- [ ] **Step 4: 전체 확인.** Run: `npm test && npm run build` Expected: 전체 PASS, 빌드 성공.
- [ ] **Step 5: 커밋.**

```bash
git add -A && git commit -m "feat: app shells, routing guards, PWA, deploy guide"
```
