import '../tools/agent-context-audit/dependency-policy.test.mjs';
import '../tools/agent-context-audit/score.test.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { installMeshImportPolicy } from '../tools/agent-context-audit/dependency-policy.mjs';

test('real mesh module loads with only approved imports', async () => {
  const hook = installMeshImportPolicy(fileURLToPath(new URL('../numina-doc-alignment/src/', import.meta.url)));
  try {
    const router = await import('../numina-doc-alignment/src/numina-mesh-router.mjs');
    assert.equal(typeof router.openE2eeEnvelope, 'function');
  } finally { hook.deregister(); }
});
