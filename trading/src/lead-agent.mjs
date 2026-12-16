import { validateHandoff, isNonEmptyString } from './contracts.mjs';

export function createLeadAgent({ workers = {} } = {}) {
  return Object.freeze({
    async dispatch(task) {
      if (!task || typeof task !== 'object') throw new TypeError('task must be an object');
      if (!isNonEmptyString(task.id)) throw new TypeError('task.id is required');
      if (!isNonEmptyString(task.owner)) throw new TypeError('task.owner is required');
      if (!isNonEmptyString(task.worker)) throw new TypeError('task.worker is required');
      const worker = workers[task.worker];
      if (typeof worker !== 'function') {
        return { taskId: task.id, owner: task.owner, status: 'REJECTED', reason: 'worker is not registered' };
      }
      const result = await worker(task.input);
      const checked = validateHandoff(result);
      if (!checked.ok) {
        return { taskId: task.id, owner: task.owner, status: 'REJECTED', reason: checked.reason };
      }
      return { taskId: task.id, owner: task.owner, status: 'EVIDENCE_RECEIVED', handoff: result };
    },

    async run(tasks = []) {
      if (!Array.isArray(tasks)) throw new TypeError('tasks must be an array');
      const results = [];
      for (const task of tasks) results.push(await this.dispatch(task));
      return Object.freeze({
        schema: 'numina.trading.lead-run.v1',
        total: results.length,
        accepted: results.filter(item => item.status === 'EVIDENCE_RECEIVED').length,
        rejected: results.filter(item => item.status === 'REJECTED').length,
        results
      });
    }
  });
}
