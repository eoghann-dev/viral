// Assembles the deployable site (T-014): the game at the root, the scenario
// editor under editor/. Run after `npm run build`; writes site/.
import { cpSync, existsSync, rmSync } from 'node:fs';

const out = 'site';
for (const dist of ['client/dist', 'editor/dist']) {
  if (!existsSync(dist)) throw new Error(`${dist} is missing: run npm run build first.`);
}
rmSync(out, { recursive: true, force: true });
cpSync('client/dist', out, { recursive: true });
cpSync('editor/dist', `${out}/editor`, { recursive: true });
console.log(`Site ready in ${out}/ (game at /, editor at /editor/).`);
