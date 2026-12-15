// The always-on peer for the connection test: node pi.mjs <test word>
import { joinRoom } from 'trystero'
import { RTCPeerConnection } from 'werift'

const password = process.argv[2]
if (!password) {
  console.error('Usage: node pi.mjs <test word>')
  process.exit(1)
}
const log = text => console.log(new Date().toLocaleTimeString('de-CH'), text)

const room = joinRoom({ appId: 'deck-atlas-connection-test', password, identity: 'none', relayConfig: { redundancy: 6 }, rtcPolyfill: RTCPeerConnection }, 'test')
const hello = room.makeAction('hello')
hello.onMessage(name => log(`connected to ${name}`))
room.onPeerJoin(({ peerId }) => void hello.send('Pi', { target: peerId }))
room.onPeerLeave(() => log('someone left'))
room.onError(error => log(`error ${error.code}: ${error.message}`))
log('waiting')
