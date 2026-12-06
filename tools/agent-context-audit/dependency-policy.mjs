import { registerHooks } from 'node:module';
import { realpathSync } from 'node:fs';
import { isAbsolute, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const allowed = new Set(['node:crypto', 'node:test', 'node:assert/strict', 'node:fs', 'node:path']);
const inside = (root, path) => {
  const rel = relative(root, path);
  return rel === '' || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep) && !rel.split(sep).includes('node_modules'));
};

// Enforces imports exercised through the Node resolver, not a security sandbox.
export function installMeshImportPolicy(directory) {
  const root = realpathSync(directory);
  return registerHooks({ resolve(specifier, context, nextResolve) {
    if (!context.parentURL?.startsWith('file:')) return nextResolve(specifier, context);
    const parent = fileURLToPath(context.parentURL);
    if (!inside(root, parent)) return nextResolve(specifier, context);
    if (allowed.has(specifier)) return nextResolve(specifier, context);
    if (!specifier.startsWith('./') && !specifier.startsWith('../')) {
      throw new Error('ERR_MESH_IMPORT_POLICY: ' + specifier);
    }
    const result = nextResolve(specifier, context);
    if (!result.url.startsWith('file:') || !inside(root, realpathSync(fileURLToPath(result.url)))) {
      throw new Error('ERR_MESH_IMPORT_POLICY: ' + specifier);
    }
    return result;
  }});
}
