-- Family <-> owner messaging, and a schedule of live sessions with a join link (any meeting service).

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.profiles(id) on delete cascade,
  from_admin boolean not null default false,
  body text not null check (length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index on public.messages (family_id, created_at);

alter table public.messages enable row level security;
create policy "Own thread, or admin" on public.messages for select using (family_id = auth.uid() or public.is_admin());
create policy "Write to own thread, or admin replies" on public.messages for insert
  with check ((family_id = auth.uid() and not from_admin) or public.is_admin());
-- No update or delete policy: the written record can't be altered. Callers can't choose id or time.
revoke insert, update, delete on public.messages from authenticated, anon;
grant insert (family_id, from_admin, body) on public.messages to authenticated;

-- Sign-up is open, so cap how fast one account can write.
create function public.limit_messages() returns trigger language plpgsql set search_path = public as $$
begin
  if not public.is_admin() and
     (select count(*) from public.messages where family_id = new.family_id and not from_admin and created_at > now() - interval '1 hour') >= 30
  then
    raise exception 'message_limit';
  end if;
  return new;
end $$;
create trigger limit_messages before insert on public.messages for each row execute function public.limit_messages();

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  starts_at timestamptz not null,
  description text,
  join_url text check (join_url ~* '^https://'),
  audience text not null default 'members' check (audience in ('public','members')),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  -- Same YouTube rule as the library: no sign-in wall in front of a video.
  constraint session_youtube_is_public check (audience = 'public' or join_url is null or join_url !~* '^https://([a-z0-9-]+\.)*(youtube\.com|youtu\.be|youtube-nocookie\.com)([/?#:]|$)')
);
alter table public.sessions enable row level security;
create policy "Published sessions" on public.sessions
  for select using (published and (audience = 'public' or auth.uid() is not null));
create policy "Admins manage sessions" on public.sessions for all using (public.is_admin()) with check (public.is_admin());
