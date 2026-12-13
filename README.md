# AutoHydra profile library

> **This repository is no longer where AutoHydra fetches from.** Its content has moved to the
> `profiles/` subfolder of
> [`MadeBySaints/autohydra-addons`](https://github.com/MadeBySaints/autohydra-addons), alongside the
> sibling catalogs for downloadable scripts and office prefabs. Open a pull request there instead —
> this repo is kept only for history.

The downloadable agent catalog the AutoHydra dashboard reads. AutoHydra itself does not
contain this folder — the app fetches `catalog.json` and one category file at a time from this
repository's `main` branch and caches them locally.

## Layout

```
catalog.json                 generated: the index the app reads first
categories/<id>.json         one file per category, with every profile in full
tools/build-catalog.mjs      validates every profile, checks for overlaps, rewrites catalog.json
tools/check-overlap.mjs      flags a profile that restates a built-in agent or another profile
SCHEMA.md                    what a profile must contain
```

## Adding a profile

1. Open the category file it belongs in (`categories/<id>.json`) and append the profile object.
2. Keep `id` unique and kebab-case, `category` exactly the category's display name.
3. Run `node tools/build-catalog.mjs`. It refuses to write when a profile breaks the schema or when
   two agents read as the same job, and prints what is wrong with the file and the profile id.
4. Do not add a second version of an agent AutoHydra already ships with — `SCHEMA.md` lists what
   is built in and what shape a library profile should add instead. The builder checks this for you
   only when it can see the app repo (`../autohydra-vm/platform/profiles.mjs`); anywhere else it
   compares library profiles with each other and says the built-ins were skipped.
5. Commit both the category file and the regenerated `catalog.json`.

### The overlap check

`node tools/check-overlap.mjs` reports the same comparison on its own: every profile's name and
summary against the other profiles and against the built-in agents, with the words that made it
match. It exits `1` when something is flagged, so it can gate a pre-commit hook or CI.

- `--explain` also prints the eight closest pairs with their scores, which is how the limits were
  set and how to argue with a flag.
- It is deliberately strict about names and summaries, not instructions: two agents can describe
different methods and still be the same offer on a card.
- Accepting an overlap is **per pair**: `node tools/build-catalog.mjs --allow-overlap=eng-code-reviewer:code-reviewer`
  (the order of the two ids does not matter) writes the catalog with that one pair accepted and
  still refuses on every other overlap in the same run. `--allow-overlap` without a value does
  nothing. Both tools take the flag the same way, so `check-overlap.mjs` can be run first to see it
  report `allowed: …` for the named pair only.
- Use it only for a pair that really is different work sharing vocabulary, say why in the commit
  message, and expect the flag to be removed again if the pair is later reworked.

A new category is a new `categories/<id>.json` file plus an entry in `tools/build-catalog.mjs`
`CATEGORIES` (id, display name, icon, one-line blurb) — the builder writes it into the catalog.

## Rules for instructions

- Second person, about method, never about facts: they are appended to the agent's system prompt
  after the scope rules, so they must not restate what the scope already allows.
- No company names, dates, prices or other claims that go stale.
- Say what a good deliverable is, what to check before finishing, and what to do when something
  is missing rather than inventing it.
