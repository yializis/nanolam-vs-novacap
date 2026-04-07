"use client";
import { useState, useMemo } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine, ResponsiveContainer, ComposedChart, Area } from "recharts";

// NanoLam TCC data extracted from uploaded chart (% change from 25°C reference)
// Curve runs from ~-40°C to ~180°C, roughly linear
const nanolamTCC = {
  "-55": -4.0,  // extrapolated from trend
  "-40": -3.0,
  "-30": -2.5,
  "-20": -2.0,
  "-10": -1.5,
  "0": -1.0,
  "10": -0.6,
  "20": -0.2,
  "25": 0,
  "30": 0.1,
  "40": 0.3,
  "50": 0.5,
  "60": 0.7,
  "70": 0.8,
  "80": 1.0,
  "85": 1.05,
  "90": 1.1,
  "100": 1.3,
  "110": 1.5,
  "120": 1.6,
  "125": 1.7,
  "130": 1.8,
  "140": 1.9,
  "150": 2.1,
  "160": 2.3,
  "170": 2.5,
  "175": 2.6,
  "180": 2.7,
};

// NovaCap R2D TCC from datasheet
// Below 25°C: per datasheet curve, shows positive cap at cold (roughly +15% at -55°C)
// Above 25°C: TCC = -2200 ppm/°C ±500 typical
function novacapTCC(tempC) {
  const delta = tempC - 25;
  if (delta >= 0) {
    // -2200 ppm/°C = -0.22% per °C
    return delta * -2200 / 1e6 * 100;
  } else {
    // From datasheet TCC chart: roughly +15% at -55°C from 25°C
    // That's about -0.1875% per °C below 25 (but it's not perfectly linear)
    // Datasheet shows a curve: approx values read from chart
    // -55°C: ~+15%, -25°C: ~+6%, 0°C: ~+2%
    const absDelta = Math.abs(delta);
    // Use a slight curve: quadratic fit through (0,0), (25, ~2%), (55, ~15%), (80, ~40%)
    return (0.003 * absDelta * absDelta + 0.04 * absDelta) * -1 * -1;
  }
}

// Voltage derating for R2D (from datasheet VCC curve, typical 1.5kVdc design)
const voltageDerating = {
  0: 0, 100: -0.3, 200: -0.7, 300: -1.2, 400: -1.8, 500: -2.5,
  600: -3.3, 700: -4.2, 800: -5.2, 900: -6.2, 1000: -7.3,
  1100: -8.3, 1200: -9.3, 1300: -10.2, 1400: -11.0, 1500: -11.8
};

function interpolateVoltage(v) {
  const keys = Object.keys(voltageDerating).map(Number).sort((a, b) => a - b);
  if (v <= keys[0]) return voltageDerating[keys[0]];
  if (v >= keys[keys.length - 1]) return voltageDerating[keys[keys.length - 1]];
  for (let i = 0; i < keys.length - 1; i++) {
    if (v >= keys[i] && v <= keys[i + 1]) {
      const frac = (v - keys[i]) / (keys[i + 1] - keys[i]);
      return voltageDerating[keys[i]] + frac * (voltageDerating[keys[i + 1]] - voltageDerating[keys[i]]);
    }
  }
  return 0;
}

const nominalCap = 0.19; // µF — NovaCap 4040 R2D max at 1.5kV per datasheet

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: "rgba(15, 23, 42, 0.95)",
      border: "1px solid rgba(148, 163, 184, 0.3)",
      borderRadius: 8,
      padding: "12px 16px",
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: 12,
      color: "#e2e8f0",
      backdropFilter: "blur(8px)"
    }}>
      <div style={{ fontWeight: 700, marginBottom: 6, color: "#94a3b8" }}>{label}°C</div>
      {payload.map((p, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
          <div style={{ width: 10, height: 10, borderRadius: "50%", background: p.color }} />
          <span style={{ color: p.color, minWidth: 180 }}>{p.name}:</span>
          <span style={{ fontWeight: 600 }}>{typeof p.value === "number" ? p.value.toFixed(4) : p.value} µF</span>
        </div>
      ))}
    </div>
  );
};

