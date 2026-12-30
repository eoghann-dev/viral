// Vite plugin (T-016): after the build, writes dist/sw.js from pwa/sw.js with
// the list of every built file to precache and a version hashed from them.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** Files under dir, as paths relative to it with forward slashes. */
function files(dir, root = dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory()
      ? files(path, root)
      : [relative(root, path).split(sep).join('/')];
  });
}

/** @returns {import('vite').Plugin} */
export function serviceWorker() {
  let outDir = 'dist';
  return {
    name: 'viral-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir.startsWith('/')
        ? config.build.outDir
        : join(config.root, config.build.outDir);
    },
    closeBundle() {
      const built = files(outDir).filter((file) => file !== 'sw.js');
      const template = readFileSync(new URL('./sw.js', import.meta.url), 'utf8');
      const hash = createHash('sha256').update(template);
      for (const file of built) hash.update(file).update(readFileSync(join(outDir, file)));
      const version = hash.digest('hex').slice(0, 12);
      // The page is cached as './' (index.html), the URL the game is opened at.
      const precache = [
        './',
        ...built.filter((file) => file !== 'index.html').map((file) => `./${file}`),
      ];
      const source = template
        .replace("'__VERSION__'", JSON.stringify(version))
        .replace('__PRECACHE__', JSON.stringify(precache, null, 2));
      writeFileSync(join(outDir, 'sw.js'), source);
      this.info?.(`sw.js: ${precache.length} files, version ${version}`);
    },
  };
}
