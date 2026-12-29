create table if not exists public.siai_vendor_claim_receipts (
  id uuid primary key default gen_random_uuid(),
  applicant uuid not null references auth.users(id) on delete cascade,
  product text not null check (length(product) between 1 and 100),
  evidence text not null check (length(evidence) between 12 and 400),
  note text not null check (length(note) between 12 and 600),
  domain_verified boolean not null,
  decision text check (length(decision) <= 400),
  state text not null default 'pending' check (state in ('pending','approved','rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  check (state = 'pending' or (reviewed_at is not null and decision is not null and length(decision) >= 6))
);
alter table public.siai_vendor_claim_receipts enable row level security;
revoke all on public.siai_vendor_claim_receipts from public, anon, authenticated;
grant select, insert, update on public.siai_vendor_claim_receipts to service_role;
create index if not exists siai_vendor_claim_applicant_idx
  on public.siai_vendor_claim_receipts(applicant, submitted_at desc);
create unique index if not exists siai_vendor_claim_pending_idx
  on public.siai_vendor_claim_receipts(applicant, product) where state = 'pending';
create unique index if not exists siai_vendor_claim_approved_idx
  on public.siai_vendor_claim_receipts(product) where state = 'approved';
