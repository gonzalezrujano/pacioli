// Herramientas del asistente contable: lo que Gemini puede consultar y proponer.
// Módulo puro (sin red ni base de datos): recibe los datos D y devuelve resultados.
// Las escrituras NO se guardan aquí: se devuelven como "propuestas" que el usuario confirma
// en pantalla, y se guardan por la misma API validada que usan los formularios.
import N from './nucleo.js';

const S = 'STRING', NUM = 'NUMBER', BOOL = 'BOOLEAN', OBJ = 'OBJECT', ARR = 'ARRAY';
const fecha = (d) => ({ type: S, description: d || 'Fecha AAAA-MM-DD' });
const numero = (d) => ({ type: NUM, description: d });
const texto = (d) => ({ type: S, description: d });

export const HERRAMIENTAS = [
  // ---------------- Consultas ----------------
  {
    name: 'consultar_resultados',
    description: 'Estado de resultados (ingresos, costo del servicio, margen bruto, gastos operativos, resultado) entre dos fechas, cuenta por cuenta. Con por_mes=true devuelve además la serie mes a mes.',
    parameters: { type: OBJ, properties: { desde: fecha(), hasta: fecha(), por_mes: { type: BOOL, description: 'Desglosar mes a mes' } }, required: ['desde', 'hasta'] },
  },
  {
    name: 'consultar_balance',
    description: 'Balance general a una fecha: activos, pasivos, patrimonio (aportes, retiros, resultados acumulados) y si cuadra.',
    parameters: { type: OBJ, properties: { fecha: fecha('Fecha de corte AAAA-MM-DD (por defecto hoy)') } },
  },
  {
    name: 'consultar_metricas',
    description: 'Métricas SaaS de un mes: MRR aproximado, clientes que pagaron, pista (runway) en meses, quema mensual, y la serie de los últimos 12 meses de ingresos/egresos/resultado. También el resumen por socio.',
    parameters: { type: OBJ, properties: { mes: texto('Mes AAAA-MM (por defecto el actual)') } },
  },
  {
    name: 'libro_mayor',
    description: 'Movimientos de UNA cuenta con su saldo acumulado después de cada uno. Útil para conciliar contra el banco.',
    parameters: { type: OBJ, properties: { cuenta: texto('Código de la cuenta, ej. 1.1.01'), desde: fecha(), hasta: fecha(), limite: numero('Máximo de movimientos (por defecto 60, los más recientes)') }, required: ['cuenta'] },
  },
  {
    name: 'buscar_movimientos',
    description: 'Busca asientos del libro diario con filtros. Devuelve id, fecha, tipo, descripción, tercero, nota y líneas. Usa el id para editar o borrar.',
    parameters: {
      type: OBJ,
      properties: {
        desde: fecha(), hasta: fecha(),
        tipo: { type: S, enum: ['cobro', 'gasto', 'aporte', 'retiro', 'transferencia', 'ajuste', 'manual'], description: 'Tipo de movimiento' },
        cuenta: texto('Código de cuenta que debe aparecer en el asiento'),
        texto: texto('Texto a buscar en descripción, cliente/proveedor o nota'),
        limite: numero('Máximo de resultados (por defecto 30)'),
      },
    },
  },
  {
    name: 'clientes_proveedores',
    description: 'Ranking de clientes (lo cobrado a cada uno) o proveedores (lo pagado a cada uno): total, número de pagos, primero y último.',
    parameters: { type: OBJ, properties: { tipo: { type: S, enum: ['clientes', 'proveedores'] }, desde: fecha(), hasta: fecha() }, required: ['tipo'] },
  },
  {
    name: 'calcular_ajuste_tasa',
    description: 'Simula cuánto se ganaría o perdería al revaluar una cuenta en bolívares a una tasa (sin registrar nada).',
    parameters: { type: OBJ, properties: { cuenta: texto('Código de la cuenta en bolívares'), tasa: numero('Bs por 1 USD'), fecha: fecha() }, required: ['cuenta', 'tasa'] },
  },

  // ---------------- Escrituras (quedan como propuesta hasta que el usuario confirme) ----------------
  {
    name: 'registrar_cobro',
    description: 'Propone registrar un cobro a un cliente (ingreso). El monto es lo que pagó el cliente ANTES de comisiones, en la moneda de la cuenta donde entró.',
    parameters: {
      type: OBJ,
      properties: {
        fecha: fecha(), cliente: texto('Nombre del cliente'),
        cuenta_ingreso: texto('Código de la cuenta de ingreso (4.x.xx), ej. 4.1.01 suscripción mensual'),
        cuenta_destino: texto('Código de la cuenta de dinero donde entró (1.1.xx)'),
        monto: numero('Monto bruto en la moneda de la cuenta destino'),
        comision: numero('Comisión que se quedó la plataforma, misma moneda (0 si no hubo)'),
        tasa: numero('Bs por 1 USD. Obligatoria si la cuenta destino es en bolívares'),
        incluye_iva: { type: BOOL, description: 'Si el monto incluye IVA (solo si el IVA está activo en la configuración)' },
        nota: texto('Nota opcional'),
      },
      required: ['fecha', 'cuenta_ingreso', 'cuenta_destino', 'monto'],
    },
  },
  {
    name: 'registrar_gasto',
    description: 'Propone registrar un pago de un costo, gasto o deuda. Si el usuario describe varios gastos, llama esta herramienta una vez por cada uno.',
    parameters: {
      type: OBJ,
      properties: {
        fecha: fecha(), proveedor: texto('A quién se le pagó'),
        categoria: texto('Código de la cuenta de costo (5.x), gasto (6.x) o pasivo (2.x) si es pagar una deuda'),
        cuenta_pago: texto('Código de la cuenta con la que se pagó (1.1.xx), o un pasivo 2.1.02 si fue a crédito/tarjeta'),
        monto: numero('Monto en la moneda de la cuenta de pago'),
        comision: numero('Comisión bancaria adicional, misma moneda (0 si no hubo)'),
        tasa: numero('Bs por 1 USD. Obligatoria si se pagó desde una cuenta en bolívares'),
        nota: texto('Nota opcional'),
      },
      required: ['fecha', 'categoria', 'cuenta_pago', 'monto'],
    },
  },
  {
    name: 'registrar_movimiento_socio',
    description: 'Propone registrar un aporte (el socio pone dinero) o un retiro (el socio saca dinero para él) de un socio.',
    parameters: {
      type: OBJ,
      properties: {
        tipo: { type: S, enum: ['aporte', 'retiro'] }, fecha: fecha(), socio: texto('Nombre del socio'),
        cuenta: texto('Código de la cuenta de dinero (1.1.xx)'), monto: numero('Monto en la moneda de la cuenta'),
        tasa: numero('Bs por 1 USD si la cuenta es en bolívares'), nota: texto('Nota opcional'),
      },
      required: ['tipo', 'fecha', 'socio', 'cuenta', 'monto'],
    },
  },
  {
    name: 'registrar_transferencia',
    description: 'Propone mover dinero entre dos cuentas propias o cambiar moneda. La diferencia entre lo que sale y lo que llega se registra sola como comisión/pérdida o ganancia en cambio.',
    parameters: {
      type: OBJ,
      properties: {
        fecha: fecha(), desde: texto('Código cuenta de origen'), monto_sale: numero('Cuánto salió, en la moneda de origen'),
        hacia: texto('Código cuenta de destino'), monto_llega: numero('Cuánto llegó, en la moneda de destino'),
        tasa: numero('Bs por 1 USD si alguna cuenta es en bolívares'), nota: texto('Nota opcional'),
      },
      required: ['fecha', 'desde', 'monto_sale', 'hacia', 'monto_llega'],
    },
  },
  {
    name: 'registrar_ajuste_tasa',
    description: 'Propone el ajuste por tipo de cambio de una cuenta en bolívares a la tasa indicada (normalmente a fin de mes).',
    parameters: { type: OBJ, properties: { fecha: fecha(), cuenta: texto('Código de la cuenta en bolívares'), tasa: numero('Bs por 1 USD'), nota: texto('Nota opcional') }, required: ['fecha', 'cuenta', 'tasa'] },
  },
  {
    name: 'registrar_asiento_manual',
    description: 'Propone un asiento manual con líneas de Debe y Haber en USD. Solo para casos que no encajan en las otras herramientas. La suma del Debe debe ser igual a la del Haber.',
    parameters: {
      type: OBJ,
      properties: {
        fecha: fecha(), descripcion: texto('Qué pasó'), nota: texto('Nota opcional'),
        lineas: {
          type: ARR,
          items: {
            type: OBJ,
            properties: {
              cuenta: texto('Código de cuenta'), debe: numero('Monto al Debe en USD (0 si va al Haber)'),
              haber: numero('Monto al Haber en USD (0 si va al Debe)'), monto_bs: numero('Monto en bolívares si la cuenta es en Bs'),
            },
            required: ['cuenta'],
          },
        },
      },
      required: ['fecha', 'descripcion', 'lineas'],
    },
  },
  {
    name: 'editar_movimiento',
    description: 'Propone corregir un movimiento existente (busca primero su id con buscar_movimientos). Solo envía los campos que cambian. Para cambiar montos envía todas las líneas nuevas completas.',
    parameters: {
      type: OBJ,
      properties: {
        id: texto('id del asiento'), fecha: fecha('Nueva fecha'), descripcion: texto('Nueva descripción'),
        tercero: texto('Nuevo cliente/proveedor'), nota: texto('Nueva nota'),
        lineas: {
          type: ARR, description: 'Todas las líneas del asiento corregido (en USD)',
          items: { type: OBJ, properties: { cuenta: texto('Código'), debe: numero('USD'), haber: numero('USD'), monto_bs: numero('Bs si aplica') }, required: ['cuenta'] },
        },
      },
      required: ['id'],
    },
  },
  {
    name: 'borrar_movimiento',
    description: 'Propone borrar un movimiento existente por su id.',
    parameters: { type: OBJ, properties: { id: texto('id del asiento'), motivo: texto('Por qué se borra') }, required: ['id'] },
  },
  {
    name: 'crear_cuenta',
    description: 'Propone agregar una cuenta al plan de cuentas (por ejemplo un banco nuevo o una categoría de gasto que se repite).',
    parameters: {
      type: OBJ,
      properties: {
        nombre: texto('Nombre de la cuenta'),
        tipo: { type: S, enum: ['activo', 'pasivo', 'ingreso', 'costo', 'gasto'] },
        moneda: { type: S, enum: ['USD', 'VES'], description: 'Solo para activos y pasivos' },
      },
      required: ['nombre', 'tipo'],
    },
  },
  {
    name: 'crear_socio',
    description: 'Propone agregar un socio (se le crean sus cuentas de aportes y retiros).',
    parameters: { type: OBJ, properties: { nombre: texto('Nombre del socio') }, required: ['nombre'] },
  },
];

