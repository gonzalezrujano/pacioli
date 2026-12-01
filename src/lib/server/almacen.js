// Dónde se guardan los datos (siempre SQLite, mismas tablas y mismo SQL):
//  - Con TURSO_DATABASE_URL y TURSO_AUTH_TOKEN → en Turso, SQLite en la nube (lo que usa Vercel).
//  - Sin ellas → en el archivo local datos/contabilidad.db (para trabajar en tu computadora).
import path from 'node:path';
import fs from 'node:fs';
import { dev } from '$app/env';
import { TURSO_DATABASE_URL, TURSO_AUTH_TOKEN } from '$app/env/private';
import N from '#lib/nucleo.js';

const usaTurso = () => !!(TURSO_DATABASE_URL && TURSO_AUTH_TOKEN);

const ESQUEMA = [
  'create table if not exists conta_config (id integer primary key check (id = 1), datos text not null)',
  `create table if not exists conta_cuentas (
    codigo text primary key, nombre text not null, tipo text not null, moneda text,
    socio text, retiro integer not null default 0, oculta integer not null default 0)`,
  `create table if not exists conta_asientos (
    id text primary key, fecha text not null, tipo text not null, descripcion text not null default '',
    tercero text not null default '', nota text not null default '', original text,
    lineas text not null, creado text not null)`,
  'create index if not exists conta_asientos_fecha on conta_asientos (fecha)',
];

// ---------------- Conexión ----------------
// Las dos bases exponen lo mismo:
//   consultar(sql, args) → filas
//   lote([{sql, args}, …]) → todo o nada (una transacción); devuelve cuántas filas tocó cada sentencia
let _base;
function base() {
  return (_base ??= usaTurso() ? baseTurso() : baseLocal());
}

async function baseLocal() {
  const { DatabaseSync } = await import('node:sqlite'); // viene con Node 22.5+, sin instalar nada
  const dir = process.env.CONTA_DATA_DIR || path.resolve('datos');
  fs.mkdirSync(dir, { recursive: true });
  const d = new DatabaseSync(path.join(dir, 'contabilidad.db'));
  for (const s of ESQUEMA) d.exec(s);
  return {
    async consultar(sql, args = []) {
      return d.prepare(sql).all(...args);
    },
    async lote(sentencias) {
      d.exec('begin');
      try {
        const cambios = sentencias.map(({ sql, args = [] }) => Number(d.prepare(sql).run(...args).changes));
        d.exec('commit');
        return cambios;
      } catch (e) {
        d.exec('rollback');
        throw e;
      }
    },
  };
}

async function baseTurso() {
  // Cliente solo HTTP: sin módulos nativos, funciona igual en cualquier servidor
  const { createClient } = await import('@libsql/client/web');
  const c = createClient({ url: TURSO_DATABASE_URL, authToken: TURSO_AUTH_TOKEN });
  const conAviso = async (fn) => {
    try {
      return await fn();
    } catch (e) {
      throw new Error(`Turso: ${e.message}`);
    }
  };
  await conAviso(() => c.batch(ESQUEMA, 'write'));
  return {
    consultar: (sql, args = []) => conAviso(async () => (await c.execute({ sql, args })).rows),
    lote: (sentencias) =>
      conAviso(async () =>
        (await c.batch(sentencias.map(({ sql, args = [] }) => ({ sql, args })), 'write')).map((r) => r.rowsAffected),
      ),
  };
}

// Si la conexión falla (red caída al arrancar), el siguiente pedido lo vuelve a intentar
async function conexion() {
  modo();
  try {
    return await base();
  } catch (e) {
    _base = undefined;
    throw e;
  }
}

// ---------------- Filas ⇄ objetos ----------------
const deFilaCuenta = (r) => {
  const c = { codigo: r.codigo, nombre: r.nombre, tipo: r.tipo };
  if (r.moneda) c.moneda = r.moneda;
  if (r.socio) c.socio = r.socio;
  if (Number(r.retiro)) c.retiro = true;
  if (Number(r.oculta)) c.oculta = true;
  return c;
};

