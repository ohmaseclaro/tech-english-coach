#!/bin/sh
# Installs tech-english-coach for the coding agents found in $HOME.
#   sh install.sh                     install for every agent found
#   sh install.sh --cursor <project>  also add the Cursor project rule
#   sh install.sh --language Spanish  coach another language
#   sh install.sh --dry-run           show what would change
#   sh install.sh --uninstall         remove everything this script added
set -eu

REPO=ohmaseclaro/tech-english-coach
NAME=tech-english-coach
START="<!-- $NAME:start -->"
END="<!-- $NAME:end -->"

uninstall=0 dry=0 cursor="" language=English
while [ $# -gt 0 ]; do
  case "$1" in
    --uninstall) uninstall=1 ;;
    --dry-run) dry=1 ;;
    --cursor) cursor="${2:?--cursor needs a project folder}"; shift ;;
    --language) language="${2:?--language needs a name}"; shift ;;
    -h|--help) sed -n '2,7p' "$0"; exit 0 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
  shift
done

say() { printf '%s\n' "$*"; }
run() { if [ "$dry" = 1 ]; then say "  would: $*"; else "$@"; fi; }

src=$(cd "$(dirname "$0")" 2>/dev/null && pwd || true)
if [ ! -f "$src/skills/$NAME/snippet.md" ]; then
  src=$(mktemp -d)
  trap 'rm -rf "$src"' EXIT
  curl -fsSL "https://codeload.github.com/$REPO/tar.gz/refs/heads/main" | tar -xz -C "$src" --strip-components=1
fi
snippet=$(sed "s/English/$language/g" "$src/skills/$NAME/snippet.md")

strip_block() { # file
  [ -f "$1" ] || return 0
  awk -v s="$START" -v e="$END" '
    $0 == s { skip = 1; blank = 0; next }
    skip { if ($0 == e) skip = 0; next }
    /^[[:space:]]*$/ { blank++; next }
    { while (blank > 0) { print ""; blank-- } print }' "$1" > "$1.tec" && mv "$1.tec" "$1"
  if ! grep -q '[^[:space:]]' "$1"; then rm -f "$1"; fi
}

put_block() { # file
  if [ "$dry" = 1 ]; then say "  would: add the coaching block to $1"; return; fi
  mkdir -p "$(dirname "$1")"
  strip_block "$1"
  if [ -s "$1" ]; then printf '\n' >> "$1"; fi
  printf '%s\n%s\n%s\n' "$START" "$snippet" "$END" >> "$1"
}

put_file() { # file content
  if [ "$dry" = 1 ]; then say "  would: write $1"; return; fi
  mkdir -p "$(dirname "$1")"
  printf '%s\n' "$2" > "$1"
}

block() { # agent file
  say "$1: $2"
  if [ "$uninstall" = 1 ]; then run strip_block "$2"; else put_block "$2"; fi
}

file() { # agent file content
  say "$1: $2"
  if [ "$uninstall" = 1 ]; then run rm -f "$2"; else put_file "$2" "$3"; fi
}

# Skill: read on demand by Codex, Cursor, Gemini, OpenCode, Copilot and Windsurf.
skill_dir="$HOME/.agents/skills/$NAME"
say "skill: $skill_dir"
run rm -rf "$skill_dir"
if [ "$uninstall" = 0 ]; then
  run mkdir -p "$skill_dir"
  run cp "$src/skills/$NAME/SKILL.md" "$src/skills/$NAME/rubric.md" "$src/skills/$NAME/snippet.md" "$skill_dir/"
fi

# Always-on instruction, one per agent found.
codex="${CODEX_HOME:-$HOME/.codex}"
if [ -d "$codex" ]; then
  block codex "$codex/AGENTS.md"
  [ -f "$codex/AGENTS.override.md" ] && say "  note: $codex/AGENTS.override.md exists and hides AGENTS.md"
fi
[ -d "$HOME/.gemini" ] && block "gemini/antigravity" "$HOME/.gemini/GEMINI.md"
copilot="${COPILOT_HOME:-$HOME/.copilot}"
[ -d "$copilot" ] && block copilot "$copilot/copilot-instructions.md"
[ -d "$HOME/.devin" ] && file windsurf "$HOME/.devin/rules/$NAME.md" "---
trigger: always_on
---
$snippet"

opencode="$HOME/.config/opencode"
if [ -d "$opencode" ]; then
  # ponytail: plain opencode.json only; a .jsonc config gets a printed line instead.
  file opencode "$opencode/$NAME.md" "$snippet"
  config="$opencode/opencode.json"
  entry="$opencode/$NAME.md"
  if [ -f "$opencode/opencode.jsonc" ]; then
    say "  add \"$entry\" to \"instructions\" in $opencode/opencode.jsonc"
  elif [ "$dry" = 0 ] && command -v node >/dev/null 2>&1; then
    # shellcheck disable=SC2016
    node -e '
      const fs = require("fs"); const [config, entry, remove] = process.argv.slice(1)
      if (remove === "1" && !fs.existsSync(config)) process.exit(0)
      const json = fs.existsSync(config) ? JSON.parse(fs.readFileSync(config, "utf8")) : { $schema: "https://opencode.ai/config.json" }
      const list = (json.instructions || []).filter(item => item !== entry)
      if (remove !== "1") list.push(entry)
      if (list.length) json.instructions = list; else delete json.instructions
      fs.writeFileSync(config, JSON.stringify(json, null, 2) + "\n")' "$config" "$entry" "$uninstall"
  else
    say "  add \"$entry\" to \"instructions\" in $config"
  fi
fi

if [ -n "$cursor" ]; then
  file cursor "$cursor/.cursor/rules/$NAME.mdc" "---
description: Tech English coaching card on every message
alwaysApply: true
---
$snippet"
fi

say ""
if [ "$uninstall" = 1 ]; then
  say "Removed. In Claude Code: /plugin uninstall $NAME@$NAME"
else
  say "Claude Code (card drawn under each prompt):"
  say "  /plugin marketplace add $REPO"
  say "  /plugin install $NAME@$NAME"
  say "Cursor has no global rules file: paste skills/$NAME/snippet.md into Settings > Rules > User Rules,"
  say "  or run: sh install.sh --cursor <project folder>"
fi
