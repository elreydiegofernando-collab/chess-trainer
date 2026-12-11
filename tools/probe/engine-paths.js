// Where probe.js looks for the app's engine file, relative to this folder
// (tools/probe/). Tried in order.
//  1. Preview layout (PLAN 5.3 step 1): the contents of site/ sit directly in
//     the served folder, with tools/probe beside them, so the engine is two
//     folders up at js/engine.js.
//  2. Repository layout: the repository root is served, so the engine is at
//     site/js/engine.js two folders up.
export const ENGINE_CANDIDATES = ['../../js/engine.js', '../../site/js/engine.js'];
