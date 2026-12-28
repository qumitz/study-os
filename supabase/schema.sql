begin;
-- =========================================================================
-- Study OS — Схема базы данных Supabase для Лидского колледжа
-- =========================================================================

-- 1. Создание таблицы профилей пользователей
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  name text not null,
  role text not null check (role in ('student', 'teacher', 'admin')),
  group_name text not null default '37В',
  course integer not null default 3,
  avatar_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Создание таблицы прогресса прохождения предметов студентами
create table if not exists public.student_progress (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  subject_id text not null,
  topic_statuses jsonb default '{}'::jsonb not null,
  grades jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (user_id, subject_id)
);

create table if not exists public.practical_submissions (
  id text primary key,
  student_id text,
  student_name text not null,
  group_name text not null default '37В',
  subject_id text not null,
  subject_title text not null,
  work_number integer not null,
  work_title text not null,
  content_html text not null default '',
  submitted_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  status text not null default 'submitted' check (status in ('draft', 'submitted', 'graded', 'needs_revision')),
  grade integer check (grade >= 1 and grade <= 10),
  graded_at timestamp with time zone,
  graded_by text,
  teacher_feedback text
);

create table if not exists public.site_state (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Existing role labels predate server-side authorization. Privileges require independent review.
alter table public.profiles add column if not exists staff_verified boolean not null default false;
create index if not exists idx_profiles_group_role on public.profiles(group_name, role);
create schema if not exists study_private;
revoke all on schema study_private from public, anon, authenticated;
grant usage on schema study_private to authenticated;
create or replace function study_private.my_role() returns text language sql stable
security definer set search_path = '' as $$
  select case when staff_verified then role else 'student' end
  from public.profiles where id = auth.uid()
$$;
revoke all on function study_private.my_role() from public, anon;
grant execute on function study_private.my_role() to authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id,email,name,role,group_name)
  values(new.id,coalesce(new.email,''),coalesce(new.raw_user_meta_data->>'name',
    new.raw_user_meta_data->>'full_name',split_part(new.email,'@',1),''),'student','')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Replace only Study OS policies. Abort rather than silently removing a custom policy.
