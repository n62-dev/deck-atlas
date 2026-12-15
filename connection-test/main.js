// Throwaway: measures how often and how fast two phones connect. Not part of the app.
import { getRelaySockets, joinRoom } from 'trystero'

const CONNECT_LIMIT = 30_000
const RECOVER_LIMIT = 20_000
const $ = id => document.getElementById(id)
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const seconds = since => ((Date.now() - since) / 1000).toFixed(1)

// ---------- what was typed and logged survives a reload, because a locked phone may drop the page ----------
for (const id of ['key', 'name', 'network']) {
  $(id).value = localStorage.getItem(id) ?? $(id).value
  $(id).addEventListener('change', () => localStorage.setItem(id, $(id).value))
}
let lines = JSON.parse(localStorage.getItem('log') ?? '[]')
function log(text) {
  lines.push(`${new Date().toLocaleTimeString('de-CH')} ${text}`)
  localStorage.setItem('log', JSON.stringify(lines))
  $('log').textContent = [...lines].reverse().join('\n')
}

// ---------- the room ----------
let room = null
let joinedAt = 0
let peers = new Map() // peer id -> { name, after }
let repeating = false

function openRelays() {
  return Object.entries(getRelaySockets()).filter(([, socket]) => socket.readyState === WebSocket.OPEN).map(([url]) => new URL(url).hostname)
}

function join() {
  joinedAt = Date.now()
  peers = new Map()
  const current = joinRoom({ appId: 'deck-atlas-connection-test', password: $('key').value.trim(), identity: 'none', relayConfig: { redundancy: 6 } }, 'test')
  room = current
  const hello = current.makeAction('hello')
  hello.onMessage(async (name, { peerId }) => {
    if (room !== current || peers.has(peerId)) return
    peers.set(peerId, { name, after: Number(seconds(joinedAt)) })
    log(`connected to ${name} after ${seconds(joinedAt)} s, ${await path(peerId)}`)
  })
  current.onPeerJoin(({ peerId }) => void hello.send($('name').value || 'phone', { target: peerId }))
  current.onPeerLeave(({ peerId }) => {
    if (room !== current) return
    log(`lost ${peers.get(peerId)?.name ?? 'someone'}`)
    peers.delete(peerId)
  })
  current.onError(error => log(`error ${error.code}: ${error.message}`))
}

async function leave() {
  const old = room
  room = null
  peers = new Map()
  await old?.leave()
}

/** How the two devices reach each other. "host" on both sides means the same network. */
async function path(peerId) {
  const stats = await room?.getPeers()[peerId]?.connection?.getStats()
  if (!stats) return 'path unknown'
  const all = new Map()
  stats.forEach(entry => all.set(entry.id, entry))
  const values = [...all.values()]
  const transport = values.find(entry => entry.type === 'transport' && entry.selectedCandidatePairId)
  const pair = all.get(transport?.selectedCandidatePairId) ?? values.find(entry => entry.type === 'candidate-pair' && entry.nominated && entry.state === 'succeeded')
  if (!pair) return 'path unknown'
  const ends = [all.get(pair.localCandidateId), all.get(pair.remoteCandidateId)]
  const vpn = ends.some(end => end?.networkType === 'vpn' || /^(100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|fd7a:115c:a1e0)/i.test(end?.address ?? ''))
  const kind = ends.map(end => end?.candidateType ?? '?').join(' to ')
  const ip = ends.some(end => end?.address?.includes(':')) ? ', IPv6' : ''
  return `path ${kind}${ip}${vpn ? ', VPN OR TAILSCALE? (then it does not count)' : ''}`
}

const answers = async () => {
  const pings = [...peers.keys()].map(id => Promise.race([room.ping(id).catch(() => null), wait(2000).then(() => null)]))
  return (await Promise.all(pings)).filter(ms => ms !== null)
}

async function reached(limit) {
  const end = Date.now() + limit
  while (Date.now() < end) {
    if ((await answers()).length > 0) return true
    await wait(200)
  }
  return false
}

// ---------- test 1: how often does it connect? ----------
const others = () => [...peers.values()]
const otherPhone = () => others().find(peer => peer.name !== 'Pi')
const median = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]

// Every attempt reloads the page, like someone opening the app. Joining again on an open page is a different thing:
// with Trystero 0.27.0 every second such attempt failed.
const loadRun = () => JSON.parse(localStorage.getItem('run') ?? 'null')

