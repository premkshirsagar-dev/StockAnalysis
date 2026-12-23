const express = require("express");
const sampleStocks = require("../data/stocks");
const Stock = require("../models/Stock");
const { getLiveStocks } = require("../services/upstoxService");
const { getHistoricalCandles } = require("../services/historicalDataService");
const { movingAverage, averageVolume, relativeVolume, calculateCrossover, buildTechnicalSnapshot } = require("../services/indicatorEngine");
const TechnicalSnapshot = require("../models/TechnicalSnapshot");
const { matchesTechnicalConditions, sortTechnical } = require("../services/technicalScreener");

const router = express.Router();

function toNumber(value) {
  if (value === undefined || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function filterStocks(stocks, query) {
  const search = String(query.search || "").trim().toLowerCase();
  const sector = String(query.sector || "").trim().toLowerCase();
  const category = String(query.category || "").trim().toLowerCase();
  const industry = String(query.industry || "").trim().toLowerCase();
  const minPrice = toNumber(query.minPrice); const maxPrice = toNumber(query.maxPrice);
  const minMarketCap = toNumber(query.minMarketCap); const maxPeRatio = toNumber(query.maxPeRatio); const minChange = toNumber(query.minChange);
  return stocks.filter((stock) => {
    const matchesSearch = !search || `${stock.symbol} ${stock.company}`.toLowerCase().includes(search);
    const matchesSector = !sector || stock.sector.toLowerCase() === sector;
    const matchesCategory = !category || stock.category.toLowerCase() === category;
    const matchesIndustry = !industry || stock.industry.toLowerCase() === industry;
    return matchesSearch && matchesSector && matchesCategory && matchesIndustry && (minPrice === undefined || stock.price >= minPrice) && (maxPrice === undefined || stock.price <= maxPrice) && (minMarketCap === undefined || stock.marketCap >= minMarketCap) && (maxPeRatio === undefined || stock.peRatio <= maxPeRatio) && (minChange === undefined || stock.changePercent >= minChange);
  });
}

async function getSourceStocks() {
  if (process.env.MARKET_DATA_MODE === "upstox") return getLiveStocks();
  const databaseStocks = await Stock.find().lean();
  return databaseStocks.length ? databaseStocks : sampleStocks;
}

router.get("/", async (req, res, next) => {
  try {
    const filtered = filterStocks(await getSourceStocks(), req.query);
    const sortBy = ["price", "changePercent", "marketCap", "peRatio", "volume"].includes(req.query.sortBy) ? req.query.sortBy : "marketCap";
    const order = req.query.order === "asc" ? 1 : -1;
    filtered.sort((a, b) => (Number(a[sortBy]) - Number(b[sortBy])) * order);
    res.json({ count: filtered.length, data: filtered });
  } catch (error) { next(error); }
});

router.get("/summary", async (req, res, next) => {
  try {
    const stocks = await getSourceStocks();
    const gainers = stocks.filter((stock) => stock.changePercent > 0).length;
    const losers = stocks.filter((stock) => stock.changePercent < 0).length;
    const averageChange = stocks.length ? stocks.reduce((total, stock) => total + stock.changePercent, 0) / stocks.length : 0;
    const largestCompany = stocks.reduce((largest, stock) => Number(stock.marketCap) > Number(largest?.marketCap || 0) ? stock : largest, stocks[0] || null);
    res.json({ total: stocks.length, gainers, losers, averageChange, largestCompany });
  } catch (error) { next(error); }
});

router.get("/sectors", async (req, res, next) => {
  try { res.json([...new Set((await getSourceStocks()).map((stock) => stock.sector))].sort()); }
  catch (error) { next(error); }
});

router.get("/classifications", async (req, res, next) => {
  try {
    const stocks = await getSourceStocks();
    res.json({
      sectors: [...new Set(stocks.map((stock) => stock.sector))].sort(),
      categories: [...new Set(stocks.map((stock) => stock.category))].sort(),
      industries: [...new Set(stocks.map((stock) => stock.industry))].sort()
    });
  } catch (error) { next(error); }
});

router.get("/technical-screen", async (req, res, next) => {
  try {
    const rows = await TechnicalSnapshot.find().sort({ date: -1 }).limit(Number(req.query.limit || 500)).lean();
    const filtered = sortTechnical(rows.filter((row) => matchesTechnicalConditions(row, req.query)), req.query.sortBy || "relativeVolume20", req.query.order || "desc");
    res.json({ count: filtered.length, data: filtered });
  } catch (error) { next(error); }
});

router.get("/:instrumentKey/technical-data", async (req, res, next) => {
  try {
    const interval = req.query.interval || "day";
    const candles = await getHistoricalCandles({ instrumentKey: decodeURIComponent(req.params.instrumentKey), interval, fromDate: req.query.from, toDate: req.query.to });
    const short = { type: req.query.shortType || "SMA", period: Number(req.query.shortPeriod || 50), source: req.query.source || "close" };
    const long = { type: req.query.longType || "SMA", period: Number(req.query.longPeriod || 200), source: req.query.source || "close" };
    const volumePeriod = Number(req.query.volumePeriod || 20);
    const result = buildTechnicalSnapshot(candles, { type: req.query.type || "SMA", period: Number(req.query.period || 20), source: req.query.source || "close", volumePeriod, short, long });
    res.json({ interval, candles, indicators: { movingAverage: movingAverage(candles, Number(req.query.period || 20), req.query.source || "close", req.query.type || "SMA"), averageVolume: averageVolume(candles, volumePeriod), relativeVolume: relativeVolume(candles, volumePeriod), crossover: calculateCrossover(candles, short, long) }, snapshot: result });
  } catch (error) { next(error); }
});

router.get("/:instrumentKey/candles", async (req, res, next) => {
  try {
    const candles = await getHistoricalCandles({
      instrumentKey: decodeURIComponent(req.params.instrumentKey),
      interval: req.query.interval || "day",
      fromDate: req.query.from,
      toDate: req.query.to
    });
    res.json({ count: candles.length, interval: req.query.interval || "day", data: candles });
  } catch (error) { next(error); }
});

module.exports = router;
