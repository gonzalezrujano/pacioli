<script>
  import N from '#lib/nucleo.js';
  import { CONTEXTO_NEGOCIO_INICIAL } from '#lib/asistente.js';
  import { api, avisar } from '#lib/api.svelte.js';
  let { data } = $props();
  const D = $derived(data.datos);

  const copia = () => JSON.parse(JSON.stringify({ config: D.config, cuentas: D.cuentas }));
  async function guardar(m, mensaje) {
    try { await api('PUT', '/api/maestros', m); avisar(mensaje); return true; }
    catch (e) { avisar(e.message, 'error'); return false; }
  }

  let empresa = $state('');
  let ivaActivo = $state(false);
  let ivaTasa = $state('16');
  let nuevoSocio = $state('');
  let contexto = $state('');
  $effect(() => {
    empresa = D.config.empresa;
    ivaActivo = D.config.iva.activo;
    ivaTasa = String(D.config.iva.tasa);
    contexto = D.config.contextoAsistente || CONTEXTO_NEGOCIO_INICIAL;
  });
  async function guardarContexto() {
    const m = copia();
    m.config.contextoAsistente = contexto.trim();
    await guardar(m, 'Contexto del asistente guardado');
  }

  async function guardarGeneral() {
    const tasa = N.num(ivaTasa);
    if (!(tasa >= 0 && tasa < 100)) return avisar('Tasa de IVA inválida', 'error');
    const m = copia();
    m.config.empresa = empresa.trim() || 'Sinda';
    m.config.iva = { activo: ivaActivo, tasa };
    await guardar(m, 'Configuración guardada');
  }
  async function agregarSocio() {
    const m = copia();
    const r = N.agregarSocio({ ...m, asientos: [] }, nuevoSocio);
    if (r.error) return avisar(r.error, 'error');
    if (await guardar(m, `Socio «${nuevoSocio.trim()}» agregado`)) nuevoSocio = '';
  }
  async function renombrarSocio(s) {
    const nombre = prompt('Nombre del socio:', s.nombre);
    if (!nombre || !nombre.trim()) return;
    const m = copia();
    N.renombrarSocio(m, s.id, nombre);
    await guardar(m, 'Socio actualizado');
  }

  let archivo = $state();
  async function importar() {
    const f = archivo?.files?.[0];
    if (!f) return avisar('Elige un archivo .json', 'error');
    if (!confirm('Esto REEMPLAZA todos los datos actuales por los de la copia. ¿Seguir?')) return;
    try {
      const copiaDatos = JSON.parse(await f.text());
      const r = await api('POST', '/api/importar', copiaDatos);
      avisar(`Copia importada: ${r.asientos} movimientos`);
    } catch (e) {
      avisar(e.message, 'error');
    }
  }
</script>

<div class="encabezado"><div><h1>Configuración</h1><p class="sub">Socios, datos de la empresa y copias de seguridad.</p></div></div>

<h2>Socios</h2>
<div class="tarjeta">
  <p class="ayuda" style="margin-top: 0">Cada socio tiene su cuenta de aportes y su cuenta de retiros.</p>
  <table><tbody>
    {#each D.config.socios as s}
      <tr><td>{s.nombre}</td><td class="num"><button class="sec chico" onclick={() => renombrarSocio(s)}>Renombrar</button></td></tr>
    {:else}<tr><td class="ayuda">Todavía no hay socios.</td></tr>{/each}
  </tbody></table>
  <div class="acciones" style="margin-top: 12px">
    <input bind:value={nuevoSocio} placeholder="Nombre del socio" style="flex: 1; min-width: 180px" />
    <button onclick={agregarSocio}>Agregar socio</button>
  </div>
</div>

<h2>General</h2>
<div class="tarjeta">
  <div class="campo">
    <label for="emp">Nombre de la empresa</label>
    <input id="emp" bind:value={empresa} />
  </div>
  <div class="campo">
    <label class="check"><input type="checkbox" bind:checked={ivaActivo} /> Cobro IVA a mis clientes</label>
    <div class="ayuda">
      Actívalo solo si la empresa está registrada y factura con IVA. Confírmalo con un contador.
      Si está activo, al registrar un cobro el programa separa la parte del IVA (que no es tuya, es del fisco).
    </div>
  </div>
  {#if ivaActivo}
    <div class="campo" style="max-width: 200px">
      <label for="iva">Tasa de IVA (%)</label>
      <input id="iva" inputmode="decimal" bind:value={ivaTasa} />
    </div>
  {/if}
  <button onclick={guardarGeneral}>Guardar</button>
</div>

<h2>Contexto para el asistente</h2>
<div class="tarjeta">
  <p class="ayuda" style="margin-top: 0">
    Lo que el <a href="/asistente">asistente</a> sabe del negocio además de los números: qué es cada proyecto, planes y
    precios, proveedores, acuerdos entre socios, metas. Escríbelo como se lo contarías a un contador nuevo.
  </p>
  <textarea bind:value={contexto} rows="12" class="contexto"></textarea>
  <div class="acciones" style="margin-top: 10px">
    <button onclick={guardarContexto}>Guardar contexto</button>
    <button class="fantasma chico" onclick={() => (contexto = CONTEXTO_NEGOCIO_INICIAL)}>Volver al texto inicial</button>
  </div>
</div>

<h2>Copias de seguridad</h2>
<div class="tarjeta">
  <p style="margin-top: 0">
    Descarga una copia de todo una vez al mes y guárdala en tu Drive o correo. Con ella puedes recuperar todo,
    o pasar los datos de la prueba local a la versión en internet.
  </p>
  <div class="acciones">
    <a class="boton" href="/api/exportar" download>Descargar copia (.json)</a>
  </div>
  <hr style="border: none; border-top: 1px solid var(--linea); margin: 18px 0" />
  <label for="imp">Restaurar una copia</label>
  <div class="acciones">
    <input id="imp" type="file" accept=".json,application/json" bind:this={archivo} style="flex: 1; min-width: 200px" />
    <button class="peligro" onclick={importar}>Importar y reemplazar todo</button>
  </div>
</div>

<p class="ayuda">Datos guardados en: <b>{data.modo === 'sqlite' ? 'SQLite local (datos/contabilidad.db)' : 'Turso (SQLite en la nube)'}</b></p>

<style>
  .contexto { font-size: 14px; line-height: 1.55; min-height: 220px; resize: vertical; }
</style>
