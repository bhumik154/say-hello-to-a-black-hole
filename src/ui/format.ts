/** To the nearest tonne, so the last digits do not flicker. */
export const formatMass = (kg: number) =>
  `${(Math.round(kg / 1000) * 1000).toLocaleString('en-US')} kg`;

export function formatDuration(seconds: number): string {
  if (seconds > 0 && seconds < 0.0995) return `${Math.round(seconds * 1000)} ms`;
  if (seconds < 10) return `${seconds.toFixed(1)} s`;
  const whole = Math.round(seconds);
  return whole < 60 ? `${whole} s` : `${Math.floor(whole / 60)} min ${whole % 60} s`;
}

const SUPERSCRIPT: Record<string, string> = {
  '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹',
};

export function formatScientific(value: number, unit: string): string {
  const [digits, exponent = '0'] = value.toExponential(2).split('e');
  const raised = [...exponent.replace('+', '')].map((c) => SUPERSCRIPT[c]).join('');
  return `${digits} × 10${raised} ${unit}`;
}
