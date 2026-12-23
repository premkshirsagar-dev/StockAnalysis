import { useEffect, useRef, useState } from "react";
import { CandlestickSeries, ColorType, HistogramSeries, LineSeries, createChart } from "lightweight-charts";
import IndicatorSettings, { defaults } from "./IndicatorSettings";

function movingAverage(candles, period, source, type) {
  const values = candles.map((candle) => Number(candle[source] ?? candle.close));
  const length = Math.max(1, Number(period) || 20);
  if (type === "EMA") { const multiplier = 2 / (length + 1); let previous = values[0]; return values.map((value, index) => { previous = index === 0 ? value : (value - previous) * multiplier + previous; return index < length - 1 ? null : { time: candles[index].time, value: previous }; }).filter(Boolean); }
  if (type === "WMA") { const total = (length * (length + 1)) / 2; return values.map((value, index) => { if (index < length - 1) return null; const window = values.slice(index - length + 1, index + 1); return { time: candles[index].time, value: window.reduce((sum, item, offset) => sum + item * (offset + 1), 0) / total }; }).filter(Boolean); }
  return values.map((value, index) => { if (index < length - 1) return null; const window = values.slice(index - length + 1, index + 1); return { time: candles[index].time, value: window.reduce((sum, item) => sum + item, 0) / length }; }).filter(Boolean);
}
function bollinger(candles, period = 20, multiplier = 2) { const upper = []; const lower = []; candles.forEach((candle, index) => { if (index < period - 1) return; const values = candles.slice(index - period + 1, index + 1).map((item) => item.close); const mean = values.reduce((sum, value) => sum + value, 0) / period; const deviation = Math.sqrt(values.reduce((sum, value) => sum + ((value - mean) ** 2), 0) / period); upper.push({ time: candle.time, value: mean + deviation * multiplier }); lower.push({ time: candle.time, value: mean - deviation * multiplier }); }); return { upper, lower }; }

function CandleChart({ candles }) {
  const chartContainer = useRef(null);
  const [indicatorConfigs, setIndicatorConfigs] = useState([{ ...defaults, id: "sma7", period: 7, color: "#58d6a0" }]);
  const [bollingerVisible, setBollingerVisible] = useState(false);
  useEffect(() => {
    if (!chartContainer.current || !candles.length) return undefined;
    const chart = createChart(chartContainer.current, { layout: { background: { type: ColorType.Solid, color: "#0c192a" }, textColor: "#8291a8", fontFamily: "DM Mono" }, grid: { vertLines: { color: "#17263a" }, horzLines: { color: "#17263a" } }, width: chartContainer.current.clientWidth, height: 420, rightPriceScale: { borderColor: "#263a58", scaleMargins: { top: 0.08, bottom: 0.2 } }, timeScale: { borderColor: "#263a58", timeVisible: true, secondsVisible: false, rightOffset: 5 }, crosshair: { vertLine: { color: "#7ea9dc", width: 1, style: 2 }, horzLine: { color: "#7ea9dc", width: 1, style: 2 } } });
    const candleSeries = chart.addSeries(CandlestickSeries, { upColor: "#58d6a0", downColor: "#f1848e", borderUpColor: "#58d6a0", borderDownColor: "#f1848e", wickUpColor: "#58d6a0", wickDownColor: "#f1848e" });
    candleSeries.setData(candles.map((candle) => ({ time: candle.time, open: candle.open, high: candle.high, low: candle.low, close: candle.close })));
    const volumeSeries = chart.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "" }); volumeSeries.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } }); volumeSeries.setData(candles.map((candle) => ({ time: candle.time, value: candle.volume, color: candle.close >= candle.open ? "#58d6a066" : "#f1848e66" })));
    indicatorConfigs.filter((indicator) => indicator.visible).forEach((indicator) => { const series = chart.addSeries(LineSeries, { color: indicator.color, lineWidth: indicator.width, title: `${indicator.type} ${indicator.period}` }); series.setData(movingAverage(candles, indicator.period, indicator.source, indicator.type)); });
    if (bollingerVisible) { const bands = bollinger(candles); const upper = chart.addSeries(LineSeries, { color: "#b48cff", lineWidth: 1, title: "BB upper" }); const lower = chart.addSeries(LineSeries, { color: "#b48cff", lineWidth: 1, title: "BB lower" }); upper.setData(bands.upper); lower.setData(bands.lower); }
    chart.timeScale().fitContent(); const resize = () => chart.applyOptions({ width: chartContainer.current?.clientWidth || 600 }); window.addEventListener("resize", resize); return () => { window.removeEventListener("resize", resize); chart.remove(); };
  }, [candles, indicatorConfigs, bollingerVisible]);
  return <div className="chart-workspace"><IndicatorSettings indicators={indicatorConfigs} onChange={setIndicatorConfigs} onReset={() => setIndicatorConfigs([{ ...defaults, id: "sma7", period: 7, color: "#58d6a0" }])} /><div className="indicator-toolbar"><span>Chart tools</span><button className={bollingerVisible ? "active" : ""} onClick={() => setBollingerVisible((value) => !value)}>Bollinger Bands</button><span className="chart-hint">Scroll to zoom · drag to pan · crosshair enabled</span></div><div className="candle-chart" ref={chartContainer}>{!candles.length && <div className="chart-empty">No historical candles available for this interval.</div>}</div></div>;
}

export default CandleChart;
