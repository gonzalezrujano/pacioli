<script>
  import { onMount, tick } from 'svelte';
  import { browser } from '$app/env';
  import N from '#lib/nucleo.js';
  import { usd, fechaCorta } from '#lib/formato.js';
  import { api, avisar } from '#lib/api.svelte.js';
  import { markdown } from '#lib/markdown.js';
  import { tipoMov } from '#lib/tipos.js';
  import Lineas from '#lib/componentes/Lineas.svelte';
  import Icono from '#lib/componentes/Icono.svelte';

  let { data } = $props();
  const D = $derived(data.datos);

  const CLAVE = 'conta:asistente:v1';
  const SUGERENCIAS = [
    '¿Cómo vamos este mes? Explícamelo fácil',
    'Hazme el estado de resultados de los últimos 3 meses',
    'Hoy pagué Vercel 20 y Supabase 25 con la tarjeta',
    '¿Quiénes son mis mejores clientes y quién dejó de pagar?',
    '¿Cuál es nuestro punto de equilibrio y qué tan lejos estamos?',
    '¿Qué diferencia hay entre costo del servicio y gasto operativo?',
  ];

  // contenidos: historial exacto para Gemini · mensajes: lo que se ve en pantalla
  let contenidos = $state([]);
  let mensajes = $state([]);
  let notas = $state([]); // lo que el usuario confirmó/descartó, para contárselo al asistente
  let texto = $state('');
  let pensando = $state(false);
  let autoGuardar = $state(false);
  let estado = $state({ configurado: true, modelo: '' });
  let lista;
  let campo;

  onMount(async () => {
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE) || '{}');
      contenidos = g.contenidos || [];
      mensajes = g.mensajes || [];
      notas = g.notas || [];
      autoGuardar = !!g.autoGuardar;
    } catch {}
    bajar();
    try { estado = await (await fetch('/api/asistente')).json(); } catch {}
  });
  $effect(() => {
    if (!browser) return;
    const g = { contenidos: contenidos.slice(-60), mensajes: mensajes.slice(-80), notas, autoGuardar };
    try { localStorage.setItem(CLAVE, JSON.stringify(g)); } catch {}
  });

  async function bajar() {
    await tick();
    lista?.scrollTo({ top: lista.scrollHeight, behavior: 'smooth' });
  }

  async function enviar(t = texto) {
    t = t.trim();
    if (!t || pensando) return;
    texto = '';
    mensajes.push({ rol: 'usuario', texto: t });
    const prefijo = notas.length ? `[Nota automática de la app: ${notas.join(' ')}]\n\n` : '';
    const pedido = [...contenidos, { role: 'user', parts: [{ text: prefijo + t }] }];
    notas = [];
    pensando = true;
    bajar();
    try {
      const r = await fetch('/api/asistente', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contenidos: pedido }),
      });
      if (r.status === 401) return (location.href = '/login');
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || `Error ${r.status}`);
      contenidos = j.contenidos;
      mensajes.push({
        rol: 'asistente', texto: j.texto, pasos: j.pasos,
        propuestas: j.propuestas.map((p) => ({ ...p, estado: 'pendiente' })),
      });
      bajar();
      if (autoGuardar) {
        const m = mensajes.at(-1);
        for (const p of m.propuestas) await confirmar(p);
      }
    } catch (e) {
      mensajes.push({ rol: 'asistente', error: e.message });
      contenidos = pedido; // se conserva lo que dijo el usuario
      bajar();
    } finally {
      pensando = false;
      await tick();
      campo?.focus();
    }
  }

  const copiaMaestros = () => JSON.parse(JSON.stringify({ config: D.config, cuentas: D.cuentas }));
  const describir = (p) =>
    p.clase === 'cuenta' ? `crear la cuenta «${p.datos.nombre}»`
    : p.clase === 'socio' ? `agregar al socio «${p.nombre}»`
    : p.clase === 'borrar' ? `borrar «${p.asiento.descripcion}» (id ${p.asiento.id})`
    : p.clase === 'editar' ? `corregir «${p.asiento.descripcion}» (id ${p.asiento.id})`
    : `registrar «${p.asiento.descripcion}» del ${p.asiento.fecha} por ${usd(N.sumar(p.asiento.lineas, (l) => l.d))} (id ${p.asiento.id})`;

  async function confirmar(p) {
    if (p.estado !== 'pendiente') return;
    p.estado = 'guardando';
    try {
      if (p.clase === 'nuevo') await api('POST', '/api/asientos', { asiento: p.asiento });
      else if (p.clase === 'editar') await api('PUT', '/api/asientos', { asiento: p.asiento });
      else if (p.clase === 'borrar') await api('DELETE', `/api/asientos?id=${encodeURIComponent(p.asiento.id)}`);
      else if (p.clase === 'cuenta' || p.clase === 'socio') {
        const m = copiaMaestros();
        const r = p.clase === 'cuenta'
          ? N.agregarCuenta({ ...m, asientos: D.asientos }, p.datos)
          : N.agregarSocio({ ...m, asientos: [] }, p.nombre);
        if (r.error) throw new Error(r.error);
        await api('PUT', '/api/maestros', m);
      }
      p.estado = 'guardado';
      notas.push(`El usuario CONFIRMÓ y ya quedó guardado: ${describir(p)}.`);
    } catch (e) {
      p.estado = 'pendiente';
      p.error = e.message;
      avisar(e.message, 'error');
    }
  }
  function descartar(p) {
    p.estado = 'descartado';
    notas.push(`El usuario DESCARTÓ: ${describir(p)} (no se guardó).`);
  }
  async function confirmarTodas(m) {
    for (const p of m.propuestas) await confirmar(p);
    avisar('Todo guardado');
  }

  function nueva() {
    if (mensajes.length && !confirm('¿Empezar una conversación nueva? La actual se borra de esta pantalla (lo guardado en la contabilidad no se toca).')) return;
    contenidos = []; mensajes = []; notas = [];
  }
  function teclado(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      enviar();
    }
  }
  const html = (t) => markdown(t || '').html;
  const pendientes = (m) => (m.propuestas || []).filter((p) => p.estado === 'pendiente').length;
  const NOMBRE_PASO = {
    consultar_resultados: 'resultados', consultar_balance: 'balance', consultar_metricas: 'métricas', libro_mayor: 'libro mayor',
    buscar_movimientos: 'movimientos', clientes_proveedores: 'clientes/proveedores', calcular_ajuste_tasa: 'ajuste por tasa',
  };
  const consultas = (m) => [...new Set((m.pasos || []).filter((p) => !p.escritura && NOMBRE_PASO[p.herramienta]).map((p) => NOMBRE_PASO[p.herramienta]))];
  const ICONO_CLASE = { cuenta: 'lista', socio: 'personas', borrar: 'basura', editar: 'lapiz' };
