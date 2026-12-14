For coding agents: read [skills/callspec/SKILL.md](skills/callspec/SKILL.md).

## Docs dev server (`localhost:4321`)

- **Never kill or `kill -9` the process on port 4321** (or 4322–4330). If the user has `npm run dev` running, leave it alone.
- **`npm run validate` is OK while dev is running.** Do not stop dev to validate.
- Start **`npm run dev` only when nothing is listening on 4321–4330** — the script refuses a second dev server. Do not restart dev on the user's behalf unless they ask.
