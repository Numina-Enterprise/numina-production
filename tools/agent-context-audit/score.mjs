import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const conditions = ['A', 'B', 'C'];
const tasks = ['mesh-router', 'manifest-verifier'];
const median = values => {
  const a = [...values].sort((x, y) => x - y);
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
};
export function score(rows) {
  if (!Array.isArray(rows) || rows.length !== 18) throw Error('Exactly 18 valid runs required');
  const cells = new Map();
  for (const r of rows) {
    if (!conditions.includes(r.condition) || !tasks.includes(r.task) || ![1,2,3].includes(r.replicate)) throw Error('Invalid cell');
    if (r.isolationVerified !== true || r.leakAuditPassed !== true || r.blindJudgeVerified !== true) throw Error('Invalid provenance or leak audit');
    if (typeof r.hardGatesPassed !== 'boolean' || !Number.isInteger(r.probePoints) || r.probePoints < 0 || r.probePoints > 8 || !Number.isInteger(r.judgePoints) || r.judgePoints < 0 || r.judgePoints > 2) throw Error('Invalid rubric');
    const key = [r.condition, r.task, r.replicate].join(':');
    if (cells.has(key)) throw Error('Duplicate run');
    cells.set(key, r);
  }
  const grouped = Object.fromEntries(conditions.map(c => [c, rows.filter(r => r.condition === c)]));
  const total = r => r.probePoints + r.judgePoints;
  const summary = Object.fromEntries(conditions.map(c => [c, {median: median(grouped[c].map(total)), eligible: grouped[c].every(r => r.hardGatesPassed), taskMedians: Object.fromEntries(tasks.map(t => [t, median(grouped[c].filter(r => r.task === t).map(total))]))}]));
  let selected = null;
  const comparisons = [];
  for (const c of ['C','B','A']) {
    if (!summary[c].eligible) continue;
    if (selected === null) { selected = c; continue; }
    const differences = grouped[c].map(r => total(r) - total(cells.get([selected, r.task, r.replicate].join(':'))));
    const delta = median(differences);
    const noTaskRegression = tasks.every(t => summary[c].taskMedians[t] >= summary[selected].taskMedians[t]);
    const keepLarger = delta >= 2 && noTaskRegression;
    comparisons.push({larger: c, smaller: selected, medianPairedDelta: delta, noTaskRegression, keepLarger});
    if (keepLarger) selected = c;
  }
  return {summary, comparisons, selected, pruneAuthorized: false, note: 'Selection only; verify signed bindings and review before pruning.'};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { console.log(JSON.stringify(score(JSON.parse(readFileSync(process.argv[2], 'utf8'))), null, 2)); }
  catch (e) { console.error(e.message); process.exitCode = 1; }
}
