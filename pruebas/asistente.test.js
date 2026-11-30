// Pruebas de las herramientas del asistente (sin llamar a Gemini).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import N from '../src/lib/nucleo.js';
import { ejecutar, hoyCaracas, instrucciones, HERRAMIENTAS, ESCRITURAS } from '../src/lib/asistente.js';

function empresa() {
  const D = N.datosIniciales();
  N.agregarSocio(D, 'Ana Pérez');
  return D;
}
const guardar = (D, r) => { assert.ok(r.propuesta, JSON.stringify(r.resultado)); D.asientos.push(r.propuesta.asiento); return r.propuesta.asiento; };

test('las propuestas de cobro y gasto dan el mismo asiento que los formularios', () => {
  const D = empresa();
  const r = ejecutar(D, 'registrar_cobro', { fecha: '2026-11-29', cliente: 'Panadería Luna', cuenta_ingreso: '4.1.01', cuenta_destino: '1.1.03', monto: 12, comision: 0.9 });
  const manual = N.armarCobro(D, { fecha: '2026-11-29', tercero: 'Panadería Luna', ingreso: '4.1.01', cuenta: '1.1.03', monto: '12', comision: '0,90' }).asiento;
  assert.deepEqual(r.propuesta.asiento.lineas, manual.lineas);
  assert.equal(r.propuesta.clase, 'nuevo');
  assert.match(r.resultado.estado, /NO está guardado/);

  const g = ejecutar(D, 'registrar_gasto', { fecha: '2026-11-29', proveedor: 'Google', categoria: '5.1.01', cuenta_pago: '1.1.01', monto: 41.37 });
  assert.deepEqual(g.propuesta.asiento.lineas, [{ c: '5.1.01', d: 41.37, h: 0 }, { c: '1.1.01', d: 0, h: 41.37 }]);
});

test('bolívares: sin tasa pide la tasa; con tasa convierte y guarda los Bs', () => {
  const D = empresa();
  const sin = ejecutar(D, 'registrar_cobro', { fecha: '2026-11-18', cuenta_ingreso: '4.1.03', cuenta_destino: '1.1.04', monto: 4900 });
  assert.match(sin.resultado.error, /tasa/);
  assert.equal(sin.propuesta, undefined);
  const con = ejecutar(D, 'registrar_cobro', { fecha: '2026-11-18', cliente: 'Café Ávila', cuenta_ingreso: '4.1.03', cuenta_destino: '1.1.04', monto: 4900, tasa: 245 });
  const l = con.propuesta.asiento.lineas.find((x) => x.c === '1.1.04');
  assert.equal(l.d, 20);
  assert.equal(l.mo, 4900);
});

test('rechaza clasificaciones imposibles y cuentas inexistentes', () => {
  const D = empresa();
  assert.match(ejecutar(D, 'registrar_gasto', { fecha: '2026-11-01', categoria: '4.1.01', cuenta_pago: '1.1.01', monto: 5 }).resultado.error, /no es una cuenta de costo/);
  assert.match(ejecutar(D, 'registrar_gasto', { fecha: '2026-11-01', categoria: '9.9.99', cuenta_pago: '1.1.01', monto: 5 }).resultado.error, /Elige/);
  assert.match(ejecutar(D, 'registrar_cobro', { fecha: '2026-11-01', cuenta_ingreso: '6.1.01', cuenta_destino: '1.1.01', monto: 5 }).resultado.error, /no es una cuenta de ingreso/);
  assert.match(ejecutar(D, 'registrar_asiento_manual', { fecha: '2026-11-01', descripcion: 'x', lineas: [{ cuenta: '1.1.01', debe: 10 }, { cuenta: '4.2.02', haber: 9 }] }).resultado.error, /No cuadra/);
  assert.match(ejecutar(D, 'nada', {}).resultado.error, /desconocida/);
});

test('socios por nombre aproximado, transferencia y ajuste', () => {
  const D = empresa();
  const ap = guardar(D, ejecutar(D, 'registrar_movimiento_socio', { tipo: 'aporte', fecha: '2026-11-01', socio: 'ana', cuenta: '1.1.01', monto: 300 }));
  assert.equal(ap.tipo, 'aporte');
  assert.match(ejecutar(D, 'registrar_movimiento_socio', { tipo: 'retiro', fecha: '2026-11-01', socio: 'Pedro', cuenta: '1.1.01', monto: 1 }).resultado.error, /No encontré/);
  const t = guardar(D, ejecutar(D, 'registrar_transferencia', { fecha: '2026-11-02', desde: '1.1.01', monto_sale: 100, hacia: '1.1.02', monto_llega: 98.5 }));
  assert.ok(t.lineas.some((l) => l.c === '6.1.05' && l.d === 1.5));
});

