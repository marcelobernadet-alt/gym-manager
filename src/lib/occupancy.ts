// Clases de color de fondo según el % de ocupación de un turno:
// 50% amarillo, 75% naranja, 100% (lleno) rojo. Por debajo de 50% no se resalta.
export function occupancyClass(bookedCount: number, capacity: number): string {
  if (!capacity || capacity <= 0) return '';
  const pct = bookedCount / capacity;
  if (pct >= 1) return 'bg-error-container text-on-error-container';
  if (pct >= 0.75) return 'bg-orange-container text-on-orange-container';
  if (pct >= 0.5) return 'bg-warning-container text-on-warning-container';
  return '';
}
