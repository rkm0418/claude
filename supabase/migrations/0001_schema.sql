-- 국어 숙제 관리 앱: 스키마 + 행 단위 보안(RLS) + 저장소 정책

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('teacher', 'student')),
  display_name text not null,
  login_id text not null unique
);

create function is_teacher() returns boolean
  language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'teacher') $$;

create table materials (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  file_path text not null,
  created_at timestamptz not null default now()
);

create table planner_items (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  due_date date not null,
  title text not null,
  description text not null default '',
  material_id uuid references materials(id) on delete set null,
  done boolean not null default false
);

create table threads (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('question', 'submission')),
  body text not null default '',
  status text not null default 'new' check (status in ('new', 'answered')),
  created_at timestamptz not null default now(),
  last_reply_at timestamptz,
  student_seen_reply boolean not null default true
);

create table replies (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references threads(id) on delete cascade,
  body text not null default '',
  created_at timestamptz not null default now()
);

create table attachments (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references threads(id) on delete cascade,
  reply_id uuid references replies(id) on delete cascade,
  file_path text not null,
  mime text not null,
  page_index int not null default 0
);

create function owns_thread(tid uuid) returns boolean
  language sql stable security definer set search_path = public as
$$ select exists (select 1 from threads where id = tid and student_id = auth.uid()) $$;

grant select, insert, update, delete on all tables in schema public to authenticated;

alter table profiles enable row level security;
alter table materials enable row level security;
alter table planner_items enable row level security;
alter table threads enable row level security;
alter table replies enable row level security;
alter table attachments enable row level security;

-- profiles
create policy profiles_read on profiles for select to authenticated
  using (id = auth.uid() or is_teacher());
create policy profiles_teacher_write on profiles for all to authenticated
  using (is_teacher()) with check (is_teacher());

-- materials: 로그인한 모두 읽기, 강사만 쓰기
create policy materials_read on materials for select to authenticated using (true);
create policy materials_teacher_write on materials for all to authenticated
  using (is_teacher()) with check (is_teacher());

-- planner_items: 학생은 본인 행을 읽고 done만 바꿈
create policy planner_read on planner_items for select to authenticated
  using (student_id = auth.uid() or is_teacher());
create policy planner_student_update on planner_items for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy planner_teacher_write on planner_items for all to authenticated
  using (is_teacher()) with check (is_teacher());

create function restrict_student_update() returns trigger
  language plpgsql security invoker as
$$
begin
  if is_teacher() then return new; end if;
  if tg_table_name = 'planner_items' then
    if (new.id, new.student_id, new.due_date, new.title, new.description, new.material_id)
       is distinct from (old.id, old.student_id, old.due_date, old.title, old.description, old.material_id) then
      raise exception '학생은 완료 표시만 바꿀 수 있어요';
    end if;
  elsif tg_table_name = 'threads' then
    if (new.id, new.student_id, new.kind, new.body, new.status, new.created_at, new.last_reply_at)
       is distinct from (old.id, old.student_id, old.kind, old.body, old.status, old.created_at, old.last_reply_at) then
      raise exception '학생은 답변 확인 표시만 바꿀 수 있어요';
    end if;
  end if;
  return new;
end
$$;
create trigger planner_restrict before update on planner_items
  for each row execute function restrict_student_update();
create trigger threads_restrict before update on threads
  for each row execute function restrict_student_update();

-- threads
create policy threads_read on threads for select to authenticated
  using (student_id = auth.uid() or is_teacher());
create policy threads_student_insert on threads for insert to authenticated
  with check (student_id = auth.uid() and status = 'new');
create policy threads_student_update on threads for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy threads_teacher_write on threads for all to authenticated
  using (is_teacher()) with check (is_teacher());

-- replies: 학생은 본인 글의 답변만 읽기, 강사만 쓰기
create policy replies_read on replies for select to authenticated
  using (owns_thread(thread_id) or is_teacher());
create policy replies_teacher_write on replies for all to authenticated
  using (is_teacher()) with check (is_teacher());

-- attachments: 학생은 본인 글에 (답변이 아닌) 첨부만 추가
create policy attachments_read on attachments for select to authenticated
  using (owns_thread(thread_id) or is_teacher());
create policy attachments_student_insert on attachments for insert to authenticated
  with check (reply_id is null and owns_thread(thread_id));
create policy attachments_teacher_write on attachments for all to authenticated
  using (is_teacher()) with check (is_teacher());

-- 저장소: 비공개 버킷 files
insert into storage.buckets (id, name, public) values ('files', 'files', false)
  on conflict (id) do nothing;

create policy files_read on storage.objects for select to authenticated
  using (bucket_id = 'files' and (
    is_teacher()
    or (storage.foldername(name))[1] = auth.uid()::text
    or (storage.foldername(name))[1] = 'materials'));
create policy files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (
    is_teacher() or (storage.foldername(name))[1] = auth.uid()::text));
create policy files_teacher_modify on storage.objects for update to authenticated
  using (bucket_id = 'files' and is_teacher()) with check (bucket_id = 'files' and is_teacher());
create policy files_teacher_delete on storage.objects for delete to authenticated
  using (bucket_id = 'files' and is_teacher());
