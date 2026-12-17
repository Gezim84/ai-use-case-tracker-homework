import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from './metrics.js';

const departments = [{id:1,name:'Finance'}, {id:2,name:'Sales'}, {id:3,name:'HR'}];
test('empty data retains all statuses and departments', () => {
  const result = summarize([], departments);
  assert.equal(result.total, 0);
  assert.deepEqual(result.tools, []);
  assert.deepEqual(result.statuses.map(pair => pair[1]), [0,0,0,0]);
  assert.deepEqual(result.departments.map(pair => pair[1]), [0,0,0]);
});
test('count every status but only active hours and tools', () => {
  const rows = [
    ['Idea',1,'Claude',10], ['Testing',1,'Claude',10], ['Rejected',2,'Other',10],
    ['In use',1,'Gemini','1.5'], ['In use',2,'ChatGPT',2],
    ['In use',1,'ChatGPT',1], ['In use',1,'Claude',0],
  ].map(([status,department_id,ai_tool,hours_saved_per_week]) =>
    ({ status, department_id, ai_tool, hours_saved_per_week }));
  const result = summarize(rows, departments);
  assert.equal(result.total, 4.5);
  assert.deepEqual(result.statuses, [['Idea',1],['Testing',1],['In use',4],['Rejected',1]]);
  assert.deepEqual(result.departments, [['Finance',2.5],['Sales',2],['HR',0]]);
  assert.deepEqual(result.tools, [['ChatGPT',2],['Claude',1],['Gemini',1]]);
});