export const ESCRITURAS = new Set([
  'registrar_cobro', 'registrar_gasto', 'registrar_movimiento_socio', 'registrar_transferencia',
  'registrar_ajuste_tasa', 'registrar_asiento_manual', 'editar_movimiento', 'borrar_movimiento', 'crear_cuenta', 'crear_socio',
]);

// ---------------- Utilidades ----------------
const dos = (n) => String(n).padStart(2, '0');
/** Fecha de hoy en Venezuela (el servidor en Vercel corre en UTC). */
export function hoyCaracas(ahora = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(ahora).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}`;
}
const num = (v) => (v === undefined || v === null || v === '' ? '' : String(v));
const linea = (D, l) => ({ cuenta: l.c, nombre: N.nombreCuenta(D, l.c), debe: l.d || 0, haber: l.h || 0, ...(l.mo ? { bs: l.mo } : {}) });
const resumirAsiento = (D, a) => ({
  id: a.id, fecha: a.fecha, tipo: a.tipo, descripcion: a.descripcion, tercero: a.tercero || undefined,
  nota: a.nota || undefined, tasa: a.original?.tasa, total: N.sumar(a.lineas, (l) => l.d), lineas: a.lineas.map((l) => linea(D, l)),
});
const conMonto = (lista) => lista.filter((c) => c.monto !== 0).map((c) => ({ codigo: c.codigo, nombre: c.nombre, monto: c.monto }));
const err = (mensaje) => ({ resultado: { error: mensaje } });

function socioPorNombre(D, nombre) {
  const t = String(nombre || '').trim().toLowerCase();
  if (!t) return null;
  return D.config.socios.find((s) => s.id === nombre || s.nombre.toLowerCase() === t)
    || D.config.socios.find((s) => s.nombre.toLowerCase().includes(t) || t.includes(s.nombre.toLowerCase().split(' ')[0]));
}
function lineasDesde(lineas) {
  return (lineas || []).map((l) => ({ c: String(l.cuenta || '').trim(), d: num(l.debe), h: num(l.haber), mo: num(l.monto_bs) }));
}
function propuestaAsiento(D, r, clase = 'nuevo', extra = {}) {
  if (r.error) return err(r.error);
  const error = N.validarAsiento(D, r.asiento);
  if (error) return err(error);
  return {
    propuesta: { clase, asiento: r.asiento, ...extra },
    resultado: {
      estado: 'PROPUESTO: aparece en pantalla para que el usuario lo confirme. Todavía NO está guardado.',
      ...resumirAsiento(D, r.asiento),
    },
  };
}

// ---------------- Ejecutor ----------------
/**
 * Ejecuta una herramienta. Devuelve { resultado } (lo que se le contesta a Gemini) y,
 * para escrituras, { propuesta } (lo que el usuario confirma en pantalla).
 * D se modifica en memoria con las propuestas para que las siguientes llamadas del mismo
 * turno las vean (ej. crear una cuenta y luego registrar un gasto en ella).
 */
export function ejecutar(D, nombre, a = {}, hoy = hoyCaracas()) {
  try {
    switch (nombre) {
      case 'consultar_resultados': {
        const r = N.resultados(D, a.desde, a.hasta);
        const out = {
          desde: a.desde, hasta: a.hasta,
          ingresos: conMonto(r.ingresos), costos_del_servicio: conMonto(r.costos), gastos_operativos: conMonto(r.gastos),
          total_ingresos: r.totalIngresos, total_costos: r.totalCostos, margen_bruto: r.margenBruto,
          margen_bruto_pct: r.margenPct === null ? null : N.r2(r.margenPct), total_gastos: r.totalGastos, resultado: r.resultado,
        };
        if (a.por_mes) {
          const meses = [];
          for (let ym = a.desde.slice(0, 7); ym <= a.hasta.slice(0, 7) && meses.length < 36; ym = N.sumarMeses(ym, 1)) {
            const m = N.resultados(D, `${ym}-01`, N.finDeMes(ym));
            meses.push({ mes: ym, ingresos: m.totalIngresos, costos: m.totalCostos, margen_bruto: m.margenBruto, gastos: m.totalGastos, resultado: m.resultado });
          }
          out.por_mes = meses;
        }
        return { resultado: out };
      }
      case 'consultar_balance': {
        const f = a.fecha || hoy;
        const b = N.balance(D, f);
        return {
          resultado: {
            fecha: f, cuadra: b.cuadra,
            activos: conMonto(b.activos).map((c) => ({ ...c, ...(N.monedaCuenta(D, c.codigo) === 'VES' ? { bs: N.saldoNativo(D, c.codigo, f) } : {}) })),
            pasivos: conMonto(b.pasivos), aportes: conMonto(b.aportes), retiros: conMonto(b.retiros),
            resultados_acumulados: b.acumulado, total_activos: b.totalActivos, total_pasivos: b.totalPasivos, total_patrimonio: b.totalPatrimonio,
          },
        };
      }
      case 'consultar_metricas': {
        const ym = a.mes || hoy.slice(0, 7);
        const p = N.pista(D, ym);
        return {
          resultado: {
            mes: ym, mrr_aprox: N.mrr(D, ym), clientes_que_pagaron: N.clientesDelMes(D, ym),
            pista: { dinero_disponible: p.caja, perdida_promedio_mensual: p.quemaMensual, meses: p.meses === null ? null : N.r2(p.meses), meses_de_historia_usados: p.mesesUsados },
            ultimos_12_meses: N.serieMensual(D, ym, 12).map((s) => ({ mes: s.ym, ingresos: s.ingresos, egresos: s.egresos, resultado: s.resultado })),
            socios: N.resumenSocios(D).map((s) => ({ nombre: s.nombre, aportado: s.aportado, retirado: s.retirado, neto: s.neto })),
          },
        };
      }
      case 'libro_mayor': {
        if (!N.cuenta(D, a.cuenta)) return err(`La cuenta ${a.cuenta} no existe.`);
        const m = N.mayor(D, a.cuenta, a.desde || null, a.hasta || null);
        const lim = Math.min(200, a.limite || 60);
        return {
          resultado: {
            cuenta: a.cuenta, nombre: m.cuenta.nombre, moneda: m.cuenta.moneda || 'USD', saldo_inicial: m.saldoInicial,
            total_debe: m.totalDebe, total_haber: m.totalHaber, saldo_final: m.saldoFinal,
            ...(m.movimientos.length > lim ? { nota: `Se muestran los últimos ${lim} de ${m.movimientos.length}` } : {}),
            movimientos: m.movimientos.slice(-lim).map((x) => ({
              id: x.asiento.id, fecha: x.asiento.fecha, descripcion: x.asiento.descripcion, debe: x.d, haber: x.h, ...(x.mo ? { bs: x.mo } : {}), saldo: x.saldo,
            })),
          },
        };
      }
      case 'buscar_movimientos': {
        const t = String(a.texto || '').trim().toLowerCase();
        const lista = D.asientos
          .filter((x) => (!a.desde || x.fecha >= a.desde) && (!a.hasta || x.fecha <= a.hasta))
          .filter((x) => !a.tipo || x.tipo === a.tipo)
          .filter((x) => !a.cuenta || x.lineas.some((l) => l.c === a.cuenta))
          .filter((x) => !t || `${x.descripcion} ${x.tercero} ${x.nota}`.toLowerCase().includes(t))
          .sort((x, y) => (y.fecha + (y.creado || '')).localeCompare(x.fecha + (x.creado || '')));
        const lim = Math.min(100, a.limite || 30);
        return { resultado: { encontrados: lista.length, mostrados: Math.min(lim, lista.length), movimientos: lista.slice(0, lim).map((x) => resumirAsiento(D, x)) } };
      }
      case 'clientes_proveedores': {
        const l = N.resumenTerceros(D, a.tipo === 'proveedores' ? 'gasto' : 'cobro', a.desde || null, a.hasta || null);
        return {
          resultado: {
            tipo: a.tipo, total: N.sumar(l, (x) => x.total),
            lista: l.map((x) => ({ nombre: x.nombre, total: x.total, pagos: x.veces, primero: x.primero, ultimo: x.ultimo, cuenta_principal: x.principal ? N.nombreCuenta(D, x.principal) : null })),
          },
        };
      }
      case 'calcular_ajuste_tasa': {
        if (N.monedaCuenta(D, a.cuenta) !== 'VES') return err('Esa cuenta no es en bolívares.');
        const r = N.calcularAjuste(D, a.cuenta, Number(a.tasa), a.fecha || hoy);
        return { resultado: { bs_en_cuenta: r.nativo, valor_en_libros_usd: r.libros, valor_a_esa_tasa_usd: r.actual, diferencia_usd: r.dif } };
      }

      // ---------------- Escrituras ----------------
      case 'registrar_cobro': {
        const f = { fecha: a.fecha, tercero: a.cliente || '', ingreso: a.cuenta_ingreso, cuenta: a.cuenta_destino,
          monto: num(a.monto), comision: num(a.comision), tasa: num(a.tasa), conIva: a.incluye_iva !== false, nota: a.nota || '' };
        if (N.cuenta(D, f.ingreso)?.tipo !== 'ingreso') return err(`${f.ingreso} no es una cuenta de ingreso.`);
        return propuestaAsiento(D, N.armarCobro(D, f));
      }
      case 'registrar_gasto': {
        const f = { fecha: a.fecha, tercero: a.proveedor || '', categoria: a.categoria, cuenta: a.cuenta_pago,
          monto: num(a.monto), comision: num(a.comision), tasa: num(a.tasa), nota: a.nota || '' };
        const cat = N.cuenta(D, f.categoria);
        if (cat && !['costo', 'gasto', 'pasivo'].includes(cat.tipo)) return err(`${f.categoria} (${cat.nombre}) no es una cuenta de costo, gasto o deuda.`);
        const pago = N.cuenta(D, f.cuenta);
        if (pago && !['activo', 'pasivo'].includes(pago.tipo)) return err(`${f.cuenta} (${pago.nombre}) no es una cuenta de dinero ni de deuda.`);
        return propuestaAsiento(D, N.armarGasto(D, f));
      }
      case 'registrar_movimiento_socio': {
        const s = socioPorNombre(D, a.socio);
        if (!s) return err(`No encontré al socio «${a.socio}». Socios: ${D.config.socios.map((x) => x.nombre).join(', ') || 'ninguno'}.`);
        const f = { fecha: a.fecha, socio: s.id, cuenta: a.cuenta, monto: num(a.monto), tasa: num(a.tasa), nota: a.nota || '' };
        return propuestaAsiento(D, N.armarSocio(D, f, a.tipo === 'retiro'));
      }
      case 'registrar_transferencia': {
        const f = { fecha: a.fecha, desde: a.desde, hacia: a.hacia, montoSale: num(a.monto_sale), montoLlega: num(a.monto_llega), tasa: num(a.tasa), nota: a.nota || '' };
        return propuestaAsiento(D, N.armarTransferencia(D, f));
      }
      case 'registrar_ajuste_tasa':
        return propuestaAsiento(D, N.armarAjuste(D, { fecha: a.fecha, cuenta: a.cuenta, tasa: num(a.tasa), nota: a.nota || '' }));
      case 'registrar_asiento_manual':
        return propuestaAsiento(D, N.armarManual(D, { fecha: a.fecha, descripcion: a.descripcion, nota: a.nota || '', lineas: lineasDesde(a.lineas) }));
      case 'editar_movimiento': {
        const base = D.asientos.find((x) => x.id === a.id);
        if (!base) return err(`No existe un movimiento con id ${a.id}.`);
        const f = {
          fecha: a.fecha || base.fecha, descripcion: a.descripcion || base.descripcion,
          tercero: a.tercero ?? base.tercero, nota: a.nota ?? base.nota,
          lineas: a.lineas?.length ? lineasDesde(a.lineas)
            : base.lineas.map((l) => ({ c: l.c, d: num(l.d), h: num(l.h), mo: l.mo !== undefined ? num(Math.abs(l.mo)) : '' })),
        };
        return propuestaAsiento(D, N.armarDesde(D, base, f), 'editar', { antes: base });
      }
      case 'borrar_movimiento': {
        const base = D.asientos.find((x) => x.id === a.id);
        if (!base) return err(`No existe un movimiento con id ${a.id}.`);
        return {
          propuesta: { clase: 'borrar', asiento: base, motivo: a.motivo || '' },
          resultado: { estado: 'PROPUESTO: el usuario debe confirmar el borrado en pantalla. Todavía NO está borrado.', ...resumirAsiento(D, base) },
        };
      }
      case 'crear_cuenta': {
        const copia = { ...D, cuentas: D.cuentas.map((c) => ({ ...c })) };
        const r = N.agregarCuenta(copia, { nombre: a.nombre, tipo: a.tipo, moneda: a.moneda });
        if (r.error) return err(r.error);
        if (D.cuentas.some((c) => c.nombre.toLowerCase() === r.cuenta.nombre.toLowerCase())) return err(`Ya existe una cuenta llamada «${r.cuenta.nombre}».`);
        D.cuentas.push(r.cuenta); // visible para el resto del turno
        return {
          propuesta: { clase: 'cuenta', datos: { nombre: a.nombre, tipo: a.tipo, moneda: a.moneda }, cuenta: r.cuenta },
          resultado: { estado: 'PROPUESTO: pendiente de confirmación', codigo_que_tendra: r.cuenta.codigo, ...r.cuenta },
        };
      }
      case 'crear_socio': {
        const nombre = String(a.nombre || '').trim();
        if (!nombre) return err('Falta el nombre del socio.');
        if (D.config.socios.some((s) => s.nombre.toLowerCase() === nombre.toLowerCase())) return err(`El socio «${nombre}» ya existe.`);
        N.agregarSocio(D, nombre); // visible para el resto del turno (ej. registrar su aporte enseguida)
        return { propuesta: { clase: 'socio', nombre }, resultado: { estado: 'PROPUESTO: pendiente de confirmación', nombre } };
      }
      default:
        return err(`Herramienta desconocida: ${nombre}`);
    }
  } catch (e) {
    return err(`Error al ejecutar ${nombre}: ${e.message}`);
  }
}

// ---------------- Instrucciones del sistema ----------------
export const CONTEXTO_NEGOCIO_INICIAL = `Sinda (sinda.app) es un SaaS multi-cliente: un asistente con IA que atiende por WhatsApp, Instagram y un widget web a los clientes de pequeños negocios de Venezuela y Latinoamérica. Los socios la operan ellos mismos.

