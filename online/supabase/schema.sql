-- Jalankan sekali di Supabase: SQL Editor > New query > Run.
create table public.siklus (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 60),
  mulai timestamp not null,
  selesai timestamp not null check (selesai > mulai),
  total smallint not null check (total between 1 and 60),
  qadha smallint not null check (qadha between 0 and 60),
  status text not null check (status in ('normal', 'lebih', 'kurang')),
  dibuat timestamptz not null default now()
);
create index siklus_user_mulai on public.siklus (user_id, mulai desc);

-- Setiap orang hanya bisa membaca, menambah, dan menghapus catatannya sendiri.
alter table public.siklus enable row level security;
revoke all on public.siklus from anon, authenticated;
grant select, insert, delete on public.siklus to authenticated;

create policy "baca milik sendiri" on public.siklus
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "tambah milik sendiri" on public.siklus
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "hapus milik sendiri" on public.siklus
  for delete to authenticated using ((select auth.uid()) = user_id);
