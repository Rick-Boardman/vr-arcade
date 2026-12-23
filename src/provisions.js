/** One settlement period. Spend ordinary stock before emergency reserves.
 * Supply the actual usable harvest after weather, production and storage limits.
 * The same calculation works for a hypothetical choice and the committed turn.
 */
export function planRations({ stock, harvest = 0, reserve = 0, demand }) {
  const available = stock + harvest;
  for (const n of [stock, harvest, reserve, demand, available, available + reserve]) {
    if (!Number.isSafeInteger(n) || n < 0) throw new RangeError("arcade/provisions: invalid quantity");
  }
  const eaten = Math.min(available, demand);
  const drawn = Math.min(reserve, demand - eaten);
  return {
    eaten, drawn, remaining: available - eaten, reserveLeft: reserve - drawn,
    shortfall: demand - eaten - drawn
  };
}
