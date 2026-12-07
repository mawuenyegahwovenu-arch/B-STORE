-- State table used by the scheduled B STORE monitor to avoid repeating the same alert.
create table if not exists public.system_monitor_state (
  check_name text primary key,
  is_healthy boolean not null,
  detail text not null default '',
  checked_at timestamptz not null default now()
);

alter table public.system_monitor_state enable row level security;
-- No client policies: only the server-side service role can read or update monitoring state.
