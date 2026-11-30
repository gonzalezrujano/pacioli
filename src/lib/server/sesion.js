import crypto from 'node:crypto';
import { dev } from '$app/env';
import { CONTA_CLAVE, CONTA_SECRETO } from '$app/env/private';

export const COOKIE = 'conta_sesion';
const DURACION_DIAS = 30;

export const claveConfigurada = () => !!CONTA_CLAVE;

const secreto = () => CONTA_SECRETO || `sinda-conta:${CONTA_CLAVE}`;
const hmac = (texto) => crypto.createHmac('sha256', secreto()).update(texto).digest('hex');

function igualSeguro(a, b) {
  const ba = Buffer.from(String(a)), bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

export function claveCorrecta(intento) {
  // Se comparan los hash para que la comparación no dependa del largo
  return !!CONTA_CLAVE && igualSeguro(hmac('c:' + intento), hmac('c:' + CONTA_CLAVE));
}

export function sesionValida(valor) {
  if (!valor) return false;
  const [exp, firma] = valor.split('.');
  if (!exp || !firma || Number(exp) < Date.now()) return false;
  return igualSeguro(firma, hmac(exp));
}

export function crearSesion(cookies) {
  const exp = String(Date.now() + DURACION_DIAS * 864e5);
  cookies.set(COOKIE, `${exp}.${hmac(exp)}`, {
    path: '/', httpOnly: true, sameSite: 'lax', secure: !dev, maxAge: DURACION_DIAS * 86400,
  });
}

export function cerrarSesion(cookies) {
  cookies.delete(COOKIE, { path: '/' });
}
