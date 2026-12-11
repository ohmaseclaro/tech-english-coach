import { expect, mock, test } from 'claude-code/testing'

const REPLY = {
  inTarget: true,
  ideal: 'I plan to refactor this module tomorrow.',
  mistakes: [{ original: 'pretend', fix: 'plan', category: 'word-choice', severity: 'error', why: '"pretend" means to fake' }],
  terms: [],
  tip: '',
}

const row = (uuid: string, text: string) => ({
  uuid,
  door: 'prompt',
  origin: { kind: 'composer' },
  message: { type: 'user', role: 'user', content: [{ type: 'text', text }] },
}) as const

const view = (requestId: string, surface: 'terminal' | 'desktop') => ({
  plugin: 'tech-english-coach',
  component: 'UserMessage',
  surface,
  requestId,
  props: { text: 'x', origin: { kind: 'composer' }, isExpanded: false },
}) as const

function engine(on: Parameters<Parameters<typeof test>[1]>[1], reply: unknown) {
  const clock = mock.clock(on)
  mock.session(on)
  on('session.surfaces', () => ({ value: ['desktop'] }))
  on('fs.read', () => ({ value: 'RUBRIC' }))
  on('session.redact', (_, e) => ({ value: e.text }))
  on('model.complete', () => ({ value: { isAnswered: true, text: JSON.stringify(reply), usage: {} } }))
  return clock
}

test('a typed prompt shows a pending line, then the card', async ($, on) => {
  const clock = engine(on, REPLY)
  await $.session.append(row('u1', 'I pretend to refactor this module tomorrow'))

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount(view('u1', surface))
    expect((await ui.find({ type: 'Text', text: /grading/ }))?.text).toContain('Tech English')
    await ui.unmount()
  }
  await clock.advance(1)
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount(view('u1', surface))
    expect((await ui.find({ type: 'Text', text: /\/100/ }))?.text).toBe('Tech English 92/100')
    expect(await ui.find({ type: 'Text', text: /I plan to refactor/ })).toBeDefined()
    await ui.unmount()
  }
})

test('short replies and commands get no card', async ($, on) => {
  const clock = engine(on, REPLY)
  await $.session.append(row('u2', 'yes do it'))
  await $.session.append(row('u3', '/review the diff please now'))
  await clock.advance(1)
  for (const id of ['u2', 'u3']) {
    const ui = await $.ui.mount(view(id, 'desktop'))
    expect(await ui.find({ type: 'Text', text: /Tech English/ })).toBeUndefined()
    await ui.unmount()
  }
})

test('a broken grader reply leaves no card', async ($, on) => {
  const clock = engine(on, { nope: true })
  await $.session.append(row('u4', 'please check why the login test fails on CI'))
  await clock.advance(1)
  const ui = await $.ui.mount(view('u4', 'desktop'))
  expect(await ui.find({ type: 'Text', text: /Tech English/ })).toBeUndefined()
  await ui.unmount()
})

test('the text hook instruction is removed in ui mode', async ($, on) => {
  on('classic.UserPromptSubmit', () => ({ additionalContext: ['<!-- tech-english-coach -->\ncard rules', 'other plugin'] }))
  const result = await $.classic.UserPromptSubmit({ prompt: 'please check the login flow', permission_mode: 'default' })
  expect(result.additionalContext).toEqual(['other plugin'])
})

test('text mode keeps the instruction and draws nothing', { options: { mode: 'text' } }, async ($, on) => {
  on('classic.UserPromptSubmit', () => ({ additionalContext: ['<!-- tech-english-coach -->\ncard rules'] }))
  const result = await $.classic.UserPromptSubmit({ prompt: 'please check the login flow', permission_mode: 'default' })
  expect(result.additionalContext).toHaveLength(1)
})
