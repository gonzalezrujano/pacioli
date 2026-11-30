import { dev } from '$app/env';
import { COOKIE, claveConfigurada, sesionValida } from '#lib/server/sesion.js';

export async function handle({ event, resolve }) {
  const ruta = event.url.pathname;

  if (!claveConfigurada()) {
    // En local se puede usar sin contraseña. En internet, nunca.
    if (dev) return resolve(event);
    return new Response(
      'Falta configurar la variable CONTA_CLAVE en Vercel (Settings → Environment Variables).',
      { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8' } },
    );
  }

  if (ruta === '/login') return resolve(event);

  if (!sesionValida(event.cookies.get(COOKIE))) {
    if (ruta.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: 'Sesión vencida. Vuelve a entrar.' }), {
        status: 401, headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(null, { status: 303, headers: { location: '/login' } });
  }

  const respuesta = await resolve(event);
  respuesta.headers.set('X-Robots-Tag', 'noindex');
  return respuesta;
}
