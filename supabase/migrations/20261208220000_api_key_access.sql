-- Per-key access. A limited key can have its own request and write caps.
-- A super key is not capped. Existing keys stay limited and keep the workspace plan
-- until someone sets numbers on them.
-- Apply this in the Supabase SQL editor.

alter table public.api_keys
  add column if not exists access text not null default 'limited';

alter table public.api_keys
  drop constraint if exists api_keys_access_check;

alter table public.api_keys
  add constraint api_keys_access_check check (access in ('limited', 'super'));

alter table public.api_keys
  add column if not exists requests_per_minute integer;

alter table public.api_keys
  drop constraint if exists api_keys_requests_per_minute_check;

alter table public.api_keys
  add constraint api_keys_requests_per_minute_check
  check (requests_per_minute is null or requests_per_minute between 1 and 1000000);

alter table public.api_keys
  add column if not exists writes_per_month integer;

alter table public.api_keys
  drop constraint if exists api_keys_writes_per_month_check;

alter table public.api_keys
  add constraint api_keys_writes_per_month_check
  check (writes_per_month is null or writes_per_month between 1 and 2000000000);

create table if not exists public.api_key_usage_monthly (
  key_id uuid not null references public.api_keys(id) on delete cascade,
  period text not null check (period ~ '^\d{4}-\d{2}$'),
  writes integer not null default 0,
  reads integer not null default 0,
  primary key (key_id, period)
);

alter table public.api_key_usage_monthly enable row level security;

drop policy if exists "Org users can read api key usage" on public.api_key_usage_monthly;
create policy "Org users can read api key usage"
  on public.api_key_usage_monthly for select to authenticated
  using (
    key_id in (
      select k.id
      from public.api_keys k
      join public.projects p on p.id = k.project_id
      where p.organization_id = public.current_org_id()
    )
  );
