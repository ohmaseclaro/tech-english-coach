# tech-english-coach

Practice technical English while you work with a coding agent. Every prompt
you send gets a small card: a 0-100 score, the way a native engineer would
write it, your main mistakes and one tip.

```
╭──────────────────────────────────────────────────────────────────────────────╮
│ Tech English 77/100                                                          │
│ I plan to refactor this module tomorrow, can you review the code before?     │
│ • pretend → plan  "pretend" means fake; for intent use "plan"                │
│ • make a review of the code → review the code  "make a review" is a calque   │
│ Tip: "I plan to X tomorrow" is the standard way to state a future intention. │
╰──────────────────────────────────────────────────────────────────────────────╯
```

Prompts in another language get the English version and the key terms
instead of a score:

```
Tech English · in English
> Add a retry with exponential backoff to the queue consumer.
• fila → queue · consumidor → consumer · backoff exponencial → exponential backoff
```

A clean prompt gets one line, `✓ Tech English 100/100`. Slash commands, short
replies like "yes, do it", pasted logs and code get nothing.

It grades the meaning, not the chat style: lowercase, missing periods and
terse imperatives are fine. It looks for wrong words, broken grammar, vague
technical terms and false friends (it knows the common ones for Portuguese
speakers). The target language is configurable.

## Install

### Claude Code

```
/plugin marketplace add ohmaseclaro/tech-english-coach
/plugin install tech-english-coach@tech-english-coach
```

The card is drawn under your message by the plugin, graded by a small side
model (Haiku by default). Claude's own reply and context are untouched.

Options, from `/plugin configure tech-english-coach@tech-english-coach` (the defaults below apply until you set them):

| Option | Default | What it does |
|---|---|---|
| `mode` | `ui` | `ui`: card under your message, side model. `text`: Claude prints the card at the start of its reply. `off`: no card. |
| `language` | `English` | The language you are practising. |
| `model` | `haiku` | The model that grades in `ui` mode. |

Where the plugin's UI module cannot run (some IDE builds, older versions),
the plugin falls back to `text` mode by itself.

### Codex, Gemini CLI, Antigravity, Copilot CLI, OpenCode, Windsurf

```bash
curl -fsSL https://raw.githubusercontent.com/ohmaseclaro/tech-english-coach/main/install.sh | sh
```

For each agent it finds in your home folder, the installer adds a short
always-on instruction (between `tech-english-coach:start` and `:end` markers,
never touching the rest of the file) and installs the skill to
`~/.agents/skills/tech-english-coach`:

| Agent | File |
|---|---|
| Codex | `~/.codex/AGENTS.md` |
| Gemini CLI, Antigravity | `~/.gemini/GEMINI.md` |
| Copilot CLI | `~/.copilot/copilot-instructions.md` |
| OpenCode | `~/.config/opencode/tech-english-coach.md`, listed in `opencode.json` |
| Windsurf | `~/.devin/rules/tech-english-coach.md` |

Flags: `--language Spanish`, `--dry-run`, `--uninstall`. Run it again after
updating; it replaces its own block.

In these agents the card comes from the main model at the start of its reply,
so it is less consistent than the Claude plugin and uses a few hundred output
tokens per prompt.

### Cursor

Cursor has no global rules file. Either paste
[`snippet.md`](skills/tech-english-coach/snippet.md) into
Settings > Rules > User Rules, or add it to one project:

```bash
sh install.sh --cursor path/to/project
```

### Skill only

To grade a prompt only when you ask ("check my English"), copy
[`skills/tech-english-coach`](skills/tech-english-coach) into your agent's
skills folder. It follows the [Agent Skills](https://agentskills.io) format.

## What is sent where

- **Claude plugin, `ui` mode:** each prompt you type, with code blocks, logs
  and pasted text cut out and secrets redacted, goes to the grading model
  through your own Claude Code login. One call per prompt: about 2.5k input
  tokens (the rubric, cached) and up to a few hundred output tokens. The plugin
  itself stores nothing.
- **Everywhere else:** nothing is sent beyond what your agent already sends.
  The instruction adds about 1.5 KB to each prompt's context.

## Turn it off

- Claude Code: set `mode` to `off`, or `/plugin uninstall tech-english-coach@tech-english-coach`.
- Other agents: `sh install.sh --uninstall` (or the same `curl ... | sh -s -- --uninstall`).

## How it works

[`rubric.md`](skills/tech-english-coach/rubric.md) is the single source of
truth: what gets graded, what is not a mistake, the deduction table and the
card format. The score is computed from the mistakes (blocking 20, error 8,
awkward 3, capped per category), not guessed by the model, and every quoted
mistake must appear word for word in your prompt or it is dropped.

```
skills/tech-english-coach/   SKILL.md, rubric.md, snippet.md (always-on version)
hooks/coach.mjs              UserPromptSubmit hook for text mode
hooks/register.tsx           Claude Code UI module: side grading and the card
hooks/core.mjs               prose extraction, skip rules, scoring, card parsing
install.sh                   installer for the other agents
test/                        unit tests, UI tests, calibration set
```

## Development

```bash
node --test test/*.test.mjs   # core, hook and installer tests
claude plugin test .          # UI module tests
claude plugin validate .
COACH_CLI="claude -p --model haiku" node test/calibrate.mjs --verbose   # grades 26 real prompts
claude --plugin-dir .         # try it
```

The calibration run must keep at least 80% of the cases inside their
expected score band. Add a case to `test/calibration.json` when you change
the rubric.

## License

MIT