export default function ComparisonChart() {
  const [biasVoltage, setBiasVoltage] = useState(1500);
  const [highlightTemp, setHighlightTemp] = useState(85);

  const data = useMemo(() => {
    const temps = [];
    for (let t = -55; t <= 125; t += 5) {
      temps.push(t);
    }
    return temps.map(t => {
      // NanoLam: interpolate from chart data, no voltage derating
      const nKeys = Object.keys(nanolamTCC).map(Number).sort((a, b) => a - b);
      let nPct = 0;
      if (t <= nKeys[0]) {
        nPct = nanolamTCC[nKeys[0]];
      } else if (t >= nKeys[nKeys.length - 1]) {
        nPct = nanolamTCC[nKeys[nKeys.length - 1]];
      } else {
        for (let i = 0; i < nKeys.length - 1; i++) {
          if (t >= nKeys[i] && t <= nKeys[i + 1]) {
            const frac = (t - nKeys[i]) / (nKeys[i + 1] - nKeys[i]);
            nPct = nanolamTCC[nKeys[i]] + frac * (nanolamTCC[nKeys[i + 1]] - nanolamTCC[nKeys[i]]);
            break;
          }
        }
      }
      const nanolamCap = nominalCap * (1 + nPct / 100);

      // NovaCap R2D: temp derating + voltage derating
      const rTCC = novacapTCC(t);
      const rVCC = interpolateVoltage(biasVoltage);
      const novacapCap0V = nominalCap * (1 + rTCC / 100);
      const novacapCapBias = nominalCap * (1 + (rTCC + rVCC) / 100);

      return {
        temp: t,
        "NanoLam™ (no bias derating)": parseFloat(nanolamCap.toFixed(4)),
        [`NovaCap R2D (0V bias)`]: parseFloat(novacapCap0V.toFixed(4)),
        [`NovaCap R2D (${biasVoltage}V bias)`]: parseFloat(novacapCapBias.toFixed(4)),
      };
    });
  }, [biasVoltage]);

  // Key operating points at selected temperature
  const nanolamAtTemp = useMemo(() => {
    const nKeys = Object.keys(nanolamTCC).map(Number).sort((a, b) => a - b);
    let nPct = 0;
    const t = highlightTemp;
    if (t <= nKeys[0]) { nPct = nanolamTCC[nKeys[0]]; }
    else if (t >= nKeys[nKeys.length - 1]) { nPct = nanolamTCC[nKeys[nKeys.length - 1]]; }
    else {
      for (let i = 0; i < nKeys.length - 1; i++) {
        if (t >= nKeys[i] && t <= nKeys[i + 1]) {
          const frac = (t - nKeys[i]) / (nKeys[i + 1] - nKeys[i]);
          nPct = nanolamTCC[nKeys[i]] + frac * (nanolamTCC[nKeys[i + 1]] - nanolamTCC[nKeys[i]]);
          break;
        }
      }
    }
    return nominalCap * (1 + nPct / 100);
  }, [highlightTemp]);

  const novacapAtTemp_bias = useMemo(() => {
    return nominalCap * (1 + (novacapTCC(highlightTemp) + interpolateVoltage(biasVoltage)) / 100);
  }, [highlightTemp, biasVoltage]);

  const advantage = ((nanolamAtTemp - novacapAtTemp_bias) / novacapAtTemp_bias * 100).toFixed(1);

  // Swing across full range
  const nanolamAtNeg55 = nominalCap * (1 + (-4.0) / 100);
  const nanolamAt125 = nominalCap * (1 + (1.7) / 100);
  const novacapAtNeg55_bias = nominalCap * (1 + (novacapTCC(-55) + interpolateVoltage(biasVoltage)) / 100);
  const novacapAt125_bias = nominalCap * (1 + (novacapTCC(125) + interpolateVoltage(biasVoltage)) / 100);
  const nanolamSwing = ((nanolamAt125 - nanolamAtNeg55) / nominalCap * 100).toFixed(1);
  const novacapSwing = Math.abs(((Math.max(novacapAtNeg55_bias, novacapAt125_bias) - Math.min(novacapAtNeg55_bias, novacapAt125_bias)) / nominalCap * 100)).toFixed(1);

  return (
    <div style={{
      fontFamily: "'Inter', -apple-system, sans-serif",
      background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)",
      color: "#e2e8f0",
      minHeight: "100vh",
      padding: "32px 24px",
    }}>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />

      <div style={{ maxWidth: 960, margin: "0 auto" }}>
        <div style={{ marginBottom: 8, fontSize: 11, fontFamily: "'JetBrains Mono', monospace", color: "#22c55e", textTransform: "uppercase", letterSpacing: 2 }}>
          PolyCharge NanoLam™ vs. Knowles NovaCap R2D
        </div>
        <h1 style={{ fontSize: 26, fontWeight: 800, margin: "0 0 4px 0", letterSpacing: -0.5, color: "#f8fafc" }}>
          Capacitance vs. Temperature — Head to Head
        </h1>
        <p style={{ fontSize: 13, color: "#94a3b8", margin: "0 0 24px 0", lineHeight: 1.5 }}>
          Both capacitors normalized to 0.19 µF at 25°C · NovaCap 4040 R2D Detonator & Pulse Energy MLCC vs. NanoLam™ polymer film
        </p>

        {/* Callout Cards */}
        <div style={{ display: "flex", gap: 12, marginBottom: 24, flexWrap: "wrap" }}>
          <div style={{
            flex: 1, minWidth: 200,
            background: "rgba(34, 197, 94, 0.1)",
            border: "1px solid rgba(34, 197, 94, 0.3)",
            borderRadius: 12, padding: "14px 18px", textAlign: "center",
          }}>
            <div style={{ fontSize: 10, color: "#86efac", fontFamily: "'JetBrains Mono', monospace", textTransform: "uppercase", letterSpacing: 1 }}>NanoLam @ {highlightTemp}°C</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#22c55e", fontFamily: "'JetBrains Mono', monospace" }}>{nanolamAtTemp.toFixed(3)}</div>
            <div style={{ fontSize: 10, color: "#94a3b8" }}>µF · no bias effect</div>
          </div>
          <div style={{
            flex: 1, minWidth: 200,
            background: "rgba(239, 68, 68, 0.1)",
            border: "1px solid rgba(239, 68, 68, 0.3)",
            borderRadius: 12, padding: "14px 18px", textAlign: "center",
          }}>
            <div style={{ fontSize: 10, color: "#fca5a5", fontFamily: "'JetBrains Mono', monospace", textTransform: "uppercase", letterSpacing: 1 }}>NovaCap @ {highlightTemp}°C + {biasVoltage}V</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#ef4444", fontFamily: "'JetBrains Mono', monospace" }}>{novacapAtTemp_bias.toFixed(3)}</div>
            <div style={{ fontSize: 10, color: "#94a3b8" }}>µF · voltage + temp derating</div>
          </div>
          <div style={{
            flex: 1, minWidth: 200,
            background: "rgba(34, 197, 94, 0.1)",
            border: "1px solid rgba(34, 197, 94, 0.3)",
            borderRadius: 12, padding: "14px 18px", textAlign: "center",
          }}>
            <div style={{ fontSize: 10, color: "#86efac", fontFamily: "'JetBrains Mono', monospace", textTransform: "uppercase", letterSpacing: 1 }}>NanoLam Advantage</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#22c55e", fontFamily: "'JetBrains Mono', monospace" }}>+{advantage}%</div>
            <div style={{ fontSize: 10, color: "#94a3b8" }}>more capacitance at operating point</div>
          </div>
        </div>

        {/* Sliders */}
        <div style={{
          background: "rgba(30, 41, 59, 0.6)",
          border: "1px solid rgba(148, 163, 184, 0.15)",
          borderRadius: 10, padding: "14px 18px", marginBottom: 40,
          display: "flex", flexDirection: "column", gap: 12,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ fontSize: 12, fontFamily: "'JetBrains Mono', monospace", color: "#94a3b8", whiteSpace: "nowrap", minWidth: 90 }}>DC Bias:</span>
            <input
              type="range" min={0} max={1500} step={100} value={biasVoltage}
              onChange={e => setBiasVoltage(Number(e.target.value))}
              style={{ flex: 1, accentColor: "#f97316" }}
            />
            <span style={{ fontSize: 14, fontWeight: 700, fontFamily: "'JetBrains Mono', monospace", color: "#f97316", minWidth: 70, textAlign: "right" }}>{biasVoltage}V</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ fontSize: 12, fontFamily: "'JetBrains Mono', monospace", color: "#94a3b8", whiteSpace: "nowrap", minWidth: 90 }}>Temperature:</span>
            <input
              type="range" min={-55} max={125} step={5} value={highlightTemp}
              onChange={e => setHighlightTemp(Number(e.target.value))}
              style={{ flex: 1, accentColor: "#22c55e" }}
            />
            <span style={{ fontSize: 14, fontWeight: 700, fontFamily: "'JetBrains Mono', monospace", color: "#22c55e", minWidth: 70, textAlign: "right" }}>{highlightTemp}°C</span>
          </div>
        </div>

        {/* Main Chart */}
        <ResponsiveContainer width="100%" height={480}>
          <ComposedChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 45 }}>
            <defs>
              <linearGradient id="nanolamFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22c55e" stopOpacity={0.12} />
                <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="novacapFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ef4444" stopOpacity={0.08} />
                <stop offset="100%" stopColor="#ef4444" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.1)" />
            <XAxis
              dataKey="temp"
              type="number"
              domain={[-55, 125]}
              ticks={[-55, -40, -20, 0, 20, 40, 60, 80, 100, 125]}
              label={{ value: "Temperature (°C)", position: "insideBottom", offset: -15, fill: "#94a3b8", fontSize: 12 }}
              tick={{ fill: "#94a3b8", fontSize: 10 }}
              stroke="rgba(148, 163, 184, 0.2)"
            />
            <YAxis
              domain={["auto", "auto"]}
              label={{ value: "Capacitance (µF)", angle: -90, position: "insideLeft", offset: -5, fill: "#94a3b8", fontSize: 12 }}
              tick={{ fill: "#94a3b8", fontSize: 10 }}
              stroke="rgba(148, 163, 184, 0.2)"
              tickFormatter={v => v.toFixed(3)}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: 11, fontFamily: "'JetBrains Mono', monospace", paddingTop: 28 }} />

            {/* Reference lines */}
            <ReferenceLine x={highlightTemp} stroke="rgba(249, 115, 22, 0.4)" strokeDasharray="5 5" label={{ value: `${highlightTemp}°C`, fill: "#f97316", fontSize: 10, position: "top" }} />
            <ReferenceLine x={-55} stroke="rgba(167, 139, 250, 0.4)" strokeDasharray="5 5" label={{ value: "−55°C", fill: "#a78bfa", fontSize: 10, position: "top" }} />
            <ReferenceLine y={0.19} stroke="rgba(148, 163, 184, 0.3)" strokeDasharray="3 3" label={{ value: "0.19 µF nominal", fill: "#64748b", fontSize: 9, position: "right" }} />

            {/* Area fills */}
            <Area type="monotone" dataKey="NanoLam™ (no bias derating)" fill="url(#nanolamFill)" stroke="none" legendType="none" />

            {/* Lines */}
            <Line type="monotone" dataKey="NanoLam™ (no bias derating)" stroke="#22c55e" strokeWidth={3} dot={false} />
            <Line type="monotone" dataKey="NovaCap R2D (0V bias)" stroke="#fbbf24" strokeWidth={2} dot={false} strokeDasharray="6 3" />
            <Line type="monotone" dataKey={`NovaCap R2D (${biasVoltage}V bias)`} stroke="#ef4444" strokeWidth={3} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>

        {/* Swing comparison */}
        <div style={{
          marginTop: 24, display: "flex", gap: 12, flexWrap: "wrap",
        }}>
          <div style={{
            flex: 1, minWidth: 250,
            background: "rgba(30, 41, 59, 0.6)",
            border: "1px solid rgba(148, 163, 184, 0.15)",
            borderRadius: 12, padding: "16px 20px",
          }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#22c55e", textTransform: "uppercase", letterSpacing: 1, fontFamily: "'JetBrains Mono', monospace", marginBottom: 8 }}>NanoLam™ Capacitance Swing</div>
            <div style={{ fontSize: 13, color: "#e2e8f0", lineHeight: 1.6 }}>
              <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{nanolamAtNeg55.toFixed(3)} µF</span> at −55°C → <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{nanolamAt125.toFixed(3)} µF</span> at 125°C
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: "#22c55e", fontFamily: "'JetBrains Mono', monospace", marginTop: 4 }}>
              Δ {nanolamSwing}%
            </div>
            <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}>Total variation across operating range</div>
          </div>
          <div style={{
            flex: 1, minWidth: 250,
            background: "rgba(30, 41, 59, 0.6)",
            border: "1px solid rgba(148, 163, 184, 0.15)",
            borderRadius: 12, padding: "16px 20px",
          }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#ef4444", textTransform: "uppercase", letterSpacing: 1, fontFamily: "'JetBrains Mono', monospace", marginBottom: 8 }}>NovaCap R2D Swing @ {biasVoltage}V</div>
            <div style={{ fontSize: 13, color: "#e2e8f0", lineHeight: 1.6 }}>
              <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{novacapAtNeg55_bias.toFixed(3)} µF</span> at −55°C → <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{novacapAt125_bias.toFixed(3)} µF</span> at 125°C
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: "#ef4444", fontFamily: "'JetBrains Mono', monospace", marginTop: 4 }}>
              Δ {novacapSwing}%
            </div>
            <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}>Total variation across operating range</div>
          </div>
        </div>

        {/* Source note */}
        <div style={{ marginTop: 20, fontSize: 10, color: "#475569", fontFamily: "'JetBrains Mono', monospace", lineHeight: 1.8 }}>
          <div style={{ fontWeight: 600, color: "#64748b", marginBottom: 4 }}>DATA SOURCES & REFERENCES</div>
          <div>NovaCap R2D data: Knowles Precision Devices "Detonator and Pulse Energy Capacitors" datasheet (10656/18/v1)</div>
          <div>→ Temperature-capacitance coefficient chart & Voltage-capacitance coefficient chart ("Typical 1.5kVdc Design")</div>
          <div>→ R2D TCC spec: −2200 ±500 ppm/°C (25°C to 200°C)</div>
          <div>→ <a href="https://www.knowlescapacitors.com/getattachment/b89f4aaf-ff9c-4a59-9a4a-0ec1017edac6/Detonation-pulse-Energy" target="_blank" rel="noopener" style={{ color: "#60a5fa", textDecoration: "underline" }}>Download PDF datasheet (knowlescapacitors.com)</a></div>
          <div style={{ marginTop: 6 }}>NanoLam™ data: PolyCharge internal TCC characterization · Polymer film — no DC bias capacitance derating</div>
          <div style={{ marginTop: 6, color: "#ef4444" }}>⚠ VCC & TCC values are interpolated from datasheet curves — verify against actual part measurements before use in formal proposals.</div>
        </div>
      </div>
    </div>
  );
}
