import { json } from '@sveltejs/kit';
import { leerTodo } from '#lib/server/almacen.js';
import { generar, geminiConfigurado, modelo } from '#lib/server/gemini.js';
import { HERRAMIENTAS, ESCRITURAS, ejecutar, instrucciones, hoyCaracas } from '#lib/asistente.js';

const MAX_LLAMADAS = 8; // herramientas por mensaje del usuario
const MAX_CONTENIDOS = 40; // historial que se reenvía a Gemini

// Recorta el historial empezando siempre en un mensaje escrito por el usuario
// (nunca a la mitad de una llamada a herramienta y su respuesta).
function recortar(contenidos) {
  if (contenidos.length <= MAX_CONTENIDOS) return contenidos;
  let i = contenidos.length - MAX_CONTENIDOS;
  while (i < contenidos.length && !(contenidos[i].role === 'user' && contenidos[i].parts?.some((p) => typeof p.text === 'string'))) i++;
  return contenidos.slice(i);
}

export function GET() {
  return json({ configurado: geminiConfigurado(), modelo: modelo() });
}

export async function POST({ request }) {
  if (!geminiConfigurado()) {
    return json({ error: 'El asistente no está configurado: faltan VERTEX_SERVICE_ACCOUNT y VERTEX_PROJECT_ID.' }, { status: 503 });
  }
  const { contenidos } = await request.json();
  if (!Array.isArray(contenidos) || !contenidos.length) return json({ error: 'Mensaje vacío.' }, { status: 400 });

  // Copia de trabajo: las propuestas de este turno se ven en las siguientes llamadas del mismo turno
  const D = structuredClone(await leerTodo());
  const hoy = hoyCaracas();
  const sistema = instrucciones(D, hoy);
  const historial = recortar(contenidos);
  const nuevos = [];
  const propuestas = [];
  const pasos = [];

  try {
    for (let vuelta = 0; vuelta <= MAX_LLAMADAS; vuelta++) {
      const respuesta = await generar({ sistema, contenidos: [...historial, ...nuevos], herramientas: HERRAMIENTAS });
      nuevos.push(respuesta);
      const llamadas = respuesta.parts.filter((p) => p.functionCall);
      if (!llamadas.length) break;
      if (vuelta === MAX_LLAMADAS) {
        nuevos.push({ role: 'model', parts: [{ text: 'Me detuve porque necesitaba demasiados pasos. ¿Puedes dividir el pedido en partes más pequeñas?' }] });
        break;
      }
      const respuestas = llamadas.map(({ functionCall: { name, args } }) => {
        const r = ejecutar(D, name, args || {}, hoy);
        pasos.push({ herramienta: name, escritura: ESCRITURAS.has(name), error: r.resultado?.error || null });
        if (r.propuesta) {
          const id = crypto.randomUUID();
          propuestas.push({ id, herramienta: name, ...r.propuesta });
          r.resultado.propuesta_id = id;
        }
        return { functionResponse: { name, response: r.resultado } };
      });
      nuevos.push({ role: 'user', parts: respuestas });
    }
  } catch (e) {
    console.error('asistente', e);
    return json({ error: e.message || 'El asistente falló.' }, { status: 502 });
  }

  // Se muestra la respuesta final; los textos intermedios ("voy a buscar…") solo si no hubo final.
  const textoDe = (c) => c.parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('\n').trim();
  const delModelo = nuevos.filter((c) => c.role === 'model').map(textoDe).filter(Boolean);
  const texto = (textoDe(nuevos.at(-1)) || delModelo.join('\n\n')).trim();
  return json({ contenidos: [...historial, ...nuevos], texto, propuestas, pasos, modelo: modelo() });
}
