require("dotenv").config();
const mongoose = require("mongoose");
const TechnicalSnapshot = require("../models/TechnicalSnapshot");
const { loadInstruments, requestedInstruments } = require("../services/upstoxService");
const { getHistoricalCandles } = require("../services/historicalDataService");
const { movingAverage, averageVolume, relativeVolume, calculateCrossover } = require("../services/indicatorEngine");

function latest(series) { return series.at(-1)?.value ?? null; }
async function main() {
  if (!process.env.MONGO_URI || !process.env.UPSTOX_ACCESS_TOKEN) throw new Error("MONGO_URI and UPSTOX_ACCESS_TOKEN are required.");
  await mongoose.connect(process.env.MONGO_URI);
  const all = requestedInstruments(await loadInstruments());
  const requested = String(process.env.TECHNICAL_INSTRUMENT_KEYS || "").split(",").map((value) => value.trim()).filter(Boolean);
  const instruments = (requested.length ? all.filter((item) => requested.includes(item.instrument_key)) : all).slice(0, Number(process.env.TECHNICAL_LIMIT || 25));
  for (const instrument of instruments) {
    try {
      const candles = await getHistoricalCandles({ instrumentKey: instrument.instrument_key, interval: "day" });
      const sma7 = movingAverage(candles, 7); const sma20 = movingAverage(candles, 20); const sma50 = movingAverage(candles, 50); const sma200 = movingAverage(candles, 200); const ema20 = movingAverage(candles, 20, "close", "EMA"); const wma20 = movingAverage(candles, 20, "close", "WMA"); const avgVol = averageVolume(candles, 20); const relVol = relativeVolume(candles, 20); const cross = calculateCrossover(candles, { type: "SMA", period: 50 }, { type: "SMA", period: 200 }); const latestCandle = candles.at(-1); const latestGolden = cross.golden.at(-1); const latestDeath = cross.death.at(-1); const newlyCrossed = [latestGolden, latestDeath].some((signal) => signal && signal.time === latestCandle?.time);
      await TechnicalSnapshot.findOneAndUpdate({ instrumentKey: instrument.instrument_key, date: new Date(latestCandle.timestamp || latestCandle.time * 1000) }, { instrumentKey: instrument.instrument_key, symbol: instrument.trading_symbol, date: new Date(latestCandle.timestamp || latestCandle.time * 1000), close: latestCandle.close, volume: latestCandle.volume, sma7: latest(sma7), sma20: latest(sma20), sma50: latest(sma50), sma200: latest(sma200), ema20: latest(ema20), wma20: latest(wma20), averageVolume20: latest(avgVol), relativeVolume20: latest(relVol), volumeIncreasePercent: latest(avgVol) ? ((latestCandle.volume / latest(avgVol)) - 1) * 100 : null, crossoverStatus: newlyCrossed ? (latestGolden?.time === latestCandle.time ? "golden" : "death") : cross.status, newlyCrossed }, { upsert: true, new: true });
      console.log(`Technical snapshot saved: ${instrument.trading_symbol}`);
    } catch (error) { console.error(`Technical snapshot failed for ${instrument.trading_symbol}:`, error.message); }
  }
  await mongoose.disconnect();
}
main().catch((error) => { console.error(error.message); process.exit(1); });
