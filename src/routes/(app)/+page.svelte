<script>
  import N from '#lib/nucleo.js';
  import { usd, bs, pct, mesActual, nombreMes, fechaCorta } from '#lib/formato.js';
  import { tipoMov } from '#lib/tipos.js';
  import Icono from '#lib/componentes/Icono.svelte';
  import BarrasMensuales from '#lib/componentes/BarrasMensuales.svelte';
  let { data } = $props();
  const D = $derived(data.datos);

  let mes = $state(mesActual());
  const mover = (n) => (mes = N.sumarMeses(mes, n));
  const r = $derived(N.resultados(D, `${mes}-01`, N.finDeMes(mes)));
  const ant = $derived.by(() => {
    const ym = N.sumarMeses(mes, -1);
    return N.resultados(D, `${ym}-01`, N.finDeMes(ym));
  });
  const mrr = $derived(N.mrr(D, mes));
  const clientes = $derived(N.clientesDelMes(D, mes));
  // La gráfica muestra los 12 meses hasta hoy; si el mes elegido queda fuera, se corre hasta él.
  const finSerie = $derived(mes > mesActual() || mes <= N.sumarMeses(mesActual(), -12) ? mes : mesActual());
  const serie = $derived(N.serieMensual(D, finSerie, 12));
  const hayHistoria = $derived(serie.some((s) => s.ingresos || s.egresos));
  const p = $derived(N.pista(D, mesActual()));

  const activos = $derived(
    D.cuentas
      .filter((c) => c.tipo === 'activo')
      .map((c) => ({ ...c, usd: N.saldo(D, c.codigo), nativo: N.saldoNativo(D, c.codigo) }))
      .filter((c) => !c.oculta || c.usd !== 0),
  );
  const totalCaja = $derived(N.sumar(activos, (c) => c.usd));
  const maxCaja = $derived(Math.max(1, ...activos.map((c) => Math.abs(c.usd))));
  const enQueSeVa = $derived(
    [...r.costos, ...r.gastos].filter((c) => c.monto > 0).sort((a, b) => b.monto - a.monto).slice(0, 5),
  );
  const totalEgresos = $derived(N.r2(r.totalCostos + r.totalGastos));
  const ultimos = $derived([...D.asientos].sort((a, b) => (b.fecha + b.creado).localeCompare(a.fecha + a.creado)).slice(0, 7));

  // Variación contra el mes anterior
  function variacion(actual, previo, alRevés = false) {
    if (!previo && !actual) return null;
    if (!previo) return { texto: 'nuevo', clase: alRevés ? 'baja' : 'sube' };
    const v = ((actual - previo) / Math.abs(previo)) * 100;
    if (Math.abs(v) < 0.5) return { texto: '=', clase: 'igual' };
    const bueno = alRevés ? v < 0 : v > 0;
    return { texto: `${v > 0 ? '▲' : '▼'} ${Math.abs(v).toFixed(0)} %`, clase: bueno ? 'sube' : 'baja' };
  }
  const saludo = (() => {
    const h = new Date().getHours();
    return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  })();
  const monto = (a) => N.sumar(a.lineas, (l) => l.d);
</script>

<div class="encabezado">
  <div>
    <h1>{saludo} <span class="mano">👋</span></h1>
    <p class="sub">Así va {D.config.empresa} en <b>{nombreMes(mes)}</b>.</p>
  </div>
  <div class="selector-mes">
    <button class="fantasma icono" onclick={() => mover(-1)} aria-label="Mes anterior"><Icono n="izq" /></button>
    <input type="month" bind:value={mes} aria-label="Mes" />
    <button class="fantasma icono" onclick={() => mover(1)} aria-label="Mes siguiente"><Icono n="der" /></button>
  </div>
</div>

