// @ts-nocheck
import { useState, useMemo, useEffect } from "react";
import { XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer, Area, AreaChart, ComposedChart, Line } from "recharts";
import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc, onSnapshot } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDp2pOrEvWMCnGEHpB8FkTkl_BlPY4pZiw",
  authDomain: "trade-journal-b7adf.firebaseapp.com",
  projectId: "trade-journal-b7adf",
  storageBucket: "trade-journal-b7adf.firebasestorage.app",
  messagingSenderId: "1058975490549",
  appId: "1:1058975490549:web:c7aa33ceb6d29d060040bc"
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);
const DATA_DOC = doc(db, "journal", "main");

const INITIAL_CAPITAL = 200;
const TARGET = 50000;
const WIN_RATE = 0.84;
const RISK_PERCENT = 10;
const TRADES_PER_WEEK = 5.5;

const EMOTIONS = ["😌 Sereno", "🎯 Concentrato", "😤 Frustrato", "😰 Ansioso", "🔥 Overconfident", "😴 Stanco"];
const DAYS = ["Lun", "Mar", "Mer", "Gio", "Ven"];
const HOURS = ["08", "09", "10", "11", "12", "13", "14", "15", "16"];
const MILESTONES = [500, 1000, 2500, 5000, 10000, 25000, 50000];

const CHECKLIST_ITEMS = [
  { id: "nyopen",   label: "Orario 9:30 NY Open — trade solo dopo", icon: "🕘" },
  { id: "sweep",    label: "Sweep avvenuto con conferme",            icon: "✔️" },
  { id: "rr",       label: "RR 1:1 confermato",                     icon: "⚖️" },
  { id: "nonews",   label: "Nessuna high impact news",               icon: "📰" },
  { id: "nomonday", label: "Non è lunedì",                          icon: "📅" },
];

// Valore pip per lotto standard per strumento (in USD)
const PIP_VALUES = {
  "XAU/USD": { pipValue: 10,   pipLabel: "pip ($0.01)",  note: "1 lotto = $10/pip" },
  "MNQ":     { pipValue: 0.50, pipLabel: "punto",        note: "1 contratto = $0.50/punto" },
  "MES":     { pipValue: 1.25, pipLabel: "punto",        note: "1 contratto = $1.25/punto" },
  "NQ":      { pipValue: 5,    pipLabel: "punto",        note: "1 contratto = $5/punto (CFD)" },
  "ES":      { pipValue: 12.5, pipLabel: "punto",        note: "1 contratto = $12.50/punto" },
  "BTC/USD": { pipValue: 1,    pipLabel: "punto ($1)",   note: "1 lotto = $1/punto" },
};

function LotCalculator({ capital }) {
  const [market, setMarket] = useState("XAU/USD");
  const [slPips, setSlPips] = useState("20");
  const [riskPct, setRiskPct] = useState("10");

  const calc = useMemo(() => {
    const sl = parseFloat(slPips) || 0;
    const rPct = parseFloat(riskPct) || 10;
    const riskEur = capital * (rPct / 100);
    const pip = PIP_VALUES[market];
    if (!sl || !pip) return null;
    const lotSize = riskEur / (sl * pip.pipValue);
    const roundedLot = Math.floor(lotSize * 100) / 100;
    const actualRisk = roundedLot * sl * pip.pipValue;
    const tp = roundedLot * sl * pip.pipValue; // RR 1:1
    return { riskEur, lotSize, roundedLot, actualRisk, tp, pip };
  }, [capital, market, slPips, riskPct]);

  return (
    <div className="card" style={{ background: "#0c0c18", border: "1px solid #22d3ee22" }}>
      <div className="section-label" style={{ color: "#22d3ee" }}>🧮 Calcolatore Lotti</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "12px" }}>
        <div>
          <div style={{ fontSize: "10px", color: "#44445a", marginBottom: "6px" }}>STRUMENTO</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "5px" }}>
            {Object.keys(PIP_VALUES).map(s => (
              <button key={s} onClick={() => setMarket(s)}
                style={{ padding: "6px 2px", borderRadius: "6px", border: `1px solid ${market === s ? "#a78bfa" : "#1e1e2e"}`, background: market === s ? "rgba(167,139,250,0.12)" : "#0f0f1a", color: market === s ? "#a78bfa" : "#55556a", fontFamily: "'DM Mono',monospace", fontSize: "9px", cursor: "pointer", letterSpacing: "0.5px" }}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <div>
            <div style={{ fontSize: "10px", color: "#44445a", marginBottom: "4px" }}>STOP LOSS ({PIP_VALUES[market]?.pipLabel})</div>
            <input type="number" min="1" value={slPips} onChange={e => setSlPips(e.target.value)} placeholder="es. 20" />
          </div>
          <div>
            <div style={{ fontSize: "10px", color: "#44445a", marginBottom: "4px" }}>RISCHIO %</div>
            <div style={{ display: "flex", gap: "5px" }}>
              {["5","10","15","20"].map(v => (
                <button key={v} onClick={() => setRiskPct(v)}
                  style={{ flex: 1, padding: "7px 0", borderRadius: "6px", border: `1px solid ${riskPct === v ? "#4ade80" : "#1e1e2e"}`, background: riskPct === v ? "rgba(74,222,128,0.12)" : "#0f0f1a", color: riskPct === v ? "#4ade80" : "#55556a", fontFamily: "'DM Mono',monospace", fontSize: "10px", cursor: "pointer" }}>
                  {v}%
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {calc && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <div style={{ fontSize: "9px", color: "#44445a", textAlign: "right" }}>{PIP_VALUES[market].note}</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "8px" }}>
            <div style={{ background: "#0a0a0f", borderRadius: "8px", padding: "10px", textAlign: "center" }}>
              <div style={{ fontSize: "9px", color: "#44445a", marginBottom: "4px" }}>RISCHIO €</div>
              <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "20px", color: "#e8e8f0" }}>€{calc.riskEur.toFixed(2)}</div>
            </div>
            <div style={{ background: "rgba(167,139,250,0.08)", borderRadius: "8px", padding: "10px", textAlign: "center", border: "1px solid #a78bfa22" }}>
              <div style={{ fontSize: "9px", color: "#a78bfa", marginBottom: "4px" }}>LOTTO</div>
              <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "20px", color: "#a78bfa" }}>{calc.roundedLot.toFixed(2)}</div>
            </div>
            <div style={{ background: "rgba(248,113,113,0.07)", borderRadius: "8px", padding: "10px", textAlign: "center", border: "1px solid #f8717122" }}>
              <div style={{ fontSize: "9px", color: "#f87171", marginBottom: "4px" }}>SL REALE</div>
              <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "20px", color: "#f87171" }}>-€{calc.actualRisk.toFixed(2)}</div>
            </div>
            <div style={{ background: "rgba(74,222,128,0.07)", borderRadius: "8px", padding: "10px", textAlign: "center", border: "1px solid #4ade8022" }}>
              <div style={{ fontSize: "9px", color: "#4ade80", marginBottom: "4px" }}>TP (1:1)</div>
              <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "20px", color: "#4ade80" }}>+€{calc.tp.toFixed(2)}</div>
            </div>
          </div>
          {calc.lotSize - calc.roundedLot > 0.005 && (
            <div style={{ fontSize: "10px", color: "#fb923c", textAlign: "center", padding: "6px", background: "rgba(251,146,60,0.08)", borderRadius: "6px" }}>
              ⚠ Lotto esatto {calc.lotSize.toFixed(3)} → arrotondato a {calc.roundedLot.toFixed(2)} · rischio leggermente inferiore al previsto
            </div>
          )}
        </div>
      )}
    </div>
  );
}
const fmt = (v) => v >= 1000 ? `€${(v / 1000).toFixed(1)}k` : `€${Math.round(v)}`;
const fmtFull = (v) => `€${Number(v).toLocaleString("it-IT", { maximumFractionDigits: 0 })}`;

