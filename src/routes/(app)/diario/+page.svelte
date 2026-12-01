<script>
  import { page } from '$app/state';
  import N from '#lib/nucleo.js';
  import { usd, fechaCorta, mesActual, nombreMes } from '#lib/formato.js';
  import { api, avisar } from '#lib/api.svelte.js';
  import { TIPOS_MOV, tipoMov } from '#lib/tipos.js';
  import Lineas from '#lib/componentes/Lineas.svelte';
  import Icono from '#lib/componentes/Icono.svelte';

  let { data } = $props();
  const D = $derived(data.datos);

  let mes = $state(page.url.searchParams.get('mes') ?? mesActual());
  let cuenta = $state(page.url.searchParams.get('cuenta') || '');
  let tipo = $state('');
  let texto = $state('');

  const lista = $derived(
    D.asientos
      .filter((a) => !mes || a.fecha.startsWith(mes))
      .filter((a) => !cuenta || a.lineas.some((l) => l.c === cuenta))
      .filter((a) => !tipo || a.tipo === tipo)
      .filter((a) => {
        const t = texto.trim().toLowerCase();
        return !t || `${a.descripcion} ${a.tercero} ${a.nota}`.toLowerCase().includes(t);
      })
      .sort((a, b) => (b.fecha + b.creado).localeCompare(a.fecha + a.creado)),
  );
  // Agrupados por día
  const dias = $derived.by(() => {
    const g = [];
    for (const a of lista) {
      if (!g.length || g.at(-1).fecha !== a.fecha) g.push({ fecha: a.fecha, asientos: [] });
      g.at(-1).asientos.push(a);
    }
    return g;
  });
  const monto = (a) => N.sumar(a.lineas, (l) => l.d);
  const totales = $derived({
    entra: N.sumar(lista.filter((a) => a.tipo === 'cobro' || a.tipo === 'aporte'), monto),
    sale: N.sumar(lista.filter((a) => a.tipo === 'gasto' || a.tipo === 'retiro'), monto),
  });
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const diaSemana = (f) => {
    const [y, m, d] = f.split('-').map(Number);
    return DIAS[new Date(y, m - 1, d).getDay()];
  };

  async function borrar(a) {
    if (!confirm(`¿Borrar «${a.descripcion}» del ${fechaCorta(a.fecha)}?\nEsto no se puede deshacer.`)) return;
    try {
      await api('DELETE', `/api/asientos?id=${encodeURIComponent(a.id)}`);
      avisar('Movimiento borrado');
    } catch (e) {
      avisar(e.message, 'error');
    }
  }

  function exportarCSV() {
    const cel = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const filas = [['Fecha', 'Tipo', 'Descripción', 'Cliente/Proveedor', 'Código', 'Cuenta', 'Debe USD', 'Haber USD', 'Monto Bs', 'Tasa', 'Nota']];
    for (const a of [...lista].reverse()) {
      for (const l of a.lineas) {
        filas.push([a.fecha, tipoMov(a.tipo).corto, a.descripcion, a.tercero, l.c, N.nombreCuenta(D, l.c),
          l.d ? l.d.toFixed(2) : '', l.h ? l.h.toFixed(2) : '', l.mo ?? '', a.original?.tasa ?? '', a.nota]);
      }
    }
    const csv = '﻿' + filas.map((f) => f.map(cel).join(';')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const enlace = Object.assign(document.createElement('a'), { href: url, download: `libro-diario-${mes || 'todo'}.csv` });
    enlace.click();
    URL.revokeObjectURL(url);
  }
  const hayFiltros = $derived(!!(cuenta || tipo || texto));
</script>

<div class="encabezado">
  <div>
    <h1>Libro diario</h1>
    <p class="sub">Todos los movimientos con su asiento: la memoria completa de la contabilidad.</p>
  </div>
  <div class="acciones">
    <button class="sec" onclick={exportarCSV} disabled={!lista.length}><Icono n="descargar" t={16} /> Excel (CSV)</button>
    <a href="/registrar" class="boton"><Icono n="mas" t={16} grosor={2.4} /> Registrar</a>
  </div>
</div>

<div class="filtros">
  <input type="month" bind:value={mes} aria-label="Mes" />
  <select bind:value={tipo} aria-label="Tipo">
    <option value="">Todos los tipos</option>
    {#each Object.entries(TIPOS_MOV) as [id, t]}<option value={id}>{t.corto}</option>{/each}
  </select>
  <select bind:value={cuenta} aria-label="Cuenta">
    <option value="">Todas las cuentas</option>
    {#each Object.entries(N.TIPOS) as [t, nombre]}
      <optgroup label={nombre}>
        {#each D.cuentas.filter((c) => c.tipo === t) as c}<option value={c.codigo}>{c.nombre}</option>{/each}
      </optgroup>
    {/each}
  </select>
  <div class="buscar">
    <Icono n="buscar" t={16} />
    <input placeholder="Buscar cliente, nota…" bind:value={texto} />
  </div>
  <div class="acciones">
    {#if mes}<button class="fantasma chico" onclick={() => (mes = '')}>Ver todos los meses</button>{/if}
    {#if hayFiltros}<button class="fantasma chico" onclick={() => { cuenta = ''; tipo = ''; texto = ''; }}><Icono n="cerrar" t={13} /> Quitar filtros</button>{/if}
  </div>
</div>

{#if lista.length}
  <div class="resumen">
    <span><b>{lista.length}</b> movimiento{lista.length === 1 ? '' : 's'} {mes ? `en ${nombreMes(mes)}` : 'en total'}</span>
    <span class="pos">Entró {usd(totales.entra)}</span>
    <span class="neg">Salió {usd(totales.sale)}</span>
  </div>
{/if}

{#if !lista.length}
  <div class="tarjeta">
    <div class="vacio">
      <div class="grande"><Icono n="buscar" t={34} grosor={1.4} /></div>
      <p>No hay movimientos con estos filtros.</p>
      {#if mes}<button class="sec" onclick={() => (mes = '')}>Buscar en todos los meses</button>{/if}
    </div>
  </div>
{/if}

{#each dias as d (d.fecha)}
  <div class="dia">
    <span class="dia-fecha">{fechaCorta(d.fecha)}</span> <span class="dia-nombre">{diaSemana(d.fecha)}</span>
  </div>
  {#each d.asientos as a (a.id)}
    {@const t = tipoMov(a.tipo)}
    <article class="tarjeta asiento t-{a.tipo}">
      <div class="cabeza">
        <span class="ficha"><Icono n={t.icono} t={17} grosor={2.1} /></span>
        <div class="titulo">
          <b>{a.descripcion}</b>
          <div class="meta">
            <span class="etiqueta tipo">{t.corto}</span>
            {#if a.original?.tasa}<span class="etiqueta">tasa {a.original.tasa}</span>{/if}
            {#if a.nota}<span class="nota"><Icono n="lapiz" t={12} /> {a.nota}</span>{/if}
          </div>
        </div>
        <div class="monto num-tab">{usd(monto(a))}</div>
        <div class="botones">
          <a class="boton sec chico icono-b" href="/registrar?editar={a.id}" title="Editar" aria-label="Editar"><Icono n="lapiz" t={15} /></a>
          <a class="boton sec chico icono-b" href="/registrar?duplicar={a.id}" title="Duplicar (ej. un gasto que se repite cada mes)" aria-label="Duplicar"><Icono n="copiar" t={15} /></a>
          <button class="peligro chico icono-b" onclick={() => borrar(a)} title="Borrar" aria-label="Borrar"><Icono n="basura" t={15} /></button>
        </div>
      </div>
      <Lineas {D} lineas={a.lineas} cabecera={false} />
    </article>
  {/each}
{/each}

<style>
  .buscar { position: relative; display: flex; align-items: center; }
  .buscar :global(svg) { position: absolute; left: 12px; color: var(--tenue); pointer-events: none; }
  .buscar input { padding-left: 36px; }
  @media (max-width: 759px) { .buscar { grid-column: 1 / -1; } }
  .resumen { display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: 13.5px; color: var(--suave); margin: -4px 0 8px; font-variant-numeric: tabular-nums; }
  .resumen .pos, .resumen .neg { font-weight: 600; }
  .dia { margin: 20px 0 8px; font-size: 13px; display: flex; gap: 8px; align-items: baseline; }
  .dia-fecha { font-weight: 700; }
  .dia-nombre { color: var(--suave); text-transform: capitalize; }
  .asiento { padding: 14px 16px; margin-bottom: 8px; border-left: 3px solid var(--t); }
  .cabeza { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 4px 12px; align-items: start; margin-bottom: 10px; }
  .titulo b { display: block; line-height: 1.35; }
  .meta .nota { display: inline-flex; align-items: center; gap: 4px; }
  .meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 3px; font-size: 12px; color: var(--suave); }
  .monto { font-weight: 700; white-space: nowrap; padding-top: 6px; }
  .botones { grid-column: 2 / -1; display: flex; gap: 6px; }
  .icono-b { padding: 6px 8px; }
  @media (min-width: 760px) {
    .cabeza { grid-template-columns: auto minmax(0, 1fr) auto auto; }
    .botones { grid-column: auto; opacity: .55; transition: opacity .15s; }
    .asiento:hover .botones, .botones:focus-within { opacity: 1; }
  }
  .asiento :global(.lineas) { padding-left: 46px; color: var(--suave); }
  @media (max-width: 759px) { .asiento :global(.lineas) { padding-left: 0; } }
</style>
