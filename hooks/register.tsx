import { atom, memberOf, read, update } from 'claude-code'
import type { Register } from 'claude-code'
import type { TechEnglishCard } from '../types'
import { MARKER, graderPrompt, prose, skipReason, toCard } from './core.mjs'

const card = atom({ plugin: 'tech-english-coach', key: 'card' } as const, null)
const USER_ORIGINS = new Set(['composer', 'bridge', 'sdk'])
const PENDING_FOR_MS = 60_000

type Done = Extract<TechEnglishCard, { status: 'done' }>

export const register: Register = (on, options) => {
  if ((options.mode ?? 'ui') !== 'ui') return
  const language = String(options.language || 'English')
  const model = String(options.model || 'haiku')
  let rubric = ''

  // The text hook's instruction is for sessions without this module: drop it so there is one card.
  on('classic.UserPromptSubmit', async ($, e, next) => {
    const result = await next(e)
    const context = result.additionalContext?.filter(text => !text.includes(MARKER))
    return context ? { ...result, additionalContext: context } : result
  }).catch(($, e, next) => next(e))

  on('session.append', async ($, e, next) => {
    const stored = await next(e)
    const isTyped =
      e.door === 'prompt' &&
      e.message.type === 'user' &&
      !e.message.isMeta &&
      !e.agentId &&
      USER_ORIGINS.has(e.origin.kind)
    if (!isTyped) return stored
    const text = e.message.content
      .filter(block => block.type === 'text')
      .map(block => String(block.text))
      .join('\n')
    if (skipReason(text) || (await $.session.surfaces()).length === 0) return stored

    const member = memberOf(card, { requestId: e.uuid })
    const at = await $.clock.now()
    await update($, member, (): TechEnglishCard => ({ status: 'pending', at }))
    $.clock.after(0, async () => {
      let graded: TechEnglishCard | null = null
      try {
        rubric ||= await $.fs.read(`${$.plugin.root}/skills/tech-english-coach/rubric.md`)
        const message = await $.session.redact(prose(text))
        const { system, rules, prompt } = graderPrompt(rubric, message, language)
        const reply = await $.model.complete({
          model,
          system,
          prompt: [{ text: rules, cache: true }, { text: prompt }],
          effort: 'low',
          maxTokens: 4000,
          timeoutMs: 45_000,
        })
        if (reply.isAnswered) graded = { status: 'done', ...toCard(reply.text, message) }
      } catch {
        // No card is better than a broken one.
      }
      await update($, member, () => graded)
    })
    return stored
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    const row = await next(e)
    const value = await read($, memberOf(card, e))
    if (!value) return row
    if (value.status === 'pending' && (await $.clock.now()) - value.at > PENDING_FOR_MS) return row
    const { Box, Text } = $.ui.resolve(e)

    if (value.status === 'pending') {
      return (
        <Box flexDirection="column">
          {row}
          <Text dimColor>  Tech {language} · grading…</Text>
        </Box>
      )
    }
    if (value.score === 100) {
      return (
        <Box flexDirection="column">
          {row}
          <Text color="success">  ✓ Tech {language} 100/100</Text>
        </Box>
      )
    }

    const tone = toneOf(value)
    return (
      <Box flexDirection="column">
        {row}
        <Box flexDirection="column" borderStyle="round" borderColor={tone} paddingX={1}>
          <Text weight="bold" color={tone}>
            {value.score === null ? `Tech ${language} · in ${language}` : `Tech ${language} ${value.score}/100`}
          </Text>
          <Text>{value.ideal}</Text>
          {value.mistakes.map(m => (
            <Text>
              • <Text color="error" strikethrough>{m.original}</Text> → <Text color="success">{m.fix}</Text>
              <Text dimColor> {m.why}</Text>
            </Text>
          ))}
          {value.more > 0 && <Text dimColor>+{value.more} more</Text>}
          {value.terms.length > 0 && <Text dimColor>• {value.terms.join(' · ')}</Text>}
          {value.tip !== '' && <Text dimColor>Tip: {value.tip}</Text>}
        </Box>
      </Box>
    )
  })
}

function toneOf(value: Done) {
  if (value.score === null) return 'suggestion'
  if (value.score >= 90) return 'success'
  if (value.score >= 70) return 'warning'
  return 'error'
}
