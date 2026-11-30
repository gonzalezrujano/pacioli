-- Contabilidad Sinda · tablas en Supabase
-- Pegar completo en Supabase → SQL Editor → Run. Se puede correr más de una vez sin romper nada.

create table if not exists conta_config (
  id     int primary key default 1 check (id = 1),  -- una sola fila
  datos  jsonb not null
);

create table if not exists conta_cuentas (
  codigo  text primary key,          -- ej. 1.1.01
  nombre  text not null,
  tipo    text not null check (tipo in ('activo','pasivo','patrimonio','ingreso','costo','gasto')),
  moneda  text check (moneda in ('USD','VES')),
  socio   text,                      -- id del socio (solo cuentas de aportes/retiros)
  retiro  boolean not null default false,
  oculta  boolean not null default false
);

create table if not exists conta_asientos (
  id           text primary key,
  fecha        date not null,
  tipo         text not null,        -- cobro | gasto | aporte | retiro | transferencia | ajuste | manual
  descripcion  text not null default '',
  tercero      text not null default '',
  nota         text not null default '',
  original     jsonb,                -- moneda, monto y tasa originales si no fue en USD
  lineas       jsonb not null,       -- [{c: cuenta, d: debe, h: haber, mo: monto en moneda de la cuenta}]
  creado       timestamptz not null default now()
);

create index if not exists conta_asientos_fecha on conta_asientos (fecha);

-- Seguridad: con RLS activado y sin políticas, NADIE puede leer estas tablas con la llave pública.
-- Solo el servidor de la app (que usa la llave service_role) tiene acceso.
alter table conta_config   enable row level security;
alter table conta_cuentas  enable row level security;
alter table conta_asientos enable row level security;
