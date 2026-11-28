create type public.app_role as enum ('admin','user');
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles readable" on public.user_roles for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id=_user_id and role=_role) $$;

-- First account to sign up becomes the teacher (admin)
create or replace function public.handle_new_user_role()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.user_roles where role='admin') then
    insert into public.user_roles(user_id, role) values (new.id, 'admin');
  else
    insert into public.user_roles(user_id, role) values (new.id, 'user');
  end if;
  return new;
end $$;
create trigger on_auth_user_created_role after insert on auth.users
for each row execute function public.handle_new_user_role();

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  session_date date not null,
  start_time time not null,
  end_time time not null,
  student_name text not null,
  platform text not null default 'Private',
  grade text,
  past_topics text,
  next_topics text,
  notes text,
  contact text,
  meeting_link text,
  file_link text,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.sessions to authenticated;
grant all on public.sessions to service_role;
alter table public.sessions enable row level security;
create policy "admin all sessions" on public.sessions for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- Privacy-safe public schedule
create or replace function public.get_public_schedule(_from date, _to date)
returns table (id uuid, session_date date, start_time time, end_time time, past_topics text, next_topics text, meeting_link text)
language sql stable security definer set search_path = public
as $$
  select id, session_date, start_time, end_time, past_topics, next_topics, meeting_link
  from public.sessions where session_date between _from and _to
  order by session_date, start_time
$$;
grant execute on function public.get_public_schedule(date,date) to anon, authenticated;

create table public.emergency_requests (
  id uuid primary key default gen_random_uuid(),
  requested_day text not null,
  requested_date date,
  preferred_hours text not null,
  student_name text not null,
  reason text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);
grant insert on public.emergency_requests to anon, authenticated;
grant select, update, delete on public.emergency_requests to authenticated;
grant all on public.emergency_requests to service_role;
alter table public.emergency_requests enable row level security;
create policy "anyone can request" on public.emergency_requests for insert to anon, authenticated
  with check (status = 'pending' and requested_day in ('Friday','Saturday') and length(student_name) between 1 and 100 and length(reason) between 1 and 1000);
create policy "admin reads requests" on public.emergency_requests for select to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "admin updates requests" on public.emergency_requests for update to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "admin deletes requests" on public.emergency_requests for delete to authenticated using (public.has_role(auth.uid(),'admin'));