import React, { useEffect, useState } from 'react';

const statuses = ['Idea', 'Testing', 'In use', 'Rejected'];

function ReviewCard({ client, row, department, onReviewed }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const status = fields.get('status');
    const comment = fields.get('comment').trim() || null;
    setBusy(true);
    setError('');
    try {
      const { error: failure } = await client.rpc('review_use_case', {
        p_id: row.id, p_status: status, p_comment: comment,
      });
      if (failure) throw failure;
      onReviewed({ ...row, status, manager_comment: comment });
    } catch {
      setError('Review could not be confirmed. Refresh and check your manager access.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="panel">
      <div className="bar"><h3>{row.title}</h3><span className="badge">{row.status}</span></div>
      <p>{row.profiles?.full_name || 'Unknown author'} · {department}</p>
      <p>{row.ai_tool} · <strong>{row.hours_saved_per_week} h/week</strong></p>
      <p className="detail">{row.problem}</p>
      <form onSubmit={submit}>
        <label htmlFor={'status-' + row.id}>Status</label>
        <select id={'status-' + row.id} name="status" defaultValue={row.status} disabled={busy}>
          {statuses.map(value => <option key={value}>{value}</option>)}
        </select>
        <label htmlFor={'comment-' + row.id}>Manager comment</label>
        <textarea id={'comment-' + row.id} name="comment" rows="2"
          defaultValue={row.manager_comment || ''} disabled={busy} />
        {error && <p role="alert">{error}</p>}
        <button disabled={busy}>{busy ? 'Saving…' : 'Save review'}</button>
      </form>
    </article>
  );
}

export default function ManagerReview({ client }) {
  const [rows, setRows] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [status, setStatus] = useState('');
  const [department, setDepartment] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    async function load() {
      setRows(null);
      setError('');
      setMessage('');
      const [cases, options] = await Promise.all([
        client.from('use_cases')
          .select('id,title,problem,ai_tool,hours_saved_per_week,department_id,status,manager_comment,profiles(full_name)')
          .order('created_at', { ascending: false }).abortSignal(request.signal),
        client.from('departments').select('id,name').order('name').abortSignal(request.signal),
      ]);
      if (request.signal.aborted) return;
      if (cases.error || options.error) {
        setError('Could not load reviews. Check access and try again.');
        return;
      }
      setRows(cases.data);
      setDepartments(options.data);
    }
    load();
    return () => request.abort();
  }, [client, refresh]);

  function reviewed(item) {
    setRows(current => current.map(row => row.id === item.id ? item : row));
    setMessage('Saved review for “' + item.title + '” · ' + item.status);
  }

  const visible = rows?.filter(row => (!status || row.status === status)
    && (!department || row.department_id === department));
  return (
    <section className="cases">
      <div className="bar">
        <h2>Review use cases</h2>
        <button className="plain" onClick={() => setRefresh(n => n + 1)}>Refresh</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!rows && !error && <p role="status">Loading reviews…</p>}
      {rows && <>
        <div className="panel">
          <label htmlFor="filter-status">Filter by status</label>
          <select id="filter-status" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {statuses.map(value => <option key={value}>{value}</option>)}
          </select>
          <label htmlFor="filter-dept">Filter by department</label>
          <select id="filter-dept" value={department} onChange={e => setDepartment(e.target.value)}>
            <option value="">All departments</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <p role="status">{message}</p>
        {!visible.length && <p>No matching use cases.</p>}
        {visible.map(row => <ReviewCard key={row.id} row={row} client={client}
          department={departments.find(d => d.id === row.department_id)?.name}
          onReviewed={reviewed} />)}
      </>}
    </section>
  );
}
