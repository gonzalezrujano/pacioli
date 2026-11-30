const nf = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const usd = (n) => (n < 0 ? '-$' : '$') + nf.format(Math.abs(n || 0));
export const bs = (n) => 'Bs ' + nf.format(n || 0);
export const dinero = (n, moneda) => (moneda === 'VES' ? bs(n) : usd(n));
export const pct = (n) => (n === null || n === undefined ? '-' : nf.format(n) + ' %');

const dos = (n) => String(n).padStart(2, '0');
export function hoy() {
  const d = new Date();
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}
export const mesActual = () => hoy().slice(0, 7);

const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];
export function nombreMes(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${MESES_LARGOS[m - 1]} ${y}`;
}
export function fechaCorta(f) {
  const [y, m, d] = f.split('-');
  return `${d}/${m}/${y}`;
}

export const ETIQUETA_TIPO = {
  cobro: 'Cobro', gasto: 'Pago', aporte: 'Aporte', retiro: 'Retiro',
  transferencia: 'Transferencia', ajuste: 'Ajuste cambio', manual: 'Manual',
};
