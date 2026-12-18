# Kickoff checks, 2026-12-14

Answers to plan section 7, run by the build lane in the Nexus-connected buildathon profile on Dec 14, 2026 (Nexus CLI v0.12.8, Claude Code 2.1.347). Where a check could not be answered here, its fallback is named. No key or settings value is recorded in this file.

| # | Check | Answer | Status |
|---|---|---|---|
| 1 | `nexus claude` changes only one profile | Yes, with `--settings-path` and `--data-dir` | Passed |
| 2 | Fixer subagents route through Nexus Auto | Yes: three subagents were served by `glm-5p3-flash` | Passed (fixer agent file re-checked in piece 3) |
| 3 | Per-turn model visible outside the session | Yes: transcripts record `message.model` and `usage` per turn | Passed |
| 4 | Image tool results reach a vision model | Not tested; stretch 1 only | Deferred to piece S1, fallback stands |
| 5 | Pro cap, Ultra-fast on `nexus claude` traffic | For Fireworks' Discord | **Open** |
| 6 | What dembrandt returns for components | buttons, inputs, links, badges; box geometry for buttons and inputs only | Answered; fallback needed for the other components |
| 7 | Names and flags written from memory | Confirmed or corrected below | Answered |
| 8 | Claude account with room | The profile is on the account with the most weekly room | Passed |
| 9 | Usage proof and login | Key expires 2026-12-22; `usage --session` works on the profile | Answered |

## 1. Does `nexus claude` change only one Claude profile?

Yes. Prime connected the profile before this session with:

```
CLAUDE_CONFIG_DIR="$PROFILE_DIR" NEXUS_CLAUDE_KEY_HELPER=1 \
  nexus claude on --settings-path "$PROFILE_DIR/settings.json" \
  --data-dir "$PROFILE_DIR/nexus-data" --subagent auto --sonnet auto
```

- `nexus claude help` (v0.12.8) lists `--settings-path` and `--data-dir` as options for all `nexus claude` commands. `--data-dir` overrides where Nexus keeps its backup and state; without it, backups of the settings land in the shared default location. Both flags are required on every `nexus claude` command for this profile, including `status` and `usage`.
- The shared `~/.claude/settings.json` SHA-256 was `3eb02a447c70a9406805c790f7ac73485b4b72d0654b4c02524faeb7e6823a8b` before Prime's connect, after it, and again at the end of piece 1.
- `nexus status` (global) reports the default Claude Code harness as `off`, so plain `claude` sessions are not routed.
- `nexus claude status --settings-path ... --data-dir ...` on the profile: connection on, provider Fireworks, main model `auto` (registered as `auto[1m]`), Sonnet slot `auto`, subagent slot `auto`, Opus, Haiku and Fable slots at the Claude default. The Pro pass accepted `auto` in both tier slots (this also answers Fireworks question 3).
- The profile kept its Nexus status line.
- **Correction to the plan:** `NEXUS_CLAUDE_KEY_HELPER=1` does not keep the Fireworks key out of `settings.json` while Claude Code is signed in to claude.ai, which this profile is. Nexus's help says so, and the key stayed in the profile's `settings.json`. Only `NEXUS_CLAUDE_KEY_HELPER=always` moves it out, and that switches Claude Code to API-key auth and turns off claude.ai connectors, which would lose the subscription that Claude turns bill to. So the key stays in this profile's `settings.json`; that file is outside the repo and is never committed or printed.

## 2. Do fixer subagents route through Nexus Auto?

Yes. Three in-session subagents (general-purpose type, trivial one-line task, no tools) were started in parallel from this session. Each subagent transcript under `$PROFILE_DIR/projects/<project>/<session>/subagents/` records `glm-5p3-flash` as the serving model, at `usage.speed: "standard"`. The main session's turns in the same window were served by `claude-opus-5-5`. So Auto routes subagent turns separately from the main session and can send them to open models.

