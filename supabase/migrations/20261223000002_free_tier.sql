-- Free accounts: resource directory and a library the owner publishes to.

-- Directory: needs a (free) account, except crisis listings, which stay open to everyone.
drop policy "Public resources are viewable by everyone" on public.resources;
-- There is no submission screen, and open sign-up would let anyone post unreviewed listings.
drop policy "Authenticated users can submit resources" on public.resources;
create policy "Crisis listings are open; the rest need an account" on public.resources
  for select using (category = 'crisis' or auth.uid() is not null);
create policy "Admins manage resources" on public.resources for all using (public.is_admin()) with check (public.is_admin());

create table public.content (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'General',
  summary text,
  body text, -- shown as plain text
  url text check (url ~* '^https?://'),
  audience text not null default 'members' check (audience in ('public','members')),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  -- YouTube's terms forbid requiring a sign-in to watch, so videos must be public.
  constraint youtube_is_public check (audience = 'public' or url is null or url !~* '^https?://([a-z0-9-]+\.)*(youtube\.com|youtu\.be|youtube-nocookie\.com)([/?#:]|$)')
);

alter table public.content enable row level security;
create policy "Published library items" on public.content
  for select using (published and (audience = 'public' or auth.uid() is not null));
create policy "Admins manage content" on public.content for all using (public.is_admin()) with check (public.is_admin());
