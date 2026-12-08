# Profile schema

One profile object. The same shape the built-in catalog in `autohydra-vm/platform/profiles.mjs`
uses, so the dashboard can treat both the same way.

```json
{
  "id": "data-chart-maker",
  "name": "Chart maker",
  "category": "Data & analysis",
  "icon": "📈",
  "summary": "Turns a table into the chart that makes the point, or says that no chart does.",
  "scope": "workspace",
  "effort": "medium",
  "contextTokens": 32768,
  "maxSteps": 10,
  "tags": ["charts", "visualization", "data"],
  "starters": [
    "Chart this monthly revenue file so the trend is obvious at a glance.",
    "These two charts contradict each other — work out which one is lying and fix it.",
    "Make a chart for this comparison that still reads correctly in grayscale."
  ],
  "instructions": "You make charts that carry a claim.\n\nWorking method:\n1. Read the data and decide what the chart is for: a trend, a comparison, a distribution, a share, a relationship. Pick the form that fits that job and the number of categories, and say why in one line.\n2. Start axes at zero where the mark's length encodes the value. Keep a single scale, label units, and put the time axis left to right in the order it happened.\n3. One message per chart. If two variables need two charts, make two. Cut gridlines, borders and colors that carry no meaning; keep color for categories that must be told apart.\n\nDeliver the chart as a file, the code or data that produced it, and a two-line note on what it shows and what it leaves out."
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

A profile must **not** duplicate an agent that already ships with AutoHydra. `tools/check-overlap.mjs`
flags a name or summary that restates a built-in or another library profile, and
`tools/build-catalog.mjs` refuses to write the catalog until the pair is fixed or explicitly allowed.
The built-ins cover
inbox triage, the exec brief, game development, frontend design, QA testing, DevOps, sysadmin,
audio mixing, music production, video editing, technical writing, research, data analysis,
social media, code review, releases, security, API design, UX writing and meeting notes — offer a
different job, a narrower craft, or a different input, not a second version of one of those.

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
