const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

/**
 * Formats a numeric value in Brazilian Real (R$).
 */
export function formatBRL(value: number): string {
  return brlFormatter.format(value);
}
