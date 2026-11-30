<script>
  import N from '#lib/nucleo.js';
  import { usd, bs } from '#lib/formato.js';
  let { D, lineas, cabecera = true } = $props();
  // Primero las líneas del Debe, después las del Haber (como se escribe un asiento)
  const ordenadas = $derived([...lineas.filter((l) => l.d > 0), ...lineas.filter((l) => !(l.d > 0))]);
</script>

<div class="lineas">
  {#if cabecera}
    <div class="l cab"><span>Cuenta</span><span class="d">Debe</span><span class="h">Haber</span></div>
  {/if}
  {#each ordenadas as l}
    <div class="l">
      <span class:h-nombre={!(l.d > 0)}>
        {N.nombreCuenta(D, l.c)}
        {#if l.mo !== undefined && l.mo !== 0}<span class="etiqueta">{bs(Math.abs(l.mo))}</span>{/if}
      </span>
      <span class="d">{l.d > 0 ? usd(l.d) : ''}</span>
      <span class="h">{l.h > 0 ? usd(l.h) : ''}</span>
    </div>
  {/each}
</div>
