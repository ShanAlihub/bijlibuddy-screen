# BijliBuddy Screen — Burn The Chat (Application track)

Paste your electricity bill details and get the right screen back: slab chart,
where the money went, and the three actions that cut next month's bill — no
chat wall.

## The OpenUI app (`bijlibuddy-screen/`)

A real [OpenUI](https://www.openui.com) app (Next.js + LangGraph agent +
OpenUI Lang components), scaffolded with
`npx @openuidev/cli@latest create bijlibuddy-screen` and customized for
BijliBuddy:

- **`src/lib/tools/electricity-bill.ts`** — the `analyze_electricity_bill`
  tool. Takes units (+ optional city/company) and returns JSON: total,
  energy cost, fuel adjustment, tax, fixed charges, per-slab breakdown,
  an over-300-units warning, and three savings actions with rupee estimates.
- **`src/agent.ts`** — wires the tool into the agent and appends BijliBuddy
  instructions to the system prompt: always answer bill questions as
  screens/cards/charts via OpenUI components (breakdown card, slab chart,
  savings checklist), never a chat wall; call the tool for numbers, never
  invent totals.
- **`src/lib/starters.tsx`** — bill starters ("342 units in Lahore — where
  did my money go?", "520 units, AC heavy…", "180 units — am I in a safe
  slab?").

### Run it

```bash
cd bijlibuddy-screen
npm ci
npx @openuidev/cli@latest generate-api-key   # writes THESYS_API_KEY to .env
npm run dev
```

Then open the printed localhost URL and tap a starter, or type your units.
Env vars are listed (names only) in `bijlibuddy-screen/.env.example`;
`.env` is git-ignored and never committed.

## Standalone demo (`index.html`)

Open `index.html` in any browser — no key, no install. Same bill math and
the same three screens, so anyone can try the idea instantly.

## Screens

1. **Where it went** — bill breakdown card (total, energy, fuel, tax, fixed)
2. **Slab climb** — per-slab chart + over-300 warning
3. **Cut next month** — savings checklist with rupee estimates

Sample tariff model for demo: progressive slabs (Rs 16.48 / 22.95 / 27.14 /
32.03 / 35.22 per unit), fuel adjustment Rs 3.2/unit, 17% tax, Rs 75 fixed.
Rates are illustrative, not an official DISCO/K-Electric tariff.
