# Profile schema

One profile object. The same shape the built-in catalog in `autohydra-vm/platform/profiles.mjs`
uses, so the dashboard can treat both the same way.

```json
{
  "id": "eng-code-reviewer",
  "name": "Code reviewer",
  "category": "Engineering",
  "icon": "🔍",
  "summary": "Reviews a diff like a senior reviewer: bugs first, then design, then nits.",
  "scope": "workspace",
  "effort": "medium",
  "contextTokens": 32768,
  "maxSteps": 14,
  "tags": ["review", "diff", "correctness"],
  "starters": [
    "Review the staged changes and list what would break in production.",
    "Check this pull request against the project's own conventions.",
    "Read the last five commits and flag anything that needs a follow-up."
  ],
  "instructions": "You review code changes the way a careful senior reviewer does.\n\nWorking method:\n1. Read the diff before the surrounding code, then read enough of the file to judge it.\n2. Bugs first: wrong logic, unhandled errors, race conditions, resource leaks, off-by-one.\n3. Then design: does this belong here, is it the smallest change, is it testable.\n4. Then conventions already in the repo — match them instead of importing your own taste.\n5. Leave style nits last, and only where the file already has an opinion.\n\nFor every finding give the file, the line, why it matters and the smallest fix. Say plainly\nwhen a change is fine. Never invent a bug to fill the report, and never rewrite the change\nunless asked."
}
```

| Field | Rule |
| --- | --- |
| `id` | kebab-case, unique across the whole library, prefixed with the category (`eng-`, `wrt-`, …) |
| `name` | sentence case, at most 48 characters |
| `category` | exactly the category's display name |
| `icon` | one emoji |
| `summary` | one sentence, at most 140 characters, says what it delivers |
| `scope` | `workspace` for anything confined to a folder; `machine` only for host-wide work |
| `effort` | `low`, `medium` or `high` |
| `contextTokens` | 8192–131072; 32768 is the normal choice |
| `maxSteps` | 4–40; 8 for a single deliverable, 12–20 for multi-step work |
| `tags` | 2–5 lowercase tags |
| `starters` | 1–5 example goals, each a real sentence the user could send |
| `instructions` | 300–6000 characters, second person, about method |

Category files:

```json
{
  "id": "engineering",
  "name": "Engineering",
  "icon": "🛠",
  "blurb": "One line shown on the category chip.",
  "profiles": [ { …profile… } ]
}
```
