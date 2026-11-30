// Presentación de cada tipo de movimiento (ícono, color y textos).
export const TIPOS_MOV = {
  cobro: { icono: 'cobro', titulo: 'Cobro a cliente', corto: 'Cobro', desc: 'Un cliente te pagó' },
  gasto: { icono: 'gasto', titulo: 'Pago de gasto', corto: 'Pago', desc: 'Pagaste un servicio, proveedor o deuda' },
  aporte: { icono: 'aporte', titulo: 'Aporte de socio', corto: 'Aporte', desc: 'Un socio puso dinero' },
  retiro: { icono: 'retiro', titulo: 'Retiro de socio', corto: 'Retiro', desc: 'Un socio sacó dinero para él' },
  transferencia: { icono: 'transferencia', titulo: 'Transferencia / cambio', corto: 'Transferencia', desc: 'Mover dinero entre cuentas propias' },
  ajuste: { icono: 'ajuste', titulo: 'Ajuste por tasa', corto: 'Ajuste cambio', desc: 'Actualizar el valor de los bolívares' },
  manual: { icono: 'manualAsiento', titulo: 'Asiento manual', corto: 'Manual', desc: 'Casos especiales y correcciones' },
};
export const tipoMov = (t) => TIPOS_MOV[t] || TIPOS_MOV.manual;
