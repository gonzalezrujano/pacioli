import { json } from '@sveltejs/kit';
import { leerTodo, guardarMaestros } from '#lib/server/almacen.js';
import { validarMaestros } from '#lib/server/validarMaestros.js';

export async function PUT({ request }) {
  const { config, cuentas } = await request.json();
  const D = await leerTodo();
  const error = validarMaestros(D.asientos, config, cuentas);
  if (error) return json({ error }, { status: 400 });
  await guardarMaestros(config, cuentas);
  return json({ ok: true });
}
