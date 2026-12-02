-- ทดสอบสิทธิ์ของตารางบันทึกของเสีย punpang_waste (migration 20261203000000) · รันโดย supabase/tests/run.sh · ทำในธุรกรรมที่ย้อนกลับ
-- W1: ผู้มีสิทธิ์ viewMaterials บันทึกของเสียได้ · W2: ผู้ไม่มีสิทธิ์บันทึกไม่ได้ (42501)
-- W3: แก้หรือลบแถวที่บันทึกแล้วไม่ได้ (42501) · ข้อมูลทดสอบใช้รหัสขึ้นต้น wt_

begin;

insert into auth.users (id, email) values
  ('ad000000-0000-4000-8000-000000000001', 'wt_mat@example.test'),
  ('ad000000-0000-4000-8000-000000000002', 'wt_nomat@example.test')
on conflict do nothing;
insert into public.punpang_staff (user_id, name, role, perms) values
  ('ad000000-0000-4000-8000-000000000001', 'พนักงานครัว', 'baker', '{viewMaterials}'),
  ('ad000000-0000-4000-8000-000000000002', 'พนักงานขาย', 'sales', '{pos}')
on conflict do nothing;

do $$
begin
  -- W1: ผู้มีสิทธิ์ครัวบันทึกได้
  perform set_config('request.jwt.claim.sub', 'ad000000-0000-4000-8000-000000000001', true);
  execute 'set local role authenticated';
  insert into public.punpang_waste (id, waste_date, data) values ('wt_w1', current_date, '{"ingredientId":"m1","qty":120,"cost":60}');
  execute 'reset role';
  if (select count(*) from public.punpang_waste where id = 'wt_w1') <> 1 then
    raise exception 'W1 ล้มเหลว: ผู้มีสิทธิ์ viewMaterials บันทึกของเสียไม่ได้';
  end if;

  -- W2: ผู้ไม่มีสิทธิ์บันทึกไม่ได้
  perform set_config('request.jwt.claim.sub', 'ad000000-0000-4000-8000-000000000002', true);
  execute 'set local role authenticated';
  begin
    insert into public.punpang_waste (id, waste_date, data) values ('wt_w2', current_date, '{"qty":1}');
    raise exception 'W2 ล้มเหลว: ผู้ไม่มีสิทธิ์บันทึกของเสียได้';
  exception when sqlstate '42501' then null;
  end;
  execute 'reset role';

  -- W3: แก้หรือลบแถวที่บันทึกแล้วไม่ได้ แม้มีสิทธิ์ครัว
  perform set_config('request.jwt.claim.sub', 'ad000000-0000-4000-8000-000000000001', true);
  execute 'set local role authenticated';
  begin
    update public.punpang_waste set data = '{"qty":0}' where id = 'wt_w1';
    raise exception 'W3 ล้มเหลว: แก้แถวของเสียได้';
  exception when sqlstate '42501' then null;
  end;
  begin
    delete from public.punpang_waste where id = 'wt_w1';
    raise exception 'W3 ล้มเหลว: ลบแถวของเสียได้';
  exception when sqlstate '42501' then null;
  end;
  execute 'reset role';
  if (select (data->>'qty')::numeric from public.punpang_waste where id = 'wt_w1') <> 120 then
    raise exception 'W3 ล้มเหลว: ค่าของเสียถูกเปลี่ยน';
  end if;

  raise notice 'waste_rls.test.sql ผ่านทั้งหมด';
end $$;

rollback;
