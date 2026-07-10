'use client';

import { useMemo, useState } from 'react';
import { Icon } from './icons';

export function Kpi({ label, value, unit, sub, chip, chipTone = 'good', icon, iconColor }) {
  return (
    <div className="kpi">
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        <span className="kpi-ico" style={iconColor ? { color: iconColor } : undefined}>
          <Icon name={icon} size={17} />
        </span>
      </div>
      <div className="kpi-value">
        {value}
        {unit && <span className="unit">{unit}</span>}
      </div>
      <div className="kpi-sub">
        {chip && <span className={`chip ${chipTone}`}>{chip}</span>}
        {chip && sub && ' '}
        {sub}
      </div>
    </div>
  );
}

export function ChartTooltip({ active, payload, label, suffix }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="tt">
      {label !== undefined && <div className="tt-label">{label}</div>}
      {payload.map((p, i) => (
        <div className="tt-row" key={i}>
          <span
            className="swatch"
            style={{ width: 10, height: 10, borderRadius: 3, background: p.color || p.fill }}
          />
          <span>
            {p.name}: <strong>{fmtNum(p.value)}</strong>
            {suffix || ''}
          </span>
        </div>
      ))}
    </div>
  );
}

export function Legend({ items }) {
  return (
    <div className="legend">
      {items.map((it) => (
        <div className="item" key={it.label}>
          <span className="swatch" style={{ background: it.color }} />
          {it.label}
        </div>
      ))}
    </div>
  );
}

export function fmtNum(n) {
  if (n === null || n === undefined) return '—';
  const num = Number(n);
  if (Number.isNaN(num)) return String(n);
  return num.toLocaleString('en-US');
}

export function RecentTable({ rows }) {
  const [q, setQ] = useState('');
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((r) => String(r.job_id || '').toLowerCase().includes(term));
  }, [rows, q]);

  return (
    <div>
      <div className="table-tools">
        <div className="input-wrap">
          <Icon name="search" size={15} />
          <input
            className="search"
            placeholder="Search by job ID…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <span className="row-count">
          {filtered.length} of {rows.length} runs
        </span>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Job ID</th>
              <th>Created (IST)</th>
              <th className="num">Time (s)</th>
              <th className="num">Input tok.</th>
              <th className="num">Output tok.</th>
              <th>Reviewed</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.result_id}>
                <td className="mono">{r.job_id || '—'}</td>
                <td>{r.created_at}</td>
                <td className="num">{r.processing_time ?? '—'}</td>
                <td className="num">{fmtNum(r.total_input_tokens)}</td>
                <td className="num">{fmtNum(r.total_output_tokens)}</td>
                <td>
                  {r.has_feedback ? (
                    <span className="badge yes">
                      {r.feedback_items} item{r.feedback_items === 1 ? '' : 's'}
                    </span>
                  ) : (
                    <span className="badge no">—</span>
                  )}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: 26, color: 'var(--text-3)' }}>
                  No runs match “{q}”.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
