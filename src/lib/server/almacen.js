// Dónde se guardan los datos:
//  - Con SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY → en Supabase (lo que usa Vercel).
//  - Sin ellas → en SQLite local, archivo datos/contabilidad.db (para probar en tu computadora).
//    Las tablas son las mismas que en Supabase (ver supabase/esquema.sql).
import path from 'node:path';
import fs from 'node:fs';
import { dev } from '$app/env';
import { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } from '$app/env/private';
import { createClient } from '@supabase/supabase-js';
import N from '#lib/nucleo.js';

const usaSupabase = () => !!(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);

// ---------------- SQLite local ----------------
const DIR = process.env.CONTA_DATA_DIR || path.resolve('datos');
const ARCHIVO_DB = path.join(DIR, 'contabilidad.db');

let _db;
async function db() {
  if (_db) return _db;
  const { DatabaseSync } = await import('node:sqlite'); // viene con Node 22.5+, sin instalar nada
  fs.mkdirSync(DIR, { recursive: true });
  _db = new DatabaseSync(ARCHIVO_DB);
  _db.exec(`
    create table if not exists conta_config (id integer primary key check (id = 1), datos text not null);
    create table if not exists conta_cuentas (
      codigo text primary key, nombre text not null, tipo text not null, moneda text,
      socio text, retiro integer not null default 0, oculta integer not null default 0);
    create table if not exists conta_asientos (
      id text primary key, fecha text not null, tipo text not null, descripcion text not null default '',
      tercero text not null default '', nota text not null default '', original text,
      lineas text not null, creado text not null);
    create index if not exists conta_asientos_fecha on conta_asientos (fecha);
  `);
  return _db;
}

function transaccion(d, fn) {
  d.exec('begin');
  try { fn(); d.exec('commit'); } catch (e) { d.exec('rollback'); throw e; }
}

function sqlInsertarCuentas(d, cuentas) {
  const st = d.prepare(`insert into conta_cuentas (codigo, nombre, tipo, moneda, socio, retiro, oculta)
    values (?, ?, ?, ?, ?, ?, ?)`);
  for (const c of cuentas) {
    st.run(c.codigo, c.nombre, c.tipo, c.moneda || null, c.socio || null, c.retiro ? 1 : 0, c.oculta ? 1 : 0);
  }
}