function startRun() {
  log(`--- 10 times, ${$('network').value}, ${$('name').value || 'phone'}, ${navigator.userAgent}`)
  localStorage.setItem('run', JSON.stringify({ done: 0, phone: [], pi: [] }))
  location.reload()
}

async function continueRun(run) {
  repeating = true
  await wait(1000)
  join()
  while (Date.now() - joinedAt < CONNECT_LIMIT && !otherPhone()) await wait(100)
  await wait(1500) // the Pi may be a moment behind
  run.done++
  const piPeer = others().find(peer => peer.name === 'Pi')
  if (otherPhone()) run.phone.push(otherPhone().after)
  else log(`attempt ${run.done}: no phone after ${CONNECT_LIMIT / 1000} s`)
  if (piPeer) run.pi.push(piPeer.after)
  log(`attempt ${run.done}: relays ${openRelays().join(', ') || 'none'}`)
  if (run.done < 10) {
    localStorage.setItem('run', JSON.stringify(run))
    await leave()
    return location.reload()
  }
  localStorage.removeItem('run')
  const sum = (name, times) => `${name} ${times.length}/10${times.length ? `, median ${median(times)} s, slowest ${Math.max(...times)} s` : ''}`
  log(`=== RESULT ${$('network').value}: ${sum('phone', run.phone)}${run.pi.length ? `; ${sum('Pi', run.pi)}` : ''}`)
  repeating = false
}

// ---------- test 2: how fast does it recover after the phone was locked? ----------
let hiddenAt = 0
document.addEventListener('visibilitychange', async () => {
  if (!room || repeating) return
  if (document.visibilityState === 'hidden') {
    hiddenAt = Date.now()
    return
  }
  const away = seconds(hiddenAt)
  const back = Date.now()
  log(`back after ${away} s away`)
  if (await reached(RECOVER_LIMIT)) return log(`=== RECOVERED by itself ${seconds(back)} s after ${away} s away`)
  log(`no recovery in ${RECOVER_LIMIT / 1000} s, reloading`)
  localStorage.setItem('recovery', JSON.stringify({ back, away }))
  location.reload()
})

async function continueRecovery({ back, away }) {
  localStorage.removeItem('recovery')
  join()
  log((await reached(CONNECT_LIMIT)) ? `=== RECOVERED by reloading, ${seconds(back)} s after ${away} s away` : `=== NOT RECOVERED after ${away} s away`)
}

// ---------- buttons and status ----------
$('join').onclick = async () => {
  if (!$('key').value.trim()) return $('key').focus()
  if (room) {
    await leave()
    return log('left')
  }
  join()
  log(`joined, ${$('network').value}`)
}
$('repeat').onclick = () => {
  if (!$('key').value.trim()) return $('key').focus()
  if (!repeating) startRun()
}
$('copy').onclick = async () => {
  await navigator.clipboard.writeText(lines.join('\n'))
  $('copy').textContent = 'Copied'
  setTimeout(() => ($('copy').textContent = 'Copy results'), 1500)
}
$('clear').onclick = () => {
  lines = []
  log('cleared')
}
setInterval(async () => {
  $('join').textContent = room ? 'Leave' : 'Join'
  $('join').disabled = $('repeat').disabled = repeating
  if (!room) return void ($('status').textContent = 'Not joined')
  const ms = await answers()
  const names = others().map(peer => peer.name).join(' and ')
  $('status').textContent = `${names ? `Connected to ${names}` : 'Waiting for the other phone'}${ms.length ? `, ${Math.round(Math.min(...ms))} ms` : ''}\n${openRelays().length} relays${repeating ? '\nRepeating, keep both phones open' : ''}`
}, 1000)
navigator.serviceWorker.register('./sw.js').catch(error => ($('saved').textContent = `Could not save this page: ${error.message}`))
void navigator.serviceWorker.ready.then(() => {
  $('saved').textContent = "Saved. Unplug the cable, and turn Tailscale and any other VPN off on both phones, or the result doesn't count."
})

const run = loadRun()
const recovery = JSON.parse(localStorage.getItem('recovery') ?? 'null')
if (run) void continueRun(run)
else if (recovery) void continueRecovery(recovery)
else if (lines.length) log('page opened again')
