import { formatResetCountdown, pickActiveGroup } from './quota.js'

const WORDS = {
  zh: {
    model: '当前模型',
    fiveHour: '5h 剩余',
    weekly: '周剩余',
    geminiSection: 'Gemini 模型组',
    claudeSection: 'Claude / GPT 模型组',
    resetIn: '重置倒计时',
    updated: '更新时间',
    refresh: '刷新额度',
    copy: '复制详情',
    refreshed: '已刷新',
    copied: '已复制',
    unavailable: '暂无数据',
    strip: (label, h5, wk) => `${label} 5h:${h5} 周:${wk}`.slice(0, 24),
  },
  en: {
    model: 'Model',
    fiveHour: '5h Left',
    weekly: 'Weekly Left',
    geminiSection: 'Gemini Models',
    claudeSection: 'Claude / GPT Models',
    resetIn: 'Resets in',
    updated: 'Updated',
    refresh: 'Refresh',
    copy: 'Copy',
    refreshed: 'Refreshed',
    copied: 'Copied',
    unavailable: 'No data',
    strip: (label, h5, wk) => `${label} 5h:${h5} W:${wk}`.slice(0, 24),
  },
}

export function words(locale) {
  return typeof locale === 'string' && locale.toLowerCase().startsWith('en') ? WORDS.en : WORDS.zh
}

function fmtClock(ts) {
  if (!ts) return '-'
  const d = new Date(ts)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

/** Build the status-strip payload (text <= 24 chars). */
export function stripData(snapshot, modelName, locale) {
  const w = words(locale)
  const active = pickActiveGroup(snapshot.groups, modelName)
  const shortLabel = active.name.startsWith('Claude') ? 'C/G' : 'Gemini'
  const h5 = active.fiveHour?.pctText ?? '--'
  const wk = active.weekly?.pctText ?? '--'
  const minPct = Math.min(
    active.fiveHour?.pct ?? 100,
    active.weekly?.pct ?? 100,
  )
  const payload = {
    text: snapshot.error && !snapshot.groups.gemini.fiveHour && !snapshot.groups.gemini.weekly
      ? `${shortLabel} ${w.unavailable}`.slice(0, 24)
      : w.strip(shortLabel, h5, wk),
    icon: 'model',
  }
  if (minPct <= 15) payload.tone = 'danger'
  else if (minPct <= 30) payload.tone = 'warning'
  return payload
}

/** Fixed panel structure; values are bound via `{ $: 'data.*' }`. */
export function panelView(_scope, caps) {
  const w = words(caps?.locale)
  return {
    type: 'stack',
    children: [
      {
        type: 'row',
        children: [
          { type: 'metric', label: w.model, value: { $: 'data.model' } },
          { type: 'metric', label: w.fiveHour, value: { $: 'data.active.fiveHour' } },
          { type: 'metric', label: w.weekly, value: { $: 'data.active.weekly' } },
        ],
      },
      { type: 'text', text: w.geminiSection, tone: 'muted' },
      {
        type: 'keyValue',
        items: [
          [w.fiveHour, { $: 'data.gemini.fiveHour' }],
          [w.resetIn, { $: 'data.gemini.fiveHourReset' }],
          [w.weekly, { $: 'data.gemini.weekly' }],
          [w.resetIn, { $: 'data.gemini.weeklyReset' }],
        ],
      },
      { type: 'text', text: w.claudeSection, tone: 'muted' },
      {
        type: 'keyValue',
        items: [
          [w.fiveHour, { $: 'data.claude.fiveHour' }],
          [w.resetIn, { $: 'data.claude.fiveHourReset' }],
          [w.weekly, { $: 'data.claude.weekly' }],
          [w.resetIn, { $: 'data.claude.weeklyReset' }],
        ],
      },
      { type: 'keyValue', items: [[w.updated, { $: 'data.updated' }]] },
      { type: 'text', text: { $: 'data.status' }, tone: 'muted' },
      {
        type: 'actions',
        items: [
          { label: w.refresh, icon: 'refresh', action: 'refresh' },
          { label: w.copy, icon: 'copy', action: 'copy' },
        ],
      },
    ],
  }
}

/** Language-neutral data bound into `panelView`. */
export function panelData(snapshot, modelName, nowMs = Date.now()) {
  const g = snapshot.groups.gemini
  const c = snapshot.groups.claudeGpt
  const active = pickActiveGroup(snapshot.groups, modelName)
  return {
    model: modelName || active.name,
    active: {
      fiveHour: active.fiveHour?.pctText ?? '--',
      weekly: active.weekly?.pctText ?? '--',
    },
    gemini: {
      fiveHour: g.fiveHour?.pctText ?? '--',
      fiveHourReset: formatResetCountdown(g.fiveHour?.resetAt, nowMs),
      weekly: g.weekly?.pctText ?? '--',
      weeklyReset: formatResetCountdown(g.weekly?.resetAt, nowMs),
    },
    claude: {
      fiveHour: c.fiveHour?.pctText ?? '--',
      fiveHourReset: formatResetCountdown(c.fiveHour?.resetAt, nowMs),
      weekly: c.weekly?.pctText ?? '--',
      weeklyReset: formatResetCountdown(c.weekly?.resetAt, nowMs),
    },
    updated: fmtClock(snapshot.updatedAt),
    status: snapshot.error ? `Error: ${snapshot.error.slice(0, 80)}` : 'agy usage',
  }
}

/** Plain-text summary for clipboard copy action. */
export function summaryText(data, locale) {
  const w = words(locale)
  return [
    `${w.model}: ${data.model}`,
    `${w.geminiSection}: 5h ${data.gemini.fiveHour} (${data.gemini.fiveHourReset}) | Weekly ${data.gemini.weekly} (${data.gemini.weeklyReset})`,
    `${w.claudeSection}: 5h ${data.claude.fiveHour} (${data.claude.fiveHourReset}) | Weekly ${data.claude.weekly} (${data.claude.weeklyReset})`,
    `${w.updated}: ${data.updated}`,
  ].join('\n')
}
