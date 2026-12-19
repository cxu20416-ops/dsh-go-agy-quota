import assert from 'node:assert/strict'
import test from 'node:test'
import { formatResetCountdown, parseAgyUsage, pickActiveGroup } from '../lib/quota.js'
import { panelData, panelView, stripData, summaryText } from '../lib/view.js'

const SAMPLE = [
  'Gemini Models\tWeekly Limit Remaining\t17%\t2026-12-20T06:18:43Z',
  'Gemini Models\tFive Hour Limit Remaining\t94%\t2026-12-19T20:04:27Z',
  'Claude and GPT models\tWeekly Limit Remaining\t99%\t2026-12-20T17:48:40Z',
  'Claude and GPT models\tFive Hour Limit Remaining\t100%\t',
].join('\n')

test('parseAgyUsage parses both groups', () => {
  const g = parseAgyUsage(SAMPLE)
  assert.equal(g.gemini.weekly.pct, 17)
  assert.equal(g.gemini.fiveHour.pct, 94)
  assert.equal(g.claudeGpt.weekly.pct, 99)
  assert.equal(g.claudeGpt.fiveHour.pct, 100)
  assert.equal(g.claudeGpt.fiveHour.resetAt, null)
})

test('stripData stays within 24 chars', () => {
  const snap = { groups: parseAgyUsage(SAMPLE), updatedAt: Date.now(), error: null }
  const sZh = stripData(snap, 'Gemini Helium', 'zh')
  const sEn = stripData(snap, 'claude-sonnet', 'en')
  assert.ok(sZh.text.length <= 24, sZh.text)
  assert.ok(sEn.text.length <= 24, sEn.text)
  assert.equal(sZh.text, 'Gemini 5h:94% 周:17%')
  assert.equal(sEn.text, 'C/G 5h:100% W:99%')
})

test('panelView and panelData produce valid structures', () => {
  const groups = parseAgyUsage(SAMPLE)
  assert.equal(pickActiveGroup(groups, 'claude').name, 'Claude / GPT')
  assert.equal(formatResetCountdown('2026-12-19T20:04:27Z', Date.parse('2026-12-19T17:04:27Z')), '3h')
  const view = panelView({}, { locale: 'zh' })
  assert.equal(view.type, 'stack')
  const data = panelData({ groups, updatedAt: 1700000000000, error: null }, 'Gemini Helium', Date.parse('2026-12-19T17:04:27Z'))
  assert.equal(data.active.fiveHour, '94%')
  assert.equal(data.active.weekly, '17%')
  assert.ok(summaryText(data, 'zh').includes('Gemini'))
})
