import type { BrowserContext, WebSocketRoute } from '@playwright/test'

type Filter = { '#x'?: string[] }
type Event = { tags: string[][] }

/** Stands in for the public relays, so tests need no internet and don't bother anyone. It passes events on and keeps none. */
export class FakeRelay {
  private subscriptions = new Map<WebSocketRoute, Map<string, Filter>>()

  async serve(context: BrowserContext): Promise<void> {
    await context.routeWebSocket(/^wss:/, socket => {
      const mine = new Map<string, Filter>()
      this.subscriptions.set(socket, mine)
      socket.onClose(() => void this.subscriptions.delete(socket))
      socket.onMessage(text => {
        const [type, first, filter] = JSON.parse(String(text))
        if (type === 'EVENT') {
          socket.send(JSON.stringify(['OK', first.id, true, '']))
          this.passOn(first)
        } else if (type === 'REQ') {
          mine.set(first, filter)
          socket.send(JSON.stringify(['EOSE', first]))
        } else if (type === 'CLOSE') mine.delete(first)
      })
    })
  }

  private passOn(event: Event) {
    const topics = event.tags.filter(([name]) => name === 'x').map(([, topic]) => topic)
    for (const [socket, filters] of this.subscriptions) {
      for (const [id, filter] of filters) {
        if (topics.some(topic => filter['#x']?.includes(topic))) socket.send(JSON.stringify(['EVENT', id, event]))
      }
    }
  }
}
