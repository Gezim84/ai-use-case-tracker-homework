import React, { useEffect, useState } from 'react';
import { summarize } from './metrics.js';

const number = new Intl.NumberFormat('en', { maximumFractionDigits: 4 });

function Breakdown({ title, entries }) {
  const maximum = Math.max(1, ...entries.map(([, value]) => value));
  return (
    <section className="panel">
      <h3>{title}</h3>
      {!entries.length && <p>No tools in use yet.</p>}
      {entries.map(([label, value]) => (
        <div key={label} style={{ marginTop: '1rem' }}>
          <div className="bar"><span>{label}</span><strong>{number.format(value)}</strong></div>
          <div aria-hidden="true" style={{ background: '#edf3ef', borderRadius: 6, marginTop: 5 }}>
            <div style={{ background: '#22795a', borderRadius: 6, height: 6, width: (100 * value / maximum) + '%' }} />
          </div>
        </div>
      ))}
    </section>
  );
}

export default function Dashboard({ client }) {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    async function load() {
      setError(false);
      setSummary(null);
      const [cases, departments] = await Promise.all([
        client.from('use_cases').select('status,department_id,ai_tool,hours_saved_per_week', { count: 'exact' })
          .abortSignal(request.signal),
        client.from('departments').select('id,name').order('name').abortSignal(request.signal),
      ]);
      if (request.signal.aborted) return;
      if (cases.error || departments.error || (cases.count != null && cases.count !== cases.data.length)) {
        setError(true);
        return;
      }
      setSummary(summarize(cases.data, departments.data));
    }
    load();
    return () => request.abort();
  }, [client, refresh]);

  return (
    <section className="cases">
      <div className="bar">
        <h2>Dashboard</h2>
        <button className="plain" onClick={() => setRefresh(n => n + 1)}>Refresh</button>
      </div>
      {error && <p role="alert">Could not load all cases. Refresh to try again.</p>}
      {!summary && !error && <p role="status">Loading totals…</p>}
      {summary && <>
        <section className="panel" style={{ background: '#144b39', color: 'white' }}>
          <h3>Hours saved per week</h3>
          <strong style={{ fontSize: '2.5rem' }}>{number.format(summary.total)}</strong>
          <div>Based on {summary.statuses.find(([s]) => s === 'In use')[1]} cases marked “In use”</div>
        </section>
        <Breakdown title="Cases by status" entries={summary.statuses} />
        <Breakdown title="Weekly hours saved by department" entries={summary.departments} />
        <Breakdown title="AI tools by cases in use" entries={summary.tools} />
      </>}
    </section>
  );
}