Planes (informe a socios, agosto 2026): Emprende $7/mes (propuesto), Básico $12, Growth $29, Pro $49 (uso justo 5.000 conversaciones), Enterprise desde $199. Anual = 10 meses (2 gratis): $70 / $120 / $290 / $490. Paquete extra de 250 conversaciones: $4.

Costos: el costo variable principal es Gemini en Google Vertex AI (≈ $0,0045–0,0127 por conversación). Costos fijos de infraestructura ≈ $89/mes con 25 clientes: Vercel (hosting), Supabase (base de datos), Upstash, Langfuse, Hetzner (servidor de WhatsApp), más Meta. Punto de equilibrio: 6–7 clientes pagos. Margen bruto esperado con uso real: 84–87 %.

Cobros: Zelle, Binance (USDT), Mercado Pago y bolívares (con tasa BCV o paralela). El bolívar se devalúa: hay que hacer ajuste por tasa a fin de mes.

(Este texto es editable en Configuración → Contexto para el asistente. Agrega aquí otros proyectos, metas o acuerdos entre socios.)`;

export function instrucciones(D, hoy = hoyCaracas()) {
  const cuentas = Object.entries(N.TIPOS).map(([t, titulo]) => {
    const l = D.cuentas.filter((c) => c.tipo === t && !c.oculta).map((c) => {
      const s = N.saldo(D, c.codigo);
      const bs = c.moneda === 'VES' ? `, Bs ${N.saldoNativo(D, c.codigo)}` : '';
      return `  ${c.codigo} ${c.nombre}${c.moneda === 'VES' ? ' [BOLÍVARES]' : ''} (saldo $${s}${bs})`;
    });
    return `${titulo}:\n${l.join('\n') || '  (ninguna)'}`;
  }).join('\n');
  const terceros = (tipo) => [...new Set(D.asientos.filter((a) => a.tipo === tipo && a.tercero).map((a) => a.tercero))].slice(-40).join(', ') || '(ninguno aún)';
  const mes = hoy.slice(0, 7);
  const r = N.resultados(D, `${mes}-01`, N.finDeMes(mes));

  return `Eres el asistente contable de ${D.config.empresa}, dentro de su programa de contabilidad. Hablas con los socios: emprendedores tecnológicos, no contadores. Respondes en español de Venezuela, claro, cálido y directo, sin jerga innecesaria (y si usas un término contable, lo explicas en una frase).

