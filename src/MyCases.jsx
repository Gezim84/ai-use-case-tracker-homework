import React, { useEffect, useState } from 'react';

const tools = ['ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other'];
const columns = 'id,title,problem,ai_tool,department_id,hours_saved_per_week,status,manager_comment,created_at';

export default function MyCases({ client, userId }) {
  const [rows, setRows] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    async function load() {
      setError('');
      setRows(null);
      const [cases, options] = await Promise.all([
        client.from('use_cases').select(columns).eq('user_id', userId)
          .order('created_at', { ascending: false }).abortSignal(request.signal),
        client.from('departments').select('id,name').order('name').abortSignal(request.signal),
      ]);
      if (request.signal.aborted) return;
      if (cases.error || options.error) {
        setError('Could not load your cases or departments. Try again.');
        return;
      }
      setRows(cases.data);
      setDepartments(options.data);
    }
    load();
    return () => request.abort();
  }, [client, userId, refresh]);

  async function change(query, remove = false) {
    setBusy(true);
    setError('');
    try {
      const { data, error: failure } = await query.select(columns).single();
      if (failure) throw failure;
      setRows(current => {
        if (remove) return current.filter(item => item.id !== data.id);
        if (!draft.id) return [data, ...current];
        return current.map(item => item.id === data.id ? data : item);
      });
      setDraft(null);
    } catch {
      setError('Change could not be confirmed. Refresh to check before retrying.');
    } finally {
      setBusy(false);
    }
  }

  function save(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const values = {
      title: fields.get('title').trim(),
      problem: fields.get('problem').trim(),
      ai_tool: fields.get('ai_tool'),
      department_id: fields.get('department_id'),
      hours_saved_per_week: Number(fields.get('hours')),
    };
    if (!values.title || !values.problem) {
      setError('Enter a title and a description of the problem.');
      return;
    }
    const cases = client.from('use_cases');
    change(draft.id
      ? cases.update(values).eq('id', draft.id).eq('user_id', userId)
      : cases.insert({ ...values, user_id: userId }));
  }

  function remove(row) {
    if (window.confirm('Delete “' + row.title + '”? This cannot be undone.')) {
      change(client.from('use_cases').delete().eq('id', row.id).eq('user_id', userId), true);
    }
  }

  return (
    <section className="cases">
      <div className="bar">
        <h2>My use cases</h2>
        {!draft && <button className="plain" onClick={() => setRefresh(refresh + 1)}
          disabled={busy || (!rows && !error)}>Refresh</button>}
      </div>
      {error && <p role="alert">{error}</p>}
      {!rows && !error && <p role="status">Loading use cases…</p>}
      {rows && !departments.length && <p role="alert">Ask a manager to set up departments first.</p>}
      {draft ? (
        <form className="panel" onSubmit={save}>
          <h3>{draft.id ? 'Edit use case' : 'New use case'}</h3>
          <label htmlFor="title">Title</label>
          <input id="title" name="title" defaultValue={draft.title} required autoFocus />
          <label htmlFor="problem">Problem it solves</label>
          <textarea id="problem" name="problem" rows="3" defaultValue={draft.problem} required />
          <label htmlFor="tool">AI tool</label>
          <select id="tool" name="ai_tool" defaultValue={draft.ai_tool || ''} required>
            <option value="" disabled>Choose a tool</option>
            {tools.map(tool => <option key={tool}>{tool}</option>)}
          </select>
          <label htmlFor="dept">Department</label>
          <select id="dept" name="department_id" defaultValue={draft.department_id || ''} required>
            <option value="" disabled>Choose a department</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <label htmlFor="hours">Hours saved per week</label>
          <input id="hours" name="hours" type="number" min="0" step="any"
            defaultValue={draft.hours_saved_per_week} required />
          <div className="bar">
            <button disabled={busy}>{busy ? 'Saving…' : 'Save use case'}</button>
            <button className="plain" type="button" disabled={busy}
              onClick={() => { setDraft(null); setError(''); }}>Cancel</button>
          </div>
        </form>
      ) : rows && (
        <>
          <button onClick={() => setDraft({})} disabled={busy || !departments.length}>+ New use case</button>
          {!rows.length && <p>No use cases yet. Add your first example of using AI at work.</p>}
          {rows.map(row => (
            <article className="panel" key={row.id}>
              <div className="bar"><h3>{row.title}</h3><span className="badge">{row.status}</span></div>
              <p>{row.ai_tool} · {departments.find(d => d.id === row.department_id)?.name} · <strong>{row.hours_saved_per_week} h/week</strong></p>
              <p className="detail">{row.problem}</p>
              {row.manager_comment && <p className="detail"><strong>Manager feedback </strong>{row.manager_comment}</p>}
              <div className="bar">
                <button className="plain" disabled={busy} onClick={() => setDraft(row)}>Edit</button>
                <button className="plain danger" disabled={busy} onClick={() => remove(row)}>Delete</button>
              </div>
            </article>
          ))}
        </>
      )}
    </section>
  );
}