</script>

<div class="chat">
  <header class="cabecera">
    <div class="titulo">
      <span class="avatar-ia"><Icono n="chispa" t={20} grosor={2} /></span>
      <div>
        <h1>Asistente</h1>
        <p class="sub">Pregúntale de contabilidad o cuéntale qué pagaste y cobraste.</p>
      </div>
    </div>
    <div class="acciones">
      <label class="check auto" title="Si está activo, lo que proponga el asistente se guarda sin pedir confirmación">
        <input type="checkbox" bind:checked={autoGuardar} /> Guardar sin confirmar
      </label>
      <button class="sec chico" onclick={nueva} disabled={!mensajes.length}><Icono n="mas" t={14} grosor={2.4} /> Nueva</button>
    </div>
  </header>

  {#if !estado.configurado}
    <div class="info">
      <Icono n="info" />
      <div>
        El asistente no está configurado. Faltan las variables <code>VERTEX_SERVICE_ACCOUNT</code> y
        <code>VERTEX_PROJECT_ID</code> (ver Manual → «Asistente»).
      </div>
    </div>
  {/if}

  <div class="lista" bind:this={lista}>
    {#if !mensajes.length}
      <div class="bienvenida">
        <span class="avatar-ia grande"><Icono n="chispa" t={30} grosor={1.8} /></span>
        <h2>¿En qué te ayudo?</h2>
        <p>
          Conozco todos los números de {D.config.empresa} y cómo funciona el negocio. Puedo explicarte cualquier
          concepto, armarte reportes, y registrar lo que me cuentes: tú solo confirmas.
        </p>
        <div class="sugerencias">
          {#each SUGERENCIAS as s}<button class="sug" onclick={() => enviar(s)}>{s}</button>{/each}
        </div>
      </div>
    {/if}

    {#each mensajes as m, i (i)}
      {#if m.rol === 'usuario'}
        <div class="burbuja usuario">{m.texto}</div>
      {:else}
        <div class="respuesta">
          <span class="avatar-ia"><Icono n="chispa" t={16} grosor={2} /></span>
          <div class="cuerpo">
            {#if m.error}
              <div class="error"><Icono n="alerta" /> {m.error}</div>
            {:else}
              {#if consultas(m).length}
                <div class="consultas"><Icono n="buscar" t={12} /> Consultó: {consultas(m).join(', ')}</div>
              {/if}
              {#if m.texto}<div class="md">{@html html(m.texto)}</div>{/if}

              {#if m.propuestas?.length}
                <div class="propuestas">
                  {#each m.propuestas as p (p.id)}
                    {@const t = p.asiento ? tipoMov(p.asiento.tipo) : null}
                    <div class="propuesta t-{p.asiento?.tipo || 'manual'} {p.estado}" class:peligro={p.clase === 'borrar'}>
                      <div class="p-cab">
                        <span class="ficha"><Icono n={ICONO_CLASE[p.clase] || t?.icono || 'manualAsiento'} t={16} grosor={2.1} /></span>
                        <div class="p-titulo">
                          {#if p.clase === 'cuenta'}
                            <b>Nueva cuenta: {p.cuenta.nombre}</b>
                            <div class="ayuda">{p.cuenta.codigo} · {N.TIPOS[p.cuenta.tipo]}{p.cuenta.moneda ? ` · ${p.cuenta.moneda}` : ''}</div>
                          {:else if p.clase === 'socio'}
                            <b>Nuevo socio: {p.nombre}</b>
                            <div class="ayuda">Se crean sus cuentas de aportes y retiros</div>
                          {:else}
                            <b>{p.clase === 'borrar' ? 'Borrar: ' : p.clase === 'editar' ? 'Corregir: ' : ''}{p.asiento.descripcion}</b>
                            <div class="ayuda">
                              {fechaCorta(p.asiento.fecha)} · {t.corto}{p.asiento.original?.tasa ? ` · tasa ${p.asiento.original.tasa}` : ''}{p.asiento.nota ? ` · ${p.asiento.nota}` : ''}
                            </div>
                          {/if}
                        </div>
                        {#if p.asiento}<b class="p-monto num-tab">{usd(N.sumar(p.asiento.lineas, (l) => l.d))}</b>{/if}
                      </div>
                      {#if p.asiento && p.clase !== 'borrar'}
                        {#if p.clase === 'editar' && p.antes}
                          <div class="antes"><span class="etiqueta">antes</span> <Lineas {D} lineas={p.antes.lineas} cabecera={false} /></div>
                        {/if}
                        <Lineas {D} lineas={p.asiento.lineas} cabecera={false} />
                      {/if}
                      <div class="p-pie">
                        {#if p.estado === 'pendiente'}
                          <button class="chico" class:peligro-lleno={p.clase === 'borrar'} onclick={() => confirmar(p)}>
                            <Icono n="check" t={14} grosor={2.6} /> {p.clase === 'borrar' ? 'Sí, borrar' : 'Confirmar'}
                          </button>
                          <button class="fantasma chico" onclick={() => descartar(p)}>Descartar</button>
                          {#if p.error}<span class="p-error">{p.error}</span>{/if}
                        {:else if p.estado === 'guardando'}
                          <span class="ayuda">Guardando…</span>
                        {:else if p.estado === 'guardado'}
                          <span class="ok-chico"><Icono n="check" t={14} grosor={2.6} /> {p.clase === 'borrar' ? 'Borrado' : 'Guardado'}</span>
                        {:else}
                          <span class="ayuda">Descartado</span>
                        {/if}
                      </div>
                    </div>
                  {/each}
                  {#if pendientes(m) > 1}
                    <button class="todas" onclick={() => confirmarTodas(m)}><Icono n="check" t={15} grosor={2.6} /> Confirmar las {pendientes(m)}</button>
                  {/if}
                </div>
              {/if}
            {/if}
          </div>
        </div>
      {/if}
    {/each}

    {#if pensando}
      <div class="respuesta">
        <span class="avatar-ia"><Icono n="chispa" t={16} grosor={2} /></span>
        <div class="pensando"><span></span><span></span><span></span> Revisando tus números…</div>
      </div>
    {/if}
  </div>

  <form class="entrada" onsubmit={(e) => { e.preventDefault(); enviar(); }}>
    <textarea
      bind:this={campo} bind:value={texto} onkeydown={teclado} rows="1"
      placeholder="Ej. «ayer cobré 29 a Panadería Luna por Zelle» o «¿cómo va el margen?»"
      aria-label="Mensaje para el asistente" disabled={!estado.configurado}
    ></textarea>
    <button class="enviar" disabled={!texto.trim() || pensando || !estado.configurado} aria-label="Enviar">
      <Icono n="enviar" t={18} grosor={2.2} />
    </button>
  </form>
  <p class="pie-nota">
    Las respuestas pueden equivocarse: revisa cada movimiento antes de confirmarlo.
    {#if estado.modelo}<span class="modelo">· {estado.modelo}</span>{/if}
  </p>
</div>

<style>
  .chat { display: flex; flex-direction: column; height: calc(100dvh - 22px - 110px); max-width: 860px; }
  @media (min-width: 900px) { .chat { height: calc(100dvh - 36px - 40px); } }
  .cabecera { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 10px; }
  .titulo { display: flex; gap: 12px; align-items: center; }
  .titulo .sub { margin: 0; }
  h1 { font-size: 26px; }
  .auto { font-size: 13px; color: var(--suave); margin: 0; }
  @media (max-width: 640px) {
    .titulo .sub { display: none; }
    h1 { font-size: 22px; }
    .cabecera { flex-wrap: nowrap; }
    .auto { font-size: 12px; }
  }
  .auto input { width: 17px; height: 17px; }

  .avatar-ia {
    width: 32px; height: 32px; border-radius: 10px; flex: none; display: grid; place-items: center; color: #fff;
    background: linear-gradient(140deg, #1e3a6e, #0d1a33 60%, #b8861a);
  }
  .avatar-ia.grande { width: 58px; height: 58px; border-radius: 18px; margin: 0 auto 10px; }

  .lista { flex: 1; overflow-y: auto; padding: 8px 2px 16px; display: flex; flex-direction: column; gap: 14px; scroll-behavior: smooth; }
  .bienvenida { text-align: center; margin: auto 0; padding: 20px 6px; }
  .bienvenida h2 { justify-content: center; font-family: var(--display); font-size: 24px; margin: 0 0 6px; }
  .bienvenida p { color: var(--suave); max-width: 520px; margin: 0 auto 18px; }
  .sugerencias { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; max-width: 640px; margin: 0 auto; }
  .sug { background: var(--papel); color: var(--tinta); border: 1px solid var(--linea); font-weight: 500; font-size: 13.5px; padding: 8px 13px; border-radius: 999px; box-shadow: var(--sombra); text-align: left; }
  .sug:hover:not(:disabled) { background: var(--acento-suave); border-color: var(--acento); }

  .burbuja.usuario {
    align-self: flex-end; max-width: 82%; background: var(--acento); color: var(--sobre-acento);
    padding: 10px 14px; border-radius: 16px 16px 4px 16px; white-space: pre-wrap; overflow-wrap: anywhere;
  }
  .respuesta { display: flex; gap: 10px; align-items: flex-start; }
  .cuerpo { flex: 1; min-width: 0; }
  .consultas { font-size: 11.5px; color: var(--tenue); display: flex; gap: 5px; align-items: center; margin: 4px 0 4px; }

  .md { background: var(--papel); border: 1px solid var(--linea); border-radius: 4px 16px 16px 16px; padding: 12px 16px; box-shadow: var(--sombra); overflow-wrap: anywhere; }
  .md :global(p) { margin: 0 0 10px; line-height: 1.6; }
  .md :global(p:last-child), .md :global(ul:last-child), .md :global(ol:last-child) { margin-bottom: 0; }
  .md :global(h1), .md :global(h2), .md :global(h3), .md :global(h4) { font-size: 15px; margin: 14px 0 6px; font-family: var(--texto); }
  .md :global(h1:first-child), .md :global(h2:first-child), .md :global(h3:first-child) { margin-top: 0; }
  .md :global(ul), .md :global(ol) { margin: 0 0 10px; padding-left: 20px; }
  .md :global(li) { margin-bottom: 4px; line-height: 1.55; }
  .md :global(.tabla-scroll) { margin: 6px -16px 10px; padding: 0 16px; }
  .md :global(table) { font-size: 13.5px; }
  .md :global(th) { background: var(--papel-2); }
  .md :global(td), .md :global(th) { padding: 7px 8px; }
  .md :global(code) { font-family: var(--mono); font-size: 12.5px; background: var(--gris-suave); padding: 1px 5px; border-radius: 4px; }
  .md :global(blockquote) { margin: 8px 0; padding: 6px 12px; background: var(--ambar-suave); border-radius: 8px; }

  .propuestas { display: grid; gap: 8px; margin-top: 10px; }
  .propuesta { background: var(--papel); border: 1px solid var(--linea); border-left: 3px solid var(--t); border-radius: 12px; padding: 12px 14px; box-shadow: var(--sombra); transition: opacity .2s; }
  .propuesta.peligro { border-left-color: var(--rojo); background: color-mix(in srgb, var(--rojo-suave) 40%, var(--papel)); }
  .propuesta.descartado { opacity: .5; }
  .propuesta.guardado { border-color: color-mix(in srgb, var(--exito) 45%, var(--linea)); border-left-color: var(--exito); }
  .p-cab { display: flex; gap: 10px; align-items: flex-start; margin-bottom: 8px; }
  .p-cab .ficha { width: 30px; height: 30px; border-radius: 9px; }
  .p-titulo { flex: 1; min-width: 0; }
  .p-titulo .ayuda { margin: 1px 0 0; }
  .p-monto { white-space: nowrap; }
  .propuesta :global(.lineas) { padding-left: 40px; color: var(--suave); }
  .antes { opacity: .6; margin-bottom: 6px; text-decoration: line-through; text-decoration-color: var(--tenue); }
  .antes .etiqueta { margin-left: 40px; text-decoration: none; display: inline-block; }
  .p-pie { display: flex; gap: 6px; align-items: center; margin-top: 10px; padding-left: 40px; flex-wrap: wrap; }
  .p-error { color: var(--rojo); font-size: 12.5px; }
  .peligro-lleno { background: var(--rojo); border-color: var(--rojo); color: #fff; }
  .peligro-lleno:hover:not(:disabled) { filter: brightness(.9); background: var(--rojo) !important; border-color: var(--rojo) !important; }
  .ok-chico { color: var(--exito); font-weight: 600; font-size: 13px; display: inline-flex; gap: 4px; align-items: center; }
  .todas { justify-self: start; }
  @media (max-width: 560px) {
    .propuesta :global(.lineas), .p-pie { padding-left: 0; }
    .antes .etiqueta { margin-left: 0; }
  }

  .pensando { display: flex; align-items: center; gap: 4px; color: var(--suave); font-size: 13.5px; padding-top: 6px; }
  .pensando span { width: 6px; height: 6px; border-radius: 50%; background: var(--acento); animation: punto 1.2s infinite ease-in-out; }
  .pensando span:nth-child(2) { animation-delay: .15s; }
  .pensando span:nth-child(3) { animation-delay: .3s; margin-right: 6px; }
  @keyframes punto { 0%, 80%, 100% { opacity: .25; transform: scale(.8); } 40% { opacity: 1; transform: scale(1); } }

  .entrada {
    display: flex; gap: 8px; align-items: flex-end; background: var(--papel); border: 1px solid var(--linea-fuerte);
    border-radius: 16px; padding: 6px 6px 6px 14px; box-shadow: var(--sombra);
  }
  .entrada:focus-within { border-color: var(--acento); box-shadow: 0 0 0 3px color-mix(in srgb, var(--acento) 20%, transparent); }
  textarea {
    border: none; box-shadow: none !important; padding: 8px 0; resize: none; background: transparent;
    field-sizing: content; max-height: 180px; min-height: 24px; line-height: 1.45;
  }
  .enviar { width: 44px; height: 44px; padding: 0; border-radius: 12px; flex: none; }
  .pie-nota { font-size: 11.5px; color: var(--tenue); text-align: center; margin: 6px 0 0; }
  .modelo { font-family: var(--mono); font-size: 10.5px; }
</style>
