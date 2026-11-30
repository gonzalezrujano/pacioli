import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markdown } from '../src/lib/markdown.js';

test('markdown: textos raros que escriba el asistente no traban la página', () => {
  for (const t of ['**Hola** | a |\n|---|\n| 1 |', '#1 cliente', '| suelto', '>', '|---|', '```\nsin cierre', '#\n|\n>']) {
    const { html } = markdown(t);
    assert.equal(typeof html, 'string', t);
  }
});

test('markdown: tablas, listas y negritas', () => {
  const { html } = markdown('### Título\n\n| Mes | Monto |\n|---|---:|\n| Nov | $1,00 |\n\n- **uno**\n- dos\n\n<script>x</script>');
  assert.match(html, /<h3/);
  assert.match(html, /<table>/);
  assert.match(html, /<strong>uno<\/strong>/);
  assert.doesNotMatch(html, /<script>/, 'el HTML se escapa');
});
