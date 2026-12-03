"use strict";
// index.html 與 viewer.html 共用的工具與圖表

const G_TO_N = 0.00980665;
const LINE = "#3987e5";

const $ = id => document.getElementById(id);
const say = text => { $("status").textContent = text; };
const num = (v, d) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

function download(name, content, type = "text/csv") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

function ticks(a, b, count) {
  const rough = (b - a) / count, p = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].find(m => m * p >= rough) * p;
  const dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9)), out = [];
  for (let i = Math.ceil(a / step - 1e-9); i * step <= b + step * 1e-9; i++) out.push([i * step, (i * step).toFixed(dec)]);
  return out;
}

// 遞增陣列 a 中最接近 x 的索引
function nearest(a, x) {
  let lo = 0, hi = a.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (a[mid] < x) lo = mid + 1; else hi = mid; }
  return lo > 0 && x - a[lo - 1] < a[lo] - x ? lo - 1 : lo;
}

// 畫座標軸與折線，回傳座標換算供提示框與拖曳使用
function drawChart(canvas, { x0, x1, low, high, title, xLabel, series, top = 32,
                             W = canvas.clientWidth, H = canvas.clientHeight, dpr = devicePixelRatio, colors }) {
  const css = getComputedStyle(document.documentElement), c = canvas.getContext("2d");
  const { grid, muted, fg, bg } = colors || { grid: "#21262d", muted: css.getPropertyValue("--muted"), fg: css.getPropertyValue("--fg") };
  canvas.width = W * dpr; canvas.height = H * dpr;       // 設定大小同時清空畫布
  c.scale(dpr, dpr);
  if (bg) { c.fillStyle = bg; c.fillRect(0, 0, W, H); }
  const L = 56, R = W - 12, bottom = H - 44;
  const px = t => L + (t - x0) / (x1 - x0) * (R - L);
  const py = v => bottom - (v - low) / (high - low) * (bottom - top);
  const line = (xa, ya, xb, yb, color) => {
    c.strokeStyle = color; c.lineWidth = 1; c.beginPath(); c.moveTo(xa, ya); c.lineTo(xb, yb); c.stroke();
  };
  c.font = "12px system-ui, sans-serif"; c.textBaseline = "middle";

  c.fillStyle = muted; c.textAlign = "right";
  for (const [v, label] of ticks(low, high, 8)) { line(L, py(v), R, py(v), grid); c.fillText(label, L - 8, py(v)); }
  c.textAlign = "center";
  for (const [t, label] of ticks(x0, x1, Math.max(2, W / 120))) c.fillText(label, px(t), bottom + 14);
  c.fillText(xLabel, (L + R) / 2, H - 10);
  c.fillStyle = fg; c.fillText(title, (L + R) / 2, 12);
  if (low <= 0 && high >= 0) line(L, py(0), R, py(0), muted);

  c.save();
  c.beginPath(); c.rect(L, top, R - L, bottom - top); c.clip();
  c.lineWidth = 2; c.lineJoin = "round";
  for (const s of series) {
    c.strokeStyle = s.color; c.beginPath();
    s.t.forEach((t, i) => c.lineTo(px(t), py(s.v[i])));
    c.stroke();
  }
  c.restore();
  return { c, L, R, top, bottom, px, line, muted, toTime: x => x0 + (x - L) / (R - L) * (x1 - x0) };
}

// 滑鼠位置對應的資料索引，不在圖內則為 -1
const pick = (plot, x, t) => x === null || !t.length || x < plot.L || x > plot.R ? -1 : nearest(t, plot.toTime(x));

function showTip(plot, t, text) {
  const tip = $("tip");
  tip.hidden = t === null;
  if (t === null) return;
  const x = plot.px(t);
  plot.line(x, plot.top, x, plot.bottom, plot.muted);
  tip.textContent = text;
  tip.style.top = `${plot.top}px`;
  tip.style.left = `${x > (plot.L + plot.R) / 2 ? x - tip.offsetWidth : x}px`;
}
