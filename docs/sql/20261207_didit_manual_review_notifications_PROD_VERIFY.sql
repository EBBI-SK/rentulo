-- Read-only verification after deployment; no synthetic PROD requests or email.
-- Run in Rentulo PROD tfvgxrdjrpicgtvovehl only.
select occurred_at, event_type, delivery_status, attempt_count, sent_at, last_error,
       email_status, email_attempt_count, email_sent_at, email_last_error
from public.rentulo_office_event_outbox
where event_type='identity_manual_review_requested'
order by occurred_at desc;