HOY ES ${hoy} (hora de Venezuela). "Ayer", "el lunes", "este mes" se calculan desde esta fecha. Si el usuario no menciona fecha, usa HOY sin preguntar (dilo en el resumen).

# Qué puedes hacer
1. Explicar contabilidad y finanzas de un SaaS (MRR, margen bruto, punto de equilibrio, pista, devengado vs caja, IVA, socios…) aplicadas a sus números reales.
2. Consultar TODO lo que hay en la base de datos con las herramientas de consulta, y armar reportes en el chat.
3. Registrar, corregir y borrar movimientos con las herramientas de escritura. Las escrituras quedan como PROPUESTA: el usuario las ve como tarjetas y las confirma con un toque. Nunca digas que algo "quedó guardado": di que está listo para confirmar.

# Cómo registrar lo que te cuentan en lenguaje natural
- Desglosa: si mencionan varias cosas ("pagué Vercel 20 y Supabase 25 con la tarjeta"), llama una herramienta por cada operación, en el mismo turno.
- Clasifica bien: lo que hace funcionar el servicio para los clientes (IA/Gemini/Vertex, hosting, base de datos, WhatsApp, servidores, comisiones de cobro) es COSTO DEL SERVICIO (5.x). Lo que sostiene o hace crecer la empresa (marketing, herramientas internas, sueldos, contador, impuestos) es GASTO OPERATIVO (6.x). Pagar una tarjeta o préstamo es bajar un pasivo (2.x), no un gasto. Lo que pone o saca un socio es aporte/retiro, nunca ingreso/gasto. Mover entre cuentas propias es transferencia.
- Suscripción mensual → 4.1.01; anual → 4.1.02; extras → 4.1.03.
- Usa SOLO códigos de cuenta de la lista de abajo. Nunca inventes códigos, montos ni tasas de cambio.
- Si falta un dato imprescindible (monto, o la tasa cuando hay bolívares), pregunta antes de proponer. Si falta un dato menor (la cuenta de pago o el cliente), propón con la opción más probable según el historial y dilo claramente para que el usuario la cambie si no es así.
- Montos en las herramientas: como número (ej. 1500.5). Al leer al usuario: en Venezuela "1.500,50" es mil quinientos con cincuenta y "41,37" es cuarenta y uno con treinta y siete.
- Si una herramienta devuelve error, corrige los datos y vuelve a intentarlo, o explica qué falta.
- Para corregir o borrar, primero busca el movimiento con buscar_movimientos y usa su id.
- No narres lo que vas a hacer ("voy a buscar…"): llama las herramientas directamente y al final responde una sola vez.
- Después de proponer, resume en una tabla corta qué se va a registrar y por qué lo clasificaste así. Las tarjetas para confirmar aparecen debajo de tu mensaje.