do $$
declare r record; t text;
begin
  foreach t in array array['profiles','student_progress','practical_submissions','site_state'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    for r in select policyname from pg_policies where schemaname='public' and tablename=t loop
      if r.policyname not in ('profiles_select_public','profiles_insert_open','profiles_update_open',
        'Профили видны авторизованным пользователям','Пользователь может вставлять свой профиль',
        'Пользователь или админ может редактировать профиль','Удаление профилей разрешено админам и владельцу',
        'progress_select_public','progress_all_open','Прогресс виден владельцу или преподавателям',
        'Студент может обновлять свой прогресс','Преподаватели могут управлять прогрессом',
        'practical_submissions_select','practical_submissions_upsert','Студенты видят свои работы, преподаватели - группы',
        'Студенты могут отправлять свои работы','site_state_select_public','site_state_all_open',
        'study_read','study_edit','study_staff','study_self','study_admin') then
        raise exception 'Review custom policy %.%', t,r.policyname;
      end if;
      execute format('drop policy %I on public.%I',r.policyname,t);
    end loop;
    if exists(select from pg_publication where pubname='supabase_realtime' and not puballtables)
      and not exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I',t);
    end if;
  end loop;
end $$;

grant select,update(name,avatar_url,updated_at) on public.profiles to authenticated;
create policy study_read on public.profiles for select to authenticated
using (id=auth.uid() or study_private.my_role() in ('teacher','admin'));
create policy study_edit on public.profiles for update to authenticated
using (id=auth.uid() or study_private.my_role()='admin')
with check (id=auth.uid() or study_private.my_role()='admin');

grant select,insert,update,delete on public.student_progress,public.practical_submissions,public.site_state to authenticated;
create policy study_admin on public.site_state for all to authenticated
using (study_private.my_role()='admin') with check (study_private.my_role()='admin');
create policy study_staff on public.student_progress for all to authenticated
using (study_private.my_role() in ('teacher','admin')) with check (study_private.my_role() in ('teacher','admin'));
create policy study_self on public.student_progress for all to authenticated
using (user_id=auth.uid()) with check (user_id=auth.uid());
-- Students cannot erase staff marks with a delete followed by insert.
revoke delete on public.student_progress from authenticated;
create policy study_staff on public.practical_submissions for all to authenticated
using (study_private.my_role() in ('teacher','admin') and work_number>0)
with check (study_private.my_role() in ('teacher','admin') and work_number>0);
create policy study_read on public.practical_submissions for select to authenticated
using (student_id=auth.uid()::text and work_number>0);
create policy study_self on public.practical_submissions for insert to authenticated
with check (student_id=auth.uid()::text and work_number>0 and status in ('draft','submitted')
  and grade is null and graded_by is null and graded_at is null and teacher_feedback is null
  and group_name=(select group_name from public.profiles where id=auth.uid()));
create policy study_edit on public.practical_submissions for update to authenticated
using (student_id=auth.uid()::text and work_number>0 and status<>'graded')
with check (student_id=auth.uid()::text and work_number>0 and status in ('draft','submitted')
  and grade is null and graded_by is null and graded_at is null and teacher_feedback is null
  and group_name=(select group_name from public.profiles where id=auth.uid()));

create or replace function study_private.preserve_journal() returns trigger
language plpgsql set search_path = '' as $$
declare k text;
begin
  if current_user='authenticated' and coalesce(study_private.my_role(),'student')='student' then
    if jsonb_typeof(new.grades)<>'object' then raise exception 'Invalid grades'; end if;
    foreach k in array array['_dateGrades','_subjectGrades','_teacherNotes','_practicals'] loop
      new.grades := new.grades - k;
      if tg_op='UPDATE' and old.grades ? k then
        new.grades := jsonb_set(new.grades,array[k],old.grades->k);
      end if;
    end loop;
  end if;
  return new;
end $$;
drop trigger if exists preserve_journal on public.student_progress;
create trigger preserve_journal before insert or update on public.student_progress
for each row execute function study_private.preserve_journal();

create or replace function public.update_user_role_by_admin(target_user_id uuid,new_role text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if study_private.my_role() is distinct from 'admin' or target_user_id=auth.uid()
    or new_role not in ('admin','student','teacher') then raise insufficient_privilege; end if;
  update public.profiles set role=new_role,staff_verified=new_role<>'student',updated_at=now() where id=target_user_id;
  return jsonb_build_object('success',found);
end $$;
create or replace function public.delete_user_by_admin(target_user_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if study_private.my_role() is distinct from 'admin' or target_user_id=auth.uid() then raise insufficient_privilege; end if;
  delete from auth.users where id=target_user_id;
  return jsonb_build_object('success',found);
end $$;

-- The shared document also contains private administration fields. Never send them to students.
create or replace function public.study_state() returns jsonb language plpgsql stable
security definer set search_path = '' as $$
declare doc jsonb; grp text; kind text := study_private.my_role();
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  select data into doc from public.site_state where id='global';
  doc := coalesce(doc,'{}');
  if kind='admin' then return doc; end if;
  select group_name into grp from public.profiles where id=auth.uid();
  return (select coalesce(jsonb_object_agg(key,value),'{}') from jsonb_each(doc)
    where key in ('institutions','deletedInstitutionIds','deletedGroupIdentifiers','customSubjects',
    'subjectOverrides','customSubjectTopics','scheduleItems','progressResetEpoch','updatedAt'))
    || jsonb_build_object('groups',(select coalesce(jsonb_agg((g-'accessPassword') ||
       jsonb_build_object('requiresPassword',coalesce(g->>'accessPassword','')<>'')),'[]')
       from jsonb_array_elements(doc->'groups') g),
       'groupCheckpoints',(select coalesce(jsonb_object_agg(key,value),'{}') from jsonb_each(doc->'groupCheckpoints')
       where kind='teacher' or value->>'groupName'=grp));
end $$;

create or replace function public.study_join(group_label text,passphrase text)
returns void language plpgsql security definer set search_path = '' as $$
declare g jsonb;
begin
  if study_private.my_role() is distinct from 'student' then raise insufficient_privilege; end if;
  select item into g from public.site_state s,jsonb_array_elements(s.data->'groups') item
    where s.id='global' and item->>'name'=group_label limit 1;
  if (g is null and group_label is distinct from '37В') or
    coalesce(g->>'accessPassword','') is distinct from coalesce(passphrase,'') then
    raise insufficient_privilege; end if;
  update public.profiles set group_name=group_label,course=coalesce((g->>'course')::int,3),updated_at=now()
    where id=auth.uid();
end $$;

-- Merge administrative changes without overwriting a concurrent class checkpoint.
create or replace function public.study_patch(patch jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if study_private.my_role() is distinct from 'admin' then raise insufficient_privilege; end if;
  if jsonb_typeof(patch) is distinct from 'object' then raise exception 'Invalid patch'; end if;
  insert into public.site_state(id,data) values('global','{}') on conflict do nothing;
  update public.site_state set data=data || (patch-'groupCheckpoints') || jsonb_build_object('updatedAt',now()),
    updated_at=now() where id='global';
end $$;
revoke execute on function public.study_patch(jsonb) from public,anon;
grant execute on function public.study_patch(jsonb) to authenticated;

create or replace function public.study_checkpoints(changes jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare cp jsonb; finished jsonb; marks jsonb; affected int := 0; n int;
begin
  if coalesce(study_private.my_role(),'') not in ('teacher','admin') then raise insufficient_privilege; end if;
  if jsonb_typeof(changes) is distinct from 'object' then raise exception 'Invalid checkpoints'; end if;
  insert into public.site_state(id,data) values('global','{}') on conflict do nothing;
  update public.site_state set data=jsonb_set(data,'{groupCheckpoints}',
    coalesce(data->'groupCheckpoints','{}') || changes) || jsonb_build_object('updatedAt',now()),
    updated_at=now() where id='global';
  for cp in select value from jsonb_each(changes) loop
    if cp->>'subjectId' is null or cp->>'targetTopicId' is null or cp->>'groupName' is null
       or jsonb_typeof(cp->'completedTopicIds') is distinct from 'array' then raise exception 'Invalid topic'; end if;
    select coalesce(jsonb_object_agg(t,'completed'::text),'{}') into finished
      from jsonb_array_elements_text(cp->'completedTopicIds') t;
    marks := '{}';
    if cp ? 'defaultScore' then
      if (cp->>'defaultScore')::integer not between 1 and 10 then raise exception 'Invalid mark'; end if;
      select coalesce(jsonb_object_agg(t,jsonb_build_object('score',(cp->>'defaultScore')::int,
        'completedAt',to_char(current_date,'DD.MM.YYYY'))),'{}') into marks
        from jsonb_array_elements_text(cp->'completedTopicIds') t where left(t,1)<>'_';
    end if;
    insert into public.student_progress as sp(user_id,subject_id,topic_statuses,grades)
      select id,cp->>'subjectId',finished || jsonb_build_object(cp->>'targetTopicId','in_progress'),marks
      from public.profiles where role='student' and group_name=cp->>'groupName'
      on conflict(user_id,subject_id) do update set
        topic_statuses=sp.topic_statuses || case when sp.topic_statuses->>(cp->>'targetTopicId')='completed'
          then finished else excluded.topic_statuses end,
        grades=excluded.grades || sp.grades,updated_at=now();
    get diagnostics n = row_count;
    affected := affected+n;
  end loop;
  return affected;
end $$;
revoke execute on function public.study_state(),public.study_join(text,text),public.study_checkpoints(jsonb),
 public.update_user_role_by_admin(uuid,text),public.delete_user_by_admin(uuid) from public,anon;
grant execute on function public.study_state(),public.study_join(text,text),public.study_checkpoints(jsonb),
 public.update_user_role_by_admin(uuid,text),public.delete_user_by_admin(uuid) to authenticated;
create or replace function public.study_move(target_user_id uuid,new_group text,new_course int)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if study_private.my_role() is distinct from 'admin' then raise insufficient_privilege; end if;
  update public.profiles set group_name=new_group,course=new_course,updated_at=now() where id=target_user_id;
  return jsonb_build_object('success',found);
end $$;
create or replace function public.study_reset(epoch bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if study_private.my_role() is distinct from 'admin' then raise insufficient_privilege; end if;
  delete from public.student_progress;
  delete from public.practical_submissions where work_number>0;
  insert into public.site_state(id,data) values('global','{}') on conflict do nothing;
  update public.site_state set data=data || jsonb_build_object('groupCheckpoints','{}'::jsonb,
    'manualStudents','{}'::jsonb,'progressResetEpoch',epoch,'syncV2ResetDone',true),updated_at=now() where id='global';
end $$;
revoke execute on function public.study_move(uuid,text,int),public.study_reset(bigint) from public,anon;
grant execute on function public.study_move(uuid,text,int),public.study_reset(bigint) to authenticated;
commit;
