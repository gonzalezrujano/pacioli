import { invalidate } from '$app/navigation';

// Llama a la API y recarga los datos de la app si salió bien.
export async function api(metodo, url, cuerpo) {
  const r = await fetch(url, {
    method: metodo,
    headers: { 'content-type': 'application/json' },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  let j = {};
  try { j = await r.json(); } catch {}
  if (r.status === 401) location.href = '/login';
  if (!r.ok) throw new Error(j.error || `Error ${r.status}`);
  await invalidate('app:datos');
  return j;
}

// Avisos cortos abajo de la pantalla
export const aviso = $state({ texto: '', tipo: 'ok' });
let timer;
export function avisar(texto, tipo = 'ok') {
  aviso.texto = texto;
  aviso.tipo = tipo;
  clearTimeout(timer);
  timer = setTimeout(() => (aviso.texto = ''), tipo === 'error' ? 6000 : 2800);
}
