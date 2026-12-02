-- พักบิลหน้าร้าน (POS): เพิ่มสถานะ pos_parked ให้ whitelist ของสถานะออร์เดอร์
-- และให้การเปลี่ยนออกจาก pos_parked (เรียกกลับมาขาย) ใช้สิทธิ์ pos เดียวกับการขาย POS
-- ไม่มีการตัดสต็อกหรือให้แต้มตอนพัก จึงไม่ต้องแก้ส่วนอื่นของฐานข้อมูล

-- 1) whitelist สถานะ (คัดลอกจาก 20261115000000 เพิ่ม pos_parked)
create or replace function public.punpang_orders_status_valid()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (tg_op = 'INSERT' or new.status is distinct from old.status)
     and new.status not in ('draft', 'awaiting_payment', 'payment_reported', 'payment_confirmed', 'order_confirmed', 'preparing',
                            'prepared', 'ready_to_ship', 'shipping', 'delivered', 'cancelled', 'pos_pending', 'pos_parked') then
    raise exception 'invalid order status: %', new.status using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function public.punpang_orders_status_valid() from public, anon, authenticated;

-- 2) guard สิทธิ์การเปลี่ยนสถานะ (คัดลอกจาก 20261120130000 เพิ่มกรณี pos_parked ก่อนกรณี cancelled)
create or replace function public.punpang_guard_status()
returns trigger language plpgsql set search_path = '' as $$
declare
  need text;
  oc int; nc int; orp int; nrp int;
begin
  new.updated_at := now();
  -- service_role / ไม่มี JWT (Edge Function ฝั่งเซิร์ฟเวอร์) และฟังก์ชัน punpang_set_status ตรวจสิทธิ์เองแล้ว
  if (select auth.uid()) is null or coalesce(current_setting('punpang.rpc', true), '') = 'on' then
    return new;
  end if;

  if new.status is distinct from old.status then
    need := case
      -- ย้อนจากสถานะจบแล้ว (ส่งมอบ/ยกเลิก) ไปสถานะอื่นทุกทาง ต้องมี revertStatus
      when old.status in ('delivered', 'cancelled') then 'revertStatus'
      -- บิลที่พักไว้ (เรียกกลับมาขาย/ยกเลิก) ใช้สิทธิ์ขาย POS เหมือนตอนสร้างบิล
      when old.status = 'pos_parked' then 'pos'
      when new.status = 'cancelled' then 'cancel'
      when new.status = 'preparing' then 'startPreparing'
      when new.status = 'prepared' then 'markPrepared'
      when new.status in ('ready_to_ship','shipping') then 'deliverShipping'
      when new.status = 'delivered' and new.fulfillment = 'delivery' then 'deliverShipping'
      when new.status = 'delivered' then 'deliverPickup'
      when new.status = 'payment_confirmed' then 'confirmPayment'
      when new.status = 'order_confirmed' then 'confirmUnpaid'
      when new.status = 'payment_reported' then 'reportPayment'
      when new.status = 'awaiting_payment' and old.status = 'draft' then 'sendToPayment'
      else 'revertStatus' end;
    if not public.punpang_has_perm(need) then
      raise exception 'no permission to change status (%)', need using errcode = '42501';
    end if;
  end if;

  select count(*) filter (where e->>'status' = 'confirmed'), count(*) filter (where e->>'status' = 'reported')
    into oc, orp from jsonb_array_elements(coalesce(old.data->'payments', '[]'::jsonb)) e;
  select count(*) filter (where e->>'status' = 'confirmed'), count(*) filter (where e->>'status' = 'reported')
    into nc, nrp from jsonb_array_elements(coalesce(new.data->'payments', '[]'::jsonb)) e;

  if nc > oc and not public.punpang_has_perm('confirmPayment') then
    raise exception 'no permission to confirm payment' using errcode = '42501';
  end if;
  if nc < oc and not (public.punpang_has_perm('cancelConfirmedPayment') or public.punpang_has_perm('refundPartial')
                      or public.punpang_has_perm('cancel') or public.punpang_has_perm('posVoid') or public.punpang_has_perm('revertStatus')) then
    raise exception 'no permission to cancel confirmed payment' using errcode = '42501';
  end if;
  if nrp > orp and not (public.punpang_has_perm('reportPayment') or public.punpang_has_perm('confirmPayment')) then
    raise exception 'no permission to report payment' using errcode = '42501';
  end if;
  return new;
end $$;

-- 3) RLS: ผู้มีสิทธิ์ pos (แต่ไม่มีสิทธิ์แก้ออร์เดอร์อื่น) แก้ได้เฉพาะบิลพักไว้ เพื่อเรียกกลับมาขาย
-- (คงรายการสิทธิ์เดิมของ ord_upd ไว้ทั้งหมด เพิ่มเฉพาะเงื่อนไขบิลพัก)
alter policy ord_upd on public.punpang_orders
  using (
    public.punpang_has_perm('createOrder') or public.punpang_has_perm('editItems') or public.punpang_has_perm('adjustPrice')
    or public.punpang_has_perm('editPickup') or public.punpang_has_perm('changeBuyer') or public.punpang_has_perm('workPhoto')
    or public.punpang_has_perm('startPreparing') or public.punpang_has_perm('markPrepared') or public.punpang_has_perm('deliverPickup')
    or public.punpang_has_perm('deliverShipping') or public.punpang_has_perm('confirmPayment') or public.punpang_has_perm('reportPayment')
    or public.punpang_has_perm('cancel') or public.punpang_has_perm('revertStatus') or public.punpang_has_perm('confirmUnpaid')
    or public.punpang_has_perm('requestConfirmUnpaid') or public.punpang_has_perm('refundPartial') or public.punpang_has_perm('cancelConfirmedPayment')
    or public.punpang_has_perm('sendToPayment') or public.punpang_has_perm('posVoid') or public.punpang_has_perm('useLoyalty')
    or (status = 'pos_parked' and public.punpang_has_perm('pos'))
  )
  with check (
    public.punpang_has_perm('createOrder') or public.punpang_has_perm('editItems') or public.punpang_has_perm('adjustPrice')
    or public.punpang_has_perm('editPickup') or public.punpang_has_perm('changeBuyer') or public.punpang_has_perm('workPhoto')
    or public.punpang_has_perm('startPreparing') or public.punpang_has_perm('markPrepared') or public.punpang_has_perm('deliverPickup')
    or public.punpang_has_perm('deliverShipping') or public.punpang_has_perm('confirmPayment') or public.punpang_has_perm('reportPayment')
    or public.punpang_has_perm('cancel') or public.punpang_has_perm('revertStatus') or public.punpang_has_perm('confirmUnpaid')
    or public.punpang_has_perm('requestConfirmUnpaid') or public.punpang_has_perm('refundPartial') or public.punpang_has_perm('cancelConfirmedPayment')
    or public.punpang_has_perm('sendToPayment') or public.punpang_has_perm('posVoid') or public.punpang_has_perm('useLoyalty')
    or (status in ('pos_parked', 'cancelled') and public.punpang_has_perm('pos'))
  );
