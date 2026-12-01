<script>
  import { page } from '$app/state';
  import { aviso } from '#lib/api.svelte.js';
  import Icono from '#lib/componentes/Icono.svelte';
  let { data, children } = $props();
  let menuAbierto = $state(false);

  const enlaces = [
    { href: '/', texto: 'Inicio', icono: 'inicio' },
    { href: '/asistente', texto: 'Asistente', icono: 'chispa', nuevo: true },
    { href: '/diario', texto: 'Libro diario', icono: 'libro' },
    { href: '/mayor', texto: 'Libro mayor', icono: 'mayor' },
    { sep: 'Reportes' },
    { href: '/resultados', texto: 'Estado de resultados', icono: 'grafico' },
    { href: '/balance', texto: 'Balance general', icono: 'balanza' },
    { href: '/terceros', texto: 'Clientes y proveedores', icono: 'tienda' },
    { href: '/socios', texto: 'Socios', icono: 'personas' },
    { sep: 'Ajustes' },
    { href: '/cuentas', texto: 'Plan de cuentas', icono: 'lista' },
    { href: '/config', texto: 'Configuración', icono: 'ajustes' },
    { href: '/manual', texto: 'Manual', icono: 'manual' },
  ];
  const pestañas = [
    { href: '/', texto: 'Inicio', icono: 'inicio' },
    { href: '/diario', texto: 'Diario', icono: 'libro' },
    { href: '/registrar', texto: 'Registrar', icono: 'mas', centro: true },
    { href: '/asistente', texto: 'Asistente', icono: 'chispa' },
  ];
  const activo = (href) => (href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href));
  const inicial = $derived((data.datos.config.empresa || 'S').trim().charAt(0).toUpperCase());
  $effect(() => {
    page.url.pathname;
    menuAbierto = false;
  });
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (menuAbierto = false)} />

