\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
\set T '''cccccccc-0000-0000-0000-000000000003'''

-- seed as superuser
insert into auth.users values (:A), (:B), (:T);
insert into profiles (id, role, display_name, login_id) values
  (:A, 'student', '학생A', 'stu_a'), (:B, 'student', '학생B', 'stu_b'), (:T, 'teacher', '선생님', 'teacher');
insert into planner_items (id, student_id, due_date, title) values
  ('11111111-0000-0000-0000-00000000000a', :A, '2026-12-01', 'A 숙제'),
  ('11111111-0000-0000-0000-00000000000b', :B, '2026-12-01', 'B 숙제');
insert into threads (id, student_id, kind, body) values
  ('22222222-0000-0000-0000-00000000000a', :A, 'question', 'A 질문'),
  ('22222222-0000-0000-0000-00000000000b', :B, 'question', 'B 질문');
insert into attachments (thread_id, file_path, mime) values
  ('22222222-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001/x.jpg', 'image/jpeg'),
  ('22222222-0000-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-000000000002/y.jpg', 'image/jpeg');
insert into replies (thread_id, body) values
  ('22222222-0000-0000-0000-00000000000a', 'A에게 답'),
  ('22222222-0000-0000-0000-00000000000b', 'B에게 답');
insert into storage.buckets (id, name) values ('files', 'files') on conflict do nothing;
insert into storage.objects (bucket_id, name) values
  ('files', 'aaaaaaaa-0000-0000-0000-000000000001/x.jpg'),
  ('files', 'bbbbbbbb-0000-0000-0000-000000000002/y.jpg'),
  ('files', 'materials/m.pdf');
insert into materials (title, file_path) values ('자료', 'materials/m.pdf');

create function pg_temp.as_user(uid text) returns void language plpgsql as
$$ begin
  perform set_config('request.jwt.claim.sub', uid, false);
  execute 'set role authenticated';
end $$;

create function pg_temp.expect(label text, got bigint, want bigint) returns void language plpgsql as
$$ begin
  if got is distinct from want then raise exception 'FAIL % : got %, want %', label, got, want; end if;
  raise notice 'ok %', label;
end $$;

-- ---- student A ----
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.expect('A planner own',   (select count(*) from planner_items), 1);
select pg_temp.expect('A threads own',   (select count(*) from threads), 1);
select pg_temp.expect('A replies own',   (select count(*) from replies), 1);
select pg_temp.expect('A attachments own', (select count(*) from attachments), 1);
select pg_temp.expect('A profiles own',  (select count(*) from profiles), 1);
select pg_temp.expect('A cannot see B planner', (select count(*) from planner_items where student_id = 'bbbbbbbb-0000-0000-0000-000000000002'), 0);
select pg_temp.expect('A storage own only', (select count(*) from storage.objects where bucket_id='files' and name like 'aaaaaaaa%'), 1);
select pg_temp.expect('A storage cannot read B', (select count(*) from storage.objects where name like 'bbbbbbbb%'), 0);
select pg_temp.expect('A can read materials', (select count(*) from storage.objects where name like 'materials/%'), 1);
select pg_temp.expect('A can list materials', (select count(*) from materials), 1);

-- A may toggle done on own item; not on B's
update planner_items set done = true where id = '11111111-0000-0000-0000-00000000000a';
select pg_temp.expect('A done own', (select count(*) from planner_items where done), 1);
reset role; select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
update planner_items set done = true where id = '11111111-0000-0000-0000-00000000000b';
reset role;
select pg_temp.expect('A could not change B item', (select count(*) from planner_items where student_id='bbbbbbbb-0000-0000-0000-000000000002' and done), 0);

-- A may not edit title of own planner item, nor insert planner items, nor insert thread for B, nor reply
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
do $$ begin
  begin update planner_items set title = '변조' where student_id = auth.uid();
        if exists (select 1 from planner_items where title = '변조') then raise exception 'FAIL A edited title'; end if;
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; end;
  begin insert into planner_items (student_id, due_date, title) values (auth.uid(), '2026-12-02', 'x');
        raise exception 'FAIL A inserted planner item';
  exception when insufficient_privilege then null; end;
  begin insert into threads (student_id, kind, body) values ('bbbbbbbb-0000-0000-0000-000000000002', 'question', 'hack');
        raise exception 'FAIL A inserted thread for B';
  exception when insufficient_privilege then null; end;
  begin insert into replies (thread_id, body) values ('22222222-0000-0000-0000-00000000000a', 'self reply');
        raise exception 'FAIL A inserted reply';
  exception when insufficient_privilege then null; end;
  begin insert into storage.objects (bucket_id, name) values ('files', 'bbbbbbbb-0000-0000-0000-000000000002/z.jpg');
        raise exception 'FAIL A wrote into B folder';
  exception when insufficient_privilege then null; end;
  begin insert into materials (title, file_path) values ('x', 'materials/x.pdf');
        raise exception 'FAIL A added material';
  exception when insufficient_privilege then null; end;
end $$;
-- A may create own thread and own-folder file
insert into threads (student_id, kind, body) values (auth.uid(), 'submission', '내 제출');
insert into storage.objects (bucket_id, name) values ('files', 'aaaaaaaa-0000-0000-0000-000000000001/new.jpg');
reset role;

-- ---- teacher ----
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000003');
select pg_temp.expect('T sees all planner', (select count(*) from planner_items), 2);
select pg_temp.expect('T sees all threads', (select count(*) from threads), 3);
select pg_temp.expect('T sees all files', (select count(*) from storage.objects where bucket_id='files'), 4);
insert into replies (thread_id, body) values ('22222222-0000-0000-0000-00000000000a', '선생님 답');
insert into planner_items (student_id, due_date, title) values ('aaaaaaaa-0000-0000-0000-000000000001', '2026-12-03', '새 숙제');
insert into materials (title, file_path) values ('새 자료', 'materials/n.pdf');
reset role;
select pg_temp.expect('T inserted', (select count(*) from replies), 3);
