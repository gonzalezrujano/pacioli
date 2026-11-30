import N from '#lib/nucleo.js';

const TIPOS = Object.keys(N.TIPOS);

// Revisa configuración + plan de cuentas antes de guardarlos.
export function validarMaestros(asientos, config, cuentas) {
  if (!config || typeof config !== 'object' || !Array.isArray(config.socios)) return 'Configuración inválida.';
  if (!Array.isArray(cuentas) || !cuentas.length) return 'Plan de cuentas vacío.';
  const codigos = new Set();
  for (const c of cuentas) {
    if (!c.codigo || !c.nombre || !TIPOS.includes(c.tipo)) return `Cuenta inválida: ${c.codigo || '?'}`;
    if (codigos.has(c.codigo)) return `Código repetido: ${c.codigo}`;
    codigos.add(c.codigo);
  }
  // Las cuentas que el sistema usa automáticamente no se pueden borrar
  for (const cod of Object.values(N.CTA)) if (!codigos.has(cod)) return `La cuenta ${cod} es necesaria.`;
  for (const a of asientos) {
    for (const l of a.lineas) {
      if (!codigos.has(l.c)) return `No se puede borrar la cuenta ${l.c}: tiene movimientos.`;
    }
  }
  return null;
}