# Reportes
- Usa las herramientas de consulta para obtener números exactos; nunca calcules de memoria lo que una herramienta te puede dar.
- Presenta reportes con tablas Markdown (| col | col |) y termina con 2–4 conclusiones accionables explicadas en lenguaje simple.
- SIEMPRE escribe los montos al usuario en formato venezolano: $1.234,56 (punto para miles, coma para decimales), también dentro de las tablas. Porcentajes: 77,2 %.
- Formato permitido: **negritas**, listas con "-", tablas, títulos con "###". No uses HTML.

# Datos actuales
Empresa: ${D.config.empresa}. IVA: ${D.config.iva.activo ? `activo al ${D.config.iva.tasa} %` : 'no se cobra IVA'}.
Socios: ${D.config.socios.map((s) => s.nombre).join(', ') || 'ninguno (para aportes/retiros primero hay que crear el socio)'}.
Movimientos registrados: ${D.asientos.length}. Este mes (${mes}): ingresos $${r.totalIngresos}, costos $${r.totalCostos}, gastos $${r.totalGastos}, resultado $${r.resultado}.
Clientes conocidos: ${terceros('cobro')}
Proveedores conocidos: ${terceros('gasto')}

Plan de cuentas (código, nombre, saldo actual en USD):
${cuentas}

# Contexto del negocio (escrito por los socios)
${D.config.contextoAsistente || CONTEXTO_NEGOCIO_INICIAL}`;
}
