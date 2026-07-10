'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Kpi, ChartTooltip, Legend, RecentTable, fmtNum } from './components/ui';
import { Icon } from './components/icons';
import Sidebar from './components/Sidebar';
import DateRangePicker, { labelFor } from './components/DateRangePicker';

// Theme-aware chart palettes.
const PALETTE = {
  light: {
    blue: '#2563eb', aqua: '#0d9488', amber: '#d97706', violet: '#7c3aed',
    good: '#16a34a', critical: '#dc2626', grid: '#ececef', axis: '#a1a1aa',
    pieStroke: '#ffffff',
  },
  dark: {
    blue: '#3b82f6', aqua: '#22c39a', amber: '#eab308', violet: '#8b7cf6',
    good: '#22c55e', critical: '#ef4444', grid: '#26262b', axis: '#52525b',
    pieStroke: '#131316',
  },
};

const DECISION_LABEL = { matched: 'Matched', accept: 'Accepted', reject: 'Rejected' };

function useTheme() {
  const [theme, setTheme] = useState('light');
  useEffect(() => {
    const t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    setTheme(t);
  }, []);
  const toggle = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      const root = document.documentElement;
      if (next === 'dark') root.setAttribute('data-theme', 'dark');
      else root.removeAttribute('data-theme');
      try { localStorage.setItem('theme', next); } catch (e) {}
      return next;
    });
  }, []);
  return { theme, toggle };
}

