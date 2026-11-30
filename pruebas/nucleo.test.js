// Pruebas de la lógica contable. Correr con: npx pnpm@10 test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import N from '../src/lib/nucleo.js';

function nuevaEmpresa() {
  const D = N.datosIniciales();
  N.agregarSocio(D, 'Ana');
  return D;
}
function registrar(D, r) {
  assert.ok(r.asiento, r.error);
  assert.equal(N.validarAsiento(D, r.asiento), null);
  D.asientos.push(r.asiento);
  return r.asiento;
}
const ana = (D) => D.config.socios[0].id;

test('cobro con comisión: el ingreso es el bruto y la comisión es costo', () => {
  const D = nuevaEmpresa();
  registrar(D, N.armarCobro(D, { fecha: '2026-11-03', tercero: 'Luna', ingreso: '4.1.01', cuenta: '1.1.03', monto: '12', comision: '0,90' }));
  assert.equal(N.saldo(D, '1.1.03'), 11.1);
  assert.equal(N.saldo(D, '4.1.01'), 12);
  assert.equal(N.saldo(D, '5.1.06'), 0.9);
  const r = N.resultados(D, '2026-11-01', '2026-11-30');
  assert.equal(r.margenBruto, 11.1);
  assert.equal(r.resultado, 11.1);
});

test('cobro en bolívares convierte con la tasa y guarda los Bs', () => {
  const D = nuevaEmpresa();
  registrar(D, N.armarCobro(D, { fecha: '2026-11-03', ingreso: '4.1.01', cuenta: '1.1.04', monto: '3000', tasa: '250' }));
  assert.equal(N.saldo(D, '1.1.04'), 12);
  assert.equal(N.saldoNativo(D, '1.1.04'), 3000);
  assert.ok(N.armarCobro(D, { fecha: '2026-11-03', ingreso: '4.1.01', cuenta: '1.1.04', monto: '3000' }).error, 'sin tasa debe fallar');
});

test('IVA incluido se separa como pasivo', () => {
  const D = nuevaEmpresa();
  D.config.iva = { activo: true, tasa: 16 };
  registrar(D, N.armarCobro(D, { fecha: '2026-11-03', ingreso: '4.1.01', cuenta: '1.1.01', monto: '29', conIva: true }));
  assert.equal(N.saldo(D, '4.1.01'), 25);
  assert.equal(N.saldo(D, '2.1.01'), 4);
});

test('escenario completo de un mes: balance cuadra y resultados coinciden', () => {
  const D = nuevaEmpresa();
  registrar(D, N.armarSocio(D, { fecha: '2026-11-01', socio: ana(D), cuenta: '1.1.01', monto: '300' }, false));
  registrar(D, N.armarCobro(D, { fecha: '2026-11-02', tercero: 'Luna', ingreso: '4.1.01', cuenta: '1.1.01', monto: '29' }));
  registrar(D, N.armarCobro(D, { fecha: '2026-11-05', tercero: 'Sol', ingreso: '4.1.02', cuenta: '1.1.02', monto: '290' }));
  registrar(D, N.armarCobro(D, { fecha: '2026-11-06', tercero: 'Mar', ingreso: '4.1.01', cuenta: '1.1.04', monto: '3000', tasa: '250' }));
  registrar(D, N.armarGasto(D, { fecha: '2026-11-07', tercero: 'Google', categoria: '5.1.01', cuenta: '1.1.01', monto: '41,37' }));
  registrar(D, N.armarGasto(D, { fecha: '2026-11-08', categoria: '6.1.01', cuenta: '2.1.02', monto: '50' })); // con tarjeta
  registrar(D, N.armarTransferencia(D, { fecha: '2026-11-10', desde: '1.1.01', montoSale: '100', hacia: '1.1.02', montoLlega: '98,50' }));
  registrar(D, N.armarTransferencia(D, { fecha: '2026-11-11', desde: '1.1.04', montoSale: '2000', hacia: '1.1.02', montoLlega: '7,60', tasa: '260' }));
  registrar(D, N.armarSocio(D, { fecha: '2026-11-20', socio: ana(D), cuenta: '1.1.02', monto: '200' }, true));
  registrar(D, N.armarAjuste(D, { fecha: '2026-11-30', cuenta: '1.1.04', tasa: '275' }));

  // Zelle: 300 + 29 - 41,37 - 100 = 187,63
  assert.equal(N.saldo(D, '1.1.01'), 187.63);
  // Binance: 290 + 98,50 + 7,60 - 200 = 196,10
  assert.equal(N.saldo(D, '1.1.02'), 196.1);
  // Bolívares: quedan 1000 Bs; a 275 valen 3,64
  assert.equal(N.saldoNativo(D, '1.1.04'), 1000);
  assert.equal(N.saldo(D, '1.1.04'), 3.64);

  const r = N.resultados(D, '2026-11-01', '2026-11-30');
  assert.equal(r.totalIngresos, 331); // 29 + 290 + 12 (los aportes no son ingreso)
  assert.equal(r.totalCostos, 41.37);
  assert.equal(r.margenBruto, 289.63);
  // gastos: marketing 50 + comisión 1,50 + comisión cambio (2000/260=7,69 - 7,60 = 0,09) + pérdida cambio
  const perdida = N.saldo(D, '6.1.06');
  assert.ok(perdida > 0);
  assert.equal(r.totalGastos, N.r2(50 + 1.5 + 0.09 + perdida));
  assert.equal(N.saldo(D, '3.2.01'), 200, 'el retiro no es gasto');

  const b = N.balance(D, '2026-11-30');
  assert.ok(b.cuadra, 'el balance debe cuadrar');
  assert.equal(b.totalPasivos, 50);
  assert.equal(b.totalPatrimonio, N.r2(300 - 200 + r.resultado));

  // MRR: 29 + 12 mensual + 290/12
  assert.equal(N.mrr(D, '2026-11'), N.r2(41 + 290 / 12));
  assert.equal(N.clientesDelMes(D, '2026-11'), 3);
  assert.deepEqual(N.resumenSocios(D).map((s) => s.neto), [100]);
});

