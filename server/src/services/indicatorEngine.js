function numeric(value) { return Number.isFinite(Number(value)) ? Number(value) : 0; }

function sourceValue(candle, source = "close") { return numeric(candle[source] ?? candle.close); }

function movingAverage(candles = [], period = 20, source = "close", type = "SMA") {
  const length = Math.max(1, Number(period) || 20);
  const values = candles.map((candle) => sourceValue(candle, source));
  if (type === "EMA") {
    const multiplier = 2 / (length + 1);
    let previous = values[0];
    return values.map((value, index) => {
      previous = index === 0 ? value : (value - previous) * multiplier + previous;
      return index < length - 1 ? null : { time: candles[index].time, timestamp: candles[index].timestamp, value: previous };
    }).filter(Boolean);
  }
  if (type === "WMA") {
    const weightTotal = (length * (length + 1)) / 2;
    return values.map((value, index) => {
      if (index < length - 1) return null;
      const window = values.slice(index - length + 1, index + 1);
      const weighted = window.reduce((sum, item, offset) => sum + item * (offset + 1), 0) / weightTotal;
      return { time: candles[index].time, timestamp: candles[index].timestamp, value: weighted };
    }).filter(Boolean);
  }
  return values.map((value, index) => {
    if (index < length - 1) return null;
    const window = values.slice(index - length + 1, index + 1);
    return { time: candles[index].time, timestamp: candles[index].timestamp, value: window.reduce((sum, item) => sum + item, 0) / length };
  }).filter(Boolean);
}

function averageVolume(candles = [], period = 20) { return movingAverage(candles, period, "volume", "SMA"); }
function relativeVolume(candles = [], period = 20) {
  const averages = averageVolume(candles, period);
  const byTime = new Map(averages.map((item) => [item.time, item.value]));
  return candles.map((candle) => ({ time: candle.time, timestamp: candle.timestamp, value: byTime.has(candle.time) && byTime.get(candle.time) ? numeric(candle.volume) / byTime.get(candle.time) : null })).filter((item) => item.value !== null);
}

function latest(series) { return series.length ? series[series.length - 1].value : null; }
function crossover(shortSeries, longSeries, direction) {
  const longByTime = new Map(longSeries.map((item) => [item.time, item.value]));
  const points = shortSeries.filter((item) => longByTime.has(item.time));
  const signals = [];
  for (let index = 1; index < points.length; index += 1) {
    const previousShort = points[index - 1].value;
    const previousLong = longByTime.get(points[index - 1].time);
    const currentShort = points[index].value;
    const currentLong = longByTime.get(points[index].time);
    const crossed = direction === "golden" ? previousShort <= previousLong && currentShort > currentLong : previousShort >= previousLong && currentShort < currentLong;
    if (crossed) signals.push({ time: points[index].time, value: currentShort, type: direction });
  }
  return signals;
}
function calculateCrossover(candles, short = { type: "SMA", period: 50, source: "close" }, long = { type: "SMA", period: 200, source: "close" }) {
  const shortSeries = movingAverage(candles, short.period, short.source, short.type);
  const longSeries = movingAverage(candles, long.period, long.source, long.type);
  const golden = crossover(shortSeries, longSeries, "golden");
  const death = crossover(shortSeries, longSeries, "death");
  const latestShort = latest(shortSeries); const latestLong = latest(longSeries);
  return { shortSeries, longSeries, golden, death, status: latestShort == null || latestLong == null ? "insufficient-data" : latestShort > latestLong ? "above" : latestShort < latestLong ? "below" : "equal", latestShort, latestLong };
}

function buildTechnicalSnapshot(candles, config = {}) {
  const close = candles[candles.length - 1]?.close;
  const ma = movingAverage(candles, config.period || 20, config.source || "close", config.type || "SMA");
  const avgVol = averageVolume(candles, config.volumePeriod || 20);
  const relVol = relativeVolume(candles, config.volumePeriod || 20);
  const crossoverResult = calculateCrossover(candles, config.short || { type: "SMA", period: 50 }, config.long || { type: "SMA", period: 200 });
  const lastAverageVolume = latest(avgVol); const lastRelativeVolume = latest(relVol);
  return { close: numeric(close), movingAverage: latest(ma), averageVolume: lastAverageVolume, relativeVolume: lastRelativeVolume, volumeIncreasePercent: lastAverageVolume ? ((numeric(candles[candles.length - 1]?.volume) / lastAverageVolume) - 1) * 100 : null, crossover: { status: crossoverResult.status, latestShort: crossoverResult.latestShort, latestLong: crossoverResult.latestLong, golden: crossoverResult.golden.at(-1) || null, death: crossoverResult.death.at(-1) || null } };
}

module.exports = { movingAverage, averageVolume, relativeVolume, calculateCrossover, buildTechnicalSnapshot };
