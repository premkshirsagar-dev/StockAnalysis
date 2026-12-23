function number(value) { return Number.isFinite(Number(value)) ? Number(value) : null; }

function matchesTechnicalConditions(snapshot, query = {}) {
  const close = number(snapshot.close); const sma20 = number(snapshot.sma20); const sma50 = number(snapshot.sma50); const sma5 = number(snapshot.sma5); const averageVolume20 = number(snapshot.averageVolume20); const volume = number(snapshot.volume); const relativeVolume = number(snapshot.relativeVolume20);
  if (query.priceAboveSma20 === "true" && !(close != null && sma20 != null && close > sma20)) return false;
  if (query.priceBelowSma50 === "true" && !(close != null && sma50 != null && close < sma50)) return false;
  if (query.sma5AboveSma20 === "true" && !(sma5 != null && sma20 != null && sma5 > sma20)) return false;
  if (query.highVolume === "true" && !(relativeVolume != null && relativeVolume >= Number(query.volumeMultiplier || 2))) return false;
  if (query.minAverageVolume && !(averageVolume20 != null && averageVolume20 >= Number(query.minAverageVolume))) return false;
  if (query.crossover && snapshot.crossoverStatus !== query.crossover) return false;
  if (query.newCrossover === "true" && !snapshot.newlyCrossed) return false;
  return true;
}

function sortTechnical(rows, sortBy = "relativeVolume20", order = "desc") { const direction = order === "asc" ? 1 : -1; return rows.sort((a, b) => (Number(a[sortBy] || 0) - Number(b[sortBy] || 0)) * direction); }
module.exports = { matchesTechnicalConditions, sortTechnical };
