create table public.emcia_close_log(
 seq bigint generated always as identity primary key, period text not null, action text not null,
 actor uuid not null, label text not null, at_time timestamptz not null default now(), info jsonb not null);
alter table public.emcia_close_log enable row level security;
revoke all on public.emcia_close_log from public,anon,authenticated;
create index emcia_close_period on public.emcia_close_log(period,seq desc);
create function public.emcia_close_v1(p_period text,p_action text,p_info jsonb,p_seq bigint,p_op bigint,p_fin bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r text; n text; m text:=left(p_period,7); d text:=(now() at time zone 'Africa/Casablanca')::date::text;
 last_seq bigint; prev text; mo text; ismonth boolean:=length(p_period)=7; v1 bigint;v2 bigint;
begin
 select role,display_name into r,n from public.profiles where user_id=auth.uid() and active;
 if r is null or r not in ('director','accountant') then raise exception 'غير مصرح';end if;
 if p_period is null or p_period !~ '^[0-9]{4}-(0[1-9]|1[0-2])(-[0-9]{2})?$' then raise exception 'تاريخ غير صحيح';end if;
 perform (case when ismonth then m||'-01' else p_period end)::date;
 if p_action<>'read' then
  select revision into v1 from public.emcia_operational_state_v2 where id='emcia-main' for update;
  select revision into v2 from public.emcia_financial_state_v2 where id='emcia-main' for update;
  if v1 is null or v2 is null or p_op is distinct from v1 or p_fin is distinct from v2 then raise exception 'تغيرت البيانات، حدّث التطبيق قبل الاعتماد';end if;
  select max(seq) into last_seq from public.emcia_close_log where period like m||'%';
  if coalesce(last_seq,0) is distinct from p_seq then raise exception 'تغيّر سجل المطابقة، أعد تحميله';end if;
  select action into prev from public.emcia_close_log where period=p_period order by seq desc limit 1;
  select action into mo from public.emcia_close_log where period=m order by seq desc limit 1;
  if not ismonth and mo='close' then raise exception 'أعد فتح الشهر أولاً';end if;
  if jsonb_typeof(p_info) is distinct from 'object' or octet_length(p_info::text)>150000 then raise exception 'بيانات غير صالحة';end if;
  if p_action='reopen' then
   if prev is distinct from 'close' or (ismonth and r<>'director') or coalesce(trim(p_info->>'note'),'')='' then raise exception 'تحقق من صلاحية إعادة الفتح والسبب';end if;
  elsif p_action in ('close','draft') and prev is distinct from 'close' then
   if p_period>d or (ismonth and (m>=left(d,7) or p_action='draft')) then raise exception 'لم تنته الفترة';end if;
   if p_action='close' then
    if ismonth then
     if p_info->'checks' is distinct from '[true,true,true,true,true,true,true,true]'::jsonb then raise exception 'أكمل المراجعة';end if;
     if exists(select 1 from jsonb_array_elements_text(p_info->'days') as x(day) where (select action from public.emcia_close_log where period=x.day order by seq desc limit 1) is distinct from 'close') then raise exception 'أكمل مطابقة الأيام';end if;
    elsif (p_info->>'actual')::bigint is null or (p_info->>'actual')::bigint<0 or (p_info->>'expected')::bigint is distinct from (p_info->>'actual')::bigint or (p_info->>'expected')::bigint is distinct from ((p_info->>'opening')::bigint+(p_info->>'income')::bigint-(p_info->>'out')::bigint-(p_info->>'isolated')::bigint) then raise exception 'الصندوق غير مطابق';end if;
   end if;
  else raise exception 'عملية غير متاحة';end if;
  insert into public.emcia_close_log(period,action,actor,label,info) values(p_period,p_action,auth.uid(),coalesce(nullif(n,''),r),p_info);
 end if;
 return (select coalesce(jsonb_agg(to_jsonb(l)-'actor' order by seq desc),'[]'::jsonb) from public.emcia_close_log l where period like m||'%');
end $$;
revoke all on function public.emcia_close_v1(text,text,jsonb,bigint,bigint,bigint) from public,anon;
grant execute on function public.emcia_close_v1(text,text,jsonb,bigint,bigint,bigint) to authenticated;