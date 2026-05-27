-- ============================================================
-- Control de Accesos Escolar con QR
-- Schema para Supabase (PostgreSQL)
-- ============================================================

-- Escuela
create table schools (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  address     text,
  pickup_start time not null default '12:00',
  pickup_end   time not null default '14:00',
  timezone     text not null default 'America/Mexico_City',
  created_at   timestamptz default now()
);

-- Alumnos
create table students (
  id         uuid primary key default gen_random_uuid(),
  school_id  uuid references schools(id) on delete cascade,
  full_name  text not null,
  grade      text,
  "group"    text,
  photo_url  text,
  active     boolean not null default true,
  created_at timestamptz default now()
);

-- Tutores legales (siempre pueden recoger)
create table guardians (
  id              uuid primary key default gen_random_uuid(),
  student_id      uuid references students(id) on delete cascade,
  full_name       text not null,
  phone_whatsapp  text,
  relationship    text,
  photo_url       text,
  active          boolean not null default true,
  created_at      timestamptz default now()
);

-- Personas autorizadas de forma temporal
create table authorizations (
  id                   uuid primary key default gen_random_uuid(),
  student_id           uuid references students(id) on delete cascade,
  guardian_id          uuid references guardians(id) on delete cascade,
  authorized_name      text not null,
  authorized_photo_url text,
  valid_from           date not null,
  valid_until          date not null,
  -- JSON array de días permitidos: ["monday","tuesday",...]
  -- null = todos los días
  days_of_week         jsonb,
  active               boolean not null default true,
  revoked_at           timestamptz,
  created_at           timestamptz default now()
);

-- Tokens QR (soporta tarjetón físico y QR temporal)
create table qr_tokens (
  id                uuid primary key default gen_random_uuid(),
  token_type        text not null check (token_type in ('guardian', 'authorization')),
  guardian_id       uuid references guardians(id) on delete cascade,
  authorization_id  uuid references authorizations(id) on delete cascade,
  token_hash        text not null unique,
  expires_at        timestamptz,  -- null = permanente (tarjetón físico)
  revoked           boolean not null default false,
  revoked_at        timestamptz,
  created_at        timestamptz default now(),
  -- Solo uno de los dos IDs debe estar presente
  constraint chk_token_type check (
    (token_type = 'guardian'      and guardian_id is not null      and authorization_id is null) or
    (token_type = 'authorization' and authorization_id is not null and guardian_id is null)
  )
);

-- Registro de accesos
create table access_logs (
  id           uuid primary key default gen_random_uuid(),
  qr_token_id  uuid references qr_tokens(id),
  student_id   uuid references students(id),
  person_name  text not null,
  scanned_at   timestamptz default now(),
  result       text not null check (result in ('allowed','denied','revoked','out_of_schedule','expired'))
);

-- ============================================================
-- Índices de uso frecuente
-- ============================================================
create index on students(school_id);
create index on guardians(student_id);
create index on authorizations(student_id);
create index on authorizations(guardian_id);
create index on qr_tokens(token_hash);
create index on qr_tokens(guardian_id);
create index on qr_tokens(authorization_id);
create index on access_logs(student_id);
create index on access_logs(scanned_at);

-- ============================================================
-- Datos de prueba (1 escuela, 1 alumno, 1 tutor)
-- ============================================================
insert into schools (id, name, address, pickup_start, pickup_end)
values (
  'aaaaaaaa-0000-0000-0000-000000000001',
  'Colegio Piloto México',
  'Av. Ejemplo 123, CDMX',
  '12:30', '14:30'
);

insert into students (id, school_id, full_name, grade, "group")
values (
  'bbbbbbbb-0000-0000-0000-000000000001',
  'aaaaaaaa-0000-0000-0000-000000000001',
  'Ana García López', '3ro', 'A'
);

insert into guardians (id, student_id, full_name, phone_whatsapp, relationship)
values (
  'cccccccc-0000-0000-0000-000000000001',
  'bbbbbbbb-0000-0000-0000-000000000001',
  'María López Hernández', '+525500000000', 'Madre'
);
