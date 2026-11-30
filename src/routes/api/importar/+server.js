import { json } from '@sveltejs/kit';
import N from '#lib/nucleo.js';
import { reemplazarTodo } from '#lib/server/almacen.js';
import { validarMaestros } from '#lib/server/validarMaestros.js';

// Reemplaza todos los datos con una copia de respaldo (archivo .json exportado desde Configuración).
export async function POST({ request }) {
  const D = await request.json();
  if (!D || !Array.isArray(D.asientos)) return json({ error: 'El archivo no es una copia válida.' }, { status: 400 });
  const error =
    validarMaestros(D.asientos, D.config, D.cuentas) ||
    D.asientos.map((a) => N.validarAsiento(D, a)).find(Boolean);
  if (error) return json({ error }, { status: 400 });
  await reemplazarTodo(D);
  return json({ ok: true, asientos: D.asientos.length });
}
