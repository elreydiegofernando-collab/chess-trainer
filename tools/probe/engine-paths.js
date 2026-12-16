// Where probe.js looks for the app's engine file, relative to this folder
// (tools/probe/). Tried in order.
//  1. Preview layout (PLAN 5.3 step 1): the contents of site/ sit directly in
//     the served folder, with tools/probe beside them, so the engine is two
//     folders up at js/engine.js.
//  2. Repository layout: the repository root is served, so the engine is at
//     site/js/engine.js two folders up.
export const ENGINE_CANDIDATES = ['../../js/engine.js', '../../site/js/engine.js'];

// Which import error to show when every path failed (T15, T02 round 2 S-A). Each item is
// { error, notFound }: the error that import() threw for one path, and whether that path
// answered "not found" (a 404). The first error that is NOT a not-found wins, so a load
// failure on a path that exists (Safari refusing a file, a syntax error) is never hidden
// behind the other path's 404. When every path was a not-found, the first one is shown.
export function pickImportError(items) {
  if (!Array.isArray(items) || items.length === 0) return new Error('The engine file was not found');
  const real = items.find((it) => it && !it.notFound);
  const chosen = real || items[0];
  const e = chosen && chosen.error;
  return e instanceof Error ? e : new Error(e && e.message ? String(e.message) : 'The engine file could not be loaded');
}
