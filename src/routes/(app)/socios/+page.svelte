<script>
  import N from '#lib/nucleo.js';
  import { usd, fechaCorta } from '#lib/formato.js';
  let { data } = $props();
  const D = $derived(data.datos);
  const socios = $derived(N.resumenSocios(D));
  const movs = $derived(
    D.asientos.filter((a) => a.tipo === 'aporte' || a.tipo === 'retiro' ||
      a.lineas.some((l) => N.cuenta(D, l.c)?.tipo === 'patrimonio'))
      .sort((a, b) => b.fecha.localeCompare(a.fecha)),
  );
  const montoSocio = (a) => {
    const l = a.lineas.find((l) => N.cuenta(D, l.c)?.tipo === 'patrimonio');
    return l ? (l.h > 0 ? l.h : -l.d) : 0;
  };
</script>

<div class="encabezado">
  <div>
    <h1>Socios</h1>
    <p class="sub">Cuánto ha puesto y cuánto ha sacado cada socio. Para agregar socios ve a <a href="/config">Configuración</a>.</p>
  </div>
</div>

{#if socios.length}
  <div class="grilla">
    {#each socios as s}
      <div class="cifra socio">
        <div class="et"><span class="avatar">{s.nombre.charAt(0).toUpperCase()}</span> {s.nombre}</div>
        <div class="val">{usd(s.neto)}</div>
        <div class="nota">neto invertido · puso {usd(s.aportado)}, sacó {usd(s.retirado)}</div>
      </div>
    {/each}
  </div>
{/if}

<div class="tarjeta">
  <table>
    <thead><tr><th>Socio</th><th class="num">Aportado</th><th class="num">Retirado</th><th class="num">Neto invertido</th></tr></thead>
    <tbody>
      {#each socios as s}
        <tr><td>{s.nombre}</td><td class="num">{usd(s.aportado)}</td><td class="num">{usd(s.retirado)}</td>
          <td class="num"><b>{usd(s.neto)}</b></td></tr>
      {:else}<tr><td colspan="4" class="ayuda">Todavía no hay socios.</td></tr>{/each}
    </tbody>
  </table>
</div>

<h2>Movimientos</h2>
<div class="tarjeta">
  <table><tbody>
    {#each movs as a}
      <tr>
        <td class="fecha">{fechaCorta(a.fecha)}</td>
        <td>{a.descripcion}{#if a.nota}<div class="ayuda">{a.nota}</div>{/if}</td>
        <td class="num" class:pos={montoSocio(a) > 0} class:neg={montoSocio(a) < 0}>{usd(montoSocio(a))}</td>
      </tr>
    {:else}<tr><td class="ayuda">Sin movimientos.</td></tr>{/each}
  </tbody></table>
</div>

<style>
  .avatar { width: 24px; height: 24px; border-radius: 50%; background: var(--azul-suave); color: var(--azul); display: inline-grid; place-items: center; font-weight: 700; font-size: 12px; }
  .socio .et { font-size: 14px; color: var(--tinta); font-weight: 600; }
  .fecha { white-space: nowrap; color: var(--suave); }
</style>
