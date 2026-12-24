begin;
-- Natural prefixes (quiet.river482) and multi-domain rotation for temp mail.
-- local_part remains the separator-stripped lookup key, so inbound routing
-- works before and after this migration; code falls back gracefully until
-- it is applied.
alter table public.temp_mailboxes add column if not exists address_local text;
alter table public.temp_mailboxes add column if not exists address_domain text;
create unique index if not exists temp_mailboxes_address_idx
  on public.temp_mailboxes(address_domain,address_local)
  where address_local is not null;
-- Attachments ride with the message and die with the mailbox (cascade).
-- Ingest caps total stored attachment payload well below the 2MB raw limit.
alter table public.temp_mail_messages
  add column if not exists attachments jsonb not null default '[]'::jsonb;
comment on column public.temp_mailboxes.address_local is 'Displayed natural prefix, e.g. quiet.river482';
comment on column public.temp_mailboxes.address_domain is 'Receiving domain chosen from TEMP_MAIL_DOMAINS';
comment on column public.temp_mail_messages.attachments is 'Array of {filename,mimeType,size,content(base64)} capped at ingest';
commit;
