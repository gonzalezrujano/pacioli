<script>
  import N from '#lib/nucleo.js';
  import { usd, bs } from '#lib/formato.js';
  import { api, avisar } from '#lib/api.svelte.js';
  let { data } = $props();
  const D = $derived(data.datos);

  const copia = () => JSON.parse(JSON.stringify({ config: D.config, cuentas: D.cuentas }));
  async function guardar(m, mensaje) {
    try {
      await api('PUT', '/api/maestros', m);
      avisar(mensaje);
      return true;
    } catch (e) {
      avisar(e.message, 'error');
      return false;
    }
  }

  let nueva = $state({ nombre: '', tipo: 'gasto', moneda: 'USD' });
  async function agregar() {
    const m = copia();
    const r = N.agregarCuenta({ ...m, asientos: D.asientos }, nueva);
    if (r.error) return avisar(r.error, 'error');
    if (await guardar(m, `Cuenta «${r.cuenta.nombre}» creada`)) nueva.nombre = '';
  }
  async function renombrar(c) {
    const nombre = prompt('Nuevo nombre de la cuenta:', c.nombre);
    if (!nombre || !nombre.trim() || nombre === c.nombre) return;
    const m = copia();
    m.cuentas.find((x) => x.codigo === c.codigo).nombre = nombre.trim();
    await guardar(m, 'Nombre actualizado');
  }
  async function alternarOculta(c) {
    const m = copia();
    const x = m.cuentas.find((x) => x.codigo === c.codigo);
    x.oculta = !x.oculta;
    await guardar(m, x.oculta ? 'Cuenta oculta en los formularios' : 'Cuenta visible otra vez');
  }
  async function borrar(c) {
    if (!confirm(`¿Borrar la cuenta «${c.nombre}»?`)) return;
    const m = copia();
    m.cuentas = m.cuentas.filter((x) => x.codigo !== c.codigo);
    await guardar(m, 'Cuenta borrada');
  }
  const fija = (c) => Object.values(N.CTA).includes(c.codigo) || !!c.socio;
</script>

<div class="encabezado">
  <div>
    <h1>Plan de cuentas</h1>
    <p class="sub">
      La lista de «cajones» donde se clasifica cada movimiento. Ya viene armada para Sinda; agrega cuentas solo si
      te falta alguna (por ejemplo, un banco nuevo o un tipo de gasto que se repite).
    </p>
  </div>
  <a href="#agregar" class="boton sec">+ Agregar cuenta</a>
</div>

{#each Object.entries(N.TIPOS) as [tipo, titulo]}
  <h2>{titulo}</h2>
  <div class="tarjeta">
    <table><tbody>
      {#each D.cuentas.filter((c) => c.tipo === tipo) as c}
        <tr class:oculta={c.oculta}>
          <td class="cod">{c.codigo}</td>
          <td>
            <a class="cta" href="/mayor?cuenta={c.codigo}">{c.nombre}</a>
            {#if c.moneda === 'VES'}<span class="etiqueta">Bs</span>{/if}
            {#if c.oculta}<span class="etiqueta">oculta</span>{/if}
          </td>
          <td class="num">
            {#if c.moneda === 'VES'}<span class="etiqueta">{bs(N.saldoNativo(D, c.codigo))}</span>{/if}
            {usd(N.saldo(D, c.codigo))}
          </td>
          <td class="num botones">
            {#if !c.socio}<button class="sec chico" onclick={() => renombrar(c)}>Renombrar</button>{/if}
            {#if !fija(c)}
              {#if N.cuentaUsada(D, c.codigo)}
                <button class="sec chico" onclick={() => alternarOculta(c)}>{c.oculta ? 'Mostrar' : 'Ocultar'}</button>
              {:else}
                <button class="peligro chico" onclick={() => borrar(c)}>Borrar</button>
              {/if}
            {/if}
          </td>
        </tr>
      {:else}
        <tr><td class="ayuda">{tipo === 'patrimonio' ? 'Se crean solas al agregar socios en Configuración.' : 'Sin cuentas.'}</td></tr>
      {/each}
    </tbody></table>
  </div>
{/each}

<h2 id="agregar">Agregar una cuenta</h2>
<div class="tarjeta">
  <div class="fila">
    <div class="campo">
      <label for="tipo">Tipo</label>
      <select id="tipo" bind:value={nueva.tipo}>
        <option value="activo">Activo (un banco, billetera o caja nueva)</option>
        <option value="pasivo">Pasivo (una deuda)</option>
        <option value="ingreso">Ingreso</option>
        <option value="costo">Costo del servicio</option>
        <option value="gasto">Gasto operativo</option>
      </select>
    </div>
    <div class="campo">
      <label for="nom">Nombre</label>
      <input id="nom" bind:value={nueva.nombre} placeholder="Ej. Banesco, PayPal, Contabilidad externa…" />
    </div>
    {#if nueva.tipo === 'activo' || nueva.tipo === 'pasivo'}
      <div class="campo">
        <label for="mon">Moneda</label>
        <select id="mon" bind:value={nueva.moneda}>
          <option value="USD">Dólares (USD, USDT)</option>
          <option value="VES">Bolívares</option>
        </select>
      </div>
    {/if}
  </div>
  <button onclick={agregar}>Agregar cuenta</button>
</div>

<style>
  .cod { color: var(--suave); font-family: var(--mono); font-size: 12px; width: 60px; }
  .oculta td { opacity: .55; }
  .botones { display: flex; gap: 6px; justify-content: flex-end; }
  td { vertical-align: middle; }
  .cta { color: inherit; text-decoration: none; font-weight: 500; }
  .cta:hover { color: var(--acento); text-decoration: underline; }
  @media (max-width: 640px) { .cod { display: none; } .botones { flex-direction: column; } }
</style>
