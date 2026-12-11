import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const script = new URL('../install.sh', import.meta.url).pathname
const sh = (home, ...args) => {
  const out = spawnSync('sh', [script, ...args], { env: { ...process.env, HOME: home, CODEX_HOME: '', COPILOT_HOME: '' }, encoding: 'utf8' })
  assert.equal(out.status, 0, out.stderr)
  return out.stdout
}
const read = path => readFileSync(path, 'utf8')
const blocks = text => text.split('<!-- tech-english-coach:start -->').length - 1

test('install is idempotent and uninstall restores what was there', () => {
  const home = mkdtempSync(join(tmpdir(), 'tec-'))
  const project = mkdtempSync(join(tmpdir(), 'tec-project-'))
  for (const dir of ['.codex', '.gemini', '.config/opencode']) mkdirSync(join(home, dir), { recursive: true })
  writeFileSync(join(home, '.codex/AGENTS.md'), '# Mine\n\nKeep this.\n')
  writeFileSync(join(home, '.config/opencode/opencode.json'), '{"model":"x","instructions":["a.md"]}')
  const env = { ...process.env, HOME: home }
  delete env.CODEX_HOME

  sh(home, '--cursor', project)
  sh(home, '--cursor', project, '--language', 'Spanish')

  const agents = read(join(home, '.codex/AGENTS.md'))
  assert.equal(blocks(agents), 1)
  assert.match(agents, /^# Mine\n\nKeep this\.\n/)
  assert.match(agents, /Tech Spanish/)
  assert.equal(blocks(read(join(home, '.gemini/GEMINI.md'))), 1)
  assert.ok(existsSync(join(home, '.agents/skills/tech-english-coach/rubric.md')))
  assert.match(read(join(project, '.cursor/rules/tech-english-coach.mdc')), /alwaysApply: true/)
  const config = JSON.parse(read(join(home, '.config/opencode/opencode.json')))
  assert.deepEqual(config.instructions, ['a.md', join(home, '.config/opencode/tech-english-coach.md')])
  assert.equal(existsSync(join(home, '.copilot')), false)

  sh(home, '--uninstall', '--cursor', project)
  assert.equal(read(join(home, '.codex/AGENTS.md')), '# Mine\n\nKeep this.\n')
  assert.equal(existsSync(join(home, '.gemini/GEMINI.md')), false)
  assert.equal(existsSync(join(home, '.agents/skills/tech-english-coach')), false)
  assert.equal(existsSync(join(project, '.cursor/rules/tech-english-coach.mdc')), false)
  assert.deepEqual(JSON.parse(read(join(home, '.config/opencode/opencode.json'))), { model: 'x', instructions: ['a.md'] })
})

test('dry run changes nothing', () => {
  const home = mkdtempSync(join(tmpdir(), 'tec-'))
  mkdirSync(join(home, '.codex'))
  const out = sh(home, '--dry-run')
  assert.match(out, /would: add the coaching block/)
  assert.equal(existsSync(join(home, '.codex/AGENTS.md')), false)
  assert.equal(existsSync(join(home, '.agents')), false)
})
