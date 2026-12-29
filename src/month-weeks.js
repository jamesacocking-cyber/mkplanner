/** A month (0 = January) as weeks of seven days such as '2026-12-29', Monday first; null for days outside it. */
export function monthWeeks(year, month) {
  const pad = (n) => String(n).padStart(2, '0');
  const lead = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, d) => `${year}-${pad(month + 1)}-${pad(d + 1)}`)];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}
