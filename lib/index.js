import { createQuotaStore } from './quota.js'
import { panelData, panelView, stripData, summaryText, words } from './view.js'

export const name = 'dsh-go-agy-quota'

const POLL_MS = 120_000

/** Read active model name from the session when available. */
function getSessionModel(ctx, sessionId) {
  if (typeof sessionId !== 'string') return ''
  try {
    const sessions = ctx.get('sessions')
    const session = sessions?.get?.(sessionId)
    return session?.model || session?.config?.model || ''
  } catch {
    return ''
  }
}

export function apply(ctx, options = {}) {
  const store = createQuotaStore(options.store)
  const listeners = new Set()
  let timer = null

  const notifyAll = () => {
    for (const push of listeners) push()
  }

  const startPolling = () => {
    if (timer) return
    timer = setInterval(async () => {
      await store.refresh(true)
      notifyAll()
    }, options.pollMs ?? POLL_MS)
    if (typeof timer.unref === 'function') timer.unref()
  }

  const stopPollingIfIdle = () => {
    if (listeners.size === 0 && timer) {
      clearInterval(timer)
      timer = null
    }
  }

  const watch = (push) => {
    push()
    listeners.add(push)
    startPolling()
    store.refresh(false).then(() => {
      if (listeners.has(push)) push()
    })
    return () => {
      listeners.delete(push)
      stopPollingIfIdle()
    }
  }

  ctx.effect(() => () => {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
    listeners.clear()
  })

  ctx.inject(['dshGo'], (ctx) => {
    ctx.dshGo.strip('quota', (scope, emit, caps) =>
      watch(() => {
        const model = getSessionModel(ctx, scope?.sessionId)
        emit(stripData(store.get(), model, caps?.locale))
      }),
    )

    ctx.dshGo.panel('quotaPanel', {
      view: (scope, caps) => panelView(scope, caps),
      data: (scope, emit) =>
        watch(() => {
          const model = getSessionModel(ctx, scope?.sessionId)
          emit(panelData(store.get(), model))
        }),
      actions: {
        refresh: async (_scope, event) => {
          await store.refresh(true)
          notifyAll()
          return { type: 'toast', text: words(event?.locale).refreshed }
        },
        copy: (scope, event) => {
          const model = getSessionModel(ctx, scope?.sessionId)
          const data = panelData(store.get(), model)
          return [
            { type: 'copy', text: summaryText(data, event?.locale) },
            { type: 'toast', text: words(event?.locale).copied },
          ]
        },
      },
    })
  })
}