const deFilaAsiento = (r) => {
  const a = {
    id: r.id, fecha: String(r.fecha).slice(0, 10), tipo: r.tipo, descripcion: r.descripcion,
    tercero: r.tercero, nota: r.nota, lineas: JSON.parse(r.lineas), creado: r.creado,
  };
  if (r.original) a.original = JSON.parse(r.original);
  return a;
};

const valoresAsiento = (a) => [
  a.fecha, a.tipo, a.descripcion || '', a.tercero || '', a.nota || '',
  a.original ? JSON.stringify(a.original) : null, JSON.stringify(a.lineas), a.creado || new Date().toISOString(),
];

const insertarAsiento = (a) => ({
  sql: `insert into conta_asientos (fecha, tipo, descripcion, tercero, nota, original, lineas, creado, id)
    values (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  args: [...valoresAsiento(a), a.id],
});

const insertarCuentas = (cuentas) =>
  cuentas.map((c) => ({
    sql: 'insert into conta_cuentas (codigo, nombre, tipo, moneda, socio, retiro, oculta) values (?, ?, ?, ?, ?, ?, ?)',
    args: [c.codigo, c.nombre, c.tipo, c.moneda || null, c.socio || null, c.retiro ? 1 : 0, c.oculta ? 1 : 0],
  }));

const guardarConfig = (config) => ({
  sql: 'insert into conta_config (id, datos) values (1, ?) on conflict(id) do update set datos = excluded.datos',
  args: [JSON.stringify(config)],
});

// ---------------- API pública del almacén ----------------
export function modo() {
  if (usaTurso()) return 'turso';
  if (!dev && process.env.VERCEL) {
    throw new Error('Faltan TURSO_DATABASE_URL y TURSO_AUTH_TOKEN en Vercel: sin ellas no hay dónde guardar.');
  }
  return 'sqlite';
}

export async function leerTodo() {
  const b = await conexion();
  const [config] = await b.consultar('select datos from conta_config where id = 1');
  if (!config) {
    // Primera vez: se carga el plan de cuentas inicial
    const D = N.datosIniciales();
    await b.lote([...insertarCuentas(D.cuentas), guardarConfig(D.config)]);
    return D;
  }
  const cuentas = await b.consultar('select * from conta_cuentas');
  const asientos = await b.consultar('select * from conta_asientos order by fecha, creado');
  return {
    version: 1,
    config: JSON.parse(config.datos),
    cuentas: cuentas.map(deFilaCuenta).sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true })),
    asientos: asientos.map(deFilaAsiento),
  };
}

export async function guardarAsiento(asiento) {
  await (await conexion()).lote([insertarAsiento(asiento)]);
}

// Reemplaza un asiento existente (mismo id). Devuelve false si no existía.
export async function actualizarAsiento(asiento) {
  const [cambios] = await (await conexion()).lote([{
    sql: `update conta_asientos set fecha = ?, tipo = ?, descripcion = ?, tercero = ?, nota = ?,
      original = ?, lineas = ?, creado = ? where id = ?`,
    args: [...valoresAsiento(asiento), asiento.id],
  }]);
  return cambios > 0;
}

export async function borrarAsiento(id) {
  await (await conexion()).lote([{ sql: 'delete from conta_asientos where id = ?', args: [id] }]);
}

// Guarda configuración y plan de cuentas (no toca los asientos).
export async function guardarMaestros(config, cuentas) {
  await (await conexion()).lote([
    { sql: 'delete from conta_cuentas' },
    ...insertarCuentas(cuentas),
    guardarConfig(config),
  ]);
}

// Reemplaza TODO (importar una copia de respaldo).
export async function reemplazarTodo(D) {
  await (await conexion()).lote([
    { sql: 'delete from conta_asientos' },
    { sql: 'delete from conta_cuentas' },
    ...insertarCuentas(D.cuentas),
    ...D.asientos.map(insertarAsiento),
    guardarConfig(D.config),
  ]);
}
