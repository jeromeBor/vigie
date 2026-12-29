import { createServer } from 'node:http'
import { Aedes } from 'aedes'
import { WebSocketServer, createWebSocketStream } from 'ws'

/** In-memory MQTT broker over WebSocket. No authentication: local demo only. */
export async function startBroker(port: number): Promise<{ close: () => Promise<void> }> {
  const broker = await Aedes.createBroker()
  const server = createServer((_, response) => response.end('Vigie MQTT broker\n'))
  const sockets = new WebSocketServer({ server })

  sockets.on('connection', (socket, request) => {
    const stream = createWebSocketStream(socket)
    // A browser tab closing abruptly is routine, not a reason to crash.
    stream.on('error', () => socket.terminate())
    broker.handle(stream, request)
  })

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, resolve)
  })

  return {
    close: () => new Promise((resolve) => {
      broker.close(() => {
        for (const socket of sockets.clients) socket.terminate()
        server.close(() => resolve())
      })
    }),
  }
}
