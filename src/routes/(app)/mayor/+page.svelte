<script>
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import N from '#lib/nucleo.js';
  import { usd, bs, fechaCorta, hoy } from '#lib/formato.js';
  import { tipoMov } from '#lib/tipos.js';
  import Icono from '#lib/componentes/Icono.svelte';

  let { data } = $props();
  const D = $derived(data.datos);

  const cod = $derived(page.url.searchParams.get('cuenta') || '1.1.01');
  let desde = $state(`${hoy().slice(0, 4)}-01-01`);
  let hasta = $state(hoy());
  const m = $derived(N.mayor(D, cod, desde || null, hasta || null));
  const c = $derived(m.cuenta);
  const enVES = $derived(c?.moneda === 'VES');
  const elegir = (v) => goto(`?cuenta=${v}`, { replace: true, reset: false });
  const naturaleza = $derived(
    !c ? '' : N.esDeudora(c)
      ? 'Cuenta deudora: sube con el Debe y baja con el Haber.'
      : 'Cuenta acreedora: sube con el Haber y baja con el Debe.',
  );
</script>

<div class="encabezado">
  <div>
    <h1>Libro mayor</h1>
    <p class="sub">La historia de una sola cuenta, movimiento por movimiento, con su saldo después de cada uno.</p>
  </div>
</div>

<div class="filtros">
  <select value={cod} onchange={(e) => elegir(e.currentTarget.value)} aria-label="Cuenta" class="cuenta">
    {#each Object.entries(N.TIPOS) as [t, nombre]}
      <optgroup label={nombre}>
        {#each D.cuentas.filter((x) => x.tipo === t) as x}<option value={x.codigo}>{x.codigo} · {x.nombre}</option>{/each}
      </optgroup>
    {/each}
  </select>
  <label class="rango">Desde <input type="date" bind:value={desde} /></label>
  <label class="rango">Hasta <input type="date" bind:value={hasta} /></label>
</div>

{#if c}
  <div class="grilla">
    <div class="cifra"><div class="et">Saldo inicial</div><div class="val">{usd(m.saldoInicial)}</div><div class="nota">{desde ? `al ${fechaCorta(desde)}` : 'desde el inicio'}</div></div>
    <div class="cifra"><div class="et">Debe</div><div class="val">{usd(m.totalDebe)}</div><div class="nota">{m.movimientos.length} movimiento{m.movimientos.length === 1 ? '' : 's'}</div></div>
    <div class="cifra"><div class="et">Haber</div><div class="val">{usd(m.totalHaber)}</div></div>
    <div class="cifra destacada"><div class="et">Saldo final</div><div class="val">{usd(m.saldoFinal)}</div>
      <div class="nota">{enVES ? bs(N.saldoNativo(D, cod, hasta || null)) : hasta ? `al ${fechaCorta(hasta)}` : 'hoy'}</div></div>
  </div>
  <p class="ayuda naturaleza"><Icono n="info" t={14} /> {naturaleza}</p>

  <div class="tarjeta">
    {#if !m.movimientos.length}
      <div class="vacio"><div class="grande"><Icono n="mayor" t={34} grosor={1.4} /></div><p>Esta cuenta no tuvo movimientos en ese período.</p></div>
    {:else}
      <div class="tabla-scroll">
        <table>
          <thead><tr><th>Fecha</th><th>Movimiento</th>{#if enVES}<th class="num">Bs</th>{/if}<th class="num">Debe</th><th class="num">Haber</th><th class="num">Saldo</th></tr></thead>
          <tbody>
            <tr class="inicial"><td></td><td>Saldo inicial</td>{#if enVES}<td></td>{/if}<td></td><td></td><td class="num">{usd(m.saldoInicial)}</td></tr>
            {#each m.movimientos as x}
              <tr>
                <td class="fecha">{fechaCorta(x.asiento.fecha)}</td>
                <td>
                  {x.asiento.descripcion}
                  <span class="etiqueta tipo t-{x.asiento.tipo}">{tipoMov(x.asiento.tipo).corto}</span>
                  {#if x.asiento.nota}<div class="ayuda">{x.asiento.nota}</div>{/if}
                </td>
                {#if enVES}<td class="num ayuda">{x.mo ? bs(x.mo) : ''}</td>{/if}
                <td class="num">{x.d > 0 ? usd(x.d) : ''}</td>
                <td class="num">{x.h > 0 ? usd(x.h) : ''}</td>
                <td class="num saldo" class:neg={x.saldo < 0}>{usd(x.saldo)}</td>
              </tr>
            {/each}
            <tr class="total"><td></td><td>Totales</td>{#if enVES}<td></td>{/if}<td class="num">{usd(m.totalDebe)}</td><td class="num">{usd(m.totalHaber)}</td><td class="num">{usd(m.saldoFinal)}</td></tr>
          </tbody>
        </table>
      </div>
    {/if}
  </div>
{/if}

<style>
  .cuenta { min-width: 260px !important; max-width: 360px; }
  @media (max-width: 759px) { .cuenta { grid-column: 1 / -1; } }
  .rango { display: flex; align-items: center; gap: 8px; font-weight: 500; color: var(--suave); margin: 0; }
  .rango input { width: auto; }
  @media (max-width: 759px) { .rango { flex-direction: column; align-items: stretch; gap: 3px; font-size: 12px; } .rango input { width: 100%; } }
  .naturaleza { display: flex; gap: 6px; align-items: center; margin: -4px 0 14px; }
  .fecha { white-space: nowrap; color: var(--suave); }
  .saldo { font-weight: 650; }
  tr.inicial td { color: var(--suave); font-style: italic; }
</style>
