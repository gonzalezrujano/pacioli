import { leerTodo } from '#lib/server/almacen.js';

export async function GET() {
  const D = await leerTodo();
  const hoy = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(D, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="pacioli-${hoy}.json"`,
    },
  });
}
