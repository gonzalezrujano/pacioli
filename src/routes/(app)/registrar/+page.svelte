<script>
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { browser } from '$app/env';
  import N from '#lib/nucleo.js';
  import { hoy, usd, bs, fechaCorta } from '#lib/formato.js';
  import { api, avisar } from '#lib/api.svelte.js';
  import { TIPOS_MOV } from '#lib/tipos.js';
  import Lineas from '#lib/componentes/Lineas.svelte';
  import Icono from '#lib/componentes/Icono.svelte';

  let { data } = $props();
  const D = $derived(data.datos);

  const OPERACIONES = ['cobro', 'gasto', 'aporte', 'retiro', 'transferencia', 'ajuste', 'manual'];

  const EXPLICA = {
    cobro: 'Entra dinero a una cuenta (Debe) y se reconoce un ingreso (Haber). Si la plataforma cobró comisión, esa parte va a «Comisiones de cobro», que es costo del servicio.',
    gasto: 'Sale dinero de una cuenta (Haber) y se registra el gasto o costo (Debe). Los servicios que hacen funcionar Sinda (IA, hosting, base de datos) van como «costo del servicio»; el resto como gasto operativo.',
    aporte: 'Entra dinero (Debe) y crece lo que el socio tiene invertido en la empresa (Haber). No es un ingreso: es capital.',
    retiro: 'Sale dinero (Haber) y se registra como retiro del socio (Debe). No es un gasto: no reduce la ganancia de la empresa, reduce lo que el socio tiene adentro.',
    transferencia: 'Sale de una cuenta y entra en otra. Si llega menos de lo que salió, la diferencia es comisión o pérdida en el cambio. Si llega más, es ganancia en el cambio.',
    ajuste: 'Los bolívares pierden valor. Este ajuste recalcula cuántos dólares valen hoy los bolívares que tienes, y registra la diferencia como pérdida (o ganancia) en cambio.',
    manual: 'Escribe tú las líneas. La suma del Debe tiene que ser igual a la del Haber. Úsalo solo si ninguna otra opción encaja.',
  };

  // ---------- Modo: nuevo, editar o duplicar ----------
  const idEditar = $derived(page.url.searchParams.get('editar'));
  const idDuplicar = $derived(page.url.searchParams.get('duplicar'));
  const base = $derived(idEditar || idDuplicar ? D.asientos.find((a) => a.id === (idEditar || idDuplicar)) : null);
  const modo = $derived(idEditar ? 'editar' : idDuplicar ? 'duplicar' : 'nuevo');
  const op = $derived(modo === 'nuevo' ? page.url.searchParams.get('op') || 'cobro' : 'manual');

  // Última tasa usada (se recuerda en este navegador)
  const tasaGuardada = () => (browser && localStorage.getItem('conta:tasa')) || '';

  function vacio(op) {
    const b = { fecha: hoy(), tercero: '', nota: '', monto: '', comision: '', tasa: tasaGuardada() };
    if (op === 'cobro') return { ...b, ingreso: N.CTA.SUSC_MENSUAL, cuenta: '1.1.01', conIva: true };
    if (op === 'gasto') return { ...b, categoria: '5.1.01', cuenta: '1.1.01' };
    if (op === 'aporte' || op === 'retiro') return { ...b, socio: D.config.socios[0]?.id || '', cuenta: '1.1.01' };
    if (op === 'transferencia') return { ...b, desde: '1.1.01', hacia: '1.1.02', montoSale: '', montoLlega: '' };
    if (op === 'ajuste') return { ...b, cuenta: D.cuentas.find((c) => c.moneda === 'VES')?.codigo || '' };
    return { ...b, descripcion: '', lineas: [{ c: '', d: '', h: '', mo: '' }, { c: '', d: '', h: '', mo: '' }] };
  }
  const txt = (v) => (v ? String(v).replace('.', ',') : '');
  function desdeAsiento(a, duplicar) {
    return {
      fecha: duplicar ? hoy() : a.fecha, descripcion: a.descripcion, tercero: a.tercero || '', nota: a.nota || '',
      lineas: [...a.lineas.filter((l) => l.d > 0), ...a.lineas.filter((l) => !(l.d > 0))]
        .map((l) => ({ c: l.c, d: txt(l.d), h: txt(l.h), mo: l.mo !== undefined ? txt(Math.abs(l.mo)) : '' })),
    };
  }
  const formulario = () => (base ? desdeAsiento(base, modo === 'duplicar') : vacio(op));

  const clave = $derived(`${op}|${idEditar}|${idDuplicar}|${!!base}`);
  // Se arma ya en el servidor para que el formulario llegue completo; luego se rehace al cambiar de operación.
  let claveActual = untrack(() => clave);
  let f = $state(untrack(formulario));
  let intento = $state(false);
  let guardando = $state(false);
  $effect.pre(() => {
    if (clave !== claveActual) {
      claveActual = clave;
      f = formulario();
      intento = false;
    }
  });

  function construir(op, D, f) {
    if (!f.fecha) return { error: '' };
    if (base) return N.armarDesde(D, base, f, modo === 'duplicar');
    switch (op) {
      case 'cobro': return N.armarCobro(D, f);
      case 'gasto': return N.armarGasto(D, f);
      case 'aporte': return N.armarSocio(D, f, false);
      case 'retiro': return N.armarSocio(D, f, true);
      case 'transferencia': return N.armarTransferencia(D, f);
      case 'ajuste': return N.armarAjuste(D, f);
      default: return N.armarManual(D, f);
    }
  }
  const res = $derived(construir(op, D, f));

  const visibles = $derived(D.cuentas.filter((c) => !c.oculta));
  const deTipo = (t) => visibles.filter((c) => c.tipo === t);
  const cuentasDinero = $derived(deTipo('activo'));
  const esVES = (cod) => N.monedaCuenta(D, cod) === 'VES';
  const pideTasa = $derived(
    !base && (op === 'transferencia' ? esVES(f.desde) || esVES(f.hacia) : op === 'ajuste' || esVES(f.cuenta)),
  );
  const mon = (cod) => (esVES(cod) ? 'Bs' : 'USD');
  const enUSD = (monto, cod) => {
    const m = N.num(monto), t = N.num(f.tasa);
    return esVES(cod) && m > 0 && t > 0 ? usd(N.r2(m / t)) : null;
  };
  const terceros = $derived(
    [...new Set(D.asientos.filter((a) => a.tipo === (op === 'gasto' || base?.tipo === 'gasto' ? 'gasto' : 'cobro') && a.tercero).map((a) => a.tercero))].sort(),
  );
  const ajusteInfo = $derived(
    op === 'ajuste' && f.cuenta ? N.calcularAjuste(D, f.cuenta, N.num(f.tasa), f.fecha) : null,
  );
  const totManual = $derived(
    op === 'manual'
      ? { d: N.sumar(f.lineas || [], (l) => N.num(l.d) || 0), h: N.sumar(f.lineas || [], (l) => N.num(l.h) || 0) }
      : null,
  );
  const cuadra = $derived(totManual && totManual.d > 0 && N.cents(totManual.d) === N.cents(totManual.h));

  function elegir(id) {
    goto(`?op=${id}`, { replace: true, reset: false });
  }

  async function guardar() {
    intento = true;
    const r = construir(op, D, f);
    if (r.error || !r.asiento) return;
    guardando = true;
    try {
      if (modo === 'editar') {
        await api('PUT', '/api/asientos', { asiento: r.asiento });
        avisar('Cambios guardados ✓');
        goto('/diario');
        return;
      }
      await api('POST', '/api/asientos', { asiento: r.asiento });
      if (pideTasa && N.num(f.tasa) > 0) localStorage.setItem('conta:tasa', f.tasa);
      avisar('Guardado ✓ ' + r.asiento.descripcion);
      if (modo === 'duplicar') {
        goto('/diario');
        return;
      }
      const fecha = f.fecha;
      f = { ...vacio(op), fecha, cuenta: f.cuenta ?? vacio(op).cuenta };
      intento = false;
    } catch (e) {
      avisar(e.message, 'error');
    } finally {
      guardando = false;
    }
  }
  function atajo(e) {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      guardar();
    }
  }
