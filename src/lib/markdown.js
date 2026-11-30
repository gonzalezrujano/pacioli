// Conversor mínimo de Markdown a HTML para el manual (títulos, párrafos, listas, tablas,
// citas, bloques de código, negritas, cursivas, enlaces). El manual lo escribimos nosotros.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const slug = (s) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function enLinea(t) {
  return esc(t)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
}

export function markdown(md) {
  const lineas = md.replace(/\r/g, '').split('\n');
  const out = [];
  const titulos = [];
  let i = 0;
  while (i < lineas.length) {
    const l = lineas[i];
    if (l.startsWith('```')) {
      const buf = [];
      i++;
      while (i < lineas.length && !lineas[i].startsWith('```')) buf.push(esc(lineas[i++]));
      i++;
      out.push(`<pre><code>${buf.join('\n')}</code></pre>`);
      continue;
    }
    const h = l.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const nivel = h[1].length, id = slug(h[2]);
      if (nivel === 2) titulos.push({ id, texto: h[2] });
      out.push(`<h${nivel} id="${id}">${enLinea(h[2])}</h${nivel}>`);
      i++;
      continue;
    }
    if (/^---+\s*$/.test(l)) { out.push('<hr />'); i++; continue; }
    if (l.startsWith('|') && /^\|[\s:|-]+\|?\s*$/.test(lineas[i + 1] || '')) {
      const celdas = (s) => s.trim().replace(/^\||\|$/g, '').split('|').map((c) => enLinea(c.trim()));
      const cab = celdas(l);
      i += 2;
      const filas = [];
      while (i < lineas.length && lineas[i].startsWith('|')) filas.push(celdas(lineas[i++]));
      out.push(
        `<div class="tabla-scroll"><table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>` +
          filas.map((f) => `<tr>${f.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('') +
          '</tbody></table></div>',
      );
      continue;
    }
    if (l.startsWith('>')) {
      const buf = [];
      while (i < lineas.length && lineas[i].startsWith('>')) buf.push(lineas[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${markdown(buf.join('\n')).html}</blockquote>`);
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const ordenada = /^\s*\d+\./.test(l);
      const buf = [];
      while (i < lineas.length && /^\s*([-*]|\d+\.)\s+/.test(lineas[i])) {
        buf.push(`<li>${enLinea(lineas[i].replace(/^\s*([-*]|\d+\.)\s+/, ''))}</li>`);
        i++;
      }
      out.push(ordenada ? `<ol>${buf.join('')}</ol>` : `<ul>${buf.join('')}</ul>`);
      continue;
    }
    if (!l.trim()) { i++; continue; }
    // Párrafo. Siempre consume al menos una línea: una línea que "parece" tabla o título
    // pero no lo es (ej. «|---|» suelto o «#1») se muestra como texto en vez de trabar el bucle.
    const buf = [lineas[i++]];
    while (i < lineas.length && lineas[i].trim() && !/^(#|```|>|\||\s*([-*]|\d+\.)\s)/.test(lineas[i])) {
      buf.push(lineas[i++]);
    }
    out.push(`<p>${enLinea(buf.join(' '))}</p>`);
  }
  return { html: out.join('\n'), titulos };
}
