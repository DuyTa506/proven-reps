-- Chạy một lần trong SQL Editor của Supabase.
-- Mỗi tài khoản có đúng một dòng: bản sao lưu của app. rev tăng dần để hai máy không đè nhau.
create table if not exists public.saves (
	user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
	data jsonb not null check (pg_column_size(data) < 2000000),
	rev integer not null default 1 check (rev > 0),
	updated_at timestamptz not null default now()
);
alter table public.saves enable row level security;
revoke all on public.saves from anon, authenticated;
grant select, insert, update, delete on public.saves to authenticated;

drop policy if exists "chỉ chủ tài khoản" on public.saves;
create policy "chỉ chủ tài khoản" on public.saves for all to authenticated
	using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Người dùng tự xoá tài khoản; bản sao lưu bị xoá theo
create or replace function public.delete_me() returns void
language sql security definer set search_path = '' as $$ delete from auth.users where id = (select auth.uid()); $$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
