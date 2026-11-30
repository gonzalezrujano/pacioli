import { leerTodo, modo } from '#lib/server/almacen.js';
import { claveConfigurada } from '#lib/server/sesion.js';

export async function load({ depends }) {
  depends('app:datos');
  return { datos: await leerTodo(), modo: modo(), conClave: claveConfigurada() };
}
