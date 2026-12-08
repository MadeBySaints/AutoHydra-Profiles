# AutoHydra profile library

The downloadable agent catalog the AutoHydra dashboard reads. AutoHydra itself does not
contain this folder — the app fetches `catalog.json` and one category file at a time from this
repository's `main` branch and caches them locally.

## Layout

```
catalog.json                 generated: the index the app reads first
categories/<id>.json         one file per category, with every profile in full
tools/build-catalog.mjs      validates every profile and rewrites catalog.json
SCHEMA.md                    what a profile must contain
```

## Adding a profile

1. Open the category file it belongs in (`categories/<id>.json`) and append the profile object.
2. Keep `id` unique and kebab-case, `category` exactly the category's display name.
3. Run `node tools/build-catalog.mjs`. It refuses to write when a profile breaks the schema, and
   prints what is wrong with the file and the profile id.
4. Do not add a second version of an agent AutoHydra already ships with — `SCHEMA.md` lists what
   is built in and what shape a library profile should add instead.
5. Commit both the category file and the regenerated `catalog.json`.

A new category is a new `categories/<id>.json` file plus an entry in `tools/build-catalog.mjs`
`CATEGORIES` (id, display name, icon, one-line blurb) — the builder writes it into the catalog.

## Rules for instructions

- Second person, about method, never about facts: they are appended to the agent's system prompt
  after the scope rules, so they must not restate what the scope already allows.
- No company names, dates, prices or other claims that go stale.
- Say what a good deliverable is, what to check before finishing, and what to do when something
  is missing rather than inventing it.
