#!/usr/bin/env node
/**
 * Flag library profiles that restate another agent.
 *
 * `build-catalog.mjs` can validate a profile's shape but not its job, so before this tool the
 * "do not duplicate a built-in" rule was review only. This compares every profile's name and
 * summary with the other library profiles and with the built-ins in
 * `autohydra-vm/platform/profiles.mjs`, and reports the pairs that read as the same agent.
 *
 * `build-catalog.mjs` imports `findOverlaps()` and refuses to write the catalog when it flags
 * something, so this cannot be skipped by forgetting to run it; `--allow-overlap` is the escape
 * hatch for a pair that really is different work, and the commit message should say why.
 *
 * Run it directly for the report on its own: `node tools/check-overlap.mjs` from the library root.
 * When the folder sits inside an AutoHydra checkout the built-ins are found automatically, and
 * `PROFILE_BUILTINS=/path/to/profiles.mjs` points it at one somewhere else. A checkout without the
 * app repo still gets the library-internal comparison, with a note that the built-ins were skipped.
 *
 * Exit status: 0 when nothing is flagged, 1 when something is. `--explain` also prints the closest
 * pairs whether or not they tripped a rule, which is how the thresholds were set and how to argue
 * with a flag.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const defaultRoot = path.resolve(here, '..');

// Words that say nothing about which job an agent does.
const STOP = new Set(`a an and are as at be been being by can could did do does done for from get
gets got had has have how if in into is it its just like make makes making may might more most much
must no not of on one only or other our out over own per same should so some such than that the
their them then there these they this those to two up us use used using very via was we were what
when where which who why will with would you your agent profile handles helps turns reads writes
takes keeps makes finds builds works`.split(/\s+/));

const stem = (word) => {
  if (word.length <= 3) return word;
  if (/ies$/.test(word)) return `${word.slice(0, -3)}y`;
  if (/(ss|us|is)$/.test(word)) return word;
  if (/s$/.test(word)) return word.slice(0, -1);
  return word;
};

const words = (value) => {
  const seen = new Set();
  for (const raw of String(value || '').toLowerCase().replace(/[^a-z0-9+#.]+/g, ' ').split(/\s+/)) {
    if (!raw || raw === '.' || raw === '#' || raw === '+') continue;
    const word = stem(raw.replace(/\.$/, ''));
    if (word.length < 2 || STOP.has(word)) continue;
    seen.add(word);
  }
  return seen;
};

const overlap = (a, b) => {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return shared / (a.size + b.size - shared);
};

const contains = (a, b) => {
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  if (small.size < 2) return 0;
  let shared = 0;
  for (const word of small) if (large.has(word)) shared += 1;
  return shared / small.size;
};

// A profile name and summary are short, so these limits are deliberately high: they catch a
// restatement, not two agents that merely work in the same field.
const LIMITS = { nameOverlap: 0.5, nameContains: 1, summaryOverlap: 0.45, summaryWithName: 0.34 };

const loadLibrary = (root) => {
  const profiles = [];
  const dir = path.join(root, 'categories');
  if (!fs.existsSync(dir)) throw new Error(`no categories/ folder in ${root}`);
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.json')).sort()) {
    const parsed = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    for (const profile of Array.isArray(parsed.profiles) ? parsed.profiles : []) {
      profiles.push({
        id: String(profile.id || ''),
        name: String(profile.name || ''),
        summary: String(profile.summary || ''),
        file: `categories/${file}`,
        kind: 'library',
      });
    }
  }
  return profiles;
};

const loadBuiltins = async (builtinsPath) => {
  if (!builtinsPath || !fs.existsSync(builtinsPath)) return { profiles: [], skipped: builtinsPath || 'not configured' };
  try {
    const module = await import(pathToFileURL(builtinsPath).href);
    const list = Array.isArray(module.AGENT_PROFILES) ? module.AGENT_PROFILES : [];
    return {
      profiles: list.map((profile) => ({
        id: String(profile.id || ''),
        name: String(profile.name || ''),
        summary: String(profile.summary || ''),
        file: 'built-in',
        kind: 'built-in',
      })),
      skipped: '',
    };
  } catch (error) {
    return { profiles: [], skipped: `${builtinsPath} (${error.message})` };
  }
};

const judge = (a, b) => {
  const nameA = words(a.name);
  const nameB = words(b.name);
  const summaryA = words(a.summary);
  const summaryB = words(b.summary);
  const nameOverlap = overlap(nameA, nameB);
  const nameContains = contains(nameA, nameB);
  const summaryOverlap = overlap(summaryA, summaryB);
  const summaryWithName = overlap(new Set([...nameA, ...summaryA]), new Set([...nameB, ...summaryB]));
  const sameName = a.name.trim().toLowerCase() === b.name.trim().toLowerCase() && Boolean(a.name.trim());

  const reasons = [];
  if (sameName) reasons.push('same name');
  else if (nameContains >= LIMITS.nameContains && nameA.size >= 2 && nameB.size >= 2) reasons.push('one name is contained in the other');
  else if (nameOverlap >= LIMITS.nameOverlap) reasons.push(`names overlap ${nameOverlap.toFixed(2)}`);
  if (summaryOverlap >= LIMITS.summaryOverlap) reasons.push(`summaries overlap ${summaryOverlap.toFixed(2)}`);
  else if (summaryWithName >= LIMITS.summaryWithName) reasons.push(`name and summary together overlap ${summaryWithName.toFixed(2)}`);

  return {
    a,
    b,
    score: Math.max(nameOverlap, summaryWithName),
    nameOverlap,
    summaryOverlap,
    summaryWithName,
    reasons,
  };
};

// One named pair, order-independent: "eng-code-reviewer:code-reviewer".
export const pairKey = (verdict) => [verdict.a.id, verdict.b.id].sort().join(':');

/** `--allow-overlap=a:b` (repeatable, comma-separated) names the pairs a run accepts. */
export const parseAllow = (argv = process.argv) => argv
  .filter((arg) => String(arg).startsWith('--allow-overlap='))
  .flatMap((arg) => String(arg).slice('--allow-overlap='.length).split(','))
  .map((value) => value.trim())
  .filter(Boolean)
  .map((value) => value.split(':').map((id) => id.trim()).sort().join(':'))
  .filter((value) => value.includes(':') && !value.startsWith(':'));

