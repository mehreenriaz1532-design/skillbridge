-- Run ONCE in Supabase > SQL Editor (after schema.sql ... schema6.sql).
-- PDF materials for courses. Files live in a PRIVATE bucket: students only get a temporary link
-- (valid 1 hour) and only when they are enrolled in that course.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('course-files', 'course-files', false, 3145728, array['application/pdf'])
on conflict (id) do nothing;

create table resources (
  id bigint generated always as identity primary key,
  course_id bigint not null references courses(id) on delete cascade,
  lesson_id bigint references lessons(id) on delete set null,
  title text not null,
  file_path text default '',
  link_url text default '',
  position int default 0,
  created_at timestamptz default now()
);
alter table resources enable row level security;
