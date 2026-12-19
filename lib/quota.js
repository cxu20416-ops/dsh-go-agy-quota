import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

/**
 * Parse tab-separated output from `agy usage`.
 * Example line:
 *   Gemini Models\tWeekly Limit Remaining\t17%\t2026-12-20T06:18:43Z
 */
export function parseAgyUsage(stdout) {
  const groups = {
    gemini: { name: 'Gemini', weekly: null, fiveHour: null },
    claudeGpt: { name: 'Claude / GPT', weekly: null, fiveHour: null },
  }
  const lines = String(stdout ?? '').split(/\r?\n/)
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    const [rawGroup = '', rawKind = '', rawPct = '', rawReset = ''] = line.split('\t')
    const groupKey = rawGroup.toLowerCase().includes('gemini')
      ? 'gemini'
      : (rawGroup.toLowerCase().includes('claude') || rawGroup.toLowerCase().includes('gpt'))
          ? 'claudeGpt'
          : null
    if (!groupKey) continue

    const pctMatch = rawPct.match(/(\d+(?:\.\d+)?)\s*%/)
    const pct = pctMatch ? Number(pctMatch[1]) : null
    const entry = {
      pct: pct === null || !Number.isFinite(pct) ? null : pct,
      pctText: pct === null || !Number.isFinite(pct) ? '--' : `${Math.round(pct)}%`,
      resetAt: rawReset.trim() || null,
    }

    const kind = rawKind.toLowerCase()
    if (kind.includes('five hour') || kind.includes('5h')) {
      groups[groupKey].fiveHour = entry
    } else if (kind.includes('weekly')) {
      groups[groupKey].weekly = entry
    }
  }
  return groups
}

/** Format an ISO reset timestamp as a short relative countdown (e.g. "3h12m", "1d4h"). */
export function formatResetCountdown(iso, nowMs = Date.now()) {
  if (!iso) return '-'
  const ts = Date.parse(iso)
  if (!Number.isFinite(ts)) return iso
  const diffMin = Math.max(0, Math.round((ts - nowMs) / 60000))
  if (diffMin < 60) return `${diffMin}m`
  const hours = Math.floor(diffMin / 60)
  const mins = diffMin % 60
  if (hours < 24) return mins > 0 ? `${hours}h${mins}m` : `${hours}h`
  const days = Math.floor(hours / 24)
  const remH = hours % 24
  return remH > 0 ? `${days}d${remH}h` : `${days}d`
}

/** Pick which quota group best matches a model name. */
export function pickActiveGroup(groups, modelName) {
  const m = String(modelName ?? '').toLowerCase()
  if (m.includes('claude') || m.includes('gpt')) return groups.claudeGpt
  return groups.gemini
}

/** Cached runner around `agy usage`. */
export function createQuotaStore({ ttlMs = 60_000, timeoutMs = 8_000, run } = {}) {
  const exec = run ?? (async () => {
    const { stdout } = await execFileAsync('agy', ['usage'], {
      timeout: timeoutMs,
      encoding: 'utf8',
    })
    return stdout
  })

  let cache = {
    groups: parseAgyUsage(''),
    updatedAt: 0,
    error: null,
  }
  let inflight = null

  async function refresh(force = false) {
    if (!force && cache.updatedAt > 0 && Date.now() - cache.updatedAt < ttlMs) {
      return cache
    }
    if (inflight) return inflight
    inflight = (async () => {
      try {
        const stdout = await exec()
        cache = {
          groups: parseAgyUsage(stdout),
          updatedAt: Date.now(),
          error: null,
        }
      } catch (err) {
        cache = {
          ...cache,
          updatedAt: Date.now(),
          error: err instanceof Error ? err.message : String(err),
        }
      } finally {
        inflight = null
      }
      return cache
    })()
    return inflight
  }

  return {
    get: () => cache,
    refresh,
  }
}
