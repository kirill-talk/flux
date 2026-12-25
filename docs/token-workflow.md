# Token-Efficient Workflow (Flux)

Complements `AGENTS.md` and never overrides project invariants. Priority: save context without losing verifiability.

## Reading

1. Start with the routing table in `AGENTS.md` or `docs/ai-codebase-map.md` → `grep` for the exact symbol/string → `read(offset, limit)` (60–150 lines).
2. Do not read files >200 lines in full without need (our modules stay ≤400 lines thanks to narrow facades and modules — so most modules fit in a single chunk).
3. Do not re-read line ranges already read in this session, and do not paste code dumps back to the user.
4. Do not run `cat`/`sed`/`head` via shell to bypass targeted reading.

## Tool calls and edits

- Independent `read`/`grep`/write operations go in one parallel block.
- Apply edits with `edit` in batches; `oldString` should be minimal unique context (verify uniqueness with grep first).
- No verbose intermediate reports: "found → fixed → verified → summary".

## Quiet checks, no GitHub Actions

- Targeted test: `node --test tests/<area>/<file>.test.js`.
- File sizes: `npm run check-sizes` (part of `npm run verify` and all build/deploy scripts).
- Full cycle before publishing: `npm run verify` (check-sizes + `node --test` + `vite build`).
- Run Gradle, `vite build`, `npm install`, `docker compose build` with output redirected to a log file:
  `./gradlew testDebugUnitTest assembleRelease > /tmp/flux-gradle.log 2>&1 || (tail -n 40 /tmp/flux-gradle.log; exit 1)`.
- Agent stdout gets only exit code, summary, and `tail -n 30` (max 50 lines). Read slices of the log file afterwards if needed.
- Long builds (>60 s) run with `background: true` — do not poll the log in a wait loop; continue other independent work.

## Subagents and web tools

- `opencode.jsonc` sets `"effect": "ask"` for `subagent`, `websearch`, `webfetch`: they do not run by default without user confirmation.
- Request them only when:
  - a subsystem is unfamiliar and local `grep` + `docs/ai-codebase-map.md` did not give a map;
  - external data/APIs are required (e.g. AndroidX API signatures, YASNO payload format, Cloudflare Tunnel configuration).
- A subagent returns only `path:line` references and ≤10 lines of output, with no file dumps (enforced in the `agents` system prompts in `opencode.jsonc`).

## Deployment

No GitHub Actions or `gh workflow`. After changes on `main`:
1. `npm run verify`.
2. **After applying code or `.env` changes, local Home Dev is always updated immediately** via `./scripts/deploy-dev.sh` and verified with health-check + live API response (a bare `vite build` or editing files on disk does not update the `flux-dev` container!). Without this step a code task is not complete; exception — documentation-only edits.
3. Publishing to Cloud Prod — `./scripts/deploy-prod.sh` (only on explicit user request), APK — `./scripts/publish-apk.sh`.
4. `git add` only relevant files → conventional commit → `git push origin main`.
