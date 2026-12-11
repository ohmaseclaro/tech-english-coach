// UserPromptSubmit hook: adds the coaching instruction to prompts worth a card.
// In ui mode the plugin's module removes this context again and draws the card itself.
import { readFileSync } from 'node:fs'
import { skipReason } from './core.mjs'

const option = key => process.env[`CLAUDE_PLUGIN_OPTION_${key}`]

let input = ''
process.stdin.setEncoding('utf8')
process.stdin.on('data', chunk => (input += chunk))
process.stdin.on('end', () => {
  try {
    if (option('MODE') === 'off') return
    const { prompt } = JSON.parse(input)
    if (skipReason(prompt)) return
    const language = option('LANGUAGE') || 'English'
    let text = readFileSync(new URL('../skills/tech-english-coach/snippet.md', import.meta.url), 'utf8')
    if (language !== 'English') text = text.replaceAll('English', language)
    process.stdout.write(
      JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: text } }),
    )
  } catch {
    // A coach never blocks or disturbs the prompt.
  }
})
