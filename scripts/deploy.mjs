// Puts dist/ on the branch gh-pages as one new commit; GitHub Pages serves that branch.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const index = join(mkdtempSync(join(tmpdir(), 'pages-')), 'index');
const git = (...a) => execFileSync('git', a, { env: { ...process.env, GIT_INDEX_FILE: index }, encoding: 'utf8' }).trim();
let parent = [];
if (git('ls-remote', '--heads', 'origin', 'gh-pages')) { git('fetch', 'origin', 'gh-pages'); parent = ['-p', git('rev-parse', 'FETCH_HEAD')]; }
git('--work-tree=dist', 'add', '-A', '-f', '.');
const commit = git('commit-tree', git('write-tree'), ...parent, '-m', `Build of ${git('log', '-1', '--format=%h %s')}`);
git('push', 'origin', `${commit}:refs/heads/gh-pages`);
rmSync(join(index, '..'), { recursive: true });
console.log(`gh-pages is now ${commit}`);