The profile's `settings.json` sets `CLAUDE_CODE_SUBAGENT_MODEL` and `ANTHROPIC_DEFAULT_SONNET_MODEL` to `auto[1m]`. A local Bash guard hook is in this profile's PreToolUse and did not pin a model for these subagents.

Still to confirm in piece 3: the same result for the project agent `.claude/agents/dextractor-fixer.md` with `model: inherit` and its two-tool allowlist, which does not exist until the MCP tools do. Fallback unchanged: fixers take turns in the main session.

## 3. Can anything outside the session see the per-turn model?

Yes. Every assistant line in the session `.jsonl` and in each subagent `.jsonl` has `message.model` and a `message.usage` object with `input_tokens`, `output_tokens`, `cache_read_input_tokens`, `cache_creation_input_tokens`, `service_tier` and `speed`, among others. `speed` is the field to watch for Ultra-fast in piece 10. The engine can attach these to each patch by reading the transcripts read-only, as plan 3.8 proposes. This also answers Fireworks question 4.

`nexus claude usage --session <path to the session .jsonl> --plain --settings-path ... --data-dir ...` prints the same split: the parent session on `claude-opus-5-5` and each subagent on `glm-5p3-flash`, with calls, tokens and an estimated cost per row.

## 4. Image tool results (stretch 1 only)

Not tested: no core piece depends on it and the image route is stretch 1. It runs before piece S1 starts. Fallback stands: the image route runs model-free and type, radius and spacing take `default` values.

## 5. Pro pass cap and Ultra-fast on `nexus claude` traffic

**Open, for Fireworks' Discord** (plan section 10, Fireworks questions 1 and 2). Fallbacks stand: small fixer packets, soak runs spread out, filming after a window reset; if Ultra-fast does not cover this traffic, the demo runs at standard speed and says so.

Part of this check is local: `CLAUDE_CODE_AUTO_MODE_SERVER` is a real Claude Code setting (present in 2.1.347; `=0` stops auto mode from asking the server to check actions). It is **not set** on the profile yet. Setting it changes a safety check on this session, so it waits for Prime's or Justin's go-ahead; plan 3.8 is corrected to say so.

## 6. What does dembrandt return for components?

Installed `dembrandt@0.47.0` (MIT). The plan's v0.40.0 reference is out of date.
- **Library entry:** the package's main export is the CLI. The library entry point is `dembrandt/extractors`, which exports `extractBranding(url, spinner, browser, options)`. The caller passes a Playwright `Browser` and an ora-style spinner. Options include `darkMode`, `mobile`, `wcag`, `screenSize`, `locale`, `navigationTimeout` and `discoverLinks`. Other subpath exports: `./dtcg`, `./dtcg-export`, `./markdown`, `./normalize`, `./colors`, `./types`, `./drift`, `./findings`, `./report`, `./brand-guide`, `./version`.
- **Playwright:** dembrandt depends on `playwright-core` 1.64.0, with `playwright` `^1.60.0` as an optional peer. The repo pins Playwright to match when the engine adds it (piece 3).
- **Components** (`Components` in `dembrandt/types`): `buttons`, `inputs`, `links`, `badges` only.
  - `ButtonStyle`: `states.{default, hover, active, focus}` (each a `CssState`: background color or image, color, border radius, padding, border, box shadow), `text`, `fontWeight`, `fontSize`, and `box`.
  - `InputStyle`: type, border, border radius, padding, `states.{default, focus}`, and `box` (null for a multi-line control).
  - `box` (`ControlBox`): `height`, `boxSizing`, `lineHeight`, `minHeight`, `derivedHeight`. This is the measured height the generator copies on pass 1.
  - `BadgeStyle`: background color, color, border radius, padding, font size, `isRounded`, `styleType`. No box geometry, so a badge's height is derived.
  - `LinkStyle`: default and hover states, font weight.