</script>

<svelte:window onkeydown={atajo} />

{#if modo !== 'nuevo'}
  <div class="encabezado">
    <div>
      <h1>{modo === 'editar' ? 'Editar movimiento' : 'Duplicar movimiento'}</h1>
      <p class="sub">
        {#if modo === 'editar'}Corrige lo que haga falta. Se mantiene el tipo de movimiento y su tasa original.
        {:else}Se crea un movimiento nuevo igual a este. Revisa la fecha y los montos.{/if}
      </p>
    </div>
    <a href="/diario" class="boton sec"><Icono n="izq" t={16} /> Volver al diario</a>
  </div>
  {#if !base}
    <div class="error"><Icono n="alerta" /> No encontré ese movimiento. Puede que lo hayan borrado.</div>
  {/if}
{:else}
  <div class="encabezado">
    <div>
      <h1>Registrar</h1>
      <p class="sub">Elige qué pasó. El programa arma el asiento contable por ti.</p>
    </div>
  </div>

  <div class="ops" role="tablist" aria-label="Tipo de movimiento">
    {#each OPERACIONES as id}
      {@const o = TIPOS_MOV[id]}
      <button class="op t-{id}" class:sel={op === id} role="tab" aria-selected={op === id} onclick={() => elegir(id)}>
        <span class="ficha"><Icono n={o.icono} t={18} grosor={2.1} /></span>
        <span class="op-texto"><b>{o.titulo}</b><small>{o.desc}</small></span>
      </button>
    {/each}
  </div>
{/if}

{#if modo === 'nuevo' || base}
<div class="formulario">
  <div class="tarjeta principal">
    {#if modo === 'nuevo'}
      <p class="explica"><Icono n="info" t={16} /> <span>{EXPLICA[op]}</span></p>
    {:else}
      <div class="base t-{base.tipo}">
        <span class="ficha"><Icono n={TIPOS_MOV[base.tipo]?.icono || 'manualAsiento'} t={17} grosor={2.1} /></span>
        <div><b>{base.descripcion}</b><div class="ayuda">{fechaCorta(base.fecha)} · {TIPOS_MOV[base.tipo]?.corto || base.tipo}{base.original?.tasa ? ` · tasa ${base.original.tasa}` : ''}</div></div>
      </div>
    {/if}

    {#if (op === 'aporte' || op === 'retiro') && !D.config.socios.length}
      <div class="info"><Icono n="info" /> <div>Primero agrega a los socios en <a href="/config">Configuración</a>.</div></div>
    {/if}

    <div class="fila">
      <div class="campo">
        <label for="fecha">Fecha</label>
        <input id="fecha" type="date" bind:value={f.fecha} />
      </div>

      {#if op === 'cobro'}
        <div class="campo">
          <label for="t">Cliente</label>
          <input id="t" list="terceros" bind:value={f.tercero} placeholder="Nombre del negocio" autocomplete="off" />
        </div>
        <div class="campo">
          <label for="ing">Tipo de ingreso</label>
          <select id="ing" bind:value={f.ingreso}>
            {#each deTipo('ingreso') as c}<option value={c.codigo}>{c.nombre}</option>{/each}
          </select>
        </div>
      {:else if op === 'gasto'}
        <div class="campo">
          <label for="t">Proveedor</label>
          <input id="t" list="terceros" bind:value={f.tercero} placeholder="Ej. Google, Vercel, diseñador…" autocomplete="off" />
        </div>
        <div class="campo">
          <label for="cat">¿En qué se gastó?</label>
          <select id="cat" bind:value={f.categoria}>
            <optgroup label="Costo del servicio (lo que hace funcionar Sinda)">
              {#each deTipo('costo') as c}<option value={c.codigo}>{c.nombre}</option>{/each}
            </optgroup>
            <optgroup label="Gastos operativos">
              {#each deTipo('gasto') as c}<option value={c.codigo}>{c.nombre}</option>{/each}
            </optgroup>
            <optgroup label="Pagar una deuda">
              {#each deTipo('pasivo') as c}<option value={c.codigo}>{c.nombre}</option>{/each}
            </optgroup>
          </select>
        </div>
      {:else if op === 'aporte' || op === 'retiro'}
        <div class="campo">
          <label for="soc">Socio</label>
          <select id="soc" bind:value={f.socio}>
            {#each D.config.socios as s}<option value={s.id}>{s.nombre}</option>{/each}
          </select>
        </div>
      {:else if op === 'manual'}
        <div class="campo ancho2">
          <label for="desc">Descripción</label>
          <input id="desc" bind:value={f.descripcion} placeholder="Qué pasó" />
        </div>
        {#if base && (base.tipo === 'cobro' || base.tipo === 'gasto')}
          <div class="campo">
            <label for="t">{base.tipo === 'cobro' ? 'Cliente' : 'Proveedor'}</label>
            <input id="t" list="terceros" bind:value={f.tercero} autocomplete="off" />
          </div>
        {/if}
      {/if}
    </div>

    {#if op === 'cobro' || op === 'gasto' || op === 'aporte' || op === 'retiro'}
      <div class="fila">
        <div class="campo">
          <label for="cta">
            {op === 'cobro' || op === 'aporte' ? '¿A qué cuenta entró?' : '¿De qué cuenta salió?'}
          </label>
          <select id="cta" bind:value={f.cuenta}>
            <optgroup label="Dinero">
              {#each cuentasDinero as c}<option value={c.codigo}>{c.nombre} ({mon(c.codigo)})</option>{/each}
            </optgroup>
            {#if op === 'gasto'}
              <optgroup label="A crédito">
                {#each deTipo('pasivo').filter((c) => c.codigo !== f.categoria && c.codigo !== N.CTA.IVA) as c}
                  <option value={c.codigo}>{c.nombre} (queda como deuda)</option>
                {/each}
              </optgroup>
            {/if}
          </select>
        </div>
        <div class="campo">
          <label for="monto">Monto ({mon(f.cuenta)})</label>
          <input id="monto" class="grande" inputmode="decimal" bind:value={f.monto} placeholder="0,00" autocomplete="off" />
          <div class="ayuda">
            {#if enUSD(f.monto, f.cuenta)}≈ <b>{enUSD(f.monto, f.cuenta)}</b> · {/if}
            {op === 'cobro' ? 'Lo que pagó el cliente, antes de comisiones.' : ''}
          </div>
        </div>
        {#if op === 'cobro' || op === 'gasto'}
          <div class="campo">
            <label for="com">Comisión ({mon(f.cuenta)}) <span class="opcional">opcional</span></label>
            <input id="com" inputmode="decimal" bind:value={f.comision} placeholder="0" autocomplete="off" />
            <div class="ayuda">
              {op === 'cobro' ? 'Lo que se quedó la plataforma (Binance, Mercado Pago…).' : 'Comisión bancaria extra, si hubo.'}
            </div>
          </div>
        {/if}
      </div>
    {/if}

    {#if op === 'transferencia'}
      <div class="transfer">
        <div class="lado">
          <div class="campo">
            <label for="desde">Sale de</label>
            <select id="desde" bind:value={f.desde}>
              {#each cuentasDinero as c}<option value={c.codigo}>{c.nombre} ({mon(c.codigo)})</option>{/each}
            </select>
          </div>
          <div class="campo">
            <label for="ms">Monto que salió ({mon(f.desde)})</label>
            <input id="ms" class="grande" inputmode="decimal" bind:value={f.montoSale} placeholder="0,00" />
            {#if enUSD(f.montoSale, f.desde)}<div class="ayuda">≈ <b>{enUSD(f.montoSale, f.desde)}</b></div>{/if}
          </div>
        </div>
        <div class="flecha"><Icono n="der" t={22} grosor={2.2} /></div>
        <div class="lado">
          <div class="campo">
            <label for="hacia">Llega a</label>
            <select id="hacia" bind:value={f.hacia}>
              {#each cuentasDinero as c}<option value={c.codigo}>{c.nombre} ({mon(c.codigo)})</option>{/each}
            </select>
          </div>
          <div class="campo">
            <label for="ml">Monto que llegó ({mon(f.hacia)})</label>
            <input id="ml" class="grande" inputmode="decimal" bind:value={f.montoLlega} placeholder="0,00" />
            {#if enUSD(f.montoLlega, f.hacia)}<div class="ayuda">≈ <b>{enUSD(f.montoLlega, f.hacia)}</b></div>{/if}
          </div>
        </div>
      </div>
    {/if}

    {#if op === 'ajuste'}
      <div class="fila">
        <div class="campo">
          <label for="cta">Cuenta en bolívares</label>
          <select id="cta" bind:value={f.cuenta}>
            {#each cuentasDinero.filter((c) => c.moneda === 'VES') as c}<option value={c.codigo}>{c.nombre}</option>{/each}
          </select>
        </div>
      </div>
      {#if ajusteInfo}
        <div class="info">
          <Icono n="ajuste" />
          <div>
            Tienes <b>{bs(ajusteInfo.nativo)}</b>. En los libros valen <b>{usd(ajusteInfo.libros)}</b>.
            {#if N.num(f.tasa) > 0}
              A la tasa de hoy valen <b>{usd(ajusteInfo.actual)}</b>
              → {ajusteInfo.dif < 0 ? 'pérdida' : 'ganancia'} de <b>{usd(Math.abs(ajusteInfo.dif))}</b>.
            {/if}
          </div>
        </div>
      {/if}
    {/if}

    {#if pideTasa}
      <div class="fila">
        <div class="campo">
          <label for="tasa">Tasa de cambio (Bs por 1 USD)</label>
          <input id="tasa" inputmode="decimal" bind:value={f.tasa} placeholder="Ej. 245,50" autocomplete="off" />
          <div class="ayuda">La tasa real a la que se hizo la operación. Se recuerda la última que usaste.</div>
        </div>
      </div>
    {/if}

    {#if op === 'cobro' && D.config.iva.activo}
      <div class="campo">
        <label class="check"><input type="checkbox" bind:checked={f.conIva} /> El monto incluye IVA ({D.config.iva.tasa} %)</label>
      </div>
    {/if}

    {#if op === 'manual'}
      <div class="manual-lineas">
        <div class="ml cab" aria-hidden="true"><span>Cuenta</span><span>Debe (USD)</span><span>Haber (USD)</span><span></span></div>
        {#each f.lineas as l, i}
          <div class="ml">
            <select bind:value={l.c} aria-label="Cuenta">
              <option value="">Elige una cuenta…</option>
              {#each Object.entries(N.TIPOS) as [t, nombre]}
                <optgroup label={nombre}>
                  {#each D.cuentas.filter((c) => c.tipo === t) as c}<option value={c.codigo}>{c.codigo} · {c.nombre}</option>{/each}
                </optgroup>
              {/each}
            </select>
            <input inputmode="decimal" placeholder="Debe" bind:value={l.d} aria-label="Debe" />
            <input inputmode="decimal" placeholder="Haber" bind:value={l.h} aria-label="Haber" />
            <button class="fantasma icono" onclick={() => f.lineas.splice(i, 1)} disabled={f.lineas.length <= 2} aria-label="Quitar línea">
              <Icono n="cerrar" t={16} />
            </button>
            {#if esVES(l.c)}
              <input class="bs" inputmode="decimal" placeholder="Monto en Bs" bind:value={l.mo} aria-label="Monto en bolívares" />
            {/if}
          </div>
        {/each}
        <div class="acciones pie-manual">
          <button class="sec chico" onclick={() => f.lineas.push({ c: '', d: '', h: '', mo: '' })}><Icono n="mas" t={14} grosor={2.4} /> Línea</button>
          <span class="cuadre" class:ok-c={cuadra} class:mal-c={!cuadra && (totManual.d > 0 || totManual.h > 0)}>
            {#if cuadra}<Icono n="check" t={15} grosor={2.6} />{/if}
            Debe {usd(totManual.d)} · Haber {usd(totManual.h)}
            {#if !cuadra && (totManual.d > 0 || totManual.h > 0)} · falta {usd(Math.abs(N.r2(totManual.d - totManual.h)))}{/if}
          </span>
        </div>
        <p class="ayuda">Montos en USD. Para cuentas en bolívares indica también el monto en Bs.</p>
      </div>
    {/if}

    <div class="campo">
      <label for="nota">Nota <span class="opcional">opcional</span></label>
      <input id="nota" bind:value={f.nota} placeholder="Ej. plan Growth noviembre, tasa BCV, nº de referencia…" />
    </div>

    {#if intento && res.error}
      <div class="error"><Icono n="alerta" /> {res.error}</div>
    {/if}

    <div class="guardar">
      <button class="ancho" onclick={guardar} disabled={guardando}>
        {#if guardando}Guardando…{:else}<Icono n="check" t={18} grosor={2.4} /> {modo === 'editar' ? 'Guardar cambios' : 'Guardar'}{/if}
      </button>
      <span class="atajo">o <kbd>⌘</kbd>+<kbd>Enter</kbd></span>
    </div>
  </div>

  <aside class="lado-previa">
    <div class="previa" class:lista={!!res.asiento}>
      <h3><Icono n="libro" t={13} /> Así quedará en la contabilidad</h3>
      {#if res.asiento}
        <Lineas {D} lineas={res.asiento.lineas} />
        <div class="cuadra-ok"><Icono n="check" t={14} grosor={2.6} /> Debe = Haber · {usd(N.sumar(res.asiento.lineas, (l) => l.d))}</div>
      {:else}
        <p class="ayuda">Completa el formulario y aquí verás el asiento: qué cuentas suben y cuáles bajan.</p>
      {/if}
    </div>
  </aside>
</div>
{/if}

<datalist id="terceros">
  {#each terceros as t}<option value={t}></option>{/each}
</datalist>

<style>
  .ops { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-bottom: 18px; }
  @media (min-width: 760px) { .ops { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); } }
  .op {
    background: var(--papel); color: var(--tinta); border: 1px solid var(--linea); text-align: left;
    padding: 11px 12px; font-weight: 400; line-height: 1.3; justify-content: flex-start; align-items: center; gap: 11px;
    box-shadow: var(--sombra);
  }
  .op:hover:not(:disabled) { background: var(--papel-2); border-color: var(--linea-fuerte); }
  .op .ficha { width: 36px; height: 36px; }
  .op-texto { min-width: 0; }
  .op b { display: block; font-size: 14px; }
  .op small { color: var(--suave); font-size: 12px; display: block; }
  .op.sel { border-color: var(--t); background: var(--t-suave); box-shadow: 0 0 0 1px var(--t); }
  .op.sel:hover { background: var(--t-suave); border-color: var(--t); }
  .op.sel .ficha { background: var(--t); color: var(--papel); }
  @media (max-width: 480px) { .op small { display: none; } .op { padding: 9px 10px; } }

  .formulario { display: grid; gap: 16px; align-items: start; }
  @media (min-width: 1100px) {
    .formulario { grid-template-columns: minmax(0, 1fr) 340px; }
    .lado-previa { position: sticky; top: 24px; }
  }
  .principal { padding: 22px; margin: 0; }
  .explica { font-size: 14px; color: var(--suave); margin: 0 0 20px; display: flex; gap: 8px; align-items: start; }
  .explica :global(svg) { flex: none; margin-top: 3px; color: var(--tenue); }
  .base { display: flex; gap: 12px; align-items: center; background: var(--papel-2); border: 1px solid var(--linea); border-radius: 12px; padding: 10px 12px; margin-bottom: 18px; }
  .ancho2 { grid-column: span 2; }
  @media (max-width: 639px) { .ancho2 { grid-column: auto; } }
  .opcional { font-weight: 400; color: var(--tenue); font-size: 12px; margin-left: 4px; }

  .transfer { display: grid; gap: 0 14px; align-items: center; }
  .flecha { display: flex; justify-content: center; color: var(--tenue); transform: rotate(90deg); margin: -8px 0 6px; }
  @media (min-width: 700px) {
    .transfer { grid-template-columns: 1fr auto 1fr; }
    .flecha { transform: none; margin: 0; }
  }
  .lado { background: var(--papel-2); border: 1px solid var(--linea); border-radius: 12px; padding: 14px 14px 0; margin-bottom: 16px; }

  .manual-lineas { margin-bottom: 16px; }
  .ml { display: grid; grid-template-columns: 1fr 1fr auto; gap: 6px; margin-bottom: 8px; align-items: center; }
  .ml select { grid-column: 1 / -1; }
  .ml .bs { grid-column: 1 / -1; }
  .ml.cab { display: none; font-size: 11px; color: var(--suave); text-transform: uppercase; letter-spacing: .04em; font-weight: 600; margin-bottom: 4px; }
  @media (min-width: 760px) {
    .ml { grid-template-columns: minmax(0, 2.2fr) 1fr 1fr auto; }
    .ml.cab { display: grid; }
    .ml select { grid-column: auto; }
    .ml .bs { grid-column: 2 / 4; }
  }
  .pie-manual { justify-content: space-between; margin-top: 4px; }
  .cuadre { font-size: 13px; font-variant-numeric: tabular-nums; display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 999px; background: var(--gris-suave); color: var(--suave); }
  .cuadre.ok-c { background: var(--acento-suave); color: var(--acento); font-weight: 600; }
  .cuadre.mal-c { background: var(--rojo-suave); color: var(--rojo); }

  .guardar { display: flex; flex-direction: column; align-items: center; gap: 6px; margin-top: 6px; }
  .atajo { font-size: 12px; color: var(--tenue); display: none; }
  @media (hover: hover) { .atajo { display: block; } }
  kbd { font-family: var(--texto); font-size: 11px; border: 1px solid var(--linea-fuerte); border-bottom-width: 2px; border-radius: 5px; padding: 0 5px; background: var(--papel-2); }

  .lado-previa .previa { margin: 0; background: var(--papel); border-style: dashed; }
  .previa.lista { border-style: solid; border-color: color-mix(in srgb, var(--acento) 40%, var(--linea)); }
  .cuadra-ok { margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--linea); font-size: 12px; color: var(--acento); font-weight: 600; display: flex; gap: 5px; align-items: center; }
</style>