function getWeekKey(dateStr) {
  const d = new Date(dateStr);
  const jan1 = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, "0")}`;
}
function getMonthKey(dateStr) { return dateStr ? dateStr.slice(0, 7) : ""; }

function deterministicProjection(fromCapital) {
  const ev = WIN_RATE - (1 - WIN_RATE);
  const evPct = ev * (RISK_PERCENT / 100);
  let cap = fromCapital;
  const data = [{ week: 0, proj: Math.round(cap) }];
  for (let w = 1; w <= 80; w++) {
    for (let t = 0; t < TRADES_PER_WEEK; t++) cap *= (1 + evPct);
    data.push({ week: w, proj: Math.round(cap) });
    if (cap >= TARGET * 1.5) break;
  }
  return data;
}

function calcMilestoneStats(fromCapital, targetCapital) {
  const riskPct = RISK_PERCENT / 100;
  const ev = WIN_RATE - (1 - WIN_RATE);
  const evPct = ev * riskPct;
  const tradesNeeded = targetCapital > fromCapital
    ? Math.ceil(Math.log(targetCapital / fromCapital) / Math.log(1 + evPct)) : 0;
  const weeksNeeded = Math.ceil(tradesNeeded / TRADES_PER_WEEK);
  const riskAtTarget = targetCapital * riskPct;
  let capMonth = targetCapital;
  for (let i = 0; i < TRADES_PER_WEEK * 4; i++) capMonth *= (1 + evPct);
  return {
    tradesNeeded, weeksNeeded,
    profitEur: targetCapital - fromCapital,
    riskAtTarget,
    monthlyReturn: capMonth - targetCapital,
    monthlyReturnPct: ((capMonth / targetCapital) - 1) * 100,
    expectancyEur: targetCapital * riskPct * ev,
    winsExpected: Math.round(tradesNeeded * WIN_RATE),
    lossExpected: Math.round(tradesNeeded * (1 - WIN_RATE)),
  };
}

function Badge({ result }) {
  const map = { win: ["win-badge","WIN"], loss: ["loss-badge","LOSS"], neutral: ["neutral-badge","NEUTRO"] };
  const [cls, lbl] = map[result] || ["neutral-badge","—"];
  return <span className={cls}>{lbl}</span>;
}

function SweepStats({ trades }) {
  const sessions = ["London", "Asia", "Entrambe"];
  return (
    <div className="card">
      <div className="section-label">Statistiche Sweep Session</div>
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {sessions.map(s => {
          const t = trades.filter(x => x.setup === s && x.result !== "neutral");
          const w = t.filter(x => x.result === "win").length;
          const wr = t.length ? ((w / t.length) * 100).toFixed(0) : null;
          if (!t.length) return (
            <div key={s} style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span style={{ width: "90px", fontSize: "11px", color: "#44445a" }}>
                {s === "London" ? "🇬🇧 London" : s === "Asia" ? "🌏 Asia" : "🔁 Entrambe"}
              </span>
              <span style={{ fontSize: "10px", color: "#33334a" }}>nessun dato</span>
            </div>
          );
          const color = parseFloat(wr) >= 70 ? "#4ade80" : "#f87171";
          return (
            <div key={s} style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span style={{ width: "90px", fontSize: "11px", color: "#a0a0c0" }}>
                {s === "London" ? "🇬🇧 London" : s === "Asia" ? "🌏 Asia" : "🔁 Entrambe"}
              </span>
              <div style={{ flex: 1 }}>
                <div style={{ background: "#1a1a2e", borderRadius: "999px", height: "5px", overflow: "hidden" }}>
                  <div style={{ width: `${wr}%`, height: "100%", borderRadius: "999px", background: color, transition: "width 0.5s" }} />
                </div>
              </div>
              <span style={{ fontSize: "11px", color, width: "50px", textAlign: "right" }}>{wr}% WR</span>
              <span style={{ fontSize: "10px", color: "#44445a", width: "28px" }}>{t.length}T</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Heatmap({ trades }) {
  const dayMap = { 1: "Lun", 2: "Mar", 3: "Mer", 4: "Gio", 5: "Ven" };
  const grid = useMemo(() => {
    const g = {};
    DAYS.forEach(d => HOURS.forEach(h => { g[`${d}-${h}`] = { wins: 0, total: 0 }; }));
    trades.filter(t => t.result !== "neutral" && t.hour).forEach(t => {
      const d = new Date(t.date);
      const dayName = dayMap[d.getDay()];
      if (!dayName) return;
      const hh = String(t.hour).padStart(2, "0");
      const key = `${dayName}-${hh}`;
      if (g[key]) { g[key].total++; if (t.result === "win") g[key].wins++; }
    });
    return g;
  }, [trades]);

  const hasData = Object.values(grid).some(c => c.total > 0);

  return (
    <div className="card">
      <div className="section-label">Heatmap Win Rate · Giorno × Ora</div>
      {!hasData ? (
        <div style={{ textAlign: "center", color: "#44445a", fontSize: "11px", padding: "20px" }}>
          Aggiungi trade con orario per vedere la heatmap
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ borderCollapse: "collapse", width: "100%", fontSize: "10px" }}>
            <thead>
              <tr>
                <th style={{ color: "#44445a", padding: "4px 8px", textAlign: "left", fontWeight: "normal" }}>Ora</th>
                {DAYS.map(d => <th key={d} style={{ color: "#44445a", padding: "4px 8px", textAlign: "center", fontWeight: "normal" }}>{d}</th>)}
              </tr>
            </thead>
            <tbody>
              {HOURS.map(h => (
                <tr key={h}>
                  <td style={{ color: "#44445a", padding: "3px 8px", fontSize: "10px" }}>{h}:00</td>
                  {DAYS.map(d => {
                    const cell = grid[`${d}-${h}`];
                    const wr = cell.total ? cell.wins / cell.total : null;
                    const bg = wr === null ? "#0a0a0f"
                      : wr >= 0.8 ? "rgba(74,222,128,0.55)"
                      : wr >= 0.6 ? "rgba(74,222,128,0.25)"
                      : wr >= 0.4 ? "rgba(251,191,36,0.25)"
                      : "rgba(248,113,113,0.35)";
                    return (
                      <td key={d} title={cell.total ? `${(wr*100).toFixed(0)}% WR (${cell.total} trade)` : "nessun trade"}
                        style={{ padding: "3px 4px", textAlign: "center" }}>
                        <div style={{ background: bg, borderRadius: "4px", padding: "4px 2px", minWidth: "32px", color: wr !== null ? "#e8e8f0" : "#1a1a2e", fontSize: "9px" }}>
                          {cell.total ? `${(wr * 100).toFixed(0)}%` : "·"}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ display: "flex", gap: "12px", marginTop: "10px", fontSize: "9px", color: "#44445a" }}>
            {[["rgba(74,222,128,0.55)","≥80%"],["rgba(74,222,128,0.25)","60-79%"],["rgba(251,191,36,0.25)","40-59%"],["rgba(248,113,113,0.35)","<40%"]].map(([bg,lbl]) => (
              <div key={lbl} style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <div style={{ width: "12px", height: "12px", background: bg, borderRadius: "3px" }} />
                <span>{lbl}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function WeeklyReview({ trades, reviews, onSave }) {
  const weekKey = getWeekKey(new Date().toISOString().split("T")[0]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ mood: "3", discipline: "3", notes: "", bestTrade: "", worstTrade: "" });
  const weekTrades = trades.filter(t => getWeekKey(t.date) === weekKey);
  const wins = weekTrades.filter(t => t.result === "win").length;
  const losses = weekTrades.filter(t => t.result === "loss").length;
  const saved = reviews[weekKey];

  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
        <div className="section-label" style={{ margin: 0 }}>Weekly Review — Settimana corrente</div>
        <button onClick={() => setOpen(o => !o)} style={{ background: "none", border: "1px solid #1a1a2e", borderRadius: "6px", color: "#8888aa", fontSize: "10px", padding: "4px 10px", cursor: "pointer", fontFamily: "'DM Mono',monospace" }}>
          {open ? "Chiudi" : saved ? "Modifica" : "Compila"}
        </button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "8px", marginBottom: open ? "16px" : "0" }}>
        {[["TRADE", weekTrades.length, "#e8e8f0", null], ["WIN", wins, "#4ade80", "rgba(74,222,128,0.07)"], ["LOSS", losses, "#f87171", "rgba(248,113,113,0.07)"]].map(([l,v,c,bg]) => (
          <div key={l} style={{ background: bg || "#0a0a0f", borderRadius: "8px", padding: "10px", textAlign: "center" }}>
            <div style={{ fontSize: "9px", color: c === "#e8e8f0" ? "#44445a" : c, marginBottom: "3px" }}>{l}</div>
            <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "20px", color: c }}>{v}</div>
          </div>
        ))}
      </div>
      {open && (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {[["mood","UMORE GENERALE (1-5)","#22d3ee"],["discipline","DISCIPLINA (1-5)","#4ade80"]].map(([key,lbl,color]) => (
            <div key={key}>
              <div style={{ fontSize: "10px", color: "#44445a", marginBottom: "6px" }}>{lbl}</div>
              <div style={{ display: "flex", gap: "6px" }}>
                {["1","2","3","4","5"].map(v => (
                  <button key={v} onClick={() => setForm(f => ({ ...f, [key]: v }))}
                    style={{ flex: 1, padding: "8px", borderRadius: "6px", border: `1px solid ${form[key] === v ? color : "#1a1a2e"}`, background: form[key] === v ? `${color}22` : "#0a0a0f", color: form[key] === v ? color : "#55556a", cursor: "pointer", fontFamily: "'Bebas Neue',sans-serif", fontSize: "16px" }}>
                    {v}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {[["bestTrade","MIGLIOR TRADE"],["worstTrade","TRADE DA DIMENTICARE"],["notes","RIFLESSIONI SETTIMANALI"]].map(([key,lbl]) => (
            <div key={key}>
              <div style={{ fontSize: "10px", color: "#44445a", marginBottom: "4px" }}>{lbl}</div>
              <textarea rows={2} value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                placeholder="..." style={{ background: "#0f0f1a", border: "1px solid #1e1e2e", color: "#e8e8f0", fontFamily: "'DM Mono',monospace", fontSize: "11px", borderRadius: "6px", padding: "8px 10px", width: "100%", resize: "vertical", outline: "none" }} />
            </div>
          ))}
          <button className="btn-primary" onClick={() => { onSave(weekKey, { ...form, weekKey, savedAt: new Date().toISOString(), wins, losses, total: weekTrades.length }); setOpen(false); }}
            style={{ alignSelf: "flex-end" }}>SALVA REVIEW</button>
        </div>
      )}
      {Object.keys(reviews).length > 0 && (
        <div style={{ marginTop: "16px" }}>
          <div style={{ fontSize: "10px", color: "#44445a", letterSpacing: "1px", marginBottom: "8px" }}>REVIEW PASSATE</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {Object.entries(reviews).sort((a,b) => b[0].localeCompare(a[0])).slice(0,5).map(([wk,rv]) => (
              <div key={wk} style={{ background: "#0a0a0f", borderRadius: "8px", padding: "10px 12px", border: "1px solid #1a1a2e" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                  <span style={{ fontSize: "10px", color: "#8888aa" }}>{wk}</span>
                  <span style={{ fontSize: "10px", color: "#44445a" }}>{rv.wins}W / {rv.losses}L · Umore {rv.mood}/5 · Disciplina {rv.discipline}/5</span>
                </div>
                {rv.notes && <div style={{ fontSize: "11px", color: "#a0a0c0", lineHeight: 1.5 }}>{rv.notes}</div>}
                {rv.bestTrade && <div style={{ fontSize: "10px", color: "#4ade80", marginTop: "4px" }}>✓ {rv.bestTrade}</div>}
                {rv.worstTrade && <div style={{ fontSize: "10px", color: "#f87171", marginTop: "2px" }}>✗ {rv.worstTrade}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MilestonesAccordion({ projectionData, currentCapital }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="card">
      <div className="section-label">Tappe</div>
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {MILESTONES.map(m => {
          const reached = currentCapital >= m;
          const pw = projectionData.find(d => d.proj >= m);
          const isOpen = open === m;
          const ms = calcMilestoneStats(currentCapital, m);
          return (
            <div key={m} style={{ borderRadius: "10px", border: `1px solid ${reached ? "#4ade8033" : isOpen ? "#22d3ee33" : "#1a1a2e"}`, overflow: "hidden" }}>
              <div onClick={() => setOpen(isOpen ? null : m)}
                style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: reached ? "rgba(74,222,128,0.06)" : "#0a0a0f", cursor: "pointer", userSelect: "none" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <span>{reached ? "✅" : "⬜"}</span>
                  <div>
                    <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "20px", color: reached ? "#4ade80" : "#e8e8f0" }}>€{m.toLocaleString("it-IT")}</div>
                    <div style={{ fontSize: "10px", color: "#44445a" }}>{reached ? "✓ Raggiunto" : pw ? `~sett. ${pw.week} · ${ms.weeksNeeded} sett. da oggi` : "—"}</div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                  {!reached && <div style={{ textAlign: "right" }}><div style={{ fontSize: "11px", color: "#4ade80" }}>+{fmtFull(ms.profitEur)}</div><div style={{ fontSize: "10px", color: "#44445a" }}>{ms.tradesNeeded} trade</div></div>}
                  <span style={{ color: "#44445a", fontSize: "11px", transform: isOpen ? "rotate(180deg)" : "none", display: "inline-block", transition: "transform 0.2s" }}>▼</span>
                </div>
              </div>
              {isOpen && (
                <div style={{ padding: "16px", background: "#0c0c18", borderTop: "1px solid #1a1a2e" }}>
                  {reached ? <div style={{ fontSize: "11px", color: "#4ade80", textAlign: "center" }}>🎯 Tappa raggiunta!</div> : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
                        {[["TRADE TOTALI", ms.tradesNeeded, "#e8e8f0"],["WIN ATT.", ms.winsExpected, "#4ade80"],["LOSS ATT.", ms.lossExpected, "#f87171"]].map(([l,v,c]) => (
                          <div key={l} style={{ background: "#0a0a0f", borderRadius: "8px", padding: "10px", textAlign: "center" }}>
                            <div style={{ fontSize: "9px", color: "#44445a", marginBottom: "4px" }}>{l}</div>
                            <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "22px", color: c }}>{v}</div>
                          </div>
                        ))}
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                        {[["SETTIMANE", ms.weeksNeeded],["MESI ~", (ms.weeksNeeded/4.3).toFixed(1)]].map(([l,v]) => (
                          <div key={l} style={{ background: "#0a0a0f", borderRadius: "8px", padding: "10px", textAlign: "center" }}>
                            <div style={{ fontSize: "9px", color: "#44445a", marginBottom: "4px" }}>{l}</div>
                            <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "22px", color: "#22d3ee" }}>{v}</div>
                          </div>
                        ))}
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
                        <div style={{ background: "#0a0a0f", borderRadius: "8px", padding: "10px", textAlign: "center" }}>
                          <div style={{ fontSize: "9px", color: "#44445a", marginBottom: "4px" }}>EXPECTANCY</div>
                          <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "18px", color: "#a78bfa" }}>+€{ms.expectancyEur.toFixed(2)}</div>
                          <div style={{ fontSize: "9px", color: "#44445a" }}>per trade</div>
                        </div>
                        <div style={{ background: "rgba(248,113,113,0.07)", borderRadius: "8px", padding: "10px", textAlign: "center", border: "1px solid #f8717122" }}>
                          <div style={{ fontSize: "9px", color: "#f87171", marginBottom: "4px" }}>STOP LOSS</div>
                          <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "18px", color: "#f87171" }}>-€{ms.riskAtTarget.toFixed(0)}</div>
                        </div>
                        <div style={{ background: "rgba(74,222,128,0.07)", borderRadius: "8px", padding: "10px", textAlign: "center", border: "1px solid #4ade8022" }}>
                          <div style={{ fontSize: "9px", color: "#4ade80", marginBottom: "4px" }}>TAKE PROFIT</div>
                          <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "18px", color: "#4ade80" }}>+€{ms.riskAtTarget.toFixed(0)}</div>
                        </div>
                      </div>
                      <div style={{ background: "#0a0a0f", borderRadius: "8px", padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div>
                          <div style={{ fontSize: "10px", color: "#44445a", marginBottom: "2px" }}>Rendimento mensile a {fmtFull(m)}</div>
                          <div style={{ fontSize: "10px", color: "#44445a" }}>~{Math.round(TRADES_PER_WEEK * 4)} trade/mese</div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "22px", color: "#4ade80" }}>+{fmtFull(ms.monthlyReturn)}</div>
                          <div style={{ fontSize: "10px", color: "#4ade80" }}>+{ms.monthlyReturnPct.toFixed(1)}%/mese</div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PayoutTab({ stats, payouts, setPayouts, PAYOUT_PLAN, initialCapital }) {
  const [payForm, setPayForm] = useState({ date: new Date().toISOString().split("T")[0], amount: "", note: "" });
  const totalPaidOut = payouts.reduce((s, p) => s + p.amount, 0);
  const nextPayout = PAYOUT_PLAN.find(p => stats.capital < p.threshold) || PAYOUT_PLAN[PAYOUT_PLAN.length - 1];
  const distanceToNext = Math.max(0, nextPayout.threshold - stats.capital);

  const addPayout = () => {
    if (!payForm.amount || parseFloat(payForm.amount) <= 0) return;
    const levelIdx = PAYOUT_PLAN.findIndex((p, i) => {
      const next = PAYOUT_PLAN[i + 1];
      return stats.capital >= p.threshold && (!next || stats.capital < next.threshold);
    });
    setPayouts(prev => [...prev, { ...payForm, amount: parseFloat(payForm.amount), id: Date.now(), level: levelIdx }]);
    setPayForm(f => ({ ...f, amount: "", note: "" }));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* Riepilogo */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
        <div className="stat-card">
          <span className="stat-label">Prelevato totale</span>
          <span className="stat-value" style={{ color: "#4ade80", fontSize: "24px" }}>€{totalPaidOut.toLocaleString("it-IT")}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">N° prelievi</span>
          <span className="stat-value" style={{ fontSize: "24px" }}>{payouts.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Prossimo payout</span>
          <span className="stat-value" style={{ color: "#22d3ee", fontSize: "20px" }}>€{nextPayout.payout.toLocaleString("it-IT")}</span>
          <span style={{ fontSize: "10px", color: "#44445a" }}>mancano €{distanceToNext.toLocaleString("it-IT", { maximumFractionDigits: 0 })}</span>
        </div>
      </div>

      {/* Piano prelievi */}
      <div className="card">
        <div className="section-label">Piano Prelievi</div>
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {PAYOUT_PLAN.map((p, i) => {
            const reached = stats.capital >= p.threshold;
            const isCurrent = nextPayout.threshold === p.threshold;
            const totalAtLevel = payouts.filter(x => x.level === i).reduce((s, x) => s + x.amount, 0);
            const progressPct = Math.min(100, (stats.capital / p.threshold) * 100);
            return (
              <div key={i} style={{ borderRadius: "10px", border: `1px solid ${reached ? "#4ade8033" : isCurrent ? "#22d3ee44" : "#1a1a2e"}`, overflow: "hidden" }}>
                <div style={{ padding: "12px 16px", background: reached ? "rgba(74,222,128,0.06)" : isCurrent ? "rgba(34,211,238,0.04)" : "#0a0a0f" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: reached ? "0" : "8px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ fontSize: "16px" }}>{reached ? "✅" : isCurrent ? "🎯" : "⬜"}</span>
                      <div>
                        <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "16px", color: reached ? "#4ade80" : isCurrent ? "#22d3ee" : "#8888aa", letterSpacing: "1px" }}>{p.label}</div>
                        <div style={{ fontSize: "10px", color: "#44445a" }}>{p.desc}</div>
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "20px", color: reached ? "#4ade80" : "#8888aa" }}>€{p.payout.toLocaleString("it-IT")}</div>
                      {totalAtLevel > 0 && <div style={{ fontSize: "10px", color: "#4ade80" }}>prelevato: €{totalAtLevel.toLocaleString("it-IT")}</div>}
                    </div>
                  </div>
                  {!reached && (
                    <div>
                      <div style={{ background: "#1a1a2e", borderRadius: "999px", height: "4px", overflow: "hidden" }}>
                        <div style={{ width: `${progressPct}%`, height: "100%", borderRadius: "999px", background: isCurrent ? "linear-gradient(90deg,#22d3ee,#4ade80)" : "#2a2a3f", transition: "width 0.5s" }} />
                      </div>
                      <div style={{ fontSize: "9px", color: "#44445a", marginTop: "4px", textAlign: "right" }}>
                        €{stats.capital.toLocaleString("it-IT", { maximumFractionDigits: 0 })} / €{p.threshold.toLocaleString("it-IT")}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Registra prelievo */}
      <div className="card">
        <div className="section-label">Registra Prelievo</div>
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <div>
              <div style={{ fontSize: "10px", color: "#44445a", marginBottom: "4px" }}>DATA</div>
              <input type="date" value={payForm.date} onChange={e => setPayForm(f => ({ ...f, date: e.target.value }))} />
            </div>
            <div>
              <div style={{ fontSize: "10px", color: "#44445a", marginBottom: "4px" }}>IMPORTO €</div>
              <input type="number" min="1" placeholder="es. 500" value={payForm.amount} onChange={e => setPayForm(f => ({ ...f, amount: e.target.value }))} />
            </div>
          </div>
          <div>
            <div style={{ fontSize: "10px", color: "#44445a", marginBottom: "4px" }}>NOTE</div>
            <input type="text" placeholder="es. 1° payout — raggiunto €5.000" value={payForm.note} onChange={e => setPayForm(f => ({ ...f, note: e.target.value }))} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: "11px", color: "#44445a" }}>
              Capitale post-prelievo: <span style={{ color: stats.capital - (parseFloat(payForm.amount) || 0) >= initialCapital ? "#4ade80" : "#f87171" }}>
                €{(stats.capital - (parseFloat(payForm.amount) || 0)).toLocaleString("it-IT", { maximumFractionDigits: 2 })}
              </span>
            </div>
            <button className="btn-primary" onClick={addPayout}>+ REGISTRA</button>
          </div>
        </div>
      </div>

      {/* Storico prelievi */}
      {payouts.length > 0 && (
        <div className="card">
          <div className="section-label">Storico Prelievi</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {[...payouts].sort((a, b) => new Date(b.date) - new Date(a.date)).map(p => (
              <div key={p.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", borderRadius: "8px", background: "#0a0a0f", border: "1px solid #1a1a2e" }}>
                <div>
                  <div style={{ fontSize: "11px", color: "#e8e8f0" }}>{p.date}</div>
                  {p.note && <div style={{ fontSize: "10px", color: "#44445a", marginTop: "2px" }}>{p.note}</div>}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <span style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "20px", color: "#4ade80" }}>+€{p.amount.toLocaleString("it-IT")}</span>
                  <button onClick={() => setPayouts(prev => prev.filter(x => x.id !== p.id))} style={{ background: "none", border: "none", color: "#44445a", cursor: "pointer", fontSize: "11px" }}>✕</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function TradingTracker() {
  const [trades, setTrades] = useState([]);
  const [reviews, setReviews] = useState({});
  const [payouts, setPayouts] = useState([]);
  const [initialCapital, setInitialCapital] = useState(200);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [filterMonth, setFilterMonth] = useState("all");
  const [editingCapital, setEditingCapital] = useState(false);
  const [capitalInput, setCapitalInput] = useState("");
  const [form, setForm] = useState({
    date: new Date().toISOString().split("T")[0],
    result: "win", rMultiple: "1", market: "", setup: "",
    hour: "", emotion_before: EMOTIONS[0], emotion_after: EMOTIONS[0],
    notes: "", checklist: {},
  });

  // Realtime listener — carica e aggiorna su tutti i device
  useEffect(() => {
    const unsub = onSnapshot(DATA_DOC, (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        if (d.trades) setTrades(d.trades);
        if (d.reviews) setReviews(d.reviews);
        if (d.payouts) setPayouts(d.payouts);
        if (d.initialCapital) setInitialCapital(d.initialCapital);
      }
      setLoaded(true);
    }, () => setLoaded(true));
    return () => unsub();
  }, []);

  // Salva su Firebase ogni volta che i dati cambiano
  const saveToFirebase = async (data) => {
    setSaving(true);
    try { await setDoc(DATA_DOC, data, { merge: true }); } catch(e) {}
    setSaving(false);
  };

  const updateTrades = (fn) => {
    setTrades(prev => {
      const next = typeof fn === "function" ? fn(prev) : fn;
      saveToFirebase({ trades: next });
      return next;
    });
  };
  const updateReviews = (fn) => {
    setReviews(prev => {
      const next = typeof fn === "function" ? fn(prev) : fn;
      saveToFirebase({ reviews: next });
      return next;
    });
  };
  const updatePayouts = (fn) => {
    setPayouts(prev => {
      const next = typeof fn === "function" ? fn(prev) : fn;
      saveToFirebase({ payouts: next });
      return next;
    });
  };
  const updateInitialCapital = (val) => {
    setInitialCapital(val);
    saveToFirebase({ initialCapital: val });
  };

  const projectionData = useMemo(() => deterministicProjection(initialCapital), [initialCapital]);

  const stats = useMemo(() => {
    let capital = initialCapital, peak = initialCapital, maxDD = 0, streak = 0, streakType = "";
    const sorted = [...trades].sort((a, b) => new Date(a.date) - new Date(b.date));
    for (const t of sorted) {
      const risk = capital * (RISK_PERCENT / 100);
      const r = parseFloat(t.rMultiple) || 1;
      if (t.result === "win") capital += risk * r;
      else if (t.result === "loss") capital -= risk * r;
      if (capital > peak) peak = capital;
      const dd = (peak - capital) / peak * 100;
      if (dd > maxDD) maxDD = dd;
    }
    const wins = trades.filter(t => t.result === "win").length;
    const losses = trades.filter(t => t.result === "loss").length;
    const neutrals = trades.filter(t => t.result === "neutral").length;
    const active = wins + losses;
    const rev = sorted.filter(t => t.result !== "neutral").reverse();
    if (rev.length) { streakType = rev[0].result; for (const t of rev) { if (t.result === streakType) streak++; else break; } }

    const now = new Date();
    const weekKey = getWeekKey(now.toISOString().split("T")[0]);
    const monthKey = now.toISOString().slice(0, 7);
    let weekCapStart = null, monthCapStart = null, weekCapEnd = initialCapital, monthCapEnd = initialCapital;
    let capRunning = initialCapital;
    for (const t of sorted) {
      const wk = getWeekKey(t.date), mo = getMonthKey(t.date);
      if (wk === weekKey && weekCapStart === null) weekCapStart = capRunning;
      if (mo === monthKey && monthCapStart === null) monthCapStart = capRunning;
      const risk = capRunning * (RISK_PERCENT / 100);
      const r = parseFloat(t.rMultiple) || 1;
      if (t.result === "win") capRunning += risk * r;
      else if (t.result === "loss") capRunning -= risk * r;
      if (wk === weekKey) weekCapEnd = capRunning;
      if (mo === monthKey) monthCapEnd = capRunning;
    }
    const wS = weekCapStart ?? initialCapital, mS = monthCapStart ?? initialCapital;
    return {
      capital: Math.round(capital * 100) / 100, wins, losses, neutrals,
      winRate: active ? ((wins / active) * 100).toFixed(1) : "0.0",
      totalR: sorted.reduce((acc, t) => { const r = parseFloat(t.rMultiple)||1; return t.result==="win"?acc+r:t.result==="loss"?acc-r:acc; }, 0).toFixed(1),
      maxDrawdown: maxDD.toFixed(1), currentStreak: streak, streakType,
      weekPnl: weekCapEnd - wS, weekPnlPct: wS ? ((weekCapEnd/wS-1)*100).toFixed(1) : "0.0",
      monthPnl: monthCapEnd - mS, monthPnlPct: mS ? ((monthCapEnd/mS-1)*100).toFixed(1) : "0.0",
    };
  }, [trades, initialCapital]);

  const equityData = useMemo(() => {
    let capital = initialCapital;
    const sorted = [...trades].sort((a, b) => new Date(a.date) - new Date(b.date));
    const ev = WIN_RATE - (1 - WIN_RATE);
    const evPct = ev * (RISK_PERCENT / 100);
    const curve = [{ n: 0, actual: initialCapital, proj: initialCapital }];
    sorted.forEach((t, i) => {
      const risk = capital * (RISK_PERCENT / 100);
      const r = parseFloat(t.rMultiple) || 1;
      if (t.result === "win") capital += risk * r;
      else if (t.result === "loss") capital -= risk * r;
      const projCap = Math.round(initialCapital * Math.pow(1 + evPct, i + 1) * 100) / 100;
      curve.push({ n: i + 1, actual: Math.round(capital * 100) / 100, proj: projCap });
    });
    return curve;
  }, [trades, initialCapital]);

  const availableMonths = useMemo(() => [...new Set(trades.map(t => getMonthKey(t.date)))].sort().reverse(), [trades]);
  const filteredTrades = useMemo(() => filterMonth === "all" ? trades : trades.filter(t => getMonthKey(t.date) === filterMonth), [trades, filterMonth]);

  const addTrade = () => {
    if (!form.date) return;
    updateTrades(prev => [...prev, { ...form, id: Date.now() }]);
    setForm(f => ({ ...f, market: "", setup: "", notes: "", hour: "", rMultiple: "1", result: "win", checklist: {}, emotion_before: EMOTIONS[0], emotion_after: EMOTIONS[0] }));
  };

  const PAYOUT_PLAN = [
    { threshold: 5000,  payout: 500,  label: "1° Payout",  desc: "€5.000 → preleva €500, conto a €4.500" },
    { threshold: 10000, payout: 1000, label: "2° Payout",  desc: "€10.000 → preleva €1.000, conto a €9.000" },
    { threshold: 20000, payout: 2000, label: "3° Payout",  desc: "€20.000 → preleva €2.000, conto a €18.000" },
    { threshold: 30000, payout: 3000, label: "4° Payout",  desc: "€30.000 → preleva €3.000, conto a €27.000" },
    { threshold: 40000, payout: 4000, label: "5° Payout",  desc: "€40.000 → preleva €4.000, conto a €36.000" },
    { threshold: 50000, payout: 5000, label: "6° Payout",  desc: "€50.000 → preleva €5.000, conto torna a €45.000" },
    { threshold: 50000, payout: 2000, label: "Fase finale", desc: "Mantenimento: 5%/mese · 0.5-1% rischio · preleva €2.000 · €500 compound" },
  ];

  // Fasce di rischio per capitale
  const RISK_TIERS = [
    { upTo: 5000,   riskPct: 10,  maxRisk: null,  label: "10% — fase crescita"         },
    { upTo: 10000,  riskPct: 7,   maxRisk: null,  label: "7% — fase sviluppo"           },
    { upTo: 50000,  riskPct: null, maxRisk: 500,  label: "$500 fissi — fase intermedia" },
    { upTo: 100000, riskPct: null, maxRisk: 500,  label: "$500 fissi — fase avanzata"   },
    { upTo: Infinity, riskPct: null, maxRisk: 1000, label: "$1.000 fissi — oltre €100k" },
  ];

  const getCurrentRisk = (capital) => {
    const tier = RISK_TIERS.find(t => capital <= t.upTo);
    if (!tier) return { amount: 1000, pct: null, label: RISK_TIERS[4].label };
    if (tier.maxRisk) return { amount: tier.maxRisk, pct: (tier.maxRisk / capital * 100).toFixed(2), label: tier.label };
    return { amount: capital * tier.riskPct / 100, pct: tier.riskPct, label: tier.label };
  };

  const currentRisk = getCurrentRisk(stats.capital);
  const progress = Math.min(100, ((stats.capital - initialCapital) / (TARGET - initialCapital)) * 100);
  const nextMilestone = MILESTONES.find(m => m > stats.capital) || TARGET;
  const allChecked = CHECKLIST_ITEMS.every(c => form.checklist[c.id]);
  const checkedCount = CHECKLIST_ITEMS.filter(c => form.checklist[c.id]).length;
  const TABS = ["dashboard", "log trade", "statistiche", "proiezione", "payout", "journaling"];

  if (!loaded) return (
    <div style={{ background: "#0a0a0f", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "16px" }}>
      <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "22px", letterSpacing: "3px", color: "#4ade80" }}>TRADE JOURNAL</div>
      <div style={{ fontSize: "11px", color: "#44445a", letterSpacing: "2px" }}>Connessione a Firebase...</div>
      <div style={{ width: "120px", height: "2px", background: "#1a1a2e", borderRadius: "999px", overflow: "hidden" }}>
        <div style={{ width: "40%", height: "100%", background: "#4ade80", borderRadius: "999px", animation: "slide 1s infinite" }} />
      </div>
      <style>{`@keyframes slide { 0%{margin-left:0} 50%{margin-left:60%} 100%{margin-left:0} }`}</style>
    </div>
  );

  return (
    <div style={{ fontFamily: "'DM Mono','Courier New',monospace", background: "#0a0a0f", minHeight: "100vh", color: "#e8e8f0" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Bebas+Neue&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        ::-webkit-scrollbar{width:4px}::-webkit-scrollbar-track{background:#0a0a0f}::-webkit-scrollbar-thumb{background:#2a2a3f;border-radius:2px}
        input,select,textarea{background:#0f0f1a!important;border:1px solid #1e1e2e!important;color:#e8e8f0!important;font-family:'DM Mono',monospace!important;font-size:12px!important;border-radius:6px!important;padding:8px 10px!important;width:100%!important;outline:none!important;transition:border-color 0.2s!important}
        input:focus,select:focus,textarea:focus{border-color:#4ade80!important}
        select option{background:#0f0f1a}
        .tab-btn{background:transparent;border:none;color:#555570;font-family:'DM Mono',monospace;font-size:10px;letter-spacing:2px;text-transform:uppercase;padding:10px 12px;cursor:pointer;transition:color 0.2s;border-bottom:2px solid transparent;white-space:nowrap}
        .tab-btn.active{color:#4ade80;border-bottom:2px solid #4ade80}
        .tab-btn:hover{color:#a0a0c0}
        .card{background:#0f0f1a;border:1px solid #1a1a2e;border-radius:12px;padding:20px}
        .stat-card{background:#0f0f1a;border:1px solid #1a1a2e;border-radius:10px;padding:16px 20px;display:flex;flex-direction:column;gap:4px}
        .stat-label,.section-label{font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#44445a}
        .section-label{margin-bottom:14px}
        .stat-value{font-family:'Bebas Neue',sans-serif;font-size:28px;letter-spacing:1px;color:#e8e8f0;line-height:1}
        .btn-primary{background:#4ade80;color:#0a0a0f;border:none;border-radius:8px;padding:10px 20px;font-family:'DM Mono',monospace;font-size:11px;font-weight:500;letter-spacing:1px;cursor:pointer;transition:opacity 0.2s}
        .btn-primary:hover{opacity:0.85}.btn-primary:disabled{cursor:not-allowed}
        .trade-row{display:grid;grid-template-columns:88px 58px 48px 60px 72px 1fr 28px;gap:5px;align-items:center;padding:9px 8px;border-radius:6px;font-size:11px;border-bottom:1px solid #12121f}
        .trade-row:hover{background:#12121f}
        .win-badge{background:rgba(74,222,128,0.15);color:#4ade80;border-radius:4px;padding:2px 7px;font-size:10px;letter-spacing:1px}
        .loss-badge{background:rgba(248,113,113,0.15);color:#f87171;border-radius:4px;padding:2px 7px;font-size:10px;letter-spacing:1px}
        .neutral-badge{background:rgba(136,136,170,0.15);color:#8888aa;border-radius:4px;padding:2px 7px;font-size:10px;letter-spacing:1px}
        .form-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
        .progress-bar-outer{background:#1a1a2e;border-radius:999px;height:6px;overflow:hidden}
        .progress-bar-inner{height:100%;border-radius:999px;background:linear-gradient(90deg,#4ade80,#22d3ee);transition:width 0.6s cubic-bezier(0.4,0,0.2,1)}
        @media(max-width:600px){.form-grid{grid-template-columns:1fr}.stats-grid{grid-template-columns:1fr 1fr!important}}
      `}</style>

      {/* HEADER */}
      <div style={{ borderBottom: "1px solid #1a1a2e", padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "22px", letterSpacing: "3px", color: "#4ade80" }}>TRADE JOURNAL</div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "2px" }}>
            {editingCapital ? (
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ fontSize: "10px", color: "#44445a" }}>START €</span>
                <input
                  type="number" min="1" autoFocus
                  value={capitalInput}
                  onChange={e => setCapitalInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter") {
                      const v = parseFloat(capitalInput);
                      if (v > 0) updateInitialCapital(v);
                      setEditingCapital(false);
                    }
                    if (e.key === "Escape") setEditingCapital(false);
                  }}
                  style={{ width: "80px!important", padding: "2px 6px!important", fontSize: "11px!important" }}
                />
                <button onClick={() => {
                  const v = parseFloat(capitalInput);
                  if (v > 0) updateInitialCapital(v);
                  setEditingCapital(false);
                }} style={{ background: "#4ade80", border: "none", borderRadius: "4px", color: "#0a0a0f", fontSize: "10px", padding: "3px 8px", cursor: "pointer", fontFamily: "'DM Mono',monospace" }}>OK</button>
                <button onClick={() => setEditingCapital(false)} style={{ background: "none", border: "1px solid #1a1a2e", borderRadius: "4px", color: "#44445a", fontSize: "10px", padding: "3px 8px", cursor: "pointer", fontFamily: "'DM Mono',monospace" }}>✕</button>
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ fontSize: "10px", color: "#44445a", letterSpacing: "2px" }}>€{initialCapital.toLocaleString("it-IT")} → €50.000 · {currentRisk.pct ? `${currentRisk.pct}%` : "fisso"} RISK · 84% WR</span>
                <button onClick={() => { setCapitalInput(String(initialCapital)); setEditingCapital(true); }}
                  style={{ background: "none", border: "1px solid #1a1a2e", borderRadius: "4px", color: "#44445a", fontSize: "9px", padding: "2px 6px", cursor: "pointer", fontFamily: "'DM Mono',monospace", letterSpacing: "1px" }}>
                  ✎ modifica
                </button>
              </div>
            )}
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "32px", color: stats.capital >= initialCapital ? "#4ade80" : "#f87171" }}>
            €{stats.capital.toLocaleString("it-IT")}
          </div>
          <div style={{ fontSize: "10px", color: "#44445a" }}>{trades.length} TRADE TOTALI {saving && <span style={{ color: "#f59e0b" }}>· saving...</span>}</div>
        </div>
      </div>

      {/* TABS */}
      <div style={{ borderBottom: "1px solid #1a1a2e", padding: "0 24px", display: "flex", gap: "2px", overflowX: "auto" }}>
        {TABS.map(t => <button key={t} className={`tab-btn ${activeTab === t ? "active" : ""}`} onClick={() => setActiveTab(t)}>{t}</button>)}
      </div>

      <div style={{ padding: "20px 24px", maxWidth: "920px", margin: "0 auto" }}>

        {/* ══ DASHBOARD ══ */}
        {activeTab === "dashboard" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="card">
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px", alignItems: "baseline" }}>
                <span className="stat-label">Progresso verso €50.000</span>
                <span style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "18px", color: "#22d3ee" }}>{progress.toFixed(2)}%</span>
              </div>
              <div className="progress-bar-outer"><div className="progress-bar-inner" style={{ width: `${progress}%` }} /></div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: "8px", fontSize: "10px", color: "#44445a" }}>
                <span>€{initialCapital.toLocaleString("it-IT")}</span><span style={{ color: "#4ade80" }}>Prossimo: {fmtFull(nextMilestone)}</span><span>€50.000</span>
              </div>
            </div>

            <div className="stats-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "10px" }}>
              <div className="stat-card"><span className="stat-label">Win Rate</span><span className="stat-value" style={{ color: "#4ade80" }}>{stats.winRate}%</span><span style={{ fontSize: "10px", color: "#44445a" }}>{stats.wins}W / {stats.losses}L / {stats.neutrals}N</span></div>
              <div className="stat-card"><span className="stat-label">Total R</span><span className="stat-value" style={{ color: parseFloat(stats.totalR) >= 0 ? "#4ade80" : "#f87171" }}>{parseFloat(stats.totalR) >= 0 ? "+" : ""}{stats.totalR}R</span><span style={{ fontSize: "10px", color: "#44445a" }}>profitto in R</span></div>
              <div className="stat-card"><span className="stat-label">Max Drawdown</span><span className="stat-value" style={{ color: parseFloat(stats.maxDrawdown) > 20 ? "#f87171" : "#e8e8f0" }}>-{stats.maxDrawdown}%</span><span style={{ fontSize: "10px", color: parseFloat(stats.maxDrawdown) > 20 ? "#f87171" : "#44445a" }}>{parseFloat(stats.maxDrawdown) > 20 ? "⚠ attenzione" : "nella norma"}</span></div>
            </div>

            {/* Risk tiers */}
            <div className="card" style={{ background: "#0c0c18" }}>
              <div className="section-label">Fasce Rischio per Capitale</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {[
                  { range: "€0 – €5.000",      risk: "10% per trade",   color: "#4ade80" },
                  { range: "€5.000 – €10.000",  risk: "7% per trade",    color: "#4ade80" },
                  { range: "€10.000 – €100.000", risk: "Max $500 fissi",  color: "#f59e0b" },
                  { range: "Oltre €100.000",     risk: "Max $1.000 fissi", color: "#a78bfa" },
                ].map((tier, i) => {
                  const isActive = (
                    (i === 0 && stats.capital <= 5000) ||
                    (i === 1 && stats.capital > 5000 && stats.capital <= 10000) ||
                    (i === 2 && stats.capital > 10000 && stats.capital <= 100000) ||
                    (i === 3 && stats.capital > 100000)
                  );
                  return (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", borderRadius: "7px", background: isActive ? `${tier.color}11` : "#0a0a0f", border: `1px solid ${isActive ? tier.color + "44" : "#1a1a2e"}` }}>
                      <span style={{ fontSize: "11px", color: isActive ? "#e8e8f0" : "#44445a" }}>{tier.range}</span>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        {isActive && <span style={{ fontSize: "9px", color: tier.color, letterSpacing: "1px" }}>← ATTUALE</span>}
                        <span style={{ fontFamily: "'DM Mono',monospace", fontSize: "11px", color: tier.color }}>{tier.risk}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* week & month pnl */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              {[["Questa Settimana", stats.weekPnl, stats.weekPnlPct],["Questo Mese", stats.monthPnl, stats.monthPnlPct]].map(([lbl, pnl, pct]) => (
                <div key={lbl} className="stat-card">
                  <span className="stat-label">{lbl}</span>
                  <span className="stat-value" style={{ color: pnl >= 0 ? "#4ade80" : "#f87171", fontSize: "24px" }}>{pnl >= 0 ? "+" : ""}€{Math.abs(pnl).toFixed(2)}</span>
                  <span style={{ fontSize: "10px", color: pnl >= 0 ? "#4ade80" : "#f87171" }}>{pnl >= 0 ? "+" : ""}{pct}%</span>
                </div>
              ))}
            </div>

            {stats.currentStreak >= 2 && (
              <div style={{ padding: "12px 16px", borderRadius: "8px", background: stats.streakType === "loss" ? "rgba(248,113,113,0.1)" : "rgba(74,222,128,0.1)", border: `1px solid ${stats.streakType === "loss" ? "#f8717133" : "#4ade8033"}`, fontSize: "11px", color: stats.streakType === "loss" ? "#f87171" : "#4ade80", letterSpacing: "1px" }}>
                {stats.streakType === "loss" ? `⚠ ${stats.currentStreak} LOSS CONSECUTIVE — Valuta pausa operativa` : `🔥 ${stats.currentStreak} WIN CONSECUTIVE — Mantieni la disciplina`}
              </div>
            )}

            {(() => {
              const risk = currentRisk.amount;
              return (
                <div className="card" style={{ background: "#0c0c18" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "12px" }}>
                    <div className="section-label" style={{ margin: 0 }}>Obiettivo Prossimo Trade</div>
                    <span style={{ fontSize: "10px", color: "#a78bfa" }}>{currentRisk.label}</span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
                    {[["BALANCE", `€${stats.capital.toLocaleString("it-IT")}`, null, "#e8e8f0"],
                      ["STOP LOSS", `-€${risk.toFixed(2)}`, `→ €${(stats.capital - risk).toFixed(2)}`, "#f87171"],
                      ["TAKE PROFIT", `+€${risk.toFixed(2)}`, `→ €${(stats.capital + risk).toFixed(2)}`, "#4ade80"]
                    ].map(([l,v,sub,c]) => (
                      <div key={l} style={{ textAlign: "center", padding: "12px", borderRadius: "8px", background: "#0a0a0f", border: `1px solid ${c === "#4ade80" ? "#4ade8022" : c === "#f87171" ? "#f8717122" : "#1a1a2e"}` }}>
                        <div style={{ fontSize: "9px", color: c === "#e8e8f0" ? "#44445a" : c, letterSpacing: "1px", marginBottom: "6px" }}>{l}</div>
                        <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "20px", color: c }}>{v}</div>
                        {sub && <div style={{ fontSize: "9px", color: "#44445a", marginTop: "2px" }}>{sub}</div>}
                      </div>
                    ))}
                  </div>
                  {currentRisk.pct && (
                    <div style={{ marginTop: "10px", fontSize: "10px", color: "#44445a", textAlign: "center" }}>
                      Rischio effettivo: <span style={{ color: "#a78bfa" }}>{currentRisk.pct}% del capitale</span>
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="card">
              <div className="section-label">Equity Curve vs Proiezione Teorica</div>
              {equityData.length > 1 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <ComposedChart data={equityData}>
                    <defs>
                      <linearGradient id="eqGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4ade80" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#4ade80" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="n" tick={{ fill: "#44445a", fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "#44445a", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={fmt} />
                    <Tooltip contentStyle={{ background: "#0f0f1a", border: "1px solid #1a1a2e", borderRadius: "8px", fontSize: "11px" }}
                      formatter={(v, n) => [`€${v.toLocaleString("it-IT")}`, n === "actual" ? "Reale" : "Teorica"]} />
                    <ReferenceLine y={INITIAL_CAPITAL} stroke="#44445a" strokeDasharray="4 4" />
                    <Area type="monotone" dataKey="actual" stroke="#4ade80" strokeWidth={2} fill="url(#eqGrad)" dot={false} />
                    <Line type="monotone" dataKey="proj" stroke="#22d3ee" strokeWidth={1.5} strokeDasharray="5 3" dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ height: 200, display: "flex", alignItems: "center", justifyContent: "center", color: "#44445a", fontSize: "11px" }}>Aggiungi trade per vedere la curva</div>
              )}
              <div style={{ display: "flex", gap: "16px", marginTop: "8px", fontSize: "10px", color: "#44445a" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}><span style={{ width: 20, height: 2, background: "#4ade80", display: "inline-block" }} /> Reale</span>
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}><span style={{ width: 20, height: 2, background: "#22d3ee", display: "inline-block" }} /> Teorica</span>
              </div>
            </div>
          </div>
        )}

        {/* ══ LOG TRADE ══ */}
        {activeTab === "log trade" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="card">
              <div className="section-label">Nuovo Trade</div>
              <div className="form-grid">
                <div><div style={{ fontSize: "10px", color: "#44445a", marginBottom: "4px" }}>DATA</div><input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} /></div>
                <div><div style={{ fontSize: "10px", color: "#44445a", marginBottom: "4px" }}>RISULTATO</div>
                  <select value={form.result} onChange={e => setForm(f => ({ ...f, result: e.target.value }))}>
                    <option value="win">✅ WIN</option><option value="loss">❌ LOSS</option><option value="neutral">⬜ NEUTRO (non preso)</option>
                  </select>
                </div>
                <div><div style={{ fontSize: "10px", color: "#44445a", marginBottom: "4px" }}>R MULTIPLO</div><input type="number" step="0.1" min="0.1" value={form.rMultiple} onChange={e => setForm(f => ({ ...f, rMultiple: e.target.value }))} /></div>
                <div>
                  <div style={{ fontSize: "10px", color: "#44445a", marginBottom: "8px" }}>MERCATO</div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6px" }}>
                    {["MNQ","MES","NQ","ES","BTC/USD","XAU/USD"].map(s => (
                      <button key={s} onClick={() => setForm(f => ({ ...f, market: f.market === s ? "" : s }))}
                        style={{ padding: "7px 4px", borderRadius: "6px", border: `1px solid ${form.market === s ? "#a78bfa" : "#1e1e2e"}`, background: form.market === s ? "rgba(167,139,250,0.12)" : "#0f0f1a", color: form.market === s ? "#a78bfa" : "#55556a", fontFamily: "'DM Mono',monospace", fontSize: "10px", letterSpacing: "1px", cursor: "pointer", transition: "all 0.15s" }}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ gridColumn: "span 2" }}>
                  <div style={{ fontSize: "10px", color: "#44445a", marginBottom: "8px" }}>ORA TRADE</div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "6px" }}>
                    {[
                      { ny: "9:30",  it_s: "16:30", it_l: "15:30" },
                      { ny: "10:00", it_s: "17:00", it_l: "16:00" },
                      { ny: "10:30", it_s: "17:30", it_l: "16:30" },
                      { ny: "11:00", it_s: "18:00", it_l: "17:00" },
                      { ny: "11:30", it_s: "18:30", it_l: "17:30" },
                      { ny: "12:00", it_s: "19:00", it_l: "18:00" },
                      { ny: "13:00", it_s: "20:00", it_l: "19:00" },
                      { ny: "14:00", it_s: "21:00", it_l: "20:00" },
                    ].map(slot => {
                      const key = slot.ny;
                      const selected = form.hour === key;
                      return (
                        <button key={key} onClick={() => setForm(f => ({ ...f, hour: f.hour === key ? "" : key }))}
                          style={{ padding: "7px 4px", borderRadius: "6px", border: `1px solid ${selected ? "#22d3ee" : "#1e1e2e"}`, background: selected ? "rgba(34,211,238,0.12)" : "#0f0f1a", color: selected ? "#22d3ee" : "#55556a", fontFamily: "'DM Mono',monospace", cursor: "pointer", transition: "all 0.15s", textAlign: "center" }}>
                          <div style={{ fontSize: "11px", letterSpacing: "0.5px" }}>🇺🇸 {slot.ny}</div>
                          <div style={{ fontSize: "9px", color: selected ? "#22d3ee99" : "#33334a", marginTop: "2px" }}>🇮🇹 {slot.it_l}/{slot.it_s}</div>
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ fontSize: "9px", color: "#33334a", marginTop: "6px" }}>IT: ora legale (estate) / ora solare (inverno)</div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                  <div style={{ fontSize: "10px", color: "#44445a", marginBottom: "8px" }}>SWEEP SESSION</div>
                  <div style={{ display: "flex", gap: "6px" }}>
                    {["London","Asia","Entrambe"].map(s => (
                      <button key={s} onClick={() => setForm(f => ({ ...f, setup: f.setup === s ? "" : s }))}
                        style={{ flex: 1, padding: "8px 0", borderRadius: "6px", border: `1px solid ${form.setup === s ? "#22d3ee" : "#1e1e2e"}`, background: form.setup === s ? "rgba(34,211,238,0.12)" : "#0f0f1a", color: form.setup === s ? "#22d3ee" : "#55556a", fontFamily: "'DM Mono',monospace", fontSize: "10px", letterSpacing: "1px", cursor: "pointer" }}>
                        {s === "London" ? "🇬🇧 LON" : s === "Asia" ? "🌏 ASIA" : "🔁 ENT."}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div style={{ marginTop: "10px", display: "flex", gap: "10px" }}>
                {[["emotion_before","EMOZIONE PRIMA"],["emotion_after","EMOZIONE DOPO"]].map(([k,l]) => (
                  <div key={k} style={{ flex: 1 }}>
                    <div style={{ fontSize: "10px", color: "#44445a", marginBottom: "4px" }}>{l}</div>
                    <select value={form[k]} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))}>{EMOTIONS.map(e => <option key={e}>{e}</option>)}</select>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: "10px" }}>
                <div style={{ fontSize: "10px", color: "#44445a", marginBottom: "4px" }}>NOTE</div>
                <textarea rows={2} placeholder="Riflessioni sul trade..." value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} style={{ resize: "vertical" }} />
              </div>
              <div style={{ marginTop: "14px" }}>
                <div style={{ fontSize: "10px", color: "#44445a", letterSpacing: "2px", textTransform: "uppercase", marginBottom: "10px" }}>✅ Checklist pre-trade</div>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {CHECKLIST_ITEMS.map(c => {
                    const checked = !!form.checklist[c.id];
                    return (
                      <div key={c.id} onClick={() => setForm(f => ({ ...f, checklist: { ...f.checklist, [c.id]: !f.checklist[c.id] } }))}
                        style={{ display: "flex", alignItems: "center", gap: "10px", padding: "9px 12px", borderRadius: "7px", cursor: "pointer", background: checked ? "rgba(74,222,128,0.07)" : "#0a0a0f", border: `1px solid ${checked ? "#4ade8033" : "#1a1a2e"}`, userSelect: "none" }}>
                        <div style={{ width: 16, height: 16, borderRadius: "4px", flexShrink: 0, border: `1.5px solid ${checked ? "#4ade80" : "#33334a"}`, background: checked ? "#4ade80" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", color: "#0a0a0f", fontWeight: "bold" }}>
                          {checked ? "✓" : ""}
                        </div>
                        <span style={{ fontSize: "11px", color: checked ? "#e8e8f0" : "#55556a" }}>{c.icon} {c.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div style={{ marginTop: "14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ fontSize: "11px", color: "#44445a" }}>
                  Rischio: <span style={{ color: "#4ade80" }}>€{currentRisk.amount.toFixed(2)}</span>
                  <span style={{ color: "#44445a", marginLeft: "6px" }}>({currentRisk.pct ? `${currentRisk.pct}%` : "fisso"})</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  {!allChecked && <span style={{ fontSize: "10px", color: "#f87171" }}>{checkedCount}/{CHECKLIST_ITEMS.length} regole</span>}
                  <button className="btn-primary" onClick={addTrade} disabled={!allChecked} style={{ opacity: allChecked ? 1 : 0.35, cursor: allChecked ? "pointer" : "not-allowed" }}>
                    + AGGIUNGI TRADE
                  </button>
                </div>
              </div>
            </div>

            <LotCalculator capital={stats.capital} />

            <div className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                <div className="section-label" style={{ margin: 0 }}>Storico Trade</div>
                <select value={filterMonth} onChange={e => setFilterMonth(e.target.value)} style={{ width: "auto!important", fontSize: "11px!important", padding: "4px 8px!important" }}>
                  <option value="all">Tutti i mesi</option>
                  {availableMonths.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              {filteredTrades.length === 0 ? (
                <div style={{ textAlign: "center", color: "#44445a", fontSize: "11px", padding: "30px 0" }}>Nessun trade</div>
              ) : (
                <div>
                  <div style={{ display: "grid", gridTemplateColumns: "88px 58px 48px 60px 72px 1fr 28px", gap: "5px", padding: "0 8px 8px", fontSize: "10px", color: "#44445a", letterSpacing: "1px" }}>
                    <span>DATA</span><span>ESITO</span><span>R</span><span>ORA</span><span>SWEEP</span><span>MERCATO</span><span></span>
                  </div>
                  {[...filteredTrades].sort((a, b) => new Date(b.date) - new Date(a.date)).map(t => (
                    <div key={t.id} className="trade-row">
                      <span style={{ color: "#44445a" }}>{t.date}</span>
                      <Badge result={t.result} />
                      <span style={{ color: t.result === "win" ? "#4ade80" : t.result === "loss" ? "#f87171" : "#8888aa" }}>
                        {t.result === "win" ? `+${t.rMultiple}R` : t.result === "loss" ? `-${t.rMultiple}R` : "—"}
                      </span>
                      <span style={{ color: "#44445a" }}>{t.hour ? `${String(t.hour).padStart(2,"0")}:00` : "—"}</span>
                      <span style={{ color: "#8888aa", fontSize: "10px" }}>{t.setup || "—"}</span>
                      <span style={{ color: "#8888aa", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.market || "—"}</span>
                      <button onClick={() => updateTrades(p => p.filter(x => x.id !== t.id))} style={{ background: "none", border: "none", color: "#44445a", cursor: "pointer", fontSize: "11px" }}>✕</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ══ STATISTICHE ══ */}
        {activeTab === "statistiche" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <SweepStats trades={trades} />
            <Heatmap trades={trades} />
            <div className="card">
              <div className="section-label">Analisi Emotiva</div>
              {trades.filter(t => t.result !== "neutral").length === 0 ? (
                <div style={{ textAlign: "center", color: "#44445a", fontSize: "11px", padding: "20px" }}>Nessun dato</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {EMOTIONS.map(em => {
                    const t = trades.filter(x => x.emotion_before === em && x.result !== "neutral");
                    const w = t.filter(x => x.result === "win").length;
                    const wr = t.length ? ((w / t.length) * 100).toFixed(0) : null;
                    if (!t.length) return null;
                    const color = parseFloat(wr) >= 70 ? "#4ade80" : "#f87171";
                    return (
                      <div key={em} style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <span style={{ width: "130px", fontSize: "11px" }}>{em}</span>
                        <div style={{ flex: 1 }}><div style={{ background: "#1a1a2e", borderRadius: "999px", height: "5px", overflow: "hidden" }}><div style={{ width: `${wr}%`, height: "100%", borderRadius: "999px", background: color }} /></div></div>
                        <span style={{ fontSize: "11px", color, width: "50px", textAlign: "right" }}>{wr}% WR</span>
                        <span style={{ fontSize: "10px", color: "#44445a", width: "28px" }}>{t.length}T</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ══ PROIEZIONE ══ */}
        {activeTab === "proiezione" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "14px" }}>
                <div className="section-label" style={{ margin: 0 }}>Proiezione EV atteso → €50.000</div>
                {(() => { const w = projectionData.find(d => d.proj >= TARGET); return w ? <div style={{ fontSize: "11px", color: "#4ade80" }}>~settimana {w.week}</div> : null; })()}
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={projectionData}>
                  <defs>
                    <linearGradient id="projGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="week" tick={{ fill: "#44445a", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#44445a", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={fmt} />
                  <Tooltip contentStyle={{ background: "#0f0f1a", border: "1px solid #1a1a2e", borderRadius: "8px", fontSize: "11px" }}
                    formatter={v => [`€${v.toLocaleString("it-IT")}`, "Capitale atteso"]} labelFormatter={l => `Settimana ${l}`} />
                  {/* Linee verticali sui payout — settimana stimata per soglia */}
                  {[5000, 10000, 20000, 30000, 40000, 50000].map((threshold, i) => {
                    const pw = projectionData.find(d => d.proj >= threshold);
                    if (!pw) return null;
                    const labels = ["€5k→-500", "€10k→-1k", "€20k→-2k", "€30k→-3k", "€40k→-4k", "€50k→-5k"];
                    return (
                      <ReferenceLine key={threshold} x={pw.week}
                        stroke="#f59e0b" strokeDasharray="3 4" strokeWidth={1.5}
                        label={{ value: labels[i], fill: "#f59e0b", fontSize: 8, position: i % 2 === 0 ? "insideTopLeft" : "insideBottomLeft", angle: -90 }}
                      />
                    );
                  })}
                  <ReferenceLine y={TARGET} stroke="#4ade80" strokeDasharray="4 4" label={{ value: "€50k", fill: "#4ade80", fontSize: 9, position: "insideTopRight" }} />
                  <ReferenceLine y={stats.capital} stroke="#f87171" strokeDasharray="3 3" label={{ value: "Oggi", fill: "#f87171", fontSize: 9, position: "insideTopLeft" }} />
                  <Area type="monotone" dataKey="proj" stroke="#22d3ee" strokeWidth={2} fill="url(#projGrad)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
              <div style={{ display: "flex", gap: "14px", marginTop: "8px", fontSize: "10px", color: "#44445a", flexWrap: "wrap" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "5px" }}><span style={{ width: 14, height: 2, background: "#22d3ee", display: "inline-block" }} />Proiezione</span>
                <span style={{ display: "flex", alignItems: "center", gap: "5px" }}><span style={{ width: 14, height: 2, background: "#f87171", display: "inline-block" }} />Oggi</span>
                <span style={{ display: "flex", alignItems: "center", gap: "5px" }}><span style={{ width: 14, height: 2, background: "#f59e0b", display: "inline-block" }} />Payout (settimana)</span>
                <span style={{ display: "flex", alignItems: "center", gap: "5px" }}><span style={{ width: 14, height: 2, background: "#4ade80", display: "inline-block" }} />Target</span>
              </div>
            </div>

            {/* Payout timeline */}
            <div className="card">
              <div className="section-label">Quando arrivano i Payout</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {[
                  { threshold: 5000,  payout: 500,  label: "1° Payout",   postConto: 4500  },
                  { threshold: 10000, payout: 1000, label: "2° Payout",   postConto: 9000  },
                  { threshold: 20000, payout: 2000, label: "3° Payout",   postConto: 18000 },
                  { threshold: 30000, payout: 3000, label: "4° Payout",   postConto: 27000 },
                  { threshold: 40000, payout: 4000, label: "5° Payout",   postConto: 36000 },
                  { threshold: 50000, payout: 5000, label: "6° Payout",   postConto: 45000 },
                ].map((p, i) => {
                  const reached = stats.capital >= p.threshold;
                  const pw = projectionData.find(d => d.proj >= p.threshold);
                  const totalAtLevel = payouts.filter(x => x.level === i).reduce((s, x) => s + x.amount, 0);
                  return (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 14px", borderRadius: "8px", background: reached ? "rgba(74,222,128,0.06)" : "#0a0a0f", border: `1px solid ${reached ? "#4ade8033" : "#1a1a2e"}` }}>
                      <span>{reached ? "✅" : "⬜"}</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                          <span style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "14px", color: reached ? "#4ade80" : "#e8e8f0" }}>
                            {p.label} — €{p.threshold.toLocaleString("it-IT")}
                          </span>
                          <span style={{ fontSize: "10px", color: "#f59e0b" }}>
                            {reached ? "✓ raggiunto" : pw ? `sett. ${pw.week}` : "—"}
                          </span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "2px" }}>
                          <span style={{ fontSize: "10px", color: "#44445a" }}>
                            preleva <span style={{ color: "#f59e0b" }}>€{p.payout.toLocaleString("it-IT")}</span> → conto: <span style={{ color: "#8888aa" }}>€{p.postConto.toLocaleString("it-IT")}</span>
                          </span>
                          {totalAtLevel > 0 && <span style={{ fontSize: "10px", color: "#4ade80" }}>✓ €{totalAtLevel.toLocaleString("it-IT")}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Fase finale */}
                <div style={{ padding: "14px 16px", borderRadius: "10px", background: "rgba(167,139,250,0.06)", border: "1px solid #a78bfa33", marginTop: "4px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
                    <span style={{ fontSize: "16px" }}>🏁</span>
                    <span style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "16px", color: "#a78bfa", letterSpacing: "1px" }}>Fase Finale — Mantenimento & Compound</span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                    {[
                      ["Conto base", "~€45.000+"],
                      ["Obiettivo mensile", "5% (~€2.500)"],
                      ["Rischio per trade", "0.5% – 1%"],
                      ["Prelievo mensile", "€2.000"],
                      ["Compound mensile", "€500+"],
                      ["Se mese negativo", "Nessun prelievo"],
                    ].map(([l, v]) => (
                      <div key={l} style={{ background: "#0a0a0f", borderRadius: "6px", padding: "8px 10px" }}>
                        <div style={{ fontSize: "9px", color: "#44445a", marginBottom: "2px" }}>{l}</div>
                        <div style={{ fontSize: "11px", color: "#a78bfa" }}>{v}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Totale cumulativo */}
              <div style={{ marginTop: "14px", padding: "12px 14px", borderRadius: "8px", background: "#0a0a0f", border: "1px solid #1a1a2e", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: "10px", color: "#44445a" }}>Totale payout cumulativo (6 prelievi)</div>
                  <div style={{ fontSize: "10px", color: "#44445a", marginTop: "2px" }}>Prima di entrare in fase finale</div>
                </div>
                <span style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "26px", color: "#f59e0b" }}>
                  €{[500,1000,2000,3000,4000,5000].reduce((a,b)=>a+b,0).toLocaleString("it-IT")}
                </span>
              </div>
            </div>

            <MilestonesAccordion projectionData={projectionData} currentCapital={stats.capital} />
          </div>
        )}

        {/* ══ PAYOUT ══ */}
        {activeTab === "payout" && (
          <PayoutTab stats={stats} payouts={payouts} setPayouts={updatePayouts} PAYOUT_PLAN={PAYOUT_PLAN} initialCapital={initialCapital} />
        )}

        {/* ══ JOURNALING ══ */}
        {activeTab === "journaling" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <WeeklyReview trades={trades} reviews={reviews} onSave={(wk, rv) => updateReviews(r => ({ ...r, [wk]: rv }))} />
            <div className="card">
              <div className="section-label">Note & Riflessioni</div>
              {trades.filter(t => t.notes).length === 0 ? (
                <div style={{ textAlign: "center", color: "#44445a", fontSize: "11px", padding: "20px" }}>Nessuna nota ancora</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {[...trades].filter(t => t.notes).sort((a,b) => new Date(b.date)-new Date(a.date)).map(t => (
                    <div key={t.id} style={{ padding: "12px", borderRadius: "8px", background: "#0a0a0f", border: "1px solid #1a1a2e" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                        <span style={{ fontSize: "10px", color: "#44445a" }}>{t.date} · {t.market || "—"}</span>
                        <Badge result={t.result} />
                      </div>
                      <div style={{ fontSize: "11px", color: "#a0a0c0", lineHeight: 1.5 }}>{t.notes}</div>
                      <div style={{ marginTop: "6px", fontSize: "10px", color: "#44445a" }}>{t.emotion_before} → {t.emotion_after}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="card">
              <div className="section-label">Regole Operative</div>
              {[["📏","Rischio fisso 10% per trade"],["🛑","2 loss consecutive → stop per oggi"],["⚠️","-20% nella settimana → stop fino a lunedì"],["🧘","Non tradare ansioso o frustrato"],["📓","Logga ogni trade, anche quelli mancati"],["📊","Ogni domenica: weekly review"]].map(([icon,rule],i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 0", borderBottom: "1px solid #12121f" }}>
                  <span style={{ fontSize: "16px" }}>{icon}</span>
                  <span style={{ fontSize: "11px", color: "#a0a0c0" }}>{rule}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