<div class="app">
  <aside class="lateral" class:abierto={menuAbierto}>
    <a href="/" class="marca">
      <span class="sello">{inicial}</span>
      <span class="marca-texto">{data.datos.config.empresa}<small>Pacioli</small></span>
    </a>

    <a href="/registrar" class="registrar boton oro" class:activo={activo('/registrar')}>
      <Icono n="mas" t={18} grosor={2.4} /> Registrar movimiento
    </a>

    <nav>
      {#each enlaces as e}
        {#if e.sep}
          <div class="separador">{e.sep}</div>
        {:else}
          <a href={e.href} class:activo={activo(e.href)} aria-current={activo(e.href) ? 'page' : undefined}>
            <Icono n={e.icono} t={17} /> {e.texto}
            {#if e.nuevo}<span class="nuevo">IA</span>{/if}
          </a>
        {/if}
      {/each}
    </nav>
    <div class="pie">
      {#if data.modo === 'sqlite'}<span class="modo"><span class="punto"></span> Modo local · SQLite</span>{/if}
      {#if data.conClave}
        <form method="POST" action="/logout"><button class="salir"><Icono n="salir" t={15} /> Cerrar sesión</button></form>
      {/if}
    </div>
  </aside>
  {#if menuAbierto}<button class="velo" aria-label="Cerrar menú" onclick={() => (menuAbierto = false)}></button>{/if}

  <main>{@render children()}</main>

  <nav class="pestañas" aria-label="Navegación rápida">
    {#each pestañas as p}
      <a href={p.href} class:activo={activo(p.href)} class:centro={p.centro}>
        <span class="ic"><Icono n={p.icono} t={p.centro ? 24 : 21} grosor={p.centro ? 2.4 : 1.8} /></span>
        <span class="tx">{p.texto}</span>
      </a>
    {/each}
    <button class:activo={menuAbierto} onclick={() => (menuAbierto = !menuAbierto)}>
      <span class="ic"><Icono n="menu" t={21} /></span><span class="tx">Más</span>
    </button>
  </nav>

  {#if aviso.texto}
    <div class="aviso" class:mal={aviso.tipo === 'error'} role="status">
      <Icono n={aviso.tipo === 'error' ? 'alerta' : 'check'} t={18} grosor={2.2} />
      <span>{aviso.texto}</span>
    </div>
  {/if}
</div>

<style>
  .app { min-height: 100vh; }

  /* ---------- Lateral ---------- */
  .lateral {
    position: fixed; z-index: 40; top: 0; bottom: 0; left: 0; width: 264px;
    background: var(--oscuro); color: var(--sobre-oscuro);
    padding: max(20px, env(safe-area-inset-top)) 14px 18px; overflow-y: auto;
    transform: translateX(-100%); transition: transform var(--medio) var(--curva);
    display: flex; flex-direction: column;
  }
  .lateral.abierto { transform: none; box-shadow: var(--sombra-alta); }
  .velo { position: fixed; inset: 0; z-index: 30; background: rgba(0, 0, 0, .4); border: none; border-radius: 0; padding: 0; }
  .velo:hover { background: rgba(0, 0, 0, .4) !important; }

  .marca { display: flex; align-items: center; gap: 11px; color: inherit; text-decoration: none; padding: 2px 8px 18px; }
  .sello {
    width: 38px; height: 38px; border-radius: 11px; display: grid; place-items: center; flex: none;
    background: linear-gradient(145deg, #e6bd45, #b8861a); color: #0d1a33;
    font-family: var(--display); font-size: 22px; font-weight: 600;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, .35), 0 4px 12px rgba(212, 160, 23, .25);
  }
  .marca-texto { font-family: var(--display); font-size: 19px; font-weight: 600; line-height: 1.1; display: flex; flex-direction: column; }
  .marca-texto small { font-family: var(--texto); font-size: 11.5px; font-weight: 500; opacity: .55; letter-spacing: .04em; text-transform: uppercase; margin-top: 2px; }

  .registrar {
    display: flex; width: 100%; padding: 11px 12px; border-radius: 11px; margin-bottom: 16px;
    box-shadow: 0 6px 18px rgba(212, 160, 23, .22);
  }

  nav:not(.pestañas) { flex: 1; }
  nav:not(.pestañas) a {
    display: flex; align-items: center; gap: 11px; padding: 8px 11px; border-radius: 9px;
    color: inherit; text-decoration: none; margin-bottom: 1px; font-size: 14.5px; opacity: .82;
    transition: background .12s, opacity .12s;
  }
  nav:not(.pestañas) a:hover { background: rgba(255, 255, 255, .07); opacity: 1; }
  nav:not(.pestañas) a { position: relative; }
  nav:not(.pestañas) a.activo { background: rgba(255, 255, 255, .09); font-weight: 600; opacity: 1; }
  nav:not(.pestañas) a.activo::before {
    content: ''; position: absolute; left: -14px; top: 7px; bottom: 7px; width: 3px; border-radius: 0 3px 3px 0; background: #d4a017;
  }
  nav:not(.pestañas) a.activo :global(svg) { color: #e6bd45; }
  .nuevo { margin-left: auto; font-size: 10.5px; font-weight: 700; letter-spacing: .05em; padding: 1px 7px; border-radius: 6px; background: rgba(212, 160, 23, .18); color: #e6bd45; border: 1px solid rgba(212, 160, 23, .35); }
  .separador { font-size: 10.5px; text-transform: uppercase; letter-spacing: .1em; opacity: .42; margin: 18px 11px 6px; font-weight: 600; }
  .pie { margin-top: 18px; font-size: 12px; display: grid; gap: 8px; padding: 0 4px; }
  .modo { display: flex; align-items: center; gap: 7px; background: rgba(255, 255, 255, .06); border-radius: 8px; padding: 6px 10px; opacity: .8; }
  .punto { width: 7px; height: 7px; border-radius: 50%; background: #e2b25e; }
  .salir {
    background: none; border: 1px solid rgba(255, 255, 255, .16); color: var(--sobre-oscuro);
    width: 100%; font-weight: 500; font-size: 13px; padding: 8px;
  }
  .salir:hover { background: rgba(255, 255, 255, .07) !important; border-color: rgba(255, 255, 255, .3) !important; }

  main { padding: max(22px, env(safe-area-inset-top)) 16px 110px; max-width: 1200px; }

  /* ---------- Pestañas (celular) ---------- */
  .pestañas {
    position: fixed; z-index: 35; left: 0; right: 0; bottom: 0; display: grid; grid-template-columns: repeat(5, 1fr);
    background: color-mix(in srgb, var(--papel) 92%, transparent); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
    border-top: 1px solid var(--linea); padding: 6px 6px max(8px, env(safe-area-inset-bottom));
  }
  .pestañas a, .pestañas button {
    display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 4px 0; border: none; border-radius: 10px;
    background: none; color: var(--suave); text-decoration: none; font-size: 10.5px; font-weight: 500;
  }
  .pestañas button:hover { background: none !important; }
  .pestañas .activo { color: var(--acento); font-weight: 650; }
  .pestañas .centro .ic {
    width: 48px; height: 48px; margin-top: -22px; border-radius: 16px; display: grid; place-items: center;
    background: var(--oro-vivo); color: var(--sobre-oro); box-shadow: 0 6px 16px rgba(212, 160, 23, .4);
    border: 3px solid var(--fondo);
  }
  .pestañas .centro .tx { margin-top: 1px; }

  /* ---------- Aviso ---------- */
  .aviso {
    position: fixed; z-index: 50; left: 14px; right: 14px; bottom: calc(84px + env(safe-area-inset-bottom));
    display: flex; gap: 10px; align-items: center;
    background: var(--oscuro-2); color: #fff; padding: 13px 16px; border-radius: 12px; box-shadow: var(--sombra-alta);
    animation: entra .25s ease;
  }
  .aviso :global(svg) { color: #6ee7a0; flex: none; }
  .aviso.mal { background: #9a2a1f; }
  .aviso.mal :global(svg) { color: #fff; }
  @keyframes entra { from { opacity: 0; transform: translateY(10px); } }

  @media (min-width: 900px) {
    .pestañas, .velo { display: none; }
    .lateral { transform: none; width: 240px; }
    main { margin-left: 240px; padding: 36px 44px 80px; }
    .aviso { left: auto; right: 24px; bottom: 24px; max-width: 440px; }
  }
</style>
