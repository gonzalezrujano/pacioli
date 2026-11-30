import { redirect } from '@sveltejs/kit';
import { cerrarSesion } from '#lib/server/sesion.js';

export function POST({ cookies }) {
  cerrarSesion(cookies);
  redirect(303, '/login');
}
