<script>
  import N from '#lib/nucleo.js';
  import { usd, fechaCorta, hoy } from '#lib/formato.js';
  import Icono from '#lib/componentes/Icono.svelte';

  let { data } = $props();
  const D = $derived(data.datos);

  let vista = $state('cobro');
  let periodo = $state('año');
  const rango = $derived.by(() => {
    const h = hoy();
    if (periodo === 'año') return [`${h.slice(0, 4)}-01-01`, h];
    if (periodo === '90') {
      const d = new Date(); d.setDate(d.getDate() - 90);
      return [d.toISOString().slice(0, 10), h];
    }
    return [null, null];
  });
  const lista = $derived(N.resumenTerceros(D, vista, rango[0], rango[1]));
  const total = $derived(N.sumar(lista, (t) => t.total));
  const maximo = $derived(Math.max(1, ...lista.map((t) => t.total)));
  // Un cliente "activo" pagó en los últimos 45 días
  const limiteActivo = $derived.by(() => { const d = new Date(); d.setDate(d.getDate() - 45); return d.toISOString().slice(0, 10); });
  const activos = $derived(lista.filter((t) => t.ultimo >= limiteActivo).length);
</script>

<div class="encabezado">
  <div>
    <h1>Clientes y proveedores</h1>
    <p class="sub">Quién te paga más, quién dejó de pagar y en quién se va el dinero.</p>
  </div>
</div>

<div class="filtros">
  <div class="segmento" role="tablist">
    <button role="tab" class:sel={vista === 'cobro'} aria-selected={vista === 'cobro'} onclick={() => (vista = 'cobro')}>Clientes</button>
    <button role="tab" class:sel={vista === 'gasto'} aria-selected={vista === 'gasto'} onclick={() => (vista = 'gasto')}>Proveedores</button>
  </div>
  <select bind:value={periodo} aria-label="Período">
    <option value="año">Este año</option>
    <option value="90">Últimos 90 días</option>
    <option value="todo">Desde siempre</option>
  </select>
</div>

<div class="grilla">
  <div class="cifra"><div class="et">{vista === 'cobro' ? 'Clientes' : 'Proveedores'}</div><div class="val">{lista.length}</div>
    {#if vista === 'cobro'}<div class="nota">{activos} pagaron en los últimos 45 días</div>{/if}</div>
  <div class="cifra"><div class="et">{vista === 'cobro' ? 'Total cobrado' : 'Total pagado'}</div><div class="val">{usd(total)}</div></div>
  <div class="cifra"><div class="et">Promedio por {vista === 'cobro' ? 'cliente' : 'proveedor'}</div><div class="val">{usd(lista.length ? N.r2(total / lista.length) : 0)}</div></div>
</div>

<div class="tarjeta">
  {#if !lista.length}
    <div class="vacio">
      <div class="grande"><Icono n={vista === 'cobro' ? 'personas' : 'tienda'} t={34} grosor={1.4} /></div>
      <p>Aparecen aquí cuando escribes el {vista === 'cobro' ? 'cliente' : 'proveedor'} al registrar un {vista === 'cobro' ? 'cobro' : 'pago'}.</p>
    </div>
  {:else}
    <div class="tabla-scroll">
      <table>
        <thead><tr>
          <th>{vista === 'cobro' ? 'Cliente' : 'Proveedor'}</th>
          <th class="num">{vista === 'cobro' ? 'Pagos' : 'Pagos'}</th>
          <th class="ocultable">Último</th>
          <th class="num">Total</th>
        </tr></thead>
        <tbody>
          {#each lista as t}
            {@const dormido = vista === 'cobro' && t.ultimo < limiteActivo}
            <tr>
              <td>
                <div class="nombre">
                  <span class="avatar">{t.nombre.charAt(0).toUpperCase()}</span>
                  <div>
                    <b>{t.nombre}</b>
                    {#if dormido}<span class="etiqueta alerta-t">sin pagar hace +45 días</span>{/if}
                    <div class="ayuda">{t.principal ? N.nombreCuenta(D, t.principal) : ''} · desde {fechaCorta(t.primero)}</div>
                  </div>
                </div>
                <div class="barra-prop"><span class:egreso={vista === 'gasto'} style:width="{(t.total / maximo) * 100}%"></span></div>
              </td>
              <td class="num">{t.veces}</td>
              <td class="ocultable fecha">{fechaCorta(t.ultimo)}</td>
              <td class="num"><b>{usd(t.total)}</b><div class="ayuda">{total ? ((t.total / total) * 100).toFixed(0) : 0} %</div></td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>
<p class="ayuda">
  {vista === 'cobro' ? 'Monto cobrado antes de comisiones (incluye IVA si aplica).' : 'Monto pagado sin las comisiones bancarias.'}
  Los nombres se agrupan sin importar mayúsculas: escríbelos siempre igual para que sumen juntos.
</p>

<style>
  .segmento { display: inline-flex; background: var(--gris-suave); border-radius: 11px; padding: 3px; gap: 2px; }
  .segmento button { background: none; border: none; color: var(--suave); padding: 7px 16px; border-radius: 8px; font-size: 14px; }
  .segmento button:hover:not(.sel) { background: none; color: var(--tinta); }
  .segmento button.sel { background: var(--papel); color: var(--tinta); box-shadow: var(--sombra); }
  .nombre { display: flex; gap: 10px; align-items: center; }
  .avatar { width: 32px; height: 32px; border-radius: 50%; background: var(--acento-suave); color: var(--acento); display: grid; place-items: center; font-weight: 700; flex: none; }
  .nombre .ayuda { margin: 0; }
  td .barra-prop { margin: 8px 0 0 42px; max-width: 360px; }
  .barra-prop .egreso { background: var(--serie-egresos); }
  .alerta-t { background: var(--ambar-suave); color: var(--ambar); margin-left: 4px; }
  .fecha { white-space: nowrap; color: var(--suave); }
  td { vertical-align: middle; }
  @media (max-width: 640px) { .ocultable { display: none; } }
</style>
