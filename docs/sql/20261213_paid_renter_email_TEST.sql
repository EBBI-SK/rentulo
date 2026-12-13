-- RENTULO TEST ONLY: initial payment confirmation for the renter.
-- Keep the existing owner email/SMS path, permissions and deduplication.
-- No reservation, payment, or historical data changes.
begin;
set local lock_timeout = '5s';
do $guard$
begin
  if not exists (select 1 from vault.decrypted_secrets s
    where s.name = 'rentulo_project_url'
      and btrim(s.decrypted_secret, '/') = 'https://vspposovhdgvbeukoivh.supabase.co') then
    raise exception 'Payment confirmation: TEST project only';
  end if;
  if not exists (
    select 1 from pg_proc p
    where p.oid = 'public.queue_reservation_transition_notifications()'::regprocedure
      and p.prosecdef
      and md5(btrim(replace(p.prosrc, chr(13)||chr(10), chr(10)), E'\n\r ')) = '5ed9bcf8adc3de3e8234bd565a8ec839'
  ) then raise exception 'Unexpected transition notification function'; end if;
  if not exists (
    select 1 from pg_proc p
    where p.oid = 'public.queue_reservation_notification(uuid,text,uuid,boolean)'::regprocedure
      and p.prosecdef
      and md5(btrim(replace(p.prosrc, chr(13)||chr(10), chr(10)), E'\n\r ')) = 'd9e35c1c0ad7d28f444bbc80caa35288'
  ) then raise exception 'Unexpected notification queue helper'; end if;
  if not exists (
    select 1 from pg_trigger t
    where t.tgrelid = 'public.reservations'::regclass
      and t.tgfoid = 'public.queue_reservation_transition_notifications()'::regprocedure
      and t.tgname = 'trg_queue_reservation_notification_on_status'
      and t.tgenabled = 'O'
  ) then raise exception 'Reservation status notification trigger is not active'; end if;
end;
$guard$;

create or replace function public.queue_reservation_transition_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_event text;
  v_recipient uuid;
  v_actor uuid;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'pending' then return new; end if;
    v_event := 'new_request';
    v_recipient := new.owner_id;
  else
    if old.status is not distinct from new.status then return new; end if;
    if new.status = 'no_show' then
      -- One durable email for each party; SMS remains opt-in and unchanged.
      perform public.queue_reservation_notification(new.id, 'no_show', new.owner_id, false);
      perform public.queue_reservation_notification(new.id, 'no_show', new.renter_id, false);
      return new;
    end if;
    if new.status = 'expired' then
      v_event := case when old.status = 'pending'
        then 'expired_pending' else 'expired_approved' end;
      perform public.queue_reservation_notification(new.id, v_event, new.owner_id, false);
      perform public.queue_reservation_notification(new.id, v_event, new.renter_id, false);
      return new;
    end if;
    v_event := case new.status
      when 'approved' then 'approved'
      when 'rejected' then 'rejected'
      when 'paid' then 'paid'
      when 'picked_up' then 'picked_up'
      when 'returned' then 'returned'
      when 'cancelled' then 'cancelled'
      else null end;
    if v_event is null then return new; end if;
    if new.status = 'cancelled' then
      if exists (
        select 1 from public.reservation_cancellations c
        where c.reservation_id = new.id and c.cancellation_kind = 'paid_refund'
      ) then return new; end if;
      v_actor := auth.uid();
      v_recipient := case when v_actor = new.owner_id then new.renter_id
        when v_actor = new.renter_id then new.owner_id else null end;
    elsif new.status = 'paid' then
      v_recipient := new.owner_id;
      if new.renter_id <> new.owner_id then
        perform public.queue_reservation_notification(new.id, 'paid', new.renter_id, false);
      end if;
    else
      v_recipient := new.renter_id;
    end if;
  end if;
  perform public.queue_reservation_notification(
    new.id, v_event, v_recipient,
    v_event in ('new_request', 'approved', 'paid', 'cancelled')
  );
  return new;
end;
$function$;

do $verify$
begin
  if not exists (
    select 1 from pg_proc p
    where p.oid = 'public.queue_reservation_transition_notifications()'::regprocedure
      and p.prosecdef
      and md5(btrim(replace(p.prosrc, chr(13)||chr(10), chr(10)), E'\n\r ')) = '0ec18c99d556aa0e9288d0b7f89079c1'
  ) then raise exception 'Updated notification contract verification failed'; end if;
end;
$verify$;
commit;
