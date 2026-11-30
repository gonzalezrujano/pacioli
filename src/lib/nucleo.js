// Núcleo contable: reglas de partida doble, armado de asientos y reportes.
// No toca la pantalla: lo usan las páginas (navegador), el servidor (validación) y las pruebas.
  // ---------- Dinero ----------
  // Todo se guarda en USD con 2 decimales. Para no acumular errores de coma flotante
  // las sumas se hacen en centavos (enteros).
  const r2 = (x) => Math.round((Number(x) || 0) * 100) / 100;
  const cents = (x) => Math.round((Number(x) || 0) * 100);
  const sumar = (arr, f) => arr.reduce((s, x) => s + cents(f(x)), 0) / 100;

  // ---------- Plan de cuentas inicial ----------
  // tipo: activo | pasivo | patrimonio | ingreso | costo | gasto
  const CUENTAS_BASE = [
    // 1 · Activo: lo que la empresa TIENE
    { codigo: '1.1.01', nombre: 'Zelle', tipo: 'activo', moneda: 'USD' },
    { codigo: '1.1.02', nombre: 'Binance (USDT)', tipo: 'activo', moneda: 'USD' },
    { codigo: '1.1.03', nombre: 'Mercado Pago', tipo: 'activo', moneda: 'USD' },
    { codigo: '1.1.04', nombre: 'Banco en bolívares', tipo: 'activo', moneda: 'VES' },
    { codigo: '1.1.05', nombre: 'Efectivo en dólares', tipo: 'activo', moneda: 'USD' },
    { codigo: '1.2.01', nombre: 'Cuentas por cobrar a clientes', tipo: 'activo', moneda: 'USD' },
    // 2 · Pasivo: lo que la empresa DEBE
    { codigo: '2.1.01', nombre: 'IVA por pagar', tipo: 'pasivo', moneda: 'USD' },
    { codigo: '2.1.02', nombre: 'Tarjeta de crédito / cuentas por pagar', tipo: 'pasivo', moneda: 'USD' },
    { codigo: '2.1.03', nombre: 'Préstamos por pagar', tipo: 'pasivo', moneda: 'USD' },
    // 3 · Patrimonio: lo que es de los socios (las cuentas por socio se crean en Configuración)
    // 4 · Ingresos
    { codigo: '4.1.01', nombre: 'Suscripciones mensuales', tipo: 'ingreso' },
    { codigo: '4.1.02', nombre: 'Suscripciones anuales', tipo: 'ingreso' },
    { codigo: '4.1.03', nombre: 'Paquetes extra y otros servicios', tipo: 'ingreso' },
    { codigo: '4.2.01', nombre: 'Ganancia en cambio de moneda', tipo: 'ingreso' },
    { codigo: '4.2.02', nombre: 'Otros ingresos', tipo: 'ingreso' },
    // 5 · Costo del servicio: lo que cuesta hacer funcionar Sinda para los clientes
    { codigo: '5.1.01', nombre: 'IA (Google Vertex / Gemini)', tipo: 'costo' },
    { codigo: '5.1.02', nombre: 'Hosting (Vercel)', tipo: 'costo' },
    { codigo: '5.1.03', nombre: 'Base de datos (Supabase)', tipo: 'costo' },
    { codigo: '5.1.04', nombre: 'Otros servicios técnicos (Upstash, Langfuse, Hetzner…)', tipo: 'costo' },
    { codigo: '5.1.05', nombre: 'WhatsApp / Meta', tipo: 'costo' },
    { codigo: '5.1.06', nombre: 'Comisiones de cobro (Binance, Mercado Pago…)', tipo: 'costo' },
    // 6 · Gastos operativos: lo que cuesta mantener y hacer crecer la empresa
    { codigo: '6.1.01', nombre: 'Marketing y publicidad', tipo: 'gasto' },
    { codigo: '6.1.02', nombre: 'Herramientas y software interno', tipo: 'gasto' },
    { codigo: '6.1.03', nombre: 'Sueldos y honorarios', tipo: 'gasto' },
    { codigo: '6.1.04', nombre: 'Servicios profesionales (contador, legal)', tipo: 'gasto' },
    { codigo: '6.1.05', nombre: 'Comisiones bancarias y de cambio', tipo: 'gasto' },
    { codigo: '6.1.06', nombre: 'Pérdida en cambio de moneda', tipo: 'gasto' },
    { codigo: '6.1.07', nombre: 'Impuestos y tasas', tipo: 'gasto' },
    { codigo: '6.1.99', nombre: 'Otros gastos', tipo: 'gasto' },
  ];

  const CTA = {
    IVA: '2.1.01',
    COMISION_COBRO: '5.1.06',
    COMISION_BANCARIA: '6.1.05',
    PERDIDA_CAMBIO: '6.1.06',
    GANANCIA_CAMBIO: '4.2.01',
    SUSC_MENSUAL: '4.1.01',
    SUSC_ANUAL: '4.1.02',
  };

  const TIPOS = {
    activo: 'Activo',
    pasivo: 'Pasivo',
    patrimonio: 'Patrimonio',
    ingreso: 'Ingresos',
    costo: 'Costo del servicio',
    gasto: 'Gastos operativos',
  };

  function datosIniciales() {
    return {
      version: 1,
      config: { empresa: 'Sinda', iva: { activo: false, tasa: 16 }, socios: [] },
      cuentas: CUENTAS_BASE.map((c) => ({ ...c })),
      asientos: [],
    };
  }

  // ---------- Cuentas ----------
  const cuenta = (D, cod) => D.cuentas.find((c) => c.codigo === cod);
  const nombreCuenta = (D, cod) => (cuenta(D, cod) || { nombre: cod }).nombre;
  const monedaCuenta = (D, cod) => (cuenta(D, cod) || {}).moneda || 'USD';

  // Naturaleza: hacia qué lado "crece" la cuenta.
  // Deudora (crece con el DEBE): activos, costos, gastos y los retiros de socios.
  // Acreedora (crece con el HABER): pasivos, patrimonio, ingresos.
  function esDeudora(c) {
    if (!c) return true;
    if (c.tipo === 'patrimonio') return !!c.retiro;
    return c.tipo === 'activo' || c.tipo === 'costo' || c.tipo === 'gasto';
  }

  function siguienteCodigo(D, prefijo) {
    const usados = D.cuentas
      .filter((c) => c.codigo.startsWith(prefijo + '.'))
      .map((c) => Number(c.codigo.slice(prefijo.length + 1)))
      .filter((n) => n < 99);
    const n = (usados.length ? Math.max(...usados) : 0) + 1;
    return `${prefijo}.${String(n).padStart(2, '0')}`;
  }

  const PREFIJO_TIPO = { activo: '1.1', pasivo: '2.1', ingreso: '4.2', costo: '5.1', gasto: '6.1' };

  function agregarCuenta(D, { nombre, tipo, moneda }) {
    nombre = String(nombre || '').trim();
    if (!nombre) return { error: 'Escribe un nombre para la cuenta.' };
    if (!PREFIJO_TIPO[tipo]) return { error: 'Tipo de cuenta inválido.' };
    const c = { codigo: siguienteCodigo(D, PREFIJO_TIPO[tipo]), nombre, tipo };
    if (tipo === 'activo' || tipo === 'pasivo') c.moneda = moneda === 'VES' ? 'VES' : 'USD';
    D.cuentas.push(c);
    D.cuentas.sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }));
    return { cuenta: c };
  }

  function agregarSocio(D, nombre) {
    nombre = String(nombre || '').trim();
    if (!nombre) return { error: 'Escribe el nombre del socio.' };
    const id = 's' + Date.now().toString(36);
    D.config.socios.push({ id, nombre });
    D.cuentas.push({ codigo: siguienteCodigo(D, '3.1'), nombre: `Aportes de ${nombre}`, tipo: 'patrimonio', socio: id });
    D.cuentas.push({ codigo: siguienteCodigo(D, '3.2'), nombre: `Retiros de ${nombre}`, tipo: 'patrimonio', socio: id, retiro: true });
    D.cuentas.sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }));
    return { id };
  }

  function renombrarSocio(D, id, nombre) {
    const s = D.config.socios.find((x) => x.id === id);
    if (!s || !nombre.trim()) return;
    s.nombre = nombre.trim();
    for (const c of D.cuentas) {
      if (c.socio === id) c.nombre = `${c.retiro ? 'Retiros' : 'Aportes'} de ${s.nombre}`;
    }
  }

  const cuentaSocio = (D, id, retiro) =>
    D.cuentas.find((c) => c.socio === id && !!c.retiro === !!retiro);

  const cuentaUsada = (D, cod) => D.asientos.some((a) => a.lineas.some((l) => l.c === cod));

  // ---------- Saldos ----------
  function enRango(fecha, desde, hasta) {
    return (!desde || fecha >= desde) && (!hasta || fecha <= hasta);
  }

  // Saldo en USD con el signo "natural" de la cuenta (positivo = normal).
  function saldo(D, cod, desde, hasta) {
    const c = cuenta(D, cod);
    let total = 0;
    for (const a of D.asientos) {
      if (!enRango(a.fecha, desde, hasta)) continue;
      for (const l of a.lineas) if (l.c === cod) total += cents(l.d) - cents(l.h);
    }
    return (esDeudora(c) ? total : -total) / 100;
  }

  // Saldo en la moneda propia de la cuenta (ej. bolívares).
  function saldoNativo(D, cod, hasta) {
    if (monedaCuenta(D, cod) === 'USD') return saldo(D, cod, null, hasta);
    let total = 0;
    for (const a of D.asientos) {
      if (hasta && a.fecha > hasta) continue;
      for (const l of a.lineas) if (l.c === cod) total += cents(l.mo);
    }
    return total / 100;
  }

  // ---------- Armado de asientos ----------
  // Cada formulario de la app termina aquí. Devuelven { asiento } o { error }.

  const num = (v) => {
    if (v === '' || v === null || v === undefined) return 0;
    const n = Number(String(v).replace(',', '.'));
    return Number.isFinite(n) ? n : NaN;
  };

  // Convierte un monto en la moneda de la cuenta a USD.
  function aUSD(monto, moneda, tasa) {
    return moneda === 'VES' ? r2(monto / tasa) : r2(monto);
  }

  function validarBase(f) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.fecha || '')) return 'Indica la fecha.';
    return null;
  }

  function validarTasa(moneda, tasa) {
    if (moneda !== 'VES') return null;
    if (!(tasa > 0)) return 'Indica la tasa de cambio (bolívares por cada dólar).';
    return null;
  }

  function nuevoAsiento(tipo, f, lineas, extra = {}) {
    return {
      id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      fecha: f.fecha,
      tipo,
      descripcion: extra.descripcion || '',
      tercero: (f.tercero || '').trim(),
      nota: (f.nota || '').trim(),
      ...(extra.original ? { original: extra.original } : {}),
      lineas: lineas.filter((l) => cents(l.d) !== 0 || cents(l.h) !== 0 || (l.mo !== undefined && cents(l.mo) !== 0)),
      creado: new Date().toISOString(),
    };
  }

  // Línea de una cuenta de dinero: guarda el monto en su moneda (mo) si no es USD.
  function lineaDinero(D, cod, usdDebe, usdHaber, nativo) {
    const l = { c: cod, d: r2(usdDebe), h: r2(usdHaber) };
    if (monedaCuenta(D, cod) !== 'USD') l.mo = r2(nativo);
    return l;
  }

  // Cobro a un cliente.
  // f: fecha, tercero (cliente), ingreso (cuenta), cuenta (dónde entró), monto, comision, tasa, conIva, nota
  function armarCobro(D, f) {
    const err = validarBase(f);
    if (err) return { error: err };
    if (!cuenta(D, f.cuenta)) return { error: 'Elige la cuenta donde entró el dinero.' };
    if (!cuenta(D, f.ingreso)) return { error: 'Elige el tipo de ingreso.' };
    const moneda = monedaCuenta(D, f.cuenta);
    const monto = num(f.monto), comision = num(f.comision), tasa = num(f.tasa);
    if (!(monto > 0)) return { error: 'El monto cobrado debe ser mayor que cero.' };
    if (!(comision >= 0) || comision >= monto) return { error: 'La comisión debe ser cero o menor que el monto.' };
    const et = validarTasa(moneda, tasa);
    if (et) return { error: et };

    const brutoUSD = aUSD(monto, moneda, tasa);
    const comUSD = aUSD(comision, moneda, tasa);
    const netoUSD = r2(brutoUSD - comUSD);
    let baseUSD = brutoUSD, ivaUSD = 0;
    if (f.conIva && D.config.iva.activo) {
      baseUSD = r2(brutoUSD / (1 + D.config.iva.tasa / 100));
      ivaUSD = r2(brutoUSD - baseUSD);
    }
    const lineas = [
      lineaDinero(D, f.cuenta, netoUSD, 0, monto - comision),
      { c: CTA.COMISION_COBRO, d: comUSD, h: 0 },
      { c: f.ingreso, d: 0, h: baseUSD },
      { c: CTA.IVA, d: 0, h: ivaUSD },
    ];
    return {
      asiento: nuevoAsiento('cobro', f, lineas, {
        descripcion: `Cobro${f.tercero ? ' a ' + f.tercero.trim() : ''} · ${nombreCuenta(D, f.ingreso)}`,
        original: moneda !== 'USD' ? { moneda, monto, tasa } : null,
      }),
    };
  }

  // Pago de un gasto, costo o deuda.
  // f: fecha, tercero (proveedor), categoria (cuenta de gasto/costo/pasivo), cuenta (con qué se pagó), monto, comision, tasa, nota
  function armarGasto(D, f) {
    const err = validarBase(f);
    if (err) return { error: err };
    if (!cuenta(D, f.categoria)) return { error: 'Elige en qué se gastó.' };
    if (!cuenta(D, f.cuenta)) return { error: 'Elige con qué cuenta se pagó.' };
    if (f.categoria === f.cuenta) return { error: 'La categoría y la cuenta de pago no pueden ser la misma.' };
    const moneda = monedaCuenta(D, f.cuenta);
    const monto = num(f.monto), comision = num(f.comision), tasa = num(f.tasa);
    if (!(monto > 0)) return { error: 'El monto debe ser mayor que cero.' };
    if (!(comision >= 0)) return { error: 'La comisión no puede ser negativa.' };
    const et = validarTasa(moneda, tasa);
    if (et) return { error: et };

    const montoUSD = aUSD(monto, moneda, tasa);
    const comUSD = aUSD(comision, moneda, tasa);
    const lineas = [
      { c: f.categoria, d: montoUSD, h: 0 },
      { c: CTA.COMISION_BANCARIA, d: comUSD, h: 0 },
      lineaDinero(D, f.cuenta, 0, r2(montoUSD + comUSD), -(monto + comision)),
    ];
    return {
      asiento: nuevoAsiento('gasto', f, lineas, {
        descripcion: `Pago${f.tercero ? ' a ' + f.tercero.trim() : ''} · ${nombreCuenta(D, f.categoria)}`,
        original: moneda !== 'USD' ? { moneda, monto, tasa } : null,
      }),
    };
  }

  // Aporte (retiro = false) o retiro (retiro = true) de un socio.
  // f: fecha, socio, cuenta, monto, tasa, nota
  function armarSocio(D, f, retiro) {
    const err = validarBase(f);
    if (err) return { error: err };
    const s = D.config.socios.find((x) => x.id === f.socio);
    if (!s) return { error: 'Elige el socio.' };
    if (!cuenta(D, f.cuenta)) return { error: 'Elige la cuenta.' };
    const moneda = monedaCuenta(D, f.cuenta);
    const monto = num(f.monto), tasa = num(f.tasa);
    if (!(monto > 0)) return { error: 'El monto debe ser mayor que cero.' };
    const et = validarTasa(moneda, tasa);
    if (et) return { error: et };
    const usd = aUSD(monto, moneda, tasa);
    const cs = cuentaSocio(D, s.id, retiro);
    const lineas = retiro
      ? [{ c: cs.codigo, d: usd, h: 0 }, lineaDinero(D, f.cuenta, 0, usd, -monto)]
      : [lineaDinero(D, f.cuenta, usd, 0, monto), { c: cs.codigo, d: 0, h: usd }];
    return {
      asiento: nuevoAsiento(retiro ? 'retiro' : 'aporte', { ...f, tercero: s.nombre }, lineas, {
        descripcion: `${retiro ? 'Retiro' : 'Aporte'} de ${s.nombre}`,
        original: moneda !== 'USD' ? { moneda, monto, tasa } : null,
      }),
    };
  }

  // Transferencia o cambio de moneda entre dos cuentas propias.
  // f: fecha, desde, montoSale, hacia, montoLlega, tasa, nota
  function armarTransferencia(D, f) {
    const err = validarBase(f);
    if (err) return { error: err };
    if (!cuenta(D, f.desde) || !cuenta(D, f.hacia)) return { error: 'Elige ambas cuentas.' };
    if (f.desde === f.hacia) return { error: 'Las cuentas de origen y destino deben ser distintas.' };
    const mDesde = monedaCuenta(D, f.desde), mHacia = monedaCuenta(D, f.hacia);
    const sale = num(f.montoSale), llega = num(f.montoLlega), tasa = num(f.tasa);
    if (!(sale > 0) || !(llega > 0)) return { error: 'Indica cuánto salió y cuánto llegó.' };
    const et = validarTasa(mDesde === 'VES' || mHacia === 'VES' ? 'VES' : 'USD', tasa);
    if (et) return { error: et };
    const usdSale = aUSD(sale, mDesde, tasa);
    const usdLlega = aUSD(llega, mHacia, tasa);
    const dif = r2(usdSale - usdLlega); // > 0: se perdió en comisiones o cambio
    const lineas = [
      lineaDinero(D, f.hacia, usdLlega, 0, llega),
      dif > 0 ? { c: CTA.COMISION_BANCARIA, d: dif, h: 0 } : { c: CTA.GANANCIA_CAMBIO, d: 0, h: -dif },
      lineaDinero(D, f.desde, 0, usdSale, -sale),
    ];
    return {
      asiento: nuevoAsiento('transferencia', f, lineas, {
        descripcion: `Transferencia ${nombreCuenta(D, f.desde)} → ${nombreCuenta(D, f.hacia)}`,
        original: mDesde !== 'USD' || mHacia !== 'USD' ? { moneda: 'VES', tasa } : null,
      }),
    };
  }

  // Ajuste por tipo de cambio: revalúa una cuenta en bolívares a la tasa actual.
  // f: fecha, cuenta, tasa, nota
  function calcularAjuste(D, cod, tasa, hasta) {
    const nativo = saldoNativo(D, cod, hasta);
    const libros = saldo(D, cod, null, hasta);
    const actual = tasa > 0 ? r2(nativo / tasa) : 0;
    return { nativo, libros, actual, dif: r2(actual - libros) };
  }

  function armarAjuste(D, f) {
    const err = validarBase(f);
    if (err) return { error: err };
    if (monedaCuenta(D, f.cuenta) === 'USD') return { error: 'Elige una cuenta en bolívares.' };
    const tasa = num(f.tasa);
    if (!(tasa > 0)) return { error: 'Indica la tasa de cambio de hoy.' };
    const { dif } = calcularAjuste(D, f.cuenta, tasa, f.fecha);
    if (cents(dif) === 0) return { error: 'No hay diferencia que ajustar: el saldo ya está valuado a esa tasa.' };
    const lineas = dif < 0
      ? [{ c: CTA.PERDIDA_CAMBIO, d: -dif, h: 0 }, { c: f.cuenta, d: 0, h: -dif, mo: 0 }]
      : [{ c: f.cuenta, d: dif, h: 0, mo: 0 }, { c: CTA.GANANCIA_CAMBIO, d: 0, h: dif }];
    return {
      asiento: nuevoAsiento('ajuste', f, lineas, {
        descripcion: `Ajuste por tipo de cambio · ${nombreCuenta(D, f.cuenta)}`,
        original: { moneda: 'VES', tasa },
      }),
    };
  }

  // Asiento manual: el usuario escribe las líneas.
  // f: fecha, descripcion, lineas: [{c, d, h, mo}]
  function armarManual(D, f) {
    const err = validarBase(f);
    if (err) return { error: err };
    if (!String(f.descripcion || '').trim()) return { error: 'Escribe una descripción.' };
    const lineas = [];
    for (const l of f.lineas || []) {
      if (!l.c) continue;
      const d = num(l.d), h = num(l.h);
      if (!(d >= 0) || !(h >= 0)) return { error: 'Los montos no pueden ser negativos.' };
      if (d > 0 && h > 0) return { error: 'Cada línea va al Debe o al Haber, no a ambos.' };
      if (d === 0 && h === 0) continue;
      const linea = { c: l.c, d: r2(d), h: r2(h) };
      if (monedaCuenta(D, l.c) !== 'USD') {
        const mo = num(l.mo);
        if (!Number.isFinite(mo)) return { error: 'Monto en bolívares inválido.' };
        linea.mo = r2(d > 0 ? Math.abs(mo) : -Math.abs(mo));
      }
      lineas.push(linea);
    }
    if (lineas.length < 2) return { error: 'Un asiento necesita al menos dos líneas.' };
    const debe = sumar(lineas, (l) => l.d), haber = sumar(lineas, (l) => l.h);
    if (cents(debe) !== cents(haber)) return { error: `No cuadra: Debe ${debe.toFixed(2)} ≠ Haber ${haber.toFixed(2)}.` };
    return { asiento: nuevoAsiento('manual', f, lineas, { descripcion: String(f.descripcion).trim() }) };
  }

  // ---------- Reportes ----------
  const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

  function finDeMes(ym) {
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(y, m, 0).getDate();
    return `${ym}-${String(d).padStart(2, '0')}`;
  }

  // Resumen de resultados entre dos fechas.
  function resultados(D, desde, hasta) {
    const por = (tipo) =>
      D.cuentas.filter((c) => c.tipo === tipo).map((c) => ({ ...c, monto: saldo(D, c.codigo, desde, hasta) }));
    const ingresos = por('ingreso'), costos = por('costo'), gastos = por('gasto');
    const tIng = sumar(ingresos, (c) => c.monto);
    const tCos = sumar(costos, (c) => c.monto);
    const tGas = sumar(gastos, (c) => c.monto);
    const margen = r2(tIng - tCos);
    return {
      ingresos, costos, gastos,
      totalIngresos: tIng, totalCostos: tCos, totalGastos: tGas,
      margenBruto: margen,
      margenPct: tIng > 0 ? (margen / tIng) * 100 : null,
      resultado: r2(margen - tGas),
    };
  }

  // Balance general a una fecha.
  function balance(D, hasta) {
    const por = (filtro) => D.cuentas.filter(filtro).map((c) => ({ ...c, monto: saldo(D, c.codigo, null, hasta) }));
    const activos = por((c) => c.tipo === 'activo');
    const pasivos = por((c) => c.tipo === 'pasivo');
    const aportes = por((c) => c.tipo === 'patrimonio' && !c.retiro);
    const retiros = por((c) => c.tipo === 'patrimonio' && c.retiro);
    const acumulado = resultados(D, null, hasta).resultado;
    const tAct = sumar(activos, (c) => c.monto);
    const tPas = sumar(pasivos, (c) => c.monto);
    const tPat = r2(sumar(aportes, (c) => c.monto) - sumar(retiros, (c) => c.monto) + acumulado);
    return {
      activos, pasivos, aportes, retiros, acumulado,
      totalActivos: tAct, totalPasivos: tPas, totalPatrimonio: tPat,
      cuadra: cents(tAct) === cents(tPas) + cents(tPat),
    };
  }

  function resumenSocios(D, hasta) {
    return D.config.socios.map((s) => {
      const ap = cuentaSocio(D, s.id, false), re = cuentaSocio(D, s.id, true);
      const aportado = ap ? saldo(D, ap.codigo, null, hasta) : 0;
      const retirado = re ? saldo(D, re.codigo, null, hasta) : 0;
      return { ...s, aportado, retirado, neto: r2(aportado - retirado) };
    });
  }

  // Ingreso recurrente mensual (MRR) aproximado de un mes "YYYY-MM":
  // suscripciones mensuales cobradas ese mes + anuales cobradas en los últimos 12 meses / 12.
  function mrr(D, ym) {
    const [y, m] = ym.split('-').map(Number);
    const ini = new Date(y, m - 12, 1);
    const desde12 = `${ini.getFullYear()}-${String(ini.getMonth() + 1).padStart(2, '0')}-01`;
    const mensual = saldo(D, CTA.SUSC_MENSUAL, `${ym}-01`, finDeMes(ym));
    const anual = saldo(D, CTA.SUSC_ANUAL, desde12, finDeMes(ym));
    return r2(mensual + anual / 12);
  }

  function clientesDelMes(D, ym) {
    const set = new Set();
    for (const a of D.asientos) {
      if (a.tipo === 'cobro' && a.fecha.startsWith(ym) && a.tercero) set.add(a.tercero.toLowerCase());
    }
    return set.size;
  }

  // "YYYY-MM" desplazado n meses (n puede ser negativo).
  function sumarMeses(ym, n) {
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(y, m - 1 + n, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  // Serie de los últimos n meses que terminan en ymFin (incluido), del más viejo al más nuevo.
  function serieMensual(D, ymFin, n = 12) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const ym = sumarMeses(ymFin, -i);
      const r = resultados(D, `${ym}-01`, finDeMes(ym));
      out.push({
        ym, ingresos: r.totalIngresos, costos: r.totalCostos, gastos: r.totalGastos,
        egresos: r2(r.totalCostos + r.totalGastos), resultado: r.resultado,
      });
    }
    return out;
  }

  // Pista (runway): cuántos meses aguanta el dinero disponible al ritmo de pérdida reciente.
  // Usa el promedio de los últimos `meses` meses completos anteriores a ymActual,
  // contando solo los meses con movimientos (una empresa nueva no tiene 3 meses de historia).
  function pista(D, ymActual, meses = 3) {
    const caja = sumar(D.cuentas.filter((c) => c.tipo === 'activo' && c.codigo.startsWith('1.1.')), (c) => saldo(D, c.codigo));
    const serie = serieMensual(D, sumarMeses(ymActual, -1), meses).filter((s) => s.ingresos || s.egresos);
    if (!serie.length) return { caja, quemaMensual: 0, meses: null, mesesUsados: 0 };
    const quema = r2(sumar(serie, (s) => -s.resultado) / serie.length); // > 0: pierde dinero cada mes
    return { caja, quemaMensual: quema, meses: quema > 0 ? caja / quema : null, mesesUsados: serie.length };
  }

  // Libro mayor de una cuenta: cada movimiento con su saldo acumulado.
  function mayor(D, cod, desde, hasta) {
    const c = cuenta(D, cod);
    const signo = esDeudora(c) ? 1 : -1;
    const dia = (f) => {
      if (!f) return null;
      const [y, m, d] = f.split('-').map(Number);
      const x = new Date(y, m - 1, d - 1);
      return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    };
    const inicial = desde ? saldo(D, cod, null, dia(desde)) : 0;
    let acum = cents(inicial);
    const movimientos = [];
    const orden = [...D.asientos].sort((a, b) => (a.fecha + (a.creado || '')).localeCompare(b.fecha + (b.creado || '')));
    for (const a of orden) {
      if (!enRango(a.fecha, desde, hasta)) continue;
      for (const l of a.lineas) {
        if (l.c !== cod) continue;
        acum += signo * (cents(l.d) - cents(l.h));
        movimientos.push({ asiento: a, d: l.d, h: l.h, mo: l.mo, saldo: acum / 100 });
      }
    }
    return {
      cuenta: c, saldoInicial: inicial, movimientos, saldoFinal: acum / 100,
      totalDebe: sumar(movimientos, (m) => m.d), totalHaber: sumar(movimientos, (m) => m.h),
    };
  }

  // Resumen por cliente (tipo 'cobro') o proveedor (tipo 'gasto').
  // Monto: lo cobrado bruto (ingreso + IVA) o lo pagado (sin comisiones bancarias).
  function resumenTerceros(D, tipo, desde, hasta) {
    const mapa = new Map();
    for (const a of D.asientos) {
      if (a.tipo !== tipo || !a.tercero || !enRango(a.fecha, desde, hasta)) continue;
      const clave = a.tercero.trim().toLowerCase();
      const t = mapa.get(clave) || { nombre: a.tercero.trim(), total: 0, veces: 0, primero: a.fecha, ultimo: a.fecha, cuentas: {} };
      let monto = 0;
      for (const l of a.lineas) {
        const c = cuenta(D, l.c);
        if (!c) continue;
        if (tipo === 'cobro' && (c.tipo === 'ingreso' || l.c === CTA.IVA)) monto += cents(l.h);
        if (tipo === 'gasto' && l.d > 0 && l.c !== CTA.COMISION_BANCARIA) {
          monto += cents(l.d);
          t.cuentas[l.c] = (t.cuentas[l.c] || 0) + cents(l.d);
        }
        if (tipo === 'cobro' && c.tipo === 'ingreso') t.cuentas[l.c] = (t.cuentas[l.c] || 0) + cents(l.h);
      }
      t.total += monto;
      t.veces += 1;
      if (a.fecha < t.primero) t.primero = a.fecha;
      if (a.fecha > t.ultimo) t.ultimo = a.fecha;
      mapa.set(clave, t);
    }
    return [...mapa.values()]
      .map((t) => {
        const principal = Object.entries(t.cuentas).sort((a, b) => b[1] - a[1])[0];
        return { nombre: t.nombre, total: t.total / 100, veces: t.veces, primero: t.primero, ultimo: t.ultimo,
          principal: principal ? principal[0] : null };
      })
      .sort((a, b) => b.total - a.total);
  }

  // Editar o duplicar un asiento existente desde el formulario de líneas.
  // Editar conserva id, tipo, original y fecha de creación; duplicar crea uno nuevo del mismo tipo.
  function armarDesde(D, base, f, duplicar = false) {
    const r = armarManual(D, f);
    if (r.error) return r;
    const a = r.asiento;
    a.tipo = base.tipo;
    a.tercero = String(f.tercero ?? base.tercero ?? '').trim();
    if (base.original) a.original = { ...base.original };
    if (!duplicar) {
      a.id = base.id;
      a.creado = base.creado || a.creado;
    }
    return { asiento: a };
  }

  // Validación que repite el servidor antes de guardar: nada que no cuadre entra a la base.
  function validarAsiento(D, a) {
    if (!a || typeof a.id !== 'string' || !a.id) return 'Asiento sin id.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.fecha || '')) return 'Fecha inválida.';
    if (!Array.isArray(a.lineas) || a.lineas.length < 2) return 'Un asiento necesita al menos dos líneas.';
    let debe = 0, haber = 0;
    for (const l of a.lineas) {
      if (!cuenta(D, l.c)) return `La cuenta ${l.c} no existe.`;
      const d = Number(l.d) || 0, h = Number(l.h) || 0;
      if (d < 0 || h < 0) return 'Montos negativos no permitidos.';
      debe += cents(d);
      haber += cents(h);
    }
    if (debe !== haber) return `El asiento no cuadra: Debe ${debe / 100} ≠ Haber ${haber / 100}.`;
    return null;
  }

  export const Nucleo = {
    r2, cents, sumar, num, CTA, TIPOS, MESES, CUENTAS_BASE,
    datosIniciales, cuenta, nombreCuenta, monedaCuenta, esDeudora,
    agregarCuenta, agregarSocio, renombrarSocio, cuentaSocio, cuentaUsada,
    saldo, saldoNativo, finDeMes,
    armarCobro, armarGasto, armarSocio, armarTransferencia, armarAjuste, calcularAjuste, armarManual,
    resultados, balance, resumenSocios, mrr, clientesDelMes, validarAsiento,
    sumarMeses, serieMensual, pista, mayor, resumenTerceros, armarDesde,
  };

export default Nucleo;
