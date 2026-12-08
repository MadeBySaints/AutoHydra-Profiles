#!/usr/bin/env node
/**
 * Rebuild catalog.json from categories/*.json, refusing to write when a profile is invalid.
 *
 * The dashboard reads catalog.json first, then only the category file the user opens, so the
 * index stays small however large the library grows.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findOverlaps, describeOverlap, pairKey, parseAllow } from './check-overlap.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const CATEGORIES = [
  { id: 'engineering', name: 'Engineering', icon: '🛠', blurb: 'Build, review, test and ship code.' },
  { id: 'product', name: 'Product & design', icon: '🎨', blurb: 'Specs, research, UX and interface craft.' },
  { id: 'writing', name: 'Writing & docs', icon: '✍️', blurb: 'Docs, editing, copy and long-form work.' },
  { id: 'data', name: 'Data & analysis', icon: '📊', blurb: 'Numbers, charts, queries and reporting.' },
  { id: 'marketing', name: 'Marketing & growth', icon: '📣', blurb: 'Launches, content, search and outreach.' },
  { id: 'operations', name: 'Operations & admin', icon: '🗂', blurb: 'Process, files, scheduling and follow-ups.' },
  { id: 'finance', name: 'Finance & legal', icon: '💼', blurb: 'Books, invoices, budgets and contracts.' },
  { id: 'research', name: 'Research & learning', icon: '🔬', blurb: 'Sources, summaries, study and synthesis.' },
  { id: 'creative', name: 'Creative & media', icon: '🎬', blurb: 'Video, audio, images and game work.' },
  { id: 'personal', name: 'Personal & life', icon: '🏡', blurb: 'Home, health, travel and side projects.' },
];

const SCOPES = ['workspace', 'machine'];
const EFFORTS = ['low', 'medium', 'high'];
const problems = [];
const seen = new Map();
const text = (value) => String(value ?? '').trim();

const check = (where, profile) => {
  const bad = (message) => problems.push(`${where}: ${message}`);
  const id = text(profile.id);
  if (!/^[a-z0-9]+(-[a-z0-9]+)+$/.test(id)) bad(`id "${id}" is not kebab-case`);
  if (seen.has(id)) bad(`id "${id}" is also used in ${seen.get(id)}`);
  else seen.set(id, where);
  if (!text(profile.name) || text(profile.name).length > 48) bad(`name missing or longer than 48 characters (${id})`);
  if (text(profile.icon).length > 4) bad(`icon is not a single emoji (${id})`);
  const summary = text(profile.summary);
  if (!summary || summary.length > 140) bad(`summary missing or longer than 140 characters (${id})`);
  if (!SCOPES.includes(profile.scope)) bad(`scope must be workspace or machine (${id})`);
  if (!EFFORTS.includes(profile.effort)) bad(`effort must be low, medium or high (${id})`);
  if (Number(profile.contextTokens) < 8192 || Number(profile.contextTokens) > 131072) bad(`contextTokens out of range (${id})`);
  if (Number(profile.maxSteps) < 4 || Number(profile.maxSteps) > 40) bad(`maxSteps out of range (${id})`);
  const tags = Array.isArray(profile.tags) ? profile.tags : [];
  if (tags.length < 2 || tags.length > 5) bad(`needs 2-5 tags (${id})`);
  const starters = Array.isArray(profile.starters) ? profile.starters : [];
  if (starters.length < 1 || starters.length > 5) bad(`needs 1-5 starters (${id})`);
  const instructions = text(profile.instructions);
  if (instructions.length < 300 || instructions.length > 6000) {
    bad(`instructions are ${instructions.length} characters, need 300-6000 (${id})`);
  }
  if (/starnet/i.test(instructions)) bad(`instructions mention StarNet (${id})`);
  return {
    id,
    name: text(profile.name),
    category: text(profile.category),
    icon: text(profile.icon),
    summary,
    scope: profile.scope,
    effort: profile.effort,
    contextTokens: Number(profile.contextTokens),
    maxSteps: Number(profile.maxSteps),
    tags: tags.map(text),
    starters: starters.map(text),
    instructions,
  };
};

const categories = [];
for (const meta of CATEGORIES) {
  const file = path.join(root, 'categories', `${meta.id}.json`);
  if (!fs.existsSync(file)) {
    problems.push(`categories/${meta.id}.json is missing`);
    continue;
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    problems.push(`categories/${meta.id}.json is not JSON: ${error.message}`);
    continue;
  }
  if (text(parsed.name) !== meta.name) problems.push(`categories/${meta.id}.json has name "${parsed.name}", expected "${meta.name}"`);
  const profiles = Array.isArray(parsed.profiles) ? parsed.profiles : [];
  if (!profiles.length) problems.push(`categories/${meta.id}.json has no profiles`);
  for (const profile of profiles) {
    if (text(profile.category) !== meta.name) {
      problems.push(`categories/${meta.id}.json: ${profile.id} says category "${profile.category}", expected "${meta.name}"`);
    }
    check(`categories/${meta.id}.json`, profile);
  }
  categories.push({ ...meta, file: `categories/${meta.id}.json`, count: profiles.length });
}

if (problems.length) {
  console.error(`catalog not written — ${problems.length} problem(s):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

// A valid profile can still be a second copy of one that already exists (or of a built-in agent).
// The check lives in its own tool so it can be read and run alone; here it gates the write.
// Accepting a pair is per pair, never whole-run: `--allow-overlap=eng-x:code-reviewer` names exactly
// the two ids a reviewer has looked at, and every other profile is still checked in the same build.
const allow = parseAllow(process.argv);
const overlaps = await findOverlaps({ root, allow });
for (const key of overlaps.unused) console.log(`--allow-overlap=${key} matched nothing (already fixed, or a typo?)`);
if (overlaps.flagged.length) {
  console.error(`catalog not written — ${overlaps.flagged.length} profile(s) restate another agent:`);
  for (const verdict of overlaps.flagged) console.error(`\n${describeOverlap(verdict)}`);
  console.error('\nGive one of them a different job, input or deliverable, or drop it.');
  console.error('To keep one specific pair, rerun with --allow-overlap=<id>:<id> and say why in the commit;');
  console.error('that names the pair only, so every other profile is still checked.');
  process.exit(1);
}
for (const verdict of overlaps.allowed) console.log(`accepted overlap ${pairKey(verdict)} — ${verdict.reasons.join('; ')}`);
if (overlaps.checked.skipped) console.log(`overlap check: built-ins skipped — no profiles.mjs at ${overlaps.checked.skipped}`);

const catalog = {
  schema: 1,
  updated: new Date().toISOString().slice(0, 10),
  count: categories.reduce((total, category) => total + category.count, 0),
  categories,
};
fs.writeFileSync(path.join(root, 'catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`catalog.json written — ${catalog.count} profiles in ${categories.length} categories`);
for (const category of categories) console.log(`  ${category.icon} ${category.name}: ${category.count}`);
