CREATE OR REPLACE FUNCTION public.emcia_cash_snapshot_v1(p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_role text;
  v_payload jsonb;
  v_revision bigint;
  v_dues jsonb;
begin
  select role into v_role from public.profiles where user_id=auth.uid() and active=true;
  if v_role is null or v_role not in ('director','accountant','secretary_morning','secretary_evening')
     or p_id is distinct from 'emcia-main' then
    raise exception 'Not authorized' using errcode='42501';
  end if;

  select payload,revision into v_payload,v_revision from public.emcia_financial_state_v2 where id=p_id;
  if not found then raise exception 'State missing' using errcode='22023'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a->'id', 'pid', a->'pid', 'sid', a->'sid', 'gid', a->'gid', 'month', a->'month',
    'approvedDue', a->'approvedDue', 'updatedAt', a->'updatedAt'
  ) order by position), '[]'::jsonb) into v_dues
  from jsonb_array_elements(
    case when jsonb_typeof(v_payload->'adj')='array' then v_payload->'adj' else '[]'::jsonb end
  ) with ordinality as adjustment(a, position)
  where jsonb_typeof(a->'approvedDue')='number';

  return jsonb_build_object(
    'financial_revision', v_revision,
    'x', coalesce(v_payload->'x', '[]'::jsonb),
    'oi', coalesce(v_payload->'oi', '[]'::jsonb),
    'teacher_advances',coalesce((select jsonb_agg(x) from jsonb_array_elements(v_payload->'tp') x where x->>'kind'='advance'),'[]'::jsonb),
    'monthly_adjustment_dues', v_dues
  );
end;
$function$
;
create or replace function public.emcia_teacher_advance_v1(p_revision bigint,p_action text,p_record jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); r text; rev bigint; rows_tp jsonb; oldrow jsonb; item jsonb; pos int;
 k text:=p_record->>'id'; tid text:=p_record->>'tid'; ts timestamptz:=transaction_timestamp();
 reason text:=trim(coalesce(p_record->>'reason','')); amt numeric; dt date; mon text;
begin
 select role into r from public.profiles where user_id=u and active=true;
 if u is null or r is null or r not in ('secretary_morning','secretary_evening','director','accountant') then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_action is null or p_action not in ('insert','update','cancel') or k is null or k !~ '^[a-zA-Z0-9_-]{1,100}$' or tid is null then raise exception 'Invalid advance'; end if;
 select revision,coalesce(payload->'tp','[]'::jsonb) into rev,rows_tp from public.emcia_financial_state_v2 where id='emcia-main' for update;
 if rev is null or rev is distinct from p_revision then raise exception 'تغيرت البيانات المالية. حدّث التطبيق.'; end if;
 select x,ord-1 into oldrow,pos from jsonb_array_elements(rows_tp) with ordinality as t(x,ord) where x->>'id'=k;
 if p_action='insert' then
  if oldrow is not null or not exists(select 1 from public.emcia_operational_state_v2 s,jsonb_array_elements(s.payload->'t') t where s.id='emcia-main' and t->>'id'=tid) then raise exception 'Invalid teacher or duplicate'; end if;
 elsif oldrow is null or oldrow->>'kind' is distinct from 'advance' or oldrow->>'tid' is distinct from tid or oldrow->>'cancelledAt' is not null then raise exception 'Invalid advance reference'; end if;
 if p_action='cancel' then
  if reason='' then raise exception 'Missing reason'; end if;
  item:=oldrow||jsonb_build_object('originalAmount',oldrow->'amount','amount',0,'cancelledAt',ts);
 else
  amt:=(p_record->>'amount')::numeric;dt:=(p_record->>'date')::date;mon:=p_record->>'month';
  if amt is null or not (amt>0 and amt<1000000000) or round(amt,2)<>amt or dt is null or dt>(ts at time zone 'Africa/Casablanca')::date or dt<date '2000-01-01' or mon is null or mon !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' or mon<to_char(dt,'YYYY-MM') or coalesce(p_record->>'method','') not in ('cash','bank','cheque','other') then raise exception 'Invalid fields'; end if;
  item:=jsonb_build_object('id',k,'tid',tid,'kind','advance','date',dt,'amount',amt,'method',p_record->>'method','note',coalesce(p_record->>'note',''),'month',mon);
 end if;
 item:=item||jsonb_build_object('updatedAt',ts,'history',coalesce(oldrow->'history','[]'::jsonb)||jsonb_build_array(jsonb_build_object('action',case p_action when 'insert' then 'منح' when 'update' then 'تعديل' else 'إلغاء' end,'role',r,'userId',u,'at',ts,'reason',reason,'amount',coalesce(item->'originalAmount',item->'amount'),'date',item->'date','month',item->'month','method',item->'method','note',item->'note')));
 rows_tp:=case when pos is null then rows_tp||jsonb_build_array(item) else jsonb_set(rows_tp,array[pos::text],item) end;
 update public.emcia_financial_state_v2 set payload=jsonb_set(payload,'{tp}',rows_tp),revision=revision+1,updated_at=ts,updated_by=u where id='emcia-main' returning revision into rev;
 return jsonb_build_object('financial_revision',rev,'record',item);
end; $$;
revoke all on function public.emcia_teacher_advance_v1(bigint,text,jsonb) from public,anon;
grant execute on function public.emcia_teacher_advance_v1(bigint,text,jsonb) to authenticated;