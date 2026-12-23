const mongoose = require("mongoose");

const technicalSnapshotSchema = new mongoose.Schema({
  instrumentKey: { type: String, required: true, index: true },
  symbol: { type: String, index: true },
  date: { type: Date, required: true, index: true },
  close: Number,
  volume: Number,
  sma7: Number,
  sma20: Number,
  sma50: Number,
  sma200: Number,
  ema20: Number,
  wma20: Number,
  averageVolume20: Number,
  relativeVolume20: Number,
  volumeIncreasePercent: Number,
  crossoverStatus: { type: String, enum: ["golden", "death", "above", "below", "equal", "insufficient-data"] },
  newlyCrossed: { type: Boolean, default: false }
}, { timestamps: true });

technicalSnapshotSchema.index({ instrumentKey: 1, date: -1 }, { unique: true });
module.exports = mongoose.model("TechnicalSnapshot", technicalSnapshotSchema);
