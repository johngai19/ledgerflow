-- LedgerFlow — Supabase migration 002
-- Private Storage bucket for expense receipts, with RLS-style policies.
-- The bucket is private: only signed-in users can read receipts, and only
-- treasurers/admins can upload. The app stores the storage path on the
-- expense row (expenses.receipt_url).

insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

-- Read: any signed-in user may download a receipt (finance transparency).
create policy "receipts readable by signed-in users"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'receipts');

-- Upload: treasurers and admins only.
create policy "receipts uploadable by treasurer and admin"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'receipts'
    and public.current_role() in ('treasurer', 'admin')
  );

-- Delete: admins only.
create policy "receipts deletable by admin"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'receipts'
    and public.current_role() = 'admin'
  );
