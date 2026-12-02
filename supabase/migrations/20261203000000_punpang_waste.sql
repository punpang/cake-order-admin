-- บันทึกของเสียวัตถุดิบ (ครัว): ตารางรายการ append-only ให้ยอดของเสียเห็นได้ทุกเครื่อง
-- สิทธิ์อ่าน/เขียน: ผู้มีสิทธิ์ viewMaterials (ครัว) หรือ manage เท่านั้น · ไม่มี update/delete ผ่าน API
-- รันซ้ำได้ปลอดภัย (if not exists / drop ... if exists)

create table if not exists public.punpang_waste (
  id text primary key,
  waste_date date not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists punpang_waste_date_idx on public.punpang_waste (waste_date);

alter table public.punpang_waste enable row level security;

drop policy if exists waste_read on public.punpang_waste;
create policy waste_read on public.punpang_waste
  for select to authenticated
  using (public.punpang_has_perm('viewMaterials') or public.punpang_has_perm('manage'));

drop policy if exists waste_insert on public.punpang_waste;
create policy waste_insert on public.punpang_waste
  for insert to authenticated
  with check (public.punpang_has_perm('viewMaterials') or public.punpang_has_perm('manage'));

-- ไม่สร้าง policy สำหรับ update/delete: แถวที่บันทึกแล้วแก้หรือลบจากแอปไม่ได้ (ยอดย้อนตรวจได้)
revoke update, delete on public.punpang_waste from anon, authenticated;
