-- ทดสอบสถานะบิลพักหน้าร้าน pos_parked (migration 20261128000000) · รันโดย supabase/tests/run.sh · ทำในธุรกรรมที่ย้อนกลับ
-- K1: ยอมรับสถานะ pos_parked ตอนเพิ่มแถว · K2: สถานะที่ไม่รู้จักยังถูกปฏิเสธ (23514)
-- K3: พนักงานที่มีสิทธิ์ pos เรียกบิลพักกลับมาขาย (เปลี่ยนออกจาก pos_parked) ได้
-- K4: พนักงานที่ไม่มีสิทธิ์ pos เปลี่ยนออกจาก pos_parked ไม่ได้ (42501)
-- ข้อมูลทดสอบใช้รหัสขึ้นต้น pk_

begin;

insert into auth.users (id, email) values
  ('ac000000-0000-4000-8000-000000000001', 'pk_pos@example.test'),
  ('ac000000-0000-4000-8000-000000000002', 'pk_nopos@example.test')
on conflict do nothing;
insert into public.punpang_staff (user_id, name, role, perms) values
  ('ac000000-0000-4000-8000-000000000001', 'พนักงานทดสอบพัก', 'sales', '{pos,viewAllOrders}'),
  ('ac000000-0000-4000-8000-000000000002', 'พนักงานไม่มีสิทธิ์ขาย', 'baker', '{createOrder}')
on conflict do nothing;

do $$
declare
begin
  -- K1: เพิ่มบิลพักได้
  insert into public.punpang_orders (id, code, customer_id, status, fulfillment, channel, data)
    values ('pk_o1', 'POS-PK-1', null, 'pos_parked', 'pickup', 'pos', '{"items":[],"payments":[]}');

  -- K2: สถานะที่ไม่รู้จักยังถูกปฏิเสธ
  begin
    insert into public.punpang_orders (id, code, customer_id, status, fulfillment, channel, data)
      values ('pk_bad', 'POS-PK-X', null, 'pos_bogus', 'pickup', 'pos', '{"items":[],"payments":[]}');
    raise exception 'K2 ล้มเหลว: สถานะ pos_bogus ไม่ควรบันทึกได้';
  exception when sqlstate '23514' then null;
  end;

  -- K3: พนักงานมีสิทธิ์ pos เรียกกลับมาขายได้
  perform set_config('request.jwt.claim.sub', 'ac000000-0000-4000-8000-000000000001', true);
  execute 'set local role authenticated';
  update public.punpang_orders set status = 'cancelled' where id = 'pk_o1';
  execute 'reset role';
  if (select status from public.punpang_orders where id = 'pk_o1') is distinct from 'cancelled' then
    raise exception 'K3 ล้มเหลว: พนักงานที่มีสิทธิ์ pos เรียกบิลพักกลับมาขายไม่ได้';
  end if;

  -- K4: พนักงานไม่มีสิทธิ์ pos เปลี่ยนออกจากบิลพักไม่ได้ (ทดสอบกับบิลพักใหม่)
  insert into public.punpang_orders (id, code, customer_id, status, fulfillment, channel, data)
    values ('pk_o2', 'POS-PK-2', null, 'pos_parked', 'pickup', 'pos', '{"items":[],"payments":[]}');
  perform set_config('request.jwt.claim.sub', 'ac000000-0000-4000-8000-000000000002', true);
  execute 'set local role authenticated';
  begin
    update public.punpang_orders set status = 'cancelled' where id = 'pk_o2';
  exception when sqlstate '42501' then
    null; -- ถูกปฏิเสธโดยด่านสิทธิ์ (ผลเดียวกับการที่ RLS กรองแถวออก)
  end;
  execute 'reset role';
  if (select status from public.punpang_orders where id = 'pk_o2') is distinct from 'pos_parked' then
    raise exception 'K4 ล้มเหลว: บิลพักถูกเปลี่ยนสถานะทั้งที่ไม่มีสิทธิ์';
  end if;

  raise notice 'pos_parked_guard.test.sql ผ่านทั้งหมด';
end $$;

rollback;