- **Not returned:** table, card, select, checkbox, switch, tabs, empty state. Fallback chosen as the plan says: those components take recipe defaults derived from `ref.space` and `ref.font.size` and tagged `derived`. A small Playwright read of computed styles for more component kinds stays optional for piece 4, only if the showcase looks generic.
- CLI flags `--dtcg`, `--design-md` and `--dark-mode` exist as the plan says.

A live extraction was not run: reference sites are chosen and locked in piece 4.

## 7. Names and flags

| Name | Result |
|---|---|
| `@base-ui/react` | Correct. v1.9.0, MIT. The older package `@base-ui-components/react` (last 1.0.0-rc.0) is the pre-1.0 name and is not used |
| `--settings-path` | Correct; applies to every `nexus claude` command |
| `--data-dir` | **Missing from the plan.** Required beside `--settings-path` |
| `--subagent`, `--sonnet` | Correct. Also available: `--opus`, `--haiku`, `--fable`, `--model`, `--base-url`; `native` means the Claude default |
| `NEXUS_CLAUDE_KEY_HELPER` | Name correct; the plan's claim about it was wrong for a claude.ai-signed-in profile (check 1) |
| `CLAUDE_CODE_AUTO_MODE_SERVER` | Correct name; not set yet (check 5) |
| `nexus claude usage --session <jsonl> --plain` | Correct; `--session` takes an id or a path. Also `--json`, `--last-n`, `--days`, `-v` |
| dembrandt library entry | `dembrandt/extractors` → `extractBranding` (check 6) |
| `@google/design.md` | v0.5.0, Apache-2.0 (from its LICENSE file; the npm metadata has no license field). Binaries `design.md` and `designmd` |
| Licenses in plan section 4 | Confirmed from npm: dembrandt MIT, Base UI MIT, React MIT, Vite MIT, Playwright Apache-2.0, `@modelcontextprotocol/sdk` MIT, culori MIT, pixelmatch ISC, postcss MIT, css-tree MIT. ffmpeg and pdf.js are stretch and not checked |
| Current versions seen | `@modelcontextprotocol/sdk` 1.32.2, React 19.3.1, Vite 8.4.3, Playwright 1.66.0 (pin to 1.64.x to match dembrandt), culori 4.0.2, pixelmatch 8.0.0, postcss 8.5.35, css-tree 3.2.1, TypeScript 7.0.2, zod 4.6.7 |

## 8. Claude account with room

A usage check across the Claude accounts at 21:15 on Dec 14: the account this profile is signed in to has the most weekly room of the Claude seats (about 79% of the week left, resetting on Dec 21 at 08:00 local, after the deadline). No change needed.

## 9. Usage proof and login

- `nexus status`: signed in to the registered Nexus account; **key expires 2026-12-22**, one day after the Dec 21 07:59 UTC deadline. Re-running `nexus login` on Friday or Saturday is still the plan, so the key never expires mid-filming or mid-upload.
- `nexus claude usage` reads `$HOME/.claude/projects` by default, so video numbers use `--session` pointed at this profile's transcript, with `--settings-path` and `--data-dir`. Confirmed working.
- The private usage proof still comes from the web Nexus Analytics dashboard (`nexus.fireworks.ai`), logged in with the registered email, redacted.

*Correction, December 18, 2026:* the rules page read on December 18 gives the deadline as Sunday, December 20 at 8:59 PM PST (Monday, December 21 at 04:59 UTC), not 07:59 UTC as written above; the key's December 22 expiry is still after it. The usage proof the rules ask for is two redacted screenshots (Analytics → Usage, then Savings). The rest of this file is the December 14 record and is unchanged.

## Fireworks questions this answers (plan section 10)

- Q3 (Pro pass allows `auto` in `--sonnet` and `--subagent`): yes, observed.
- Q4 (transcripts show the routed model per turn): yes, observed.
- Q5 (`--settings-path` keeps other profiles unchanged): yes, with `--data-dir`, observed by hash.
- Q1, Q2, Q6, Q7, Q8 stay open.
