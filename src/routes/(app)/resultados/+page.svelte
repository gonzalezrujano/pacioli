<script>
  import N from '#lib/nucleo.js';
  import { usd, pct, hoy } from '#lib/formato.js';
  import Icono from '#lib/componentes/Icono.svelte';
  let { data } = $props();
  const D = $derived(data.datos);

  const años = $derived.by(() => {
    const s = new Set(D.asientos.map((a) => a.fecha.slice(0, 4)));
    s.add(hoy().slice(0, 4));
    return [...s].sort().reverse();
  });
  let año = $state(hoy().slice(0, 4));

  const meses = $derived(N.MESES.map((nombre, i) => {
    const ym = `${año}-${String(i + 1).padStart(2, '0')}`;
    return { nombre, r: N.resultados(D, `${ym}-01`, N.finDeMes(ym)) };
  }));
  const total = $derived(N.resultados(D, `${año}-01-01`, `${año}-12-31`));
  // Solo se muestran cuentas con movimiento en el año
  const conMov = (lista) => lista.filter((c) => c.monto !== 0);
  const montoDe = (r, grupo, cod) => r[grupo].find((c) => c.codigo === cod).monto;
</script>

<div class="encabezado">
  <div>
    <h1>Estado de resultados</h1>
    <p class="sub">¿La empresa gana o pierde? Ingresos − costos − gastos = resultado. Mes a mes, en USD.</p>
  </div>
  <select bind:value={año} aria-label="Año" class="año">
    {#each años as a}<option value={a}>{a}</option>{/each}
  </select>
</div>

<div class="grilla">
  <div class="cifra"><div class="et">Ingresos {año}</div><div class="val">{usd(total.totalIngresos)}</div></div>
  <div class="cifra"><div class="et">Margen bruto</div><div class="val">{usd(total.margenBruto)}</div><div class="nota">{pct(total.margenPct)}</div></div>
  <div class="cifra"><div class="et">Costos + gastos</div><div class="val">{usd(N.r2(total.totalCostos + total.totalGastos))}</div></div>
  <div class="cifra destacada" class:perdida={total.resultado < 0}>
    <div class="et">Resultado {año}</div>
    <div class="val">{usd(total.resultado)}</div>
    <div class="nota">{total.resultado >= 0 ? 'Ganancia' : 'Pérdida'}</div>
  </div>
</div>

{#snippet bloque(titulo, grupo, totalCampo)}
  <tr class="grupo"><td colspan="14">{titulo}</td></tr>
  {#each conMov(total[grupo]) as c}
    <tr class="sangria">
      <td><a class="cta" href="/mayor?cuenta={c.codigo}">{c.nombre}</a></td>
      {#each meses as m}<td class="num">{montoDe(m.r, grupo, c.codigo) ? usd(montoDe(m.r, grupo, c.codigo)) : '-'}</td>{/each}
      <td class="num"><b>{usd(c.monto)}</b></td>
    </tr>
  {/each}
  <tr>
    <td><b>Total {titulo.toLowerCase()}</b></td>
    {#each meses as m}<td class="num"><b>{usd(m.r[totalCampo])}</b></td>{/each}
    <td class="num"><b>{usd(total[totalCampo])}</b></td>
  </tr>
{/snippet}

<div class="tarjeta">
  <div class="tabla-scroll">
    <table class="tabla-mensual">
      <thead>
        <tr><th></th>{#each meses as m}<th class="num">{m.nombre}</th>{/each}<th class="num">Total</th></tr>
      </thead>
      <tbody>
        {@render bloque('Ingresos', 'ingresos', 'totalIngresos')}
        {@render bloque('Costo del servicio', 'costos', 'totalCostos')}
        <tr class="total">
          <td>Margen bruto</td>
          {#each meses as m}<td class="num">{usd(m.r.margenBruto)}</td>{/each}
          <td class="num">{usd(total.margenBruto)}</td>
        </tr>
        <tr>
          <td class="ayuda">% margen</td>
          {#each meses as m}<td class="num ayuda">{pct(m.r.margenPct)}</td>{/each}
          <td class="num ayuda">{pct(total.margenPct)}</td>
        </tr>
        {@render bloque('Gastos operativos', 'gastos', 'totalGastos')}
        <tr class="total">
          <td>Resultado</td>
          {#each meses as m}
            <td class="num" class:pos={m.r.resultado > 0} class:neg={m.r.resultado < 0}>{usd(m.r.resultado)}</td>
          {/each}
          <td class="num" class:pos={total.resultado > 0} class:neg={total.resultado < 0}>{usd(total.resultado)}</td>
        </tr>
      </tbody>
    </table>
  </div>
</div>
<p class="ayuda nota-final"><Icono n="info" t={14} /> Los aportes y retiros de socios no aparecen aquí a propósito: no son ingresos ni gastos. Ver Manual → «Retiros de socios».</p>

<style>
  .año { width: auto; min-width: 120px; font-weight: 600; }
  .cta { color: inherit; text-decoration: none; }
  .cta:hover { color: var(--acento); text-decoration: underline; }
  .nota-final { display: flex; gap: 6px; align-items: center; }
</style>
