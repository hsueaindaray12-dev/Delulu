-- 1. Extensions
create extension if not exists "uuid-ossp";

-- 2. Profiles Table (User Roles, Approval, Quotas, Status)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text unique not null,
  role text not null default 'customer' check (role in ('admin', 'customer')),
  status text not null default 'pending' check (status in ('pending', 'active', 'banned', 'closed')),
  quota_limit int not null default 5,
  quota_used int not null default 0,
  quota_request_pending boolean not null default false,
  gemini_api_key text,
  created_at timestamptz default now()
);

-- Auto-create profile & assign Xixi510191@gmail.com as Admin
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, role, status, quota_limit)
  values (
    new.id,
    new.email,
    case when lower(new.email) = 'xixi510191@gmail.com' then 'admin' else 'customer' end,
    case when lower(new.email) = 'xixi510191@gmail.com' then 'active' else 'pending' end,
    case when lower(new.email) = 'xixi510191@gmail.com' then 999999 else 5 end
  );
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 3. Libraries Table (Max 20 per user)
create table if not exists public.libraries (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text not null,
  created_at timestamptz default now()
);

create or replace function check_library_limit()
returns trigger as $$
begin
  if (select count(*) from public.libraries where user_id = new.user_id) >= 20 then
    raise exception 'စာကြည့်တိုက် အများဆုံး ၂၀ ခုသာ ပြုလုပ်နိုင်ပါသည်။';
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists enforce_library_limit on public.libraries;
create trigger enforce_library_limit
  before insert on public.libraries
  for each row execute procedure check_library_limit();

-- 4. Novels Table
create table if not exists public.novels (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  library_id uuid references public.libraries(id) on delete set null,
  title text not null,
  description text,
  visibility text not null default 'private' check (visibility in ('public', 'private')),
  context_memory text default '',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 5. Term Locks (Character Names & Custom Phrases)
create table if not exists public.term_locks (
  id uuid default uuid_generate_v4() primary key,
  novel_id uuid references public.novels(id) on delete cascade not null,
  source_term text not null,
  locked_translation text not null,
  category text default 'character' check (category in ('character', 'term'))
);

-- 6. Translation Memory
create table if not exists public.translation_memory (
  id uuid default uuid_generate_v4() primary key,
  novel_id uuid references public.novels(id) on delete cascade not null,
  source_segment text not null,
  translated_segment text not null,
  created_at timestamptz default now()
);

-- 7. Chapters Table (Max 500 per Novel)
create table if not exists public.chapters (
  id uuid default uuid_generate_v4() primary key,
  novel_id uuid references public.novels(id) on delete cascade not null,
  chapter_number int not null,
  title text not null,
  source_text text default '',
  translated_text text default '',
  proofread_notes jsonb default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(novel_id, chapter_number)
);

create or replace function check_chapter_limit()
returns trigger as $$
begin
  if (select count(*) from public.chapters where novel_id = new.novel_id) >= 500 then
    raise exception 'Novel တစ်ပုဒ်လျှင် အများဆုံး Chapter 500 သာ သိမ်းဆည်းနိုင်ပါသည်။';
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists enforce_chapter_limit on public.chapters;
create trigger enforce_chapter_limit
  before insert on public.chapters
  for each row execute procedure check_chapter_limit();

-- 8. Chapter Version History
create table if not exists public.chapter_versions (
  id uuid default uuid_generate_v4() primary key,
  chapter_id uuid references public.chapters(id) on delete cascade not null,
  version_label text not null,
  translated_text text not null,
  created_at timestamptz default now()
);

-- 9. Saved Public Novels
create table if not exists public.saved_novels (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  novel_id uuid references public.novels(id) on delete cascade not null,
  created_at timestamptz default now(),
  unique(user_id, novel_id)
);

-- 10. Row Level Security (RLS) Policies
alter table public.profiles enable row level security;
alter table public.libraries enable row level security;
alter table public.novels enable row level security;
alter table public.term_locks enable row level security;
alter table public.translation_memory enable row level security;
alter table public.chapters enable row level security;
alter table public.chapter_versions enable row level security;
alter table public.saved_novels enable row level security;

create or replace function is_admin()
returns boolean as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$ language sql security definer;

create policy "Users view own profile or admin views all" on public.profiles
  for select using (auth.uid() = id or is_admin());
create policy "Users update own profile or admin updates all" on public.profiles
  for update using (auth.uid() = id or is_admin());

create policy "Manage own libraries" on public.libraries
  for all using (auth.uid() = user_id or is_admin());

create policy "Read public novels, own novels, or admin" on public.novels
  for select using (visibility = 'public' or auth.uid() = user_id or is_admin());
create policy "Insert own novels" on public.novels
  for insert with check (auth.uid() = user_id);
create policy "Update ONLY own novels" on public.novels
  for update using (auth.uid() = user_id);
create policy "Delete own novels or admin" on public.novels
  for delete using (auth.uid() = user_id or is_admin());

create policy "Read chapters of accessible novels" on public.chapters
  for select using (
    exists (
      select 1 from public.novels n
      where n.id = chapters.novel_id
      and (n.visibility = 'public' or n.user_id = auth.uid() or is_admin())
    )
  );
create policy "Write chapters ONLY by owner" on public.chapters
  for all using (
    exists (
      select 1 from public.novels n
      where n.id = chapters.novel_id and n.user_id = auth.uid()
    )
  );

create policy "Owner access term_locks" on public.term_locks
  for all using (exists (select 1 from public.novels n where n.id = novel_id and n.user_id = auth.uid()));
create policy "Owner access translation_memory" on public.translation_memory
  for all using (exists (select 1 from public.novels n where n.id = novel_id and n.user_id = auth.uid()));
create policy "Owner access chapter_versions" on public.chapter_versions
  for all using (exists (select 1 from public.chapters c join public.novels n on n.id = c.novel_id where c.id = chapter_id and n.user_id = auth.uid()));
create policy "Owner access saved_novels" on public.saved_novels
  for all using (auth.uid() = user_id);
