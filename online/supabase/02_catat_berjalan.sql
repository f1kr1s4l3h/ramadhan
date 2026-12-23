-- Catatan haid yang masih berlangsung: kolom selesai kosong sampai pengguna mencatat waktu suci.
alter table public.siklus
  alter column selesai drop not null,
  alter column total drop not null,
  alter column qadha drop not null,
  alter column status drop not null,
  add constraint siklus_berjalan_atau_selesai
    check (num_nulls(selesai, total, qadha, status) in (0, 4));

-- Paling banyak satu haid berlangsung untuk setiap orang.
create unique index siklus_satu_berjalan on public.siklus (user_id) where selesai is null;

grant update (label, mulai, selesai, total, qadha, status) on public.siklus to authenticated;
create policy "ubah milik sendiri" on public.siklus
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