const compare = (library, others) => {
  const results = [];
  const all = [...library, ...others];
  for (let i = 0; i < library.length; i += 1) {
    for (let j = i + 1; j < all.length; j += 1) {
      if (all[j] === library[i]) continue;
      results.push(judge(library[i], all[j]));
    }
  }
  return results;
};

/**
 * Compare every library profile with the rest of the library and with the built-in agents.
 * Returns the pairs that trip a rule, plus what was actually compared.
 */
export async function findOverlaps(options = {}) {
  const root = path.resolve(options.root || defaultRoot);
  const builtinsPath = path.resolve(
    options.builtinsPath || process.env.PROFILE_BUILTINS || path.join(root, '..', 'autohydra-vm', 'platform', 'profiles.mjs'),
  );
  const allow = new Set((Array.isArray(options.allow) ? options.allow : []).map((key) => String(key).split(':').sort().join(':')));
  const library = loadLibrary(root);
  const builtins = await loadBuiltins(builtinsPath);
  const compared = compare(library, builtins.profiles);
  const hits = compared.filter((verdict) => verdict.reasons.length).sort((left, right) => right.score - left.score);
  const allowed = hits.filter((verdict) => allow.has(pairKey(verdict)));
  const flagged = hits.filter((verdict) => !allow.has(pairKey(verdict)));
  const used = new Set(allowed.map(pairKey));
  const unused = [...allow].filter((key) => !used.has(key));
  const closest = [...compared].sort((left, right) => right.score - left.score).slice(0, 8);
  return {
    flagged,
    allowed,
    unused,
    closest,
    checked: { library: library.length, builtins: builtins.profiles.length, skipped: builtins.skipped },
  };
}

export const describeOverlap = (verdict) => {
  const where = (profile) => `${profile.id} (${profile.kind === 'built-in' ? 'built-in' : profile.file})`;
  return [
    `  ${where(verdict.a)}`,
    `  ${where(verdict.b)}`,
    `    ${verdict.reasons.join('; ')}`,
    `    ${verdict.a.name} — ${verdict.a.summary}`,
    `    ${verdict.b.name} — ${verdict.b.summary}`,
  ].join('\n');
};

const main = async () => {
  const explain = process.argv.includes('--explain');
  const allow = parseAllow();
  const { flagged, allowed, unused, closest, checked } = await findOverlaps({ allow });
  if (explain) {
    console.log('closest pairs (name overlap / summary overlap):');
    for (const verdict of closest) {
      console.log(
        `  ${verdict.a.id} ↔ ${verdict.b.id}  name ${verdict.nameOverlap.toFixed(2)}  summary ${verdict.summaryOverlap.toFixed(2)}  together ${verdict.summaryWithName.toFixed(2)}`,
      );
    }
    console.log('');
  }
  if (checked.skipped) console.log(`built-ins skipped — no profiles.mjs at ${checked.skipped}`);
  console.log(`${checked.library} library profiles checked against ${checked.builtins} built-ins and each other`);
  for (const verdict of allowed) console.log(`allowed: ${pairKey(verdict)} — ${verdict.reasons.join('; ')}`);
  for (const key of unused) console.log(`--allow-overlap=${key} matched nothing (already fixed, or a typo?)`);
  if (!flagged.length) {
    console.log(allowed.length ? `no other overlaps flagged — ${allowed.length} accepted pair(s)` : 'no overlaps flagged');
    return 0;
  }
  console.error(`\n${flagged.length} overlap(s) flagged — each pair reads as the same agent:`);
  for (const verdict of flagged) console.error(`\n${describeOverlap(verdict)}`);
  console.error('\nGive one of them a different job, input or deliverable, or drop it. If the pair really is');
  console.error('different work that happens to share words, say why in the commit message.');
  return 1;
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(await main());
}