function sqlInsertarAsiento(d, a) {
  const f = filaAsiento(a);
  d.prepare(`insert into conta_asientos (id, fecha, tipo, descripcion, tercero, nota, original, lineas, creado)
    values (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    f.id, f.fecha, f.tipo, f.descripcion, f.tercero, f.nota,
    f.original ? JSON.stringify(f.original) : null, JSON.stringify(f.lineas), f.creado,
  );
}

function sqlGuardarConfig(d, config) {
  d.prepare('insert into conta_config (id, datos) values (1, ?) on conflict(id) do update set datos = excluded.datos')
    .run(JSON.stringify(config));
}

async function leerSqlite() {
  const d = await db();
  const config = d.prepare('select datos from conta_config where id = 1').get();
  if (!config) {
    const D = N.datosIniciales();
    transaccion(d, () => { sqlInsertarCuentas(d, D.cuentas); sqlGuardarConfig(d, D.config); });
    return D;
  }
  const cuentas = d.prepare('select * from conta_cuentas').all();
  const asientos = d.prepare('select * from conta_asientos order by fecha, creado').all();
  return {
    version: 1,
    config: JSON.parse(config.datos),
    cuentas: cuentas.map(deFilaCuenta).sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true })),
    asientos: asientos.map((r) =>
      deFilaAsiento({ ...r, lineas: JSON.parse(r.lineas), original: r.original ? JSON.parse(r.original) : null }),
    ),
  };
}

// ---------------- Supabase ----------------
let _sb;
const sb = () =>
  (_sb ??= createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }));

function revisar({ data, error }) {
  if (error) throw new Error(`Supabase: ${error.message}`);
  return data;
}

const filaCuenta = (c) => ({
  codigo: c.codigo, nombre: c.nombre, tipo: c.tipo, moneda: c.moneda || null,
  socio: c.socio || null, retiro: !!c.retiro, oculta: !!c.oculta,
});
const deFilaCuenta = (r) => {
  const c = { codigo: r.codigo, nombre: r.nombre, tipo: r.tipo };
  if (r.moneda) c.moneda = r.moneda;
  if (r.socio) c.socio = r.socio;
  if (r.retiro) c.retiro = true;
  if (r.oculta) c.oculta = true;
  return c;
};
const filaAsiento = (a) => ({
  id: a.id, fecha: a.fecha, tipo: a.tipo, descripcion: a.descripcion || '', tercero: a.tercero || '',
  nota: a.nota || '', original: a.original || null, lineas: a.lineas, creado: a.creado || new Date().toISOString(),
});
const deFilaAsiento = (r) => {
  const a = { ...r, fecha: String(r.fecha).slice(0, 10) };
  if (!a.original) delete a.original;
  return a;
};

async function leerSupabase() {
  const config = revisar(await sb().from('conta_config').select('datos').eq('id', 1).maybeSingle());
  if (!config) {
    // Primera vez: se carga el plan de cuentas inicial
    const D = N.datosIniciales();
    revisar(await sb().from('conta_cuentas').upsert(D.cuentas.map(filaCuenta)));
    revisar(await sb().from('conta_config').insert({ id: 1, datos: D.config }));
    return D;
  }
  const cuentas = revisar(await sb().from('conta_cuentas').select('*').order('codigo'));
  // Supabase devuelve como máximo 1000 filas por consulta: se pagina
  const asientos = [];
  for (let desde = 0; ; desde += 1000) {
    const lote = revisar(
      await sb().from('conta_asientos').select('*').order('fecha').order('creado').range(desde, desde + 999),
    );
    asientos.push(...lote);
    if (lote.length < 1000) break;
  }
  return {
    version: 1,
    config: config.datos,
    cuentas: cuentas.map(deFilaCuenta).sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true })),
    asientos: asientos.map(deFilaAsiento),
  };
}

// ---------------- API pública del almacén ----------------
export function modo() {
  if (usaSupabase()) return 'supabase';
  if (!dev && process.env.VERCEL) {
    throw new Error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en Vercel: sin ellas no hay dónde guardar.');
  }
  return 'sqlite';
}

export async function leerTodo() {
  return modo() === 'supabase' ? leerSupabase() : leerSqlite();
}

export async function guardarAsiento(asiento) {
  if (modo() === 'supabase') {
    revisar(await sb().from('conta_asientos').insert(filaAsiento(asiento)));
  } else {
    sqlInsertarAsiento(await db(), asiento);
  }
}

// Reemplaza un asiento existente (mismo id). Devuelve false si no existía.
export async function actualizarAsiento(asiento) {
  const f = filaAsiento(asiento);
  if (modo() === 'supabase') {
    const filas = revisar(await sb().from('conta_asientos').update(f).eq('id', f.id).select('id'));
    return filas.length > 0;
  }
  const r = (await db()).prepare(`update conta_asientos set fecha = ?, tipo = ?, descripcion = ?, tercero = ?, nota = ?,
    original = ?, lineas = ?, creado = ? where id = ?`).run(
    f.fecha, f.tipo, f.descripcion, f.tercero, f.nota,
    f.original ? JSON.stringify(f.original) : null, JSON.stringify(f.lineas), f.creado, f.id,
  );
  return r.changes > 0;
}

export async function borrarAsiento(id) {
  if (modo() === 'supabase') {
    revisar(await sb().from('conta_asientos').delete().eq('id', id));
  } else {
    (await db()).prepare('delete from conta_asientos where id = ?').run(id);
  }
}

// Guarda configuración y plan de cuentas (no toca los asientos).
export async function guardarMaestros(config, cuentas) {
  if (modo() === 'supabase') {
    const actuales = revisar(await sb().from('conta_cuentas').select('codigo')).map((r) => r.codigo);
    const nuevos = new Set(cuentas.map((c) => c.codigo));
    const sobran = actuales.filter((c) => !nuevos.has(c));
    revisar(await sb().from('conta_cuentas').upsert(cuentas.map(filaCuenta)));
    if (sobran.length) revisar(await sb().from('conta_cuentas').delete().in('codigo', sobran));
    revisar(await sb().from('conta_config').upsert({ id: 1, datos: config }));
  } else {
    const d = await db();
    transaccion(d, () => {
      d.exec('delete from conta_cuentas');
      sqlInsertarCuentas(d, cuentas);
      sqlGuardarConfig(d, config);
    });
  }
}

// Reemplaza TODO (importar una copia de respaldo).
export async function reemplazarTodo(D) {
  if (modo() === 'supabase') {
    revisar(await sb().from('conta_asientos').delete().neq('id', ''));
    revisar(await sb().from('conta_cuentas').delete().neq('codigo', ''));
    revisar(await sb().from('conta_cuentas').insert(D.cuentas.map(filaCuenta)));
    for (let i = 0; i < D.asientos.length; i += 500) {
      revisar(await sb().from('conta_asientos').insert(D.asientos.slice(i, i + 500).map(filaAsiento)));
    }
    revisar(await sb().from('conta_config').upsert({ id: 1, datos: D.config }));
  } else {
    const d = await db();
    transaccion(d, () => {
      d.exec('delete from conta_asientos; delete from conta_cuentas;');
      sqlInsertarCuentas(d, D.cuentas);
      for (const a of D.asientos) sqlInsertarAsiento(d, a);
      sqlGuardarConfig(d, D.config);
    });
  }
}
