import { fail, redirect } from '@sveltejs/kit';
import { claveCorrecta, crearSesion } from '#lib/server/sesion.js';

export const actions = {
  default: async ({ request, cookies }) => {
    const form = await request.formData();
    if (!claveCorrecta(String(form.get('clave') || ''))) {
      await new Promise((r) => setTimeout(r, 800)); // frena intentos repetidos
      return fail(400, { error: 'Contraseña incorrecta.' });
    }
    crearSesion(cookies);
    redirect(303, '/');
  },
};
