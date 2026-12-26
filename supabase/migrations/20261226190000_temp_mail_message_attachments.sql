alter table public.temp_mail_messages
  add column if not exists attachment_list jsonb not null default '[]'::jsonb,
  add column if not exists attachment_data jsonb not null default '[]'::jsonb;
