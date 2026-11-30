<script>
  // Barras agrupadas: ingresos vs egresos (costos + gastos) por mes, con tooltip.
  import { usd } from '#lib/formato.js';
  import N from '#lib/nucleo.js';
  let { serie: serieCompleta, seleccionado = null, onelegir = null } = $props();
  // En pantallas angostas se muestran 6 meses y el texto se agranda para que se lea igual.
  let ancho = $state(700);
  const serie = $derived(ancho < 480 ? serieCompleta.slice(-6) : serieCompleta);

  const W = 720, H = 250, M = { t: 12, r: 8, b: 34, l: 66 };
  const fs = $derived(Math.max(14, (12 * W) / Math.max(ancho, 1)));

  const iw = W - M.l - M.r, ih = H - M.t - M.b;

  const maximo = $derived(Math.max(1, ...serie.flatMap((s) => [s.ingresos, s.egresos])));
  // Escala "redonda" para el eje
  const tope = $derived.by(() => {
    const p = 10 ** Math.floor(Math.log10(maximo));
    for (const k of [1, 2, 2.5, 5, 10]) if (k * p >= maximo) return k * p;
    return 10 * p;
  });
  const marcas = $derived([0, tope / 2, tope]);
  const y = (v) => M.t + ih - (v / tope) * ih;
  const paso = $derived(iw / serie.length);
  const anchoBarra = $derived(Math.min(18, (paso - 10) / 2));

  // Rectángulo con las puntas de arriba redondeadas (4px) y la base recta.
  function barra(x, v, w) {
    const h = Math.max(0, (v / tope) * ih);
    if (h < 0.5) return '';
    const r = Math.min(4, h, w / 2), y0 = M.t + ih, y1 = y0 - h;
    return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`;
  }
  const corto = (v) => (v >= 1000 ? `$${(v / 1000).toLocaleString('es-VE', { maximumFractionDigits: 1 })}k` : `$${v}`);
  const mesCorto = (ym) => N.MESES[Number(ym.slice(5)) - 1];

  let hover = $state(null);
  const h = $derived(hover === null ? null : serie[hover]);
</script>

<div class="viz" bind:clientWidth={ancho}>
  <div class="leyenda">
    <span><i style="background: var(--serie-ingresos)"></i> Ingresos</span>
    <span><i style="background: var(--serie-egresos)"></i> Costos + gastos</span>
  </div>
  <div class="lienzo">
    <svg viewBox="0 0 {W} {H}" role="img" aria-label="Ingresos y egresos de los últimos {serie.length} meses"
      onmouseleave={() => (hover = null)}>
      {#each marcas as m}
        <line x1={M.l} x2={W - M.r} y1={y(m)} y2={y(m)} class="grid" class:base={m === 0} />
        <text x={M.l - 8} y={y(m) + 4} text-anchor="end" class="eje" font-size={fs}>{corto(m)}</text>
      {/each}
      {#each serie as s, i}
        {@const cx = M.l + paso * i + paso / 2}
        <g class:atenuado={hover !== null && hover !== i} class:sel={seleccionado === s.ym}>
          {#if seleccionado === s.ym}<rect x={cx - paso / 2 + 2} y={M.t} width={paso - 4} height={ih} rx="6" class="marco" />{/if}
          <path d={barra(cx - anchoBarra - 1, s.ingresos, anchoBarra)} fill="var(--serie-ingresos)" />
          <path d={barra(cx + 1, s.egresos, anchoBarra)} fill="var(--serie-egresos)" />
          <text x={cx} y={H - 9} text-anchor="middle" class="eje" font-size={fs} class:fuerte={seleccionado === s.ym}>{mesCorto(s.ym)}</text>
          <!-- zona de interacción más grande que la barra -->
          <rect x={cx - paso / 2} y={M.t} width={paso} height={ih + M.b} fill="transparent" role="button" tabindex="-1"
            aria-label="{mesCorto(s.ym)}: ingresos {usd(s.ingresos)}, egresos {usd(s.egresos)}"
            onmouseenter={() => (hover = i)} onclick={() => onelegir?.(s.ym)} onkeydown={() => {}}
            style:cursor={onelegir ? 'pointer' : 'default'} />
        </g>
      {/each}
    </svg>
    {#if h}
      <div class="tip" style:left="{Math.min(80, Math.max(20, ((M.l + paso * hover + paso / 2) / W) * 100))}%">
        <b>{mesCorto(h.ym)} {h.ym.slice(0, 4)}</b>
        <div><i style="background: var(--serie-ingresos)"></i> Ingresos <span>{usd(h.ingresos)}</span></div>
        <div><i style="background: var(--serie-egresos)"></i> Costos + gastos <span>{usd(h.egresos)}</span></div>
        <div class="res">Resultado <span class:pos={h.resultado > 0} class:neg={h.resultado < 0}>{usd(h.resultado)}</span></div>
      </div>
    {/if}
  </div>
</div>

<style>
  .viz { position: relative; }
  .leyenda { display: flex; gap: 16px; font-size: 12.5px; color: var(--suave); margin-bottom: 6px; }
  .leyenda span, .tip div { display: inline-flex; align-items: center; gap: 6px; }
  i { width: 10px; height: 10px; border-radius: 3px; display: inline-block; flex: none; }
  .lienzo { position: relative; }
  svg { width: 100%; height: auto; display: block; overflow: visible; }
  .grid { stroke: var(--linea); stroke-width: 1; }
  .grid.base { stroke: var(--linea-fuerte); }
  .eje { fill: var(--tenue); font-variant-numeric: tabular-nums; }
  .eje.fuerte { fill: var(--tinta); font-weight: 700; }
  .marco { fill: var(--papel-3); }
  g { transition: opacity .12s; }
  g.atenuado path { opacity: .35; }
  .tip {
    position: absolute; top: 0; transform: translateX(-50%); pointer-events: none; z-index: 5;
    background: var(--papel); border: 1px solid var(--linea); border-radius: 10px; box-shadow: var(--sombra-alta);
    padding: 9px 12px; font-size: 12.5px; min-width: 200px; display: grid; gap: 3px;
  }
  .tip div { justify-content: flex-start; }
  .tip span { margin-left: auto; font-weight: 650; font-variant-numeric: tabular-nums; padding-left: 12px; }
  .tip .res { border-top: 1px solid var(--linea); padding-top: 4px; margin-top: 2px; }
</style>
