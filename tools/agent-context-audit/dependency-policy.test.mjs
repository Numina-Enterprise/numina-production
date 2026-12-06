import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { installMeshImportPolicy } from './dependency-policy.mjs';

test('mesh loader enforces local and permitted builtin imports', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'numina-mesh-'));
  const src = join(dir, 'src');
  mkdirSync(src);
  const write = (name, code) => writeFileSync(join(src, name), code);
  write('ok.mjs', "import 'node:crypto'; import './local.mjs'; export default 1;");
  write('local.mjs', 'export const ok = true;');
  write('bad-builtin.mjs', "import 'node:os';");
  write('bad-package.mjs', "import 'arbitrary-external-package';");
  write('bad-dynamic.mjs', "await import('node:os');");
  writeFileSync(join(dir, 'outside.mjs'), 'export default 1;');
  write('bad-escape.mjs', "import '../outside.mjs';");
  write('bad-data.mjs', "import 'data:text/javascript,export default 1';");
  mkdirSync(join(src, 'node_modules'));
  write('node_modules/hidden.mjs', 'export default 1;');
  write('bad-relative-package.mjs', "import './node_modules/hidden.mjs';");
  if (process.platform !== 'win32') {
    symlinkSync(join(dir, 'outside.mjs'), join(src, 'link.mjs'));
    write('bad-link.mjs', "import './link.mjs';");
  }
  const hook = installMeshImportPolicy(src);
  const load = name => import(pathToFileURL(join(src, name)).href);
  try {
    assert.equal((await load('ok.mjs')).default, 1);
    const invalid = ['bad-builtin.mjs','bad-package.mjs','bad-dynamic.mjs','bad-escape.mjs','bad-data.mjs','bad-relative-package.mjs'];
    if (process.platform !== 'win32') invalid.push('bad-link.mjs');
    for (const file of invalid) await assert.rejects(load(file), /ERR_MESH_IMPORT_POLICY/, file);
  } finally {
    hook.deregister();
    rmSync(dir, { recursive: true, force: true });
  }
});
