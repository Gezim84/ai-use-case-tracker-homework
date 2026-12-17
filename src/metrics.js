export function summarize(rows, departments) {
  const statuses = { Idea: 0, Testing: 0, 'In use': 0, Rejected: 0 };
  const hours = new Map(departments.map(d => [d.id, 0]));
  const names = new Map(departments.map(d => [d.id, d.name]));
  const tools = new Map();
  let total = 0;
  for (const row of rows) {
    statuses[row.status]++;
    if (row.status !== 'In use') continue;
    const value = Number(row.hours_saved_per_week);
    total += value;
    hours.set(row.department_id, (hours.get(row.department_id) || 0) + value);
    tools.set(row.ai_tool, (tools.get(row.ai_tool) || 0) + 1);
  }
  return {
    total,
    statuses: Object.entries(statuses),
    departments: Array.from(hours, ([id, value]) => [names.get(id) || 'Unassigned', value]),
    tools: Array.from(tools).sort(([a, x], [b, y]) => y - x || a.localeCompare(b)),
  };
}
