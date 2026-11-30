<script>
  import N from '#lib/nucleo.js';
  import { usd, bs, hoy } from '#lib/formato.js';
  import Icono from '#lib/componentes/Icono.svelte';
  let { data } = $props();
  const D = $derived(data.datos);
  let fecha = $state(hoy());
  const b = $derived(N.balance(D, fecha));
  const nz = (l) => l.filter((c) => c.monto !== 0);
</script>

<div class="encabezado">
  <div>
    <h1>Balance general</h1>
    <p class="sub">Una foto de la empresa en un día: lo que tiene, lo que debe y lo que es de los socios.</p>
  </div>
  <input type="date" bind:value={fecha} aria-label="Fecha" class="fecha" />
</div>

{#if b.cuadra}
  <p class="ok"><Icono n="check" t={17} grosor={2.4} /> Cuadra: Activos ({usd(b.totalActivos)}) = Pasivos ({usd(b.totalPasivos)}) + Patrimonio ({usd(b.totalPatrimonio)})</p>
{:else}
  <p class="error"><Icono n="alerta" /> No cuadra. Esto no debería pasar: revisa los últimos movimientos o escríbele a quien mantiene el sistema.</p>
{/if}

<div class="ecuacion">
  <div><span>Activos</span><b>{usd(b.totalActivos)}</b></div>
  <i>=</i>
  <div><span>Pasivos</span><b>{usd(b.totalPasivos)}</b></div>
  <i>+</i>
  <div><span>Patrimonio</span><b>{usd(b.totalPatrimonio)}</b></div>
</div>

<div class="columnas">
  <div class="tarjeta">
    <h2 style="margin-top: 0">Activos <span class="ayuda">lo que la empresa tiene</span></h2>
    <table><tbody>
      {#each nz(b.activos) as c}
        <tr>
          <td><a class="cta" href="/mayor?cuenta={c.codigo}">{c.nombre}</a></td>
          <td class="num">
            {#if c.moneda === 'VES'}<span class="etiqueta">{bs(N.saldoNativo(D, c.codigo, fecha))}</span>{/if}
            {usd(c.monto)}
          </td>
        </tr>
      {:else}<tr><td class="ayuda">Sin saldos</td></tr>{/each}
      <tr class="total"><td>Total activos</td><td class="num">{usd(b.totalActivos)}</td></tr>
    </tbody></table>
  </div>

  <div>
    <div class="tarjeta">
      <h2 style="margin-top: 0">Pasivos <span class="ayuda">lo que la empresa debe</span></h2>
      <table><tbody>
        {#each nz(b.pasivos) as c}
          <tr><td><a class="cta" href="/mayor?cuenta={c.codigo}">{c.nombre}</a></td><td class="num">{usd(c.monto)}</td></tr>
        {:else}<tr><td class="ayuda">Sin deudas</td></tr>{/each}
        <tr class="total"><td>Total pasivos</td><td class="num">{usd(b.totalPasivos)}</td></tr>
      </tbody></table>
    </div>

    <div class="tarjeta">
      <h2 style="margin-top: 0">Patrimonio <span class="ayuda">lo que es de los socios</span></h2>
      <table><tbody>
        {#each nz(b.aportes) as c}<tr><td><a class="cta" href="/mayor?cuenta={c.codigo}">{c.nombre}</a></td><td class="num">{usd(c.monto)}</td></tr>{/each}
        {#each nz(b.retiros) as c}<tr><td><a class="cta" href="/mayor?cuenta={c.codigo}">{c.nombre}</a></td><td class="num neg">{usd(-c.monto)}</td></tr>{/each}
        <tr>
          <td>Resultados acumulados <span class="ayuda">(ganancias − pérdidas de toda la historia)</span></td>
          <td class="num" class:neg={b.acumulado < 0}>{usd(b.acumulado)}</td>
        </tr>
        <tr class="total"><td>Total patrimonio</td><td class="num">{usd(b.totalPatrimonio)}</td></tr>
      </tbody></table>
    </div>
  </div>
</div>

<style>
  .columnas { display: grid; gap: 0 14px; }
  @media (min-width: 900px) { .columnas { grid-template-columns: 1fr 1fr; align-items: start; } }
  h2 .ayuda { font-size: 12px; margin-left: 6px; font-weight: 400; }
  .fecha { width: auto; }
  .cta { color: inherit; text-decoration: none; }
  .cta:hover { color: var(--acento); text-decoration: underline; }
  .ecuacion { display: flex; align-items: stretch; gap: 8px; margin: 0 0 16px; flex-wrap: wrap; }
  .ecuacion > div { flex: 1 1 120px; background: var(--papel); border: 1px solid var(--linea); border-radius: var(--radio); padding: 12px 16px; box-shadow: var(--sombra); }
  .ecuacion span { display: block; font-size: 12px; color: var(--suave); }
  .ecuacion b { font-size: 21px; font-variant-numeric: tabular-nums; }
  .ecuacion i { font-style: normal; font-size: 22px; color: var(--tenue); align-self: center; font-weight: 300; }
</style>
