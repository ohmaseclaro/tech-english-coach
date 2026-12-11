import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

const hook = new URL('../hooks/coach.mjs', import.meta.url).pathname
const run = (input, env = {}) => spawnSync('node', [hook], { input, env: { ...process.env, ...env }, encoding: 'utf8' })

test('a prose prompt gets the coaching instruction', () => {
  const out = run(JSON.stringify({ prompt: 'please check why the login test fails on CI' }))
  assert.equal(out.status, 0)
  const context = JSON.parse(out.stdout).hookSpecificOutput.additionalContext
  assert.match(context, /<!-- tech-english-coach -->/)
})

test('skips, off mode and bad input print nothing and exit 0', () => {
  for (const [input, env] of [
    [JSON.stringify({ prompt: 'yes' }), {}],
    [JSON.stringify({ prompt: '/review the diff please now' }), {}],
    [JSON.stringify({ prompt: 'please check why the login test fails' }), { CLAUDE_PLUGIN_OPTION_MODE: 'off' }],
    ['not json', {}],
  ]) {
    const out = run(input, env)
    assert.equal(out.status, 0)
    assert.equal(out.stdout, '')
  }
})

test('the target language replaces English', () => {
  const out = run(JSON.stringify({ prompt: 'please check why the login test fails' }), { CLAUDE_PLUGIN_OPTION_LANGUAGE: 'Spanish' })
  const context = JSON.parse(out.stdout).hookSpecificOutput.additionalContext
  assert.match(context, /Tech Spanish/)
  assert.doesNotMatch(context, /English/)
})
