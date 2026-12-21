-- Encaixe: esquema do banco (Postgres da VPS). Idempotente: roda a cada início do servidor.

create table if not exists admins (
  id            serial primary key,
  email         text not null unique,
  name          text not null,
  password_hash text not null,
  role          text not null default 'admin',
  created_at    timestamptz not null default now(),
  last_login_at timestamptz,
  password_changed_at timestamptz not null default now()
);

create table if not exists sessions (
  id          serial primary key,
  admin_id    int not null references admins(id) on delete cascade,
  token_hash  text not null unique,
  ip          text,
  user_agent  text,
  created_at  timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at  timestamptz not null,
  revoked_at  timestamptz
);

create table if not exists login_attempts (
  id    bigserial primary key,
  email text,
  ip    text,
  ok    boolean not null,
  at    timestamptz not null default now()
);
create index if not exists login_attempts_ip_at on login_attempts (ip, at desc);
create index if not exists login_attempts_email_at on login_attempts (email, at desc);

create table if not exists audit_log (
  id       bigserial primary key,
  admin_id int references admins(id) on delete set null,
  action   text not null,
  target   text,
  detail   jsonb not null default '{}'::jsonb,
  ip       text,
  at       timestamptz not null default now()
);
create index if not exists audit_log_at on audit_log (at desc);

-- Tokens da CLI (só o hash fica guardado; o valor aparece uma vez, ao criar)
create table if not exists api_tokens (
  id           serial primary key,
  admin_id     int not null references admins(id) on delete cascade,
  name         text not null,
  prefix       text not null,
  token_hash   text not null unique,
  scopes       text[] not null default array['ler','enviar','publicar'],
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  last_used_ip text,
  expires_at   timestamptz,
  revoked_at   timestamptz
);

create table if not exists extensions (
  id                serial primary key,
  publisher         text not null,
  name              text not null,
  display_name      text not null,
  short_description text,
  categories        text[] not null default '{}',
  tags              text[] not null default '{}',
  repository        text,
  homepage          text,
  license           text,
  engine            text,
  latest_version    text,
  has_icon          boolean not null default false,
  readme            text,
  changelog         text,
  contributes       jsonb not null default '{}'::jsonb,
  status            text not null default 'rascunho',      -- rascunho, publicada, arquivada
  visible           boolean not null default true,         -- aparece na loja pública
  featured          boolean not null default false,
  notes             text,
  -- dados lidos do Marketplace oficial
  mk_id             text,
  mk_version        text,
  mk_installs       bigint,
  mk_downloads      bigint,
  mk_rating         numeric(4,2),
  mk_rating_count   int,
  mk_trending       numeric(10,4),
  mk_published_at   timestamptz,
  mk_updated_at     timestamptz,
  mk_synced_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (publisher, name)
);
create index if not exists extensions_status on extensions (status);

create table if not exists versions (
  id           serial primary key,
  extension_id int not null references extensions(id) on delete cascade,
  version      text not null,
  file_name    text not null,
  size_bytes   bigint not null,
  sha256       text not null,
  engine       text,
  file_count   int,
  manifest     jsonb not null default '{}'::jsonb,
  source       text not null default 'painel',           -- painel, cli, importacao, marketplace
  uploaded_by  int references admins(id) on delete set null,
  created_at   timestamptz not null default now(),
  published_at timestamptz,
  unique (extension_id, version)
);

create table if not exists publish_jobs (
  id           serial primary key,
  extension_id int not null references extensions(id) on delete cascade,
  version_id   int not null references versions(id) on delete cascade,
  status       text not null default 'na_fila',          -- na_fila, publicando, publicada, falhou
  via          text not null default 'painel',           -- painel, cli
  requested_by int references admins(id) on delete set null,
  log          text not null default '',
  created_at   timestamptz not null default now(),
  started_at   timestamptz,
  finished_at  timestamptz
);
create index if not exists publish_jobs_status on publish_jobs (status, created_at);

-- Um retrato por dia de cada extensão (instalações e nota) para os gráficos
create table if not exists stats_daily (
  extension_id int not null references extensions(id) on delete cascade,
  day          date not null,
  installs     bigint,
  downloads    bigint,
  rating       numeric(4,2),
  rating_count int,
  primary key (extension_id, day)
);

create table if not exists sync_runs (
  id          serial primary key,
  trigger     text not null,
  ok          boolean,
  found       int,
  message     text,
  started_at  timestamptz not null default now(),
  finished_at timestamptz
);
