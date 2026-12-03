// Starts a release (.github/workflows/release.yml): tags the main commit with the version in
// package.json and pushes the tag.
//
// A version keeps its number until it is published. When its release failed, fix the problem on
// main and run this again: the tag moves forward to the fixed commit and the workflow builds the
// same version again. A published version is never moved; bump "version" for the next one.
//
//   npm run release
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', ...opts }).trim();
const git = (...args) => run('git', args);
const fail = (msg) => {
  console.error(`release: ${msg}`);
  process.exit(1);
};

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const tag = `v${version}`;

if (git('status', '--porcelain', '--untracked-files=no')) fail('commit or stash your changes first');
if (git('branch', '--show-current') !== 'main') fail('release from main');
git('fetch', '--quiet', '--tags', '--force', 'origin', 'main');
const head = git('rev-parse', 'HEAD');
if (head !== git('rev-parse', 'origin/main')) fail('main and origin/main differ: push (or pull) first');

// Published already? Then this version is done.
let draft = null;
try {
  draft = run('gh', ['release', 'view', tag, '--json', 'isDraft', '--jq', '.isDraft'], { stdio: ['ignore', 'pipe', 'ignore'] });
} catch {
  // No release for this tag yet.
}
if (draft === 'false') fail(`${tag} is already published; set the next version in package.json`);

let tagged = null;
try {
  tagged = git('rev-parse', `refs/tags/${tag}^{commit}`);
} catch {
  // Not tagged yet.
}
if (tagged === head) {
  console.log(`${tag} is already on ${head.slice(0, 7)}. To build it again, re-run its workflow: gh run rerun --failed`);
  process.exit(0);
}

git('tag', '--force', '--annotate', tag, '--message', `SnapQR ${version}`, head);
execFileSync('git', ['push', '--force', 'origin', `refs/tags/${tag}`], { stdio: 'inherit' });
console.log(tagged ? `Moved ${tag} from ${tagged.slice(0, 7)} to ${head.slice(0, 7)}; the release workflow runs again.` : `Tagged ${head.slice(0, 7)} as ${tag}; the release workflow is running.`);
console.log('Follow it with: gh run watch');
