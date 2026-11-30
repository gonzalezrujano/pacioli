<script>
  import texto from '../../../../MANUAL.md?raw';
  import { markdown } from '#lib/markdown.js';
  const { html, titulos } = markdown(texto);
</script>

<div class="manual">
  <nav class="indice">
    <b>Contenido</b>
    <ol>{#each titulos as t}<li><a href="#{t.id}">{t.texto}</a></li>{/each}</ol>
  </nav>
  {@html html}
</div>

<style>
  .manual { max-width: 780px; }
  .manual :global(h1) { font-size: 26px; }
  .manual :global(h2) { font-size: 20px; margin-top: 40px; padding-top: 14px; border-top: 1px solid var(--linea); scroll-margin-top: 70px; }
  .manual :global(h3) { font-size: 16px; margin-top: 24px; }
  .manual :global(p), .manual :global(li) { line-height: 1.65; }
  .manual :global(code) { font-family: var(--mono); font-size: 13px; background: var(--gris-suave); padding: 1px 5px; border-radius: 4px; }
  .manual :global(pre) { background: var(--oscuro); color: #e8ece9; padding: 14px 16px; border-radius: 10px; overflow-x: auto; font-size: 13px; }
  .manual :global(pre code) { background: none; padding: 0; color: inherit; }
  .manual :global(blockquote) { margin: 14px 0; padding: 8px 16px; background: var(--amarillo-suave); border-radius: 10px; }
  .manual :global(table) { margin: 12px 0; background: var(--papel); font-size: 14px; }
  .indice { background: var(--papel); border: 1px solid var(--linea); border-radius: 12px; padding: 14px 18px; font-size: 14px; }
  .indice ol { margin: 8px 0 0; padding-left: 22px; }
  @media (min-width: 760px) { .indice ol { columns: 2; } }
</style>