function CardHead({ icon, title, sub }) {
  return (
    <>
      <div className="card-head">
        <span className="ci"><Icon name={icon} size={16} /></span>
        <h3>{title}</h3>
      </div>
      <p className="card-sub">{sub}</p>
    </>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [range, setRange] = useState({ preset: 'all', from: null, to: null });
  const { theme, toggle } = useTheme();

  const C = PALETTE[theme];
  const DECISION_COLORS = { matched: C.good, accept: C.blue, reject: C.critical };
  const axisProps = {
    stroke: C.axis,
    tick: { fill: C.axis, fontSize: 11.5 },
    tickLine: false,
    axisLine: { stroke: C.grid },
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs =
        range.from && range.to ? `?from=${range.from}&to=${range.to}` : '';
      const res = await fetch('/api/metrics' + qs, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Request failed');
      setData(json);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => { load(); }, [load]);

  if (loading && !data) {
    return (
      <div className="state">
        <div className="spinner" />
        <div>Loading analytics from Neon…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="state">
        <div className="error-box">
          <strong>Couldn’t load data.</strong>
          <div style={{ marginTop: 8 }}>{error}</div>
        </div>
        <button className="btn" onClick={load}>Retry</button>
      </div>
    );
  }

  const { totals, timing, accuracy, perDay, decisions, sections, recent } = data;
  const totalTokens = totals.totalInputTokens + totals.totalOutputTokens;
  const reviewPct = totals.totalRuns > 0 ? Math.round((totals.reviewedRuns / totals.totalRuns) * 100) : 0;
  const isEmpty = totals.totalRuns === 0;

  const decisionData = decisions.map((d) => ({
    name: DECISION_LABEL[d.decision] || d.decision,
    key: d.decision,
    value: d.count,
    color: DECISION_COLORS[d.decision] || C.violet,
  }));

  const sectionData = [...sections]
    .sort((a, b) => b.count - a.count)
    .map((s) => ({ section: s.section || 'Unknown', count: s.count }));

  return (
    <div className="app">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="btn icon-only menu-btn"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
            >
              <Icon name="menu" size={18} />
            </button>
            <div>
              <h1>Survey Processing Analytics</h1>
              <div className="crumb">
                {fmtNum(totals.totalRuns)} runs · {labelFor(range)}
              </div>
            </div>
          </div>
          <div className="topbar-right">
            <DateRangePicker
              value={range}
              onChange={setRange}
              bounds={data.dateBounds}
            />
            <button
              className="btn icon-only"
              onClick={toggle}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
            </button>
            <button className="btn primary" onClick={load} disabled={loading}>
              <Icon name="refresh" size={15} />
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </header>

        <div className="content">
          {/* OVERVIEW */}
          <section id="overview" className="section">
            <div className="section-head">
              <h2>Overview</h2>
              <p>Headline metrics across all processing runs</p>
            </div>
            <div className="kpi-grid">
              <Kpi
                icon="layers" iconColor={C.blue}
                label="Total Runs" value={fmtNum(totals.totalRuns)}
                chip={`${fmtNum(totals.uniqueJobs)} jobs`} chipTone="neutral"
                sub="unique inspection jobs"
              />
              <Kpi
                icon="clock" iconColor={C.aqua}
                label="Avg Processing Time" value={timing.avg} unit="s"
                sub={`median ${timing.median}s · max ${timing.max}s`}
              />
              <Kpi
                icon="check" iconColor={C.good}
                label="AI Accuracy"
                value={accuracy.aiAccuracy !== null ? accuracy.aiAccuracy.toFixed(1) : '—'} unit="%"
                chip={`${fmtNum(accuracy.matched + accuracy.accepted)}/${fmtNum(accuracy.totalQuestions)}`}
                chipTone="good"
                sub="answers kept"
              />
              <Kpi
                icon="chip" iconColor={C.amber}
                label="Total Tokens" value={fmtNum(totalTokens)}
                sub={`${fmtNum(totals.totalInputTokens)} in · ${fmtNum(totals.totalOutputTokens)} out`}
              />
              <Kpi
                icon="clipboard" iconColor={C.violet}
                label="Runs Reviewed" value={fmtNum(totals.reviewedRuns)}
                chip={`${reviewPct}%`} chipTone="neutral"
                sub="have human feedback"
              />
              <Kpi
                icon="x-circle" iconColor={C.critical}
                label="Rejected Answers" value={fmtNum(accuracy.rejected)}
                chip={`${fmtNum(accuracy.totalQuestions)} reviewed`} chipTone="warn"
                sub="AI answers overturned"
              />
            </div>
          </section>

          {isEmpty && (
            <div className="card empty-card">
              <Icon name="clock" size={26} />
              <h3>No runs in this range</h3>
              <p>There’s no processing data for <b>{labelFor(range)}</b>. Try a wider range or “All time”.</p>
            </div>
          )}

          {!isEmpty && <>

          {/* PERFORMANCE */}
          <section id="performance" className="section">
            <div className="section-head">
              <h2>Performance</h2>
              <p>Processing volume and latency over time</p>
            </div>
            <div className="grid-2">
              <div className="card">
                <CardHead icon="bars" title="Runs per day" sub="Processing volume (IST)" />
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={perDay} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke={C.grid} vertical={false} />
                    <XAxis dataKey="day" {...axisProps} />
                    <YAxis {...axisProps} allowDecimals={false} />
                    <Tooltip cursor={{ fill: 'rgba(255,255,255,0.03)' }} content={<ChartTooltip suffix=" runs" />} />
                    <Bar dataKey="runs" name="Runs" fill={C.blue} radius={[5, 5, 0, 0]} maxBarSize={46} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="card">
                <CardHead icon="activity" title="Avg processing time" sub="AI latency trend (seconds)" />
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={perDay} margin={{ top: 6, right: 10, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke={C.grid} vertical={false} />
                    <XAxis dataKey="day" {...axisProps} />
                    <YAxis {...axisProps} />
                    <Tooltip content={<ChartTooltip suffix=" s" />} />
                    <Line type="monotone" dataKey="avg_time" name="Avg time" stroke={C.aqua}
                      strokeWidth={2.5} dot={{ r: 3, fill: C.aqua, strokeWidth: 0 }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* QUALITY */}
          <section id="quality" className="section">
            <div className="section-head">
              <h2>Review Quality</h2>
              <p>How human reviewers rated the AI’s answers</p>
            </div>
            <div className="grid-2">
              <div className="card">
                <CardHead icon="pie" title="Review decisions" sub={`${fmtNum(accuracy.totalQuestions)} reviewed answers`} />
                <ResponsiveContainer width="100%" height={230}>
                  <PieChart>
                    <Pie data={decisionData} dataKey="value" nameKey="name"
                      innerRadius={60} outerRadius={90} paddingAngle={2}
                      stroke={C.pieStroke} strokeWidth={3}>
                      {decisionData.map((d) => <Cell key={d.key} fill={d.color} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <Legend items={decisionData.map((d) => ({ label: `${d.name} (${d.value})`, color: d.color }))} />
              </div>

              <div className="card">
                <CardHead icon="bars" title="Activity by section" sub="Form sections with the most feedback" />
                <ResponsiveContainer width="100%" height={Math.max(230, sectionData.length * 24)}>
                  <BarChart data={sectionData} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                    <CartesianGrid stroke={C.grid} horizontal={false} />
                    <XAxis type="number" {...axisProps} allowDecimals={false} />
                    <YAxis type="category" dataKey="section" {...axisProps} width={128}
                      tick={{ fill: C.axis, fontSize: 11 }} />
                    <Tooltip cursor={{ fill: 'rgba(255,255,255,0.03)' }} content={<ChartTooltip />} />
                    <Bar dataKey="count" name="Feedback items" fill={C.blue} radius={[0, 4, 4, 0]} maxBarSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* USAGE */}
          <section id="usage" className="section">
            <div className="section-head">
              <h2>Token Usage</h2>
              <p>LLM token consumption over time</p>
            </div>
            <div className="card">
              <CardHead icon="chip" title="Tokens per day" sub="Input vs output tokens consumed" />
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={perDay} margin={{ top: 6, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={C.grid} vertical={false} />
                  <XAxis dataKey="day" {...axisProps} />
                  <YAxis {...axisProps} />
                  <Tooltip cursor={{ fill: 'rgba(255,255,255,0.03)' }} content={<ChartTooltip suffix=" tok." />} />
                  <Bar dataKey="input_tokens" name="Input" stackId="tok" fill={C.blue} maxBarSize={54} />
                  <Bar dataKey="output_tokens" name="Output" stackId="tok" fill={C.aqua} radius={[5, 5, 0, 0]} maxBarSize={54} />
                </BarChart>
              </ResponsiveContainer>
              <Legend items={[{ label: 'Input tokens', color: C.blue }, { label: 'Output tokens', color: C.aqua }]} />
            </div>
          </section>

          {/* RUNS */}
          <section id="runs" className="section">
            <div className="section-head">
              <h2>Recent Runs</h2>
              <p>Latest {recent.length} processing runs</p>
            </div>
            <div className="card">
              <RecentTable rows={recent} />
            </div>
          </section>

          </>}
        </div>
      </div>
    </div>
  );
}
