<script>
  import Icono from '#lib/componentes/Icono.svelte';
  let { form } = $props();
  let ver = $state(false);
  let enviando = $state(false);
</script>

<div class="fondo">
  <div class="caja">
    <div class="sello">P</div>
    <h1>Pacioli</h1>
    <p class="sub">Tu contabilidad, siempre en orden. Escribe la contraseña para entrar.</p>
    <form method="POST" onsubmit={() => (enviando = true)}>
      <div class="campo">
        <label for="clave">Contraseña</label>
        <div class="con-boton">
          <!-- svelte-ignore a11y_autofocus -->
          <input id="clave" name="clave" type={ver ? 'text' : 'password'} autocomplete="current-password" required autofocus />
          <button type="button" class="fantasma icono" onclick={() => (ver = !ver)} aria-label={ver ? 'Ocultar' : 'Mostrar'}>
            <Icono n={ver ? 'ojoNo' : 'ojo'} t={18} />
          </button>
        </div>
      </div>
      {#if form?.error}<div class="error"><Icono n="alerta" /> {form.error}</div>{/if}
      <button class="ancho" disabled={enviando}><Icono n="candado" t={17} /> {enviando ? 'Entrando…' : 'Entrar'}</button>
    </form>
  </div>
</div>

<style>
  .fondo {
    min-height: 100vh; display: grid; place-items: center; padding: 20px;
    background:
      radial-gradient(ellipse at 20% 0%, color-mix(in srgb, var(--acento) 18%, transparent), transparent 55%),
      radial-gradient(ellipse at 100% 100%, color-mix(in srgb, var(--oro-vivo) 14%, transparent), transparent 50%),
      var(--fondo);
  }
  .caja {
    width: 100%; max-width: 380px; padding: 32px 28px 28px; background: var(--papel);
    border: 1px solid var(--linea); border-radius: 20px; box-shadow: var(--sombra-alta); text-align: center;
  }
  .sello {
    width: 56px; height: 56px; margin: 0 auto 14px; border-radius: 16px; display: grid; place-items: center;
    background: linear-gradient(145deg, #e6bd45, #b8861a); color: #0d1a33; font-family: var(--display); font-size: 30px; font-weight: 600;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, .35), 0 8px 22px rgba(212, 160, 23, .35);
  }
  form { text-align: left; margin-top: 8px; }
  .con-boton { position: relative; }
  .con-boton input { padding-right: 46px; }
  .con-boton button { position: absolute; right: 4px; top: 50%; transform: translateY(-50%); }
  .con-boton button:active { transform: translateY(-50%); }
</style>
