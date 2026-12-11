// Grades test/calibration.json through a local agent CLI with the production grader prompt.
// Usage: node test/calibrate.mjs [--verbose]
// COACH_CLI overrides the command (default: "claude -p --model haiku").
import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { promisify } from 'node:util'
import { SCHEMA, cardText, graderPrompt, prose, skipReason, toCard } from '../hooks/core.mjs'

const run = promisify(execFile)
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const rubric = read('../skills/tech-english-coach/rubric.md')
const cases = JSON.parse(read('./calibration.json'))
const [cmd, ...base] = (process.env.COACH_CLI || 'claude -p --model haiku').split(' ')
const verbose = process.argv.includes('--verbose')

async function grade(text) {
  const message = prose(text)
  const { system, rules, prompt } = graderPrompt(rubric, message)
  const args = [
    ...base,
    '--tools', '',
    '--system-prompt', system,
    '--json-schema', JSON.stringify(SCHEMA),
    '--output-format', 'json',
    '--settings', '{"disableAllHooks":true}',
    '--no-session-persistence',
  ]
  const child = run(cmd, args, { cwd: tmpdir(), maxBuffer: 1 << 24, timeout: 180_000 })
  child.child.stdin.end(`${rules}\n\n${prompt}`)
  const { stdout } = await child
  const out = JSON.parse(stdout)
  return toCard(out.structured_output ?? out.result, message)
}

async function check(c) {
  const skip = skipReason(c.text)
  if (c.expect === 'skip') return { ok: Boolean(skip), got: skip ?? 'graded' }
  if (skip) return { ok: false, got: `skipped: ${skip}` }
  try {
    const card = await grade(c.text)
    const ok = c.expect === 'translate' ? card.score === null : card.score !== null && card.score >= c.expect[0] && card.score <= c.expect[1]
    return { ok, got: card.score ?? 'translated', card }
  } catch (err) {
    return { ok: false, got: `error: ${err.message.split('\n')[0]}` }
  }
}

const results = []
for (let i = 0; i < cases.length; i += 4) {
  results.push(...(await Promise.all(cases.slice(i, i + 4).map(check))))
}

let hits = 0
cases.forEach((c, i) => {
  const r = results[i]
  hits += r.ok
  const want = Array.isArray(c.expect) ? c.expect.join('-') : c.expect
  console.log(`${r.ok ? 'ok  ' : 'MISS'} ${String(r.got).padEnd(12)} want ${want.padEnd(10)} ${c.text.split('\n')[0].slice(0, 70)}`)
  if (verbose && r.card) console.log(cardText(r.card).replace(/^/gm, '       '), '\n')
})
console.log(`\n${hits}/${cases.length} in band`)
process.exit(hits / cases.length >= 0.8 ? 0 : 1)
