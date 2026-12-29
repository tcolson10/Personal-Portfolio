create table owners (
  id text primary key,
  provider text not null,
  provider_user_id text not null,
  created_at timestamptz not null default now(),
  unique (provider, provider_user_id)
);
create table sessions (
  token_hash text primary key,
  owner_id text not null references owners(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_owner on sessions(owner_id);
create table oauth_states (
  state_hash text primary key,
  browser_hash text not null,
  expires_at timestamptz not null
);
create table connections (
  owner_id text not null references owners(id) on delete cascade,
  provider text not null,
  status text not null check (status in ('connected','limited','reconnect','disconnected')),
  scopes text not null default '',
  access_token_enc text,
  refresh_token_enc text,
  token_expires_at timestamptz,
  last_success_at timestamptz,
  last_error text,
  retry_after timestamptz,
  limits jsonb,
  updated_at timestamptz not null default now(),
  primary key (owner_id, provider)
);
create table import_batches (
  id uuid primary key,
  owner_id text not null references owners(id) on delete cascade,
  kind text not null,
  label text not null,
  added int not null default 0,
  skipped int not null default 0,
  created_at timestamptz not null default now(),
  undone_at timestamptz
);
create table runs (
  id uuid primary key,
  owner_id text not null references owners(id) on delete cascade,
  source text not null,
  source_id text not null,
  external_id text,
  name text not null default '',
  sport_type text not null,
  indoor boolean not null default false,
  start_at timestamptz not null,
  local_date date not null,
  local_time text not null,
  timezone text not null,
  distance_m double precision not null check (distance_m > 0 and distance_m < 1000000),
  moving_s double precision check (moving_s >= 0),
  elapsed_s double precision check (elapsed_s >= 0),
  elev_gain_m double precision,
  avg_hr double precision,
  max_hr double precision,
  avg_cadence double precision,
  provider_kind text,
  polyline text,
  device text,
  track jsonb,
  provider_splits jsonb,
  best_efforts jsonb,
  detail_at timestamptz,
  fetched_at timestamptz,
  expires_at timestamptz,
  batch_id uuid references import_batches(id),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (owner_id, source, source_id),
  -- Provider rows are a cache and must always carry an expiry.
  check (source <> 'strava' or expires_at is not null)
);
create index runs_owner_start on runs(owner_id, start_at desc);
create index runs_expiry on runs(expires_at) where expires_at is not null;
create table run_notes (
  owner_id text not null references owners(id) on delete cascade,
  run_key text not null,
  note text not null default '',
  kind text check (kind in ('easy','long','workout','race','time_trial')),
  updated_at timestamptz not null default now(),
  primary key (owner_id, run_key)
);
create table run_pairs (
  owner_id text not null references owners(id) on delete cascade,
  key_a text not null,
  key_b text not null,
  decision text not null check (decision in ('same','different')),
  decided_at timestamptz not null default now(),
  primary key (owner_id, key_a, key_b),
  check (key_a < key_b)
);
create table measurements (
  id uuid primary key,
  owner_id text not null references owners(id) on delete cascade,
  type text not null,
  value double precision not null,
  measured_at timestamptz,
  local_date date not null,
  local_time text,
  source text not null,
  dedupe_key text not null,
  corrected_value double precision,
  corrected_at timestamptz,
  batch_id uuid references import_batches(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (owner_id, type, dedupe_key)
);
create index measurements_owner on measurements(owner_id, type, local_date);
create table sleep (
  id uuid primary key,
  owner_id text not null references owners(id) on delete cascade,
  wake_date date not null,
  start_at timestamptz,
  end_at timestamptz,
  asleep_min int not null check (asleep_min between 1 and 1440),
  core_min int, deep_min int, rem_min int, awake_min int, in_bed_min int,
  score int check (score between 0 and 100),
  nap boolean not null default false,
  source text not null,
  dedupe_key text not null,
  edited_at timestamptz,
  batch_id uuid references import_batches(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (owner_id, dedupe_key)
);
create index sleep_owner on sleep(owner_id, wake_date);
create table goals (
  id uuid primary key,
  owner_id text not null references owners(id) on delete cascade,
  kind text not null check (kind in ('race','weekly_distance','weight','body_fat','muscle_mass','easy_pace')),
  data jsonb not null,
  set_at timestamptz not null default now(),
  cleared_at timestamptz
);
create unique index goals_active on goals(owner_id, kind) where cleared_at is null;
create table preferences (
  owner_id text primary key references owners(id) on delete cascade,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create table celebrated (
  owner_id text not null references owners(id) on delete cascade,
  key text not null,
  at timestamptz not null default now(),
  primary key (owner_id, key)
);
create table ingest_tokens (
  id uuid primary key,
  owner_id text not null references owners(id) on delete cascade,
  label text not null,
  token_hash text not null unique,
  types text[] not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  last_result jsonb,
  revoked_at timestamptz
);
create table webhook_events (
  dedupe_key text primary key,
  object_type text not null,
  object_id text not null,
  aspect text not null,
  deauthorized boolean not null default false,
  event_time timestamptz not null,
  attempts int not null default 0,
  run_after timestamptz not null default now(),
  done_at timestamptz,
  received_at timestamptz not null default now()
);
create index webhook_pending on webhook_events(run_after) where done_at is null;
create table sync_jobs (
  owner_id text not null references owners(id) on delete cascade,
  provider text not null,
  state text not null check (state in ('idle','running')),
  page int not null default 1,
  seen int not null default 0,
  started_at timestamptz,
  lease_until timestamptz,
  requested_at timestamptz,
  primary key (owner_id, provider)
);
create table rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (key, window_start)
);