test('asiento manual descuadrado se rechaza', () => {
  const D = nuevaEmpresa();
  const r = N.armarManual(D, { fecha: '2026-11-01', descripcion: 'x', lineas: [{ c: '1.1.01', d: '10' }, { c: '4.2.02', h: '9' }] });
  assert.match(r.error, /No cuadra/);
  assert.match(N.validarAsiento(D, { id: 'x', fecha: '2026-11-01', lineas: [{ c: '1.1.01', d: 10, h: 0 }, { c: '4.2.02', d: 0, h: 9 }] }), /no cuadra/);
});

test('serie mensual, pista y libro mayor', () => {
  const D = nuevaEmpresa();
  registrar(D, N.armarSocio(D, { fecha: '2026-09-01', socio: ana(D), cuenta: '1.1.01', monto: '600' }, false));
  registrar(D, N.armarGasto(D, { fecha: '2026-09-10', tercero: 'Vercel', categoria: '5.1.02', cuenta: '1.1.01', monto: '100' }));
  registrar(D, N.armarGasto(D, { fecha: '2026-10-10', tercero: 'Vercel', categoria: '5.1.02', cuenta: '1.1.01', monto: '100' }));
  registrar(D, N.armarCobro(D, { fecha: '2026-10-12', tercero: 'Luna', ingreso: '4.1.01', cuenta: '1.1.01', monto: '40' }));
  registrar(D, N.armarGasto(D, { fecha: '2026-11-10', tercero: 'vercel', categoria: '5.1.02', cuenta: '1.1.01', monto: '100' }));

  assert.equal(N.sumarMeses('2026-01', -1), '2025-12');
  assert.equal(N.sumarMeses('2026-11', 2), '2027-01');
  const s = N.serieMensual(D, '2026-11', 3);
  assert.deepEqual(s.map((x) => x.ym), ['2026-09', '2026-10', '2026-11']);
  assert.deepEqual(s.map((x) => x.resultado), [-100, -60, -100]);

  // Caja 340; quema promedio de sep-oct (2 meses) = 80 → 4,25 meses
  const p = N.pista(D, '2026-11', 2);
  assert.equal(p.caja, 340);
  assert.equal(p.quemaMensual, 80);
  assert.equal(p.meses, 4.25);
  // Solo un mes de historia: se promedia sobre ese mes, no sobre 3
  const p1 = N.pista(D, '2026-10', 3);
  assert.equal(p1.mesesUsados, 1);
  assert.equal(p1.quemaMensual, 100);
  // Sin historia no hay pista que calcular
  assert.equal(N.pista(nuevaEmpresa(), '2026-11').mesesUsados, 0);

  const m = N.mayor(D, '1.1.01', '2026-10-01', '2026-11-30');
  assert.equal(m.saldoInicial, 500);
  assert.deepEqual(m.movimientos.map((x) => x.saldo), [400, 440, 340]);
  assert.equal(m.saldoFinal, N.saldo(D, '1.1.01'));
  assert.equal(m.totalDebe, 40);
  assert.equal(m.totalHaber, 200);

  const prov = N.resumenTerceros(D, 'gasto');
  assert.equal(prov.length, 1, 'mayúsculas no separan proveedores');
  assert.equal(prov[0].total, 300);
  assert.equal(prov[0].veces, 3);
  assert.equal(prov[0].principal, '5.1.02');
  const cli = N.resumenTerceros(D, 'cobro');
  assert.deepEqual(cli.map((c) => [c.nombre, c.total]), [['Luna', 40]]);
});

test('editar un asiento conserva id, tipo y tasa; duplicar crea uno nuevo', () => {
  const D = nuevaEmpresa();
  const a = registrar(D, N.armarCobro(D, { fecha: '2026-11-03', tercero: 'Mar', ingreso: '4.1.01', cuenta: '1.1.04', monto: '2500', tasa: '250' }));
  const f = {
    fecha: '2026-11-04', descripcion: a.descripcion, tercero: 'Mar', nota: 'corregido',
    lineas: a.lineas.map((l) => ({ c: l.c, d: l.d ? '12' : '', h: l.h ? '12' : '', mo: l.mo ?? '' })),
  };
  const e = N.armarDesde(D, a, f).asiento;
  assert.equal(e.id, a.id);
  assert.equal(e.tipo, 'cobro');
  assert.equal(e.fecha, '2026-11-04');
  assert.equal(e.original.tasa, 250);
  assert.equal(e.lineas.find((l) => l.c === '1.1.04').mo, 2500);
  assert.equal(N.validarAsiento(D, e), null);
  const d = N.armarDesde(D, a, f, true).asiento;
  assert.notEqual(d.id, a.id);
  assert.equal(d.tipo, 'cobro');
  assert.ok(N.armarDesde(D, a, { ...f, lineas: [{ c: '1.1.01', d: '5' }, { c: '4.1.01', h: '4' }] }).error);
});