test('consultas devuelven los mismos números que las pantallas', () => {
  const D = empresa();
  guardar(D, ejecutar(D, 'registrar_cobro', { fecha: '2026-11-03', cliente: 'Luna', cuenta_ingreso: '4.1.01', cuenta_destino: '1.1.01', monto: 29 }));
  guardar(D, ejecutar(D, 'registrar_gasto', { fecha: '2026-11-05', proveedor: 'Vercel', categoria: '5.1.02', cuenta_pago: '1.1.01', monto: 20 }));
  const r = ejecutar(D, 'consultar_resultados', { desde: '2026-11-01', hasta: '2026-11-30', por_mes: true }).resultado;
  assert.equal(r.total_ingresos, 29);
  assert.equal(r.margen_bruto, 9);
  assert.equal(r.por_mes.length, 1);
  const b = ejecutar(D, 'consultar_balance', { fecha: '2026-11-30' }).resultado;
  assert.ok(b.cuadra);
  const busq = ejecutar(D, 'buscar_movimientos', { texto: 'vercel' }).resultado;
  assert.equal(busq.encontrados, 1);
  assert.equal(ejecutar(D, 'libro_mayor', { cuenta: '1.1.01' }).resultado.saldo_final, 9);
  assert.equal(ejecutar(D, 'clientes_proveedores', { tipo: 'clientes' }).resultado.lista[0].nombre, 'Luna');
  assert.equal(ejecutar(D, 'consultar_metricas', { mes: '2026-11' }).resultado.mrr_aprox, 29);
});

test('editar conserva id y tipo; borrar y crear quedan como propuesta', () => {
  const D = empresa();
  const g = guardar(D, ejecutar(D, 'registrar_gasto', { fecha: '2026-11-06', proveedor: 'Vercel', categoria: '5.1.02', cuenta_pago: '2.1.02', monto: 20 }));
  const e = ejecutar(D, 'editar_movimiento', { id: g.id, lineas: [{ cuenta: '5.1.02', debe: 22 }, { cuenta: '2.1.02', haber: 22 }] });
  assert.equal(e.propuesta.clase, 'editar');
  assert.equal(e.propuesta.asiento.id, g.id);
  assert.equal(e.propuesta.asiento.tipo, 'gasto');
  assert.equal(e.propuesta.asiento.tercero, 'Vercel');
  const solo = ejecutar(D, 'editar_movimiento', { id: g.id, nota: 'factura 123' });
  assert.equal(solo.propuesta.asiento.lineas.find((l) => l.c === '5.1.02').d, 20);
  assert.equal(ejecutar(D, 'borrar_movimiento', { id: g.id }).propuesta.clase, 'borrar');
  assert.match(ejecutar(D, 'borrar_movimiento', { id: 'x' }).resultado.error, /No existe/);

  // Crear una cuenta y usarla en el mismo turno
  const c = ejecutar(D, 'crear_cuenta', { nombre: 'Twilio', tipo: 'costo' });
  assert.equal(c.propuesta.cuenta.codigo, '5.1.07');
  assert.ok(ejecutar(D, 'registrar_gasto', { fecha: '2026-11-07', categoria: '5.1.07', cuenta_pago: '1.1.01', monto: 3 }).propuesta);
  assert.match(ejecutar(D, 'crear_cuenta', { nombre: 'twilio', tipo: 'costo' }).resultado.error, /Ya existe/);
  assert.match(ejecutar(D, 'crear_socio', { nombre: 'ana pérez' }).resultado.error, /ya existe/);
});

test('fecha de Venezuela, declaraciones e instrucciones', () => {
  // 30 nov 02:30 UTC = 29 nov 22:30 en Caracas
  assert.equal(hoyCaracas(new Date('2026-11-30T02:30:00Z')), '2026-11-29');
  const nombres = HERRAMIENTAS.map((h) => h.name);
  for (const e of ESCRITURAS) assert.ok(nombres.includes(e), e);
  const D = empresa();
  const txt = instrucciones(D, '2026-11-29');
  assert.match(txt, /HOY ES 2026-11-29/);
  assert.match(txt, /1\.1\.04 Banco en bolívares \[BOLÍVARES\]/);
  assert.match(txt, /Ana Pérez/);
});
