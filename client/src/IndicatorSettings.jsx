import { RotateCcw, Settings2, Trash2 } from "lucide-react";
import "./indicator-settings.css";

const defaults = { type: "SMA", period: 20, source: "close", color: "#f7c66b", width: 2, visible: true };
const indicatorOptions = [
  { value: "SMA", label: "Moving Average (SMA)" },
  { value: "EMA", label: "Exponential Moving Average (EMA)" },
  { value: "WMA", label: "Weighted Moving Average (WMA)" },
  { value: "BOLLINGER", label: "Bollinger Bands" },
  { value: "VOLUME", label: "Volume" }
];

function IndicatorSettings({ indicators, onChange, onReset, onBollingerChange, bollingerVisible }) {
  const update = (id, key, value) => onChange(indicators.map((indicator) => indicator.id === id ? { ...indicator, [key]: key === "period" || key === "width" ? Number(value) : value } : indicator));
  const addIndicator = (event) => {
    const type = event.target.value;
    event.target.value = "";
    if (!type) return;
    if (type === "BOLLINGER") { onBollingerChange?.(true); return; }
    if (type === "VOLUME") return;
    const colors = { SMA: "#f7c66b", EMA: "#7ea9ff", WMA: "#58d6a0" };
    onChange([...indicators, { ...defaults, id: `${Date.now()}-${type}`, type, period: type === "SMA" && !indicators.length ? 7 : 20, color: colors[type] }]);
  };
  const remove = (id) => onChange(indicators.filter((indicator) => indicator.id !== id));
  return <section className="indicator-settings"><div className="indicator-settings-header"><div><p className="eyebrow">TRADINGVIEW-STYLE STUDIES</p><h3><Settings2 size={17} /> Indicators</h3></div><div className="indicator-actions"><select className="indicator-picker" defaultValue="" onChange={addIndicator}><option value="" disabled>Add indicator…</option>{indicatorOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><button onClick={onReset}><RotateCcw size={14} />Reset</button></div></div><p className="indicator-note">Default source: <strong>Close</strong>. Change it only when you want to calculate from Open, High, or Low.</p>{bollingerVisible && <div className="indicator-row"><div className="indicator-row-title"><strong>Bollinger Bands 20, 2</strong><button onClick={() => onBollingerChange?.(false)} aria-label="Remove Bollinger Bands"><Trash2 size={14} /></button></div></div>}{indicators.map((indicator) => <div className="indicator-row" key={indicator.id}><div className="indicator-row-title"><strong>{indicator.type} {indicator.period}</strong><button onClick={() => remove(indicator.id)} aria-label="Remove indicator"><Trash2 size={14} /></button></div><div className="indicator-tabs"><span className="active">Inputs</span><span>Style</span><span>Visibility</span></div><div className="indicator-fields"><label>Type<select value={indicator.type} onChange={(event) => update(indicator.id, "type", event.target.value)}><option>SMA</option><option>EMA</option><option>WMA</option></select></label><label>Period<input type="number" min="1" max="500" value={indicator.period} onChange={(event) => update(indicator.id, "period", event.target.value)} /></label><label>Source<select value={indicator.source} onChange={(event) => update(indicator.id, "source", event.target.value)}><option value="close">Close</option><option value="open">Open</option><option value="high">High</option><option value="low">Low</option></select></label><label>Color<input type="color" value={indicator.color} onChange={(event) => update(indicator.id, "color", event.target.value)} /></label><label>Width<select value={indicator.width} onChange={(event) => update(indicator.id, "width", event.target.value)}><option value="1">1 px</option><option value="2">2 px</option><option value="3">3 px</option><option value="4">4 px</option></select></label><label className="indicator-visibility"><span>Show</span><input type="checkbox" checked={indicator.visible} onChange={(event) => update(indicator.id, "visible", event.target.checked)} /></label></div></div>)}</section>;
}

export { defaults };
export default IndicatorSettings;
