import { json } from '@sveltejs/kit';
import N from '#lib/nucleo.js';
import { leerTodo, guardarAsiento, actualizarAsiento, borrarAsiento } from '#lib/server/almacen.js';

const fallo = (status, error) => json({ error }, { status });

// Copia solo los campos conocidos: nada raro que venga del navegador llega a la base.
function limpiar(asiento, creado) {
  return {
    id: asiento.id, fecha: asiento.fecha, tipo: String(asiento.tipo || 'manual'),
    descripcion: String(asiento.descripcion || ''), tercero: String(asiento.tercero || ''),
    nota: String(asiento.nota || ''), original: asiento.original || null,
    lineas: asiento.lineas.map((l) => {
      const x = { c: l.c, d: N.r2(l.d), h: N.r2(l.h) };
      if (l.mo !== undefined) x.mo = N.r2(l.mo);
      return x;
    }),
    creado,
  };
}

export async function POST({ request }) {
  const { asiento } = await request.json();
  const D = await leerTodo();
  const error = N.validarAsiento(D, asiento);
  if (error) return fallo(400, error);
  if (D.asientos.some((a) => a.id === asiento.id)) return fallo(409, 'Ese movimiento ya estaba guardado.');
  await guardarAsiento(limpiar(asiento, new Date().toISOString()));
  return json({ ok: true });
}

// Editar un movimiento ya guardado (conserva su id y su fecha de creación).
export async function PUT({ request }) {
  const { asiento } = await request.json();
  const D = await leerTodo();
  const error = N.validarAsiento(D, asiento);
  if (error) return fallo(400, error);
  const actual = D.asientos.find((a) => a.id === asiento.id);
  if (!actual) return fallo(404, 'Ese movimiento ya no existe. ¿Lo borraron?');
  const ok = await actualizarAsiento(limpiar(asiento, actual.creado || new Date().toISOString()));
  if (!ok) return fallo(404, 'Ese movimiento ya no existe.');
  return json({ ok: true });
}

export async function DELETE({ url }) {
  const id = url.searchParams.get('id');
  if (!id) return fallo(400, 'Falta el id.');
  await borrarAsiento(id);
  return json({ ok: true });
}
