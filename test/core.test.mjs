import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cardText, prose, scoreOf, skipReason, toCard } from '../hooks/core.mjs'

test('skip rules', () => {
  for (const t of ['yes', 'ok do it', '/review the diff please', '!git status', '<task-notification>done</task-notification>', '   ']) {
    assert.ok(skipReason(t), t)
  }
  assert.ok(skipReason('```\nTraceback (most recent call last):\n  File "a.py", line 3\nKeyError: 1\n```\nfix'))
  assert.ok(skipReason('x '.repeat(3000)))
  assert.equal(skipReason('can you check why the login test fails'), null)
})

test('prose drops pasted code and logs, keeps the sentence', () => {
  const p = prose('here is the error, can you fix it\n```\nboom()\n```\n2026-12-11 10:00:01 ERROR db down\n    at run (a.js:1:2)')
  assert.equal(p, 'here is the error, can you fix it …')
  assert.equal(prose('rename `getUserInfos` to `getUser`'), 'rename `getUserInfos` to `getUser`')
})

test('score uses points, category caps and the awkward cap', () => {
  const m = (category, severity) => ({ category, severity })
  assert.equal(scoreOf([]), 100)
  assert.equal(scoreOf([m('grammar', 'error'), m('word-choice', 'error')]), 84)
  assert.equal(scoreOf([m('grammar', 'blocking'), m('grammar', 'blocking')]), 65)
  assert.equal(scoreOf([1, 2, 3, 4].map(() => m('clarity', 'awkward'))), 91)
})

test('toCard drops mistakes that do not quote the message and dedupes', () => {
  const card = toCard(
    JSON.stringify({
      inTarget: true,
      ideal: 'Update the information.',
      mistakes: [
        { original: 'informations', fix: 'information', category: 'grammar', severity: 'error', why: 'uncountable' },
        { original: 'Informations', fix: 'information', category: 'grammar', severity: 'error', why: 'dup' },
        { original: 'not in text', fix: 'x', category: 'grammar', severity: 'error', why: 'invented' },
        { original: 'update', fix: 'update', category: 'clarity', severity: 'awkward', why: 'no change' },
      ],
      terms: [],
      tip: '',
    }),
    'update the informations',
  )
  assert.equal(card.score, 92)
  assert.equal(card.mistakes.length, 1)
  assert.match(cardText(card), /^Tech English 92\/100\n> Update the information\.\n• "informations" → "information": uncountable$/)
})

test('other language gets no score', () => {
  const card = toCard({ inTarget: false, ideal: 'Add a retry.', mistakes: [], terms: ['fila → queue'], tip: '' }, 'adiciona retry na fila')
  assert.equal(card.score, null)
  assert.equal(cardText(card), 'Tech English · in English\n> Add a retry.\n• fila → queue')
})

test('wrong reply shape throws', () => {
  assert.throws(() => toCard('{"score": 100}', 'x'))
  assert.throws(() => toCard('not json', 'x'))
})