{#if !D.config.socios.length}
  <div class="info bienvenida">
    <Icono n="estrella" t={20} />
    <div>
      <b>¡Bienvenido!</b> Primero agrega a los socios en <a href="/config">Configuración</a> para registrar sus aportes
      y retiros. Si es tu primera vez, el <a href="/manual">Manual</a> explica todo desde cero.
    </div>
  </div>
{/if}

{#snippet delta(v)}
  {#if v}<span class="delta {v.clase}" title="Contra el mes anterior">{v.texto}</span>{/if}
{/snippet}

<div class="grilla kpis">
  <div class="cifra destacada" class:perdida={r.resultado < 0}>
    <div class="et"><Icono n="tendencia" t={14} /> Resultado del mes</div>
    <div class="val">{usd(r.resultado)}</div>
    <div class="nota">{r.resultado > 0 ? '¡Ganancia! 🎉' : r.resultado < 0 ? 'Pérdida' : 'Sin movimientos aún'}</div>
  </div>
  <div class="cifra">
    <div class="et">Ingresos {@render delta(variacion(r.totalIngresos, ant.totalIngresos))}</div>
    <div class="val">{usd(r.totalIngresos)}</div>
    <div class="nota">MRR aprox. {usd(mrr)}</div>
  </div>
  <div class="cifra">
    <div class="et">Costo del servicio {@render delta(variacion(r.totalCostos, ant.totalCostos, true))}</div>
    <div class="val">{usd(r.totalCostos)}</div>
    <div class="nota">Margen bruto {pct(r.margenPct)}</div>
  </div>
  <div class="cifra">
    <div class="et">Gastos operativos {@render delta(variacion(r.totalGastos, ant.totalGastos, true))}</div>
    <div class="val">{usd(r.totalGastos)}</div>
    <div class="nota">{clientes} cliente{clientes === 1 ? '' : 's'} pagaron</div>
  </div>
</div>

<div class="dos">
  <div class="tarjeta">
    <h2 class="t-tarjeta">Últimos 12 meses <a href="/resultados" class="mas-info">Ver detalle →</a></h2>
    {#if hayHistoria}
      <BarrasMensuales {serie} seleccionado={mes} onelegir={(ym) => (mes = ym)} />
    {:else}
      <div class="vacio">
        <div class="grande"><Icono n="grafico" t={36} grosor={1.4} /></div>
        <p>Aquí verás cómo crecen los ingresos frente a los gastos.</p>
      </div>
    {/if}
  </div>

  <div class="tarjeta pista">
    <h2 class="t-tarjeta"><Icono n="reloj" t={17} /> Pista</h2>
    {#if !p.mesesUsados}
      <div class="pista-num sin">—</div>
      <p class="ayuda">Se calcula con los meses ya cerrados. Cuando termine el primer mes con movimientos, aquí verás cuánto tiempo alcanza el dinero.</p>
    {:else if p.meses === null}
      <div class="pista-num pos">∞</div>
      <p class="ayuda">
        En {p.mesesUsados === 1 ? 'el último mes' : `los últimos ${p.mesesUsados} meses`} la empresa ganó en promedio {usd(Math.max(0, -p.quemaMensual))} al mes. ¡No está quemando caja!
      </p>
    {:else}
      <div class="pista-num" class:neg={p.meses < 6}>{p.meses < 1 ? '< 1' : p.meses.toFixed(1)} <small>meses</small></div>
      <p class="ayuda">
        Con {usd(p.caja)} disponibles y una pérdida promedio de {usd(p.quemaMensual)} al mes ({p.mesesUsados === 1 ? 'último mes' : `últimos ${p.mesesUsados} meses`}), el dinero
        alcanza para ese tiempo si nada cambia.
      </p>
    {/if}
  </div>
</div>

<div class="dos iguales">
  <div>
    <h2>¿Dónde está el dinero? <span class="etiqueta">hoy</span></h2>
    <div class="tarjeta">
      <table class="dinero">
        <tbody>
          {#each activos as c}
            <tr class="clic" onclick={() => (location.href = `/mayor?cuenta=${c.codigo}`)}>
              <td>
                <a href="/mayor?cuenta={c.codigo}" class="sin-linea">{c.nombre}</a>
                {#if c.moneda === 'VES'}<span class="etiqueta">{bs(c.nativo)}</span>{/if}
                <div class="barra-prop"><span style:width="{(Math.max(0, c.usd) / maxCaja) * 100}%"></span></div>
              </td>
              <td class="num" class:neg={c.usd < 0} class:cero={c.usd === 0}>{usd(c.usd)}</td>
            </tr>
          {/each}
          <tr class="total"><td>Total</td><td class="num">{usd(totalCaja)}</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <div>
    <h2>¿En qué se fue el dinero? <span class="etiqueta">{nombreMes(mes)}</span></h2>
    <div class="tarjeta">
      {#if !enQueSeVa.length}
        <div class="vacio"><div class="grande"><Icono n="cartera" t={34} grosor={1.4} /></div><p>No hubo costos ni gastos este mes.</p></div>
      {:else}
        {#each enQueSeVa as c}
          <div class="gasto-fila">
            <div class="gf-top">
              <span>{c.nombre} <span class="etiqueta">{c.tipo === 'costo' ? 'costo' : 'gasto'}</span></span>
              <b class="num-tab">{usd(c.monto)}</b>
            </div>
            <div class="barra-prop"><span class:costo={c.tipo === 'costo'} style:width="{(c.monto / totalEgresos) * 100}%"></span></div>
          </div>
        {/each}
        <p class="ayuda" style="margin-bottom: 0">Total del mes: <b>{usd(totalEgresos)}</b></p>
      {/if}
    </div>
  </div>
</div>

<h2>Últimos movimientos <a href="/diario" class="mas-info">Ver todo →</a></h2>
<div class="tarjeta movs">
  {#if !ultimos.length}
    <div class="vacio">
      <div class="grande"><Icono n="libro" t={36} grosor={1.4} /></div>
      <p>Todavía no hay movimientos.</p>
      <a href="/registrar" class="boton"><Icono n="mas" t={16} grosor={2.4} /> Registrar el primero</a>
    </div>
  {:else}
    {#each ultimos as a}
      {@const t = tipoMov(a.tipo)}
      <div class="mov t-{a.tipo}">
        <span class="ficha"><Icono n={t.icono} t={17} grosor={2.1} /></span>
        <div class="mov-texto">
          <div class="mov-desc">{a.descripcion}</div>
          <div class="ayuda">{fechaCorta(a.fecha)} · {t.corto}{a.nota ? ` · ${a.nota}` : ''}</div>
        </div>
        <div class="num-tab mov-monto" class:pos={a.tipo === 'cobro' || a.tipo === 'aporte'}>
          {a.tipo === 'cobro' || a.tipo === 'aporte' ? '+' : a.tipo === 'gasto' || a.tipo === 'retiro' ? '−' : ''}{usd(monto(a))}
        </div>
      </div>
    {/each}
  {/if}
</div>

<style>
  .mano { display: inline-block; font-size: .8em; }
  .bienvenida { background: var(--acento-suave); }
  .bienvenida :global(svg) { color: var(--acento); }
  .kpis { margin-bottom: 18px; }
  @media (min-width: 900px) { .kpis { grid-template-columns: repeat(4, 1fr); } }
  .kpis .et { flex-wrap: wrap; }
  .dos { display: grid; gap: 0 16px; }
  @media (min-width: 1000px) {
    .dos { grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr); align-items: start; }
    .dos.iguales { grid-template-columns: 1fr 1fr; }
  }
  .t-tarjeta { margin: 0 0 12px; }
  .pista-num { font-family: var(--display); font-size: 46px; font-weight: 600; line-height: 1; margin: 10px 0 12px; font-variant-numeric: tabular-nums; }
  .pista-num.sin { color: var(--tenue); }
  .pista-num small { font-family: var(--texto); font-size: 15px; color: var(--suave); font-weight: 500; }
  .dinero td { vertical-align: middle; }
  .dinero td.cero { color: var(--tenue); }
  .sin-linea { color: inherit; text-decoration: none; }
  .gasto-fila { padding: 8px 0; }
  .gasto-fila + .gasto-fila { border-top: 1px solid var(--linea); }
  .gf-top { display: flex; justify-content: space-between; gap: 10px; font-size: 14px; }
  .gasto-fila .barra-prop > span { background: var(--serie-egresos); }
  .gasto-fila .barra-prop > span.costo { background: var(--rojo); opacity: .75; }
  .movs { padding: 6px 18px; }
  .mov { display: flex; align-items: center; gap: 12px; padding: 11px 0; }
  .mov + .mov { border-top: 1px solid var(--linea); }
  .mov-texto { flex: 1; min-width: 0; }
  .mov-desc { font-weight: 550; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mov-texto .ayuda { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mov-monto { font-weight: 650; white-space: nowrap; }
</style>
