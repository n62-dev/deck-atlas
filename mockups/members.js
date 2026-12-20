// members.html: clickable screens for the members update (docs/members-design.md). Everything is made up and self-contained.
// Each screen is a list of steps; a step draws what each side (a device) sees. Buttons carry data-go="screen:step" (and data-side),
// data-act="name" for the rest. The bar at the top is only for the mockup.
;(() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const ICON = {
    back: '<path d="M15 18l-6-6 6-6"/>', chev: '<path d="M9 18l6-6-6-6"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    check: '<path d="M5 12l5 5 9-10"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>', warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/>', qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM20 14v6h-3"/>',
  }
  const svg = (n, extra = '') => `<svg class="icon ${extra}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`

  // ---------- state ----------
  /** A passkey on the admin's list: the device's own, or a security key the admin named. */
  const DEVICE_KEY = () => ({ name: 'Passkey on this device', kind: 'device' })
  const SEC_KEY = name => ({ name, kind: 'key' })
  const fresh = () => ({
    screen: 'start', step: 0, side: 'admin', pair: false, panel: null, stub: false, lock: null, open: {},
    flags: { added: false, server: false }, addedText: '', passkeys: [DEVICE_KEY()], people: PEOPLE.map(p => ({ ...p })), devices: DEVICES.map(d => ({ ...d })),
    removed: REMOVED.map(r => ({ ...r })), waiting: [], dropTarget: null, lastDropped: '', target: 'd3', source: 'today', lastRemoved: 'Caspian’s tablet', lastWaiting: '3 edits from Fenn were added.',
    f: { gname: GROUP, myname: ADMIN, rc: '', copied: false, devKey: false, keys: [], keyName: '', newKeyName: '', player: 'Tobin', typing: false, newPlayer: '', label: 'tablet', label0: 'main', serverCode: '', serverLabel: '' },
  })
  let S = fresh()

  // ---------- helpers ----------
  const players = () => S.people.map(p => p.name)
  const devicesOf = who => S.devices.filter(d => d.who === who)
  /** A device's name in lists: the player, plus the label only where the player has two or more devices. */
  const devName = d => (devicesOf(d.who).length > 1 && d.label ? `${d.who} · ${d.label}` : d.who)
  /** For a sentence: "Tobin’s tablet", else "Tobin’s device". */
  const devOwn = d => `${d.who}’s ${devicesOf(d.who).length > 1 && d.label ? d.label : 'device'}`
  /** The server's label (required), as the admin typed it. */
  const serverName = () => S.f.serverLabel.trim() || 'hall'
  /** " with the lock" only where the list has a passkey; without one the admin device signs alone. */
  const withLock = () => (S.passkeys.length ? ' with the lock' : '')
  const hasKind = k => S.passkeys.some(p => p.kind === k)
  const passkeyCount = () => `${S.passkeys.length} ${S.passkeys.length === 1 ? 'passkey' : 'passkeys'}`
  const chosen = () => (S.f.typing ? S.f.newPlayer.trim() || 'New player' : S.f.player)
  const groups = (s, n) => s.match(new RegExp(`.{1,${n}}`, 'g')) ?? []
  function seeded(seed) {
    let h = 1779033703
    for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 3432918353), (h = (h << 13) | (h >>> 19))
    return () => ((h = Math.imul(h ^ (h >>> 16), 2246822507)), (h = Math.imul(h ^ (h >>> 13), 3266489909)), ((h ^= h >>> 16) >>> 0) / 4294967296)
  }
  function longCode(seed) {
    const r = seeded(seed), a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    return Array.from({ length: 96 }, () => a[Math.floor(r() * 32)]).join('')
  }
  function qr(seed) {
    const n = 25, r = seeded(seed), cell = Array.from({ length: n }, () => Array(n).fill(0))
    const finder = (x, y) => { for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; cell[Y][X] = i >= 0 && i < 7 && j >= 0 && j < 7 && (i === 0 || i === 6 || j === 0 || j === 6 || (i > 1 && i < 5 && j > 1 && j < 5)) ? 1 : 0 } }
    const free = (x, y) => !((x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9))
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (free(x, y)) cell[y][x] = r() < 0.48 ? 1 : 0
    finder(0, 0); finder(n - 7, 0); finder(0, n - 7)
    let d = ''
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (cell[y][x]) d += `M${x} ${y}h1v1h-1z`
    return `<div class="qrbox"><svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path d="${d}" fill="#0b0d10"/></svg></div>`
  }

  // ---------- parts of a screen ----------
  const top = (title, o = {}) => `<div class="top-bar"><button type="button" class="back" data-act="back">${svg('back')}${o.back ?? 'Back'}</button><h2>${esc(title)}</h2></div>`
  const head = t => `<h2 class="kit-head">${esc(t)}</h2>`
  const hint = t => `<p class="hint">${t}</p>`
  const result = (t, kind = '') => `<div role="status" class="settings-result ${kind}">${svg(kind === 'problem' ? 'warn' : kind === 'good' ? 'check' : 'info')}<span>${t}</span></div>`
  const btn = (label, o = {}) => {
    const cls = ['kit-button', o.kind, o.wide ? 'wide' : ''].filter(Boolean).join(' ')
    const at = [o.go && `data-go="${o.go}"`, o.side && `data-side="${o.side}"`, o.act && `data-act="${o.act}"`, o.arg && `data-arg="${esc(o.arg)}"`, o.need && `data-need="${o.need}"`, o.off && 'disabled', o.id && `id="${o.id}"`].filter(Boolean).join(' ')
    return `<button type="button" class="${cls}" ${at}>${label}</button>`
  }
  const field = (key, o = {}) => `<input class="kit-field" data-field="${key}" value="${esc(S.f[key])}" placeholder="${esc(o.ph ?? '')}" maxlength="${o.max ?? 60}" autocomplete="off" ${o.invalid ? 'aria-invalid="true"' : ''}>`
  const row = (label, o = {}) => `<button type="button" class="settings-row settings-item" ${o.go ? `data-go="${o.go}"` : ''} ${o.act ? `data-act="${o.act}"` : ''}><span class="label">${label}${o.sub ? `<small>${o.sub}</small>` : ''}</span>${o.value ? `<span class="value">${o.value}</span>` : ''}${svg('chev')}</button>`
  const ghost = t => `<p class="stub">${t}</p>`
  const codeBlock = (code, small) => `<div class="codegroups ${small ? 'small' : ''}">${groups(code, 4).map(g => `<span>${g}</span>`).join('')}</div>`
  const stripe = (i, n) => `<div class="steps">${Array.from({ length: n }, (_, k) => `<i class="${k <= i ? 'done' : ''}"></i>`).join('')}</div>`
  const fold = (id, label, count, inner) => `<details class="fold" data-fold="${id}" ${S.open[id] ? 'open' : ''}><summary>${label} <span class="number">${count}</span>${svg('chev', 'chevron')}</summary><div class="inside">${inner}</div></details>`
  const sign = (label, text, dest, o = {}) => btn(label, { kind: o.kind ?? 'primary', wide: o.wide ?? true, act: 'sign', need: o.need, off: o.off, arg: JSON.stringify({ text, dest, apply: o.apply, set: o.set, make: o.make, key: o.key }) })
  const confirmCard = (title, line, safe, action) => `<div class="confirm"><div class="confirm-title">${title}</div><p class="confirm-line">${line}</p><div class="confirm-buttons">${safe}${action}</div></div>`
  const checkBlock = (label, code, other) => `<div class="checkcode"><small>${label}</small>${other ? groups(code, 5).map((g, i) => (g !== groups(other, 5)[i] ? `<span class="diff">${g}</span>` : g)).join('') : code}</div>`
  /** The note that names the listed devices that were away and now scan in with the admin. */
  const awayNote = () => {
    const names = [...new Set(S.devices.filter(d => d.away).map(d => d.who))]
    if (!names.length) return ''
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
    return result(`${list} ${names.length > 1 ? 'were' : 'was'} away. ${names.length > 1 ? 'They scan' : 'It scans'} in with ${ADMIN} to get the new group secret.`, 'problem')
  }
  /** The red line of an admin panel whose list has no passkey, with the blue way to add one. */
  const noPasskey = () => `<div class="redline">Admin actions: no passkey</div>${sign('Add a passkey', 'Set up this device’s passkey.', 'group:0', { apply: 'addPasskey', make: true })}`
  /** Labels of the add step: asked for only where the player ends up with two or more devices, and then for both. */
  const existingOf = () => (S.f.typing ? [] : devicesOf(S.f.player))
  const labelNeeds = () => (existingOf().length === 1 ? 'label0,label' : existingOf().length > 1 ? 'label' : undefined)
  function labels() {
    const n = existingOf().length
    if (!n) return `<div class="settings-form">${hint('A label is asked for only when a player has two or more devices.')}</div>`
    const one = `<label>Label for the new device</label><div class="fieldline">${field('label', { ph: 'For example tablet', max: 20 })}</div>`
    const old = `<label>Label for ${esc(S.f.player)}’s current device</label><div class="fieldline">${field('label0', { ph: 'For example main', max: 20 })}</div>`
    return `<div class="settings-form">${n === 1 ? old : ''}${one}${hint(n === 1 ? `${esc(S.f.player)} gets a second device, so both are labelled. Labels tell them apart in the admin panel.` : `${esc(S.f.player)} has ${n} devices already. A label tells them apart in the admin panel.`)}</div>`
  }
  /** The waiting edits a drop is about; the made-up ones when none exist yet. */
  const dropW = () => S.waiting.find(w => w.id === S.dropTarget) ?? S.waiting[0] ?? WAITING[0]
  const waiting = () => (S.waiting.length ? `${S.waiting.reduce((a, w) => a + w.n, 0)} waiting edits from ${S.waiting.length === 1 ? S.waiting[0].who : `${S.waiting.length} devices`}` : '')

  // ---------- the group's page ----------
  function groupPage(role, o = {}) {
    const admin = role === 'admin', me = o.me ?? (admin ? 'Wren' : 'Isolde')
    const people = o.alone ? [{ name: 'Wren', online: true }] : S.people
    const person = p => `<div class="person"><span class="dot ${p.online || p.name === me ? 'on' : ''}"></span><b>${esc(p.name)}</b>${p.name === ADMIN ? '<span class="tag admin">admin</span>' : ''}${p.name === me ? '<span class="tag">you</span>' : ''}<span class="state">${p.online || p.name === me ? 'online' : 'not online'}</span></div>`
    let h = top(o.started ? `${GROUP} is ready` : GROUP)
    if (S.flags.added && !o.started) h += result(`<b>${esc(S.addedText)}</b>`)
    h += o.started
      ? hint('Adding and removing devices, waiting edits, passkeys and a Fresh start are in the admin panel below.')
      : admin ? hint('You are the admin.') : hint(`<b>${ADMIN}</b> is the admin. Tell ${ADMIN} when something looks wrong.`)
    if (S.flags.server && !o.alone) h += `<div class="serverline"><span class="dot on"></span><span><b>${esc(serverName())}</b> is online, a server that keeps the data in sync</span></div>`
    h += head('People') + people.map(person).join('')
    if (!o.alone && S.removed.length) h += fold('removed', 'Removed', S.removed.length, S.removed.map(r => `<p>${esc(r.who)}, removed ${esc(r.when)}</p>`).join(''))
    if (admin) {
      h += head('Admin panel')
      if (!S.passkeys.length) h += noPasskey()
      h += row('Add a device', { go: 'add:0' }) + row('Add a server', { go: 'server:0' })
      h += row('Remove a device', { go: 'remove:0', value: o.alone ? '1 device' : `${S.devices.length + (S.flags.server ? 1 : 0)} devices` })
      if (S.waiting.length && !o.alone) h += row(esc(waiting()), { go: 'waiting:0' })
      h += row('Passkeys', { go: 'passkeys:0', value: S.passkeys.length ? passkeyCount() : 'none' })
      h += row('Fresh start', { go: 'fresh:0' })
    }
    if (o.started) h += `<div class="settings-actions">${btn('Add your decks', { kind: 'primary' })}${btn('Add a device', { go: 'add:0' })}</div>`
    h += ghost('… your name, Share (Wi-Fi, a file, the connection log) and Leave the group stay as today …')
    return `<div class="settings">${h}</div>`
  }
  const settingsStub = () => `<div class="settings">${top('Settings')}${row('Group', { go: 'group:0', value: GROUP })}${ghost('… Battlefield, Display, Game types and the other topics stay as today …')}${hint('The result box is gone; it stays only until Settings is left.')}</div>`

  // ---------- the screens ----------
  const SCREENS = []
  const add = def => SCREENS.push(def)

  add({
    id: 'start', title: 'Starting a group', steps: [
      { cap: 'The group’s name.', view: () => `<div class="settings">${top('Start a group')}${stripe(0, 5)}<form class="settings-form" onsubmit="return false"><label>The group’s name</label><div class="fieldline">${field('gname', { ph: GROUP, max: 40 })}</div>${hint('Everyone in the group sees it. It can be renamed later.')}${btn('Next', { kind: 'primary', wide: true, go: 'start:1', need: 'gname' })}</form></div>` },
      { cap: 'Your name; you become the admin.', view: () => `<div class="settings">${top('Start a group')}${stripe(1, 5)}${head(S.f.gname || GROUP)}<form class="settings-form" onsubmit="return false"><label>Your name</label><div class="fieldline">${field('myname', { ph: ADMIN, max: 40 })}</div>${hint('You are the group’s first player and its admin.')}${btn('Next', { kind: 'primary', wide: true, go: 'start:2', need: 'myname' })}${btn('Back', { kind: 'quiet', wide: true, go: 'start:0' })}</form></div>` },
      { cap: 'The recovery code is shown once. The admin has to paste or type the whole code back before going on (it is kept in a password manager). Try a wrong code, or use the mock shortcut.', view: () => `<div class="settings">${top('Recovery code')}${stripe(2, 5)}${hint('Save this code in your password manager. It is shown once. If your admin device and its passkeys are lost, it makes a new admin.')}${codeBlock(RECOVERY)}<div class="settings-actions">${btn(`${svg('copy')}${S.f.copied ? 'Copied' : 'Copy the code'}`, { act: 'copyCode' })}</div><form class="settings-form" onsubmit="return false"><label>Paste or type the whole code</label><div class="fieldline">${field('rc', { ph: 'Whole code', max: 40 })}</div><p id="rcstate"></p>${btn('Next', { kind: 'primary', wide: true, go: 'start:3', need: 'rc', id: 'rcnext' })}</form><div class="mockonly"><span class="mocklabel">Mock only</span><button type="button" data-act="fillRc">Paste the right code</button><button type="button" data-act="wrongRc">Paste a wrong code</button></div></div>` },
      { cap: 'Then the passkey: this device’s own is the default (password manager, fingerprint or PIN). “Use security keys instead” goes to the next step. The grey link skips the passkey.', view: () => `<div class="settings">${top('Passkeys')}${stripe(3, 5)}${hint('A passkey signs every admin action. Use this device’s own, or security keys instead.')}${S.f.devKey ? `<div class="card"><div class="listrow"><span class="grow"><b>Passkey on this device</b><small>Set up</small></span>${svg('check')}</div></div>${btn('Start', { kind: 'primary', wide: true, act: 'startWith' })}` : `${sign('Set up a passkey on this device', 'Set up this device’s passkey.', 'start:3', { set: 'devKey', make: true })}${btn('Use security keys instead', { kind: 'quiet', wide: true, go: 'start:4' })}${btn('Start without a passkey', { kind: 'greylink', wide: true, go: 'start:5' })}`}<div class="mockonly"><span class="mocklabel">Mock only</span><button type="button" data-act="fillKeys">Show two security keys added</button></div></div>` },
      { cap: 'Security keys instead: the admin names each one (up to 20 characters) and touches it. Two are advised, one as a spare. No device passkey is listed then.', view: () => `<div class="settings">${top('Security keys')}${stripe(3, 5)}${hint('Security keys replace this device’s passkey. Add two, and keep one as a spare.')}${S.f.keys.length ? `<div class="card">${S.f.keys.map(k => `<div class="listrow"><span class="grow"><b>${esc(k)}</b><small>Added</small></span>${svg('check')}</div>`).join('')}</div>` : ''}<form class="settings-form" onsubmit="return false"><label>Name</label><div class="fieldline">${field('newKeyName', { ph: 'For example YubiKey A', max: 20 })}</div>${sign('Add a security key', 'Touch the security key to add it.', 'start:4', { apply: 'addStartKey', key: true, kind: '', need: 'newKeyName' })}</form>${S.f.keys.length === 1 ? hint('With one key only, a lost key leaves just the recovery code.') : ''}${btn('Start', { kind: 'primary', wide: true, act: 'startWith', off: !S.f.keys.length })}${btn('Back', { kind: 'quiet', wide: true, go: 'start:3' })}</div>` },
      { cap: 'The grey link opens the kit’s question: the safe choice (set up a passkey) is the main button with the focus; the risky one is red.', view: () => `<div class="settings">${top('Passkeys')}${stripe(3, 5)}${confirmCard('Start without a passkey', 'Anyone who has this device unlocked, or harmful software on it, can add or remove devices. Your recovery code can undo that. You can add a passkey later in the admin panel.', btn('Set up a passkey', { kind: 'primary', go: 'start:3' }), btn('Start without one', { kind: 'red', act: 'startWithout' }))}</div>` },
      { cap: 'The group is ready. One short line points to the admin panel.', view: () => groupPage('admin', { started: true, alone: true }) },
    ],
  })

  const NEW = 'New device', ADM = `${ADMIN}, admin`
  add({
    id: 'add', title: 'Adding a device', sides: [['admin', ADM], ['new', NEW], ['other', 'Isolde']], steps: [
      { acts: 'admin', cap: 'First scan: the new device shows only its code (“Scan in”, nothing typed there). The admin scans it.', view: s => s === 'new'
        ? `<div class="settings">${top('Scan in')}${qr('new-device')}${hint('Show this code to the admin of the group. It is of no use to anyone else.')}<div class="settings-actions">${btn('Join by text', { kind: 'quiet', go: 'text:0', side: 'new' })}</div></div>`
        : `<div class="settings">${top('Add a device')}<div class="camera"><span>Scan the code on the new device</span></div>${hint('On the new device, open Settings and tap Scan in.')}<div class="mockonly"><span class="mocklabel">Mock only</span><button type="button" data-go="add:1">Scan it</button></div></div>` },
      { acts: 'new', cap: 'Second scan, the other direction: the admin shows a code and the new device scans it.', view: s => s === 'new'
        ? `<div class="settings">${top('Scan in')}<div class="camera"><span>Scan the admin’s code</span></div>${hint('The admin’s device shows a code.')}<div class="mockonly"><span class="mocklabel">Mock only</span><button type="button" data-go="add:2">Scan it</button></div></div>`
        : `<div class="settings">${top('Add a device')}${qr('wren-device')}${hint('Let the new device scan this code.')}</div>` },
      { acts: 'new', cap: 'The new device shows the group and the admin, then joins. It is the only thing the new device decides.', view: s => s === 'new'
        ? `<div class="settings">${top('Scan in')}<div class="card"><h3>${GROUP}</h3><p>Admin: ${ADMIN}</p></div>${btn(`Join ${GROUP}`, { kind: 'primary', wide: true, go: 'add:3' })}${btn('Cancel', { kind: 'quiet', wide: true, go: 'add:0', side: 'new' })}</div>`
        : `<div class="settings">${top('Add a device')}<div class="card"><h3>The new device scanned your code</h3><p>Waiting for it to join.</p><div class="progress"><i></i></div></div></div>` },
      { acts: 'admin', cap: 'The admin picks the player (or types a new one), may add a label, and signs with the lock.', view: s => {
          if (s !== 'admin') return `<div class="settings">${top('Scan in')}<div class="card"><h3>${GROUP}</h3><p>Waiting for ${ADMIN} to add this device.</p><div class="progress"><i></i></div></div></div>`
          return `<div class="settings">${top('Add a device')}${head('Player')}<div class="chips on-card">${S.people.map(p => `<button type="button" class="kit-chip" aria-pressed="${!S.f.typing && S.f.player === p.name}" data-act="pickPlayer" data-arg="${esc(p.name)}">${esc(p.name)}</button>`).join('')}<button type="button" class="kit-chip" aria-pressed="${S.f.typing}" data-act="newPlayer">+ New player</button></div>${S.f.typing ? `<div class="settings-form"><div class="fieldline">${field('newPlayer', { ph: 'Name', max: 40 })}</div></div>` : ''}${labels()}${sign(`Add${withLock()}`, `Add a device for ${chosen()}.`, 'add:4', { apply: 'addDevice', need: labelNeeds() })}</div>`
        } },
      { acts: 'admin', groupPage: true, cap: 'Added. A result box on the group’s page, for the admin, the new device and everyone else, until Settings is left. Switch the side to see each.', view: s => {
          if (s === 'new') return groupPage('member', { me: chosen() })
          return groupPage(s === 'other' ? 'member' : 'admin')
        } },
    ],
  })

  add({
    id: 'text', title: 'Joining by text', sides: [['admin', ADM], ['new', NEW]], steps: [
      { acts: 'new', cap: 'For a device without a camera: each side shows its code as text, copies it over, pastes the other’s.', view: s => s === 'new'
        ? `<div class="settings">${top('Scan in')}${head('Join by text')}${hint('Your code. Send it to the admin.')}${codeBlock(longCode('new-device'), true)}<div class="settings-actions">${btn(`${svg('copy')}Copy my code`)}</div><form class="settings-form" onsubmit="return false"><label>The admin’s code</label><div class="fieldline"><textarea class="kit-field" rows="2" placeholder="Paste the code"></textarea></div>${btn('Show the check code', { kind: 'primary', wide: true, go: 'text:1' })}</form></div>`
        : `<div class="settings">${top('Add a device')}${head('Join by text')}<form class="settings-form" onsubmit="return false"><label>The new device’s code</label><div class="fieldline"><textarea class="kit-field" rows="2" placeholder="Paste the code"></textarea></div></form>${hint('Your code. Send it to the new device.')}${codeBlock(longCode('wren-device'), true)}<div class="settings-actions">${btn(`${svg('copy')}Copy my code`)}</div>${btn('Show the check code', { kind: 'primary', wide: true, go: 'text:1' })}</div>` },
      { cap: 'Both sides show the same check code (16 characters). Two people read it out over a video call. Go on only if it matches.', view: s => `<div class="settings">${top(s === 'new' ? 'Scan in' : 'Add a device')}${head('Check code')}${checkBlock('Read it out to the other side', CHECK)}${hint('Do this over a video call. Go on only if both codes are the same. Anyone who swapped a code on the way shows a different one.')}${btn('Matches', { kind: 'primary', wide: true, go: s === 'new' ? 'add:2' : 'add:3', side: s })}${btn('Does not match', { kind: 'red', wide: true, go: 'text:2', side: s })}</div>` },
      { cap: 'A mismatch: both stop, nothing was added or shared.', view: s => `<div class="settings">${top(s === 'new' ? 'Scan in' : 'Add a device')}${result('<b>The check codes differ.</b> Stop here. Nothing was added and nothing was shared.', 'problem')}${checkBlock('This device shows', s === 'new' ? CHECK : CHECK_OTHER, s === 'new' ? CHECK_OTHER : CHECK)}${hint('Someone may have swapped a code on the way. Start again, or scan side by side instead.')}${btn('Start again', { kind: 'primary', wide: true, go: 'text:0', side: s })}${btn('Close', { kind: 'quiet', wide: true, go: s === 'new' ? 'notlisted:0' : 'group:0', side: s === 'new' ? 'new' : 'admin' })}</div>` },
    ],
  })

  add({
    id: 'group', title: 'The group’s page', sides: [['admin', 'Wren, admin'], ['member', 'Isolde, member']], steps: [
      { groupPage: true, cap: 'People online by name, once per person; the server as a green dot, never a person; the Removed fold for all; the admin panel only on the admin’s device. Back leaves to Settings and clears the result box.', mock: true, view: s => groupPage(s) },
    ],
  })

  add({
    id: 'remove', title: 'Removing a device', sides: [['admin', ADM]], steps: [
      { cap: 'Admin panel, Remove a device: every device is listed here, and only here.', view: () => `<div class="settings">${top('Remove a device')}${S.devices.filter(d => d.id !== 'd1').map(d => `<button type="button" class="listrow" data-act="pickRemove" data-arg="${d.id}"><span class="grow"><b>${esc(devName(d))}</b><small>${d.away ? 'Not online' : 'Online'}</small></span>${svg('chev')}</button>`).join('')}${S.flags.server ? `<button type="button" class="listrow" data-act="pickRemove" data-arg="server"><span class="grow"><b>${esc(serverName())}</b><small>Server, online</small></span>${svg('chev')}</button>` : ''}</div>` },
      { cap: 'What stays, what is made new, then the lock.', view: () => {
          const d = S.target === 'server' ? { who: 'Server', label: '' } : S.devices.find(x => x.id === S.target) ?? S.devices[2]
          const name = d.who === 'Server' ? 'the server' : devOwn(d), last = d.who !== 'Server' && devicesOf(d.who).length === 1
          return `<div class="settings">${top(`Remove ${name}`)}<div class="card"><p>Games, decks and players stay.</p><p>${last ? `${esc(d.who)} has no other device and becomes a guest.` : d.who === 'Server' ? 'Nobody is in the room to keep the data in sync until a server is added again.' : `${esc(d.who)} keeps the other device.`}</p><p>Everyone else gets a new group secret. Devices that are away get it when they scan in with ${ADMIN}.</p></div>${sign(`Remove ${name}`, `Remove ${name}.`, 'remove:2', { kind: 'red', apply: 'removeDevice' })}${btn('Back', { kind: 'quiet', wide: true, go: 'remove:0' })}</div>`
        } },
      { cap: 'Done. Devices that were away are named; edits the removed device had not shared become “waiting edits”.', view: () => `<div class="settings">${top('Remove a device')}${result(`<b>${esc(S.lastRemoved)} was removed.</b>`, 'good')}${awayNote()}${S.waiting.length ? result(`${esc(waiting())}. Add them in the admin panel, or leave them.`) : ''}<div class="settings-actions">${btn('Back to the group', { kind: 'primary', go: 'group:0', side: 'admin' })}${S.waiting.length ? btn('Waiting edits', { go: 'waiting:0' }) : ''}</div></div>` },
    ],
  })

  add({
    id: 'waiting', title: 'Waiting edits', sides: [['admin', ADM]], steps: [
      { cap: 'An admin-panel row only while some exist, one per device: all or nothing. Add them, drop them (red, it removes), or leave the row.', mock: true, view: () => `<div class="settings">${top('Waiting edits')}${hint('Edits that a removed device made and the admin had not got yet, for example last night’s game.')}${S.waiting.length ? S.waiting.map(w => `<div class="card"><h3>${w.n} waiting edits from ${esc(w.who)}</h3><p>${esc(w.what)}.</p><div class="settings-actions">${sign(`Add the ${w.n} edits`, `Add ${w.n} edits from ${w.who}.`, 'waiting:1', { apply: `addWaiting:${w.id}`, wide: false })}${btn('Drop them', { kind: 'red', act: 'askDrop', arg: w.id })}${btn('Leave them', { kind: 'quiet', go: 'group:0', side: 'admin' })}</div></div>`).join('') : `<p class="empty">No waiting edits.</p>`}<div class="mockonly"><span class="mocklabel">Mock only</span><button type="button" data-act="seedWaiting">Show a waiting edits row</button></div></div>` },
      { cap: 'Added; the row is gone.', view: () => `<div class="settings">${top('Waiting edits')}${result(`<b>${esc(S.lastWaiting)}</b>`, 'good')}${btn('Back to the group', { kind: 'primary', wide: true, go: 'group:0', side: 'admin' })}</div>` },
      { cap: 'Drop them asks first, in the kit’s question. A list change (dropped): the passkey is asked for when the list has one.', view: () => { const w = dropW(); return `<div class="settings">${top('Waiting edits')}${confirmCard('Drop them', `The ${w.n} waiting edits from ${esc(w.who)} are left out of the group for good.${S.passkeys.length ? ' Your passkey is needed.' : ''}`, btn('Cancel', { kind: 'primary', go: 'waiting:0' }), sign('Drop them', `Drop ${w.n} edits from ${w.who}.`, 'waiting:3', { kind: 'red', wide: false, apply: `dropWaiting:${w.id}` }))}</div>` } },
      { cap: 'Dropped; the row is gone.', view: () => `<div class="settings">${top('Waiting edits')}${result(`<b>${esc(S.lastDropped)}</b>`, 'good')}${btn('Back to the group', { kind: 'primary', wide: true, go: 'group:0', side: 'admin' })}</div>` },
    ],
  })

  add({
    id: 'passkeys', title: 'Admin passkeys', sides: [['admin', ADM]], steps: [
      { cap: 'A row in the admin panel: every passkey on the list, each with Remove (it asks for one of the listed passkeys). To switch kind, add the other kind, then remove the first. With none, the red line and Add a passkey (the admin device’s signature alone is enough to add the first). The mock buttons show the other states.', mock: true, view: () => `<div class="settings">${top('Passkeys')}${S.passkeyNote ? result(`<b>${esc(S.passkeyNote)}</b>`, 'good') : ''}${S.passkeys.length ? `${hint('Any passkey on the list signs an admin action, together with this device. To switch, add the other kind, then remove the first.')}<div class="card">${S.passkeys.map((k, i) => `<div class="listrow"><span class="grow"><b>${esc(k.name)}</b><small>${k.kind === 'device' ? 'This device: password manager, fingerprint or PIN' : 'Security key'}</small></span>${sign('Remove', `Remove “${k.name}”.`, 'passkeys:0', { kind: 'red', wide: false, apply: `removePasskey:${i}` })}</div>`).join('')}</div>${hasKind('device') ? '' : sign('Add a passkey on this device', 'Set up this device’s passkey.', 'passkeys:0', { kind: '', apply: 'addDevicePasskey', make: true })}${btn('Add a security key', { go: 'passkeys:1' })}` : `${noPasskey()}${btn('Add a security key', { go: 'passkeys:1' })}${hint('Anyone who has this device unlocked, or harmful software on it, can add or remove devices. Your recovery code can undo that.')}`}<div class="mockonly"><span class="mocklabel">Mock only</span><button type="button" data-act="passkeyState" data-arg="device">Device passkey</button><button type="button" data-act="passkeyState" data-arg="keys">Two security keys</button><button type="button" data-act="passkeyState" data-arg="both">Both kinds</button><button type="button" data-act="passkeyState" data-arg="none">No passkey</button></div></div>` },
      { cap: 'Add a security key: the admin types a name (up to 20 characters), the button stays off until one is typed, then the key is touched.', view: () => `<div class="settings">${top('Add a security key')}<form class="settings-form" onsubmit="return false"><label>Name</label><div class="fieldline">${field('keyName', { ph: 'For example YubiKey A', max: 20 })}</div>${hint('The name tells the keys apart in the list, for example when one is lost.')}</form>${sign('Add a security key', 'Touch the security key to add it.', 'passkeys:0', { apply: 'addSecurityKey', key: true, need: 'keyName' })}${btn('Back', { kind: 'quiet', wide: true, go: 'passkeys:0' })}</div>` },
    ],
  })

  add({
    id: 'fresh', title: 'Fresh start, restore', sides: [['admin', ADM]], steps: [
      { cap: 'Today’s data, or a restore from a weekly snapshot.', view: () => `<div class="settings">${top('Fresh start')}${hint('Starts the group again from the data you pick. Everyone gets a new group secret.')}${head('Start from')}<button type="button" class="listrow pick" aria-pressed="${S.source === 'today'}" data-act="pickSource" data-arg="today"><span class="grow"><b>Today’s data</b><small>Keeps everything that counts</small></span>${S.source === 'today' ? svg('check') : ''}</button>${head('A weekly snapshot (26 are kept)')}${SNAPSHOTS.map((n, i) => `<button type="button" class="listrow pick" aria-pressed="${S.source === i}" data-act="pickSource" data-arg="${i}"><span class="grow"><b>${n.date}</b><small>${n.games} games since</small></span>${S.source === i ? svg('check') : ''}</button>`).join('')}${btn('Show what would change', { kind: 'primary', wide: true, go: 'fresh:1' })}</div>` },
      { cap: 'Counts of what would change, a closed fold of names, then the lock.', view: () => {
          const n = S.source === 'today' ? null : SNAPSHOTS[S.source]
          const line = (a, b) => `<div class="person"><span>${a}</span><span class="state">${b}</span></div>`
          return `<div class="settings">${top('Fresh start')}${head(n ? `Back to ${n.date}` : 'Today’s data')}${n ? `<div class="card" style="margin-top:0">${line('Games taken back', n.games)}${line('Decks taken back', n.decks)}${line('Player changes taken back', n.players)}${line('Edits taken back', n.edits)}</div>${fold('names', 'Some of the names', TAKEN_BACK.length, TAKEN_BACK.map(t => `<p>${t}</p>`).join(''))}` : `<div class="card" style="margin-top:0">${line('Games kept', 31)}${line('Decks kept', 18)}${line('Players kept', S.people.length)}${line('Edits taken back', 0)}</div>${hint('Nothing is taken back.')}`}${hint('Old signatures are dropped; what counts stays. Devices that are away scan in with Wren afterwards.')}${sign(`Fresh start${withLock()}`, `Fresh start from ${n ? n.date : 'today’s data'}.`, 'fresh:2', { kind: 'red' })}${btn('Back', { kind: 'quiet', wide: true, go: 'fresh:0' })}</div>`
        } },
      { cap: 'Done.', view: () => { const n = S.source === 'today' ? null : SNAPSHOTS[S.source]; return `<div class="settings">${top('Fresh start')}${result(`<b>${n ? `${GROUP} starts again from ${n.date}.` : `${GROUP} starts again from today’s data.`}</b>`, 'good')}${awayNote()}${btn('Back to the group', { kind: 'primary', wide: true, go: 'group:0', side: 'admin' })}</div>` } },
    ],
  })

  add({
    id: 'server', title: 'Adding a server', sides: [['admin', ADM], ['server', 'The server']], steps: [
      { acts: 'admin', cap: 'Join by text: the server prints a code, the admin pastes it. The server is a special device kind, not a person.', view: s => s === 'server'
        ? `<div class="terminal"><span class="prompt">$</span> ./setup\nServer key made.\nJoin code:\n${groups(longCode('server'), 4).join(' ')}\nWaiting for the admin …</div>`
        : `<div class="settings">${top('Add a server')}${hint('A server is an always-on helper, such as a Pi. It keeps the data in sync, is no person and takes no seat.')}<form class="settings-form" onsubmit="return false"><label>The code the server printed</label><div class="fieldline"><textarea class="kit-field" rows="3" placeholder="Paste the code"></textarea></div>${btn('Next', { kind: 'primary', wide: true, go: 'server:1' })}</form></div>` },
      { acts: 'admin', cap: 'Compare the 16-character check code on both screens.', view: s => s === 'server'
        ? `<div class="terminal"><span class="prompt">$</span> Check code: ${CHECK}\nWaiting for the admin to sign …</div>`
        : `<div class="settings">${top('Add a server')}${head('Check code')}${checkBlock('Compare it with the server’s screen', CHECK)}${hint('You are on both screens. Go on only if the codes are the same.')}${btn('Matches', { kind: 'primary', wide: true, go: 'server:2' })}${btn('Does not match', { kind: 'red', wide: true, go: 'text:2', side: 'admin' })}</div>` },
      { acts: 'admin', cap: 'The label is required: the button stays off until one is typed. Then the lock.', view: s => s === 'server'
        ? `<div class="terminal"><span class="prompt">$</span> Waiting for the admin to sign …</div>`
        : `<div class="settings">${top('Add a server')}<form class="settings-form" onsubmit="return false"><label>Label</label><div class="fieldline">${field('serverLabel', { ph: 'For example hall', max: 20 })}</div>${hint('Required. It names the server in the admin panel and on the group page.')}</form>${sign(`Add${withLock()}`, 'Add the server.', 'server:3', { apply: 'addServer', need: 'serverLabel' })}</div>` },
      { acts: 'admin', groupPage: true, cap: 'Added: the green dot on the group’s page; nobody is counted as online for it.', view: s => s === 'server'
        ? `<div class="terminal"><span class="prompt">$</span> Joined ${GROUP}. Syncing …\nOnline.</div>` : groupPage('admin') },
    ],
  })

  add({
    id: 'away', title: 'A listed device that was away', sides: [['away', 'Caspian’s tablet'], ['admin', ADM]], steps: [
      { acts: 'away', cap: 'On the list, but it missed a removal and lacks the new group secret. Scan in with Wren, or a file.', view: s => s === 'admin'
        ? `<div class="settings">${top('Add a device')}<div class="camera"><span>Scan the code</span></div>${hint('Nothing to do until the away device shows its code.')}</div>`
        : `<div class="settings">${top(GROUP)}${result('This device was away when a device was removed. It needs the new group secret.', 'problem')}<div class="settings-actions">${btn(`Scan in with ${ADMIN}`, { kind: 'primary', go: 'away:1' })}${btn('Open a file', { go: 'away:4' })}</div>${ghost('… the group’s data stays on this device, nothing syncs until then …')}</div>` },
      { acts: 'admin', cap: 'The same two scans. First the away device shows its code.', view: s => s === 'admin'
        ? `<div class="settings">${top('Add a device')}<div class="camera"><span>Scan the code on the other device</span></div><div class="mockonly"><span class="mocklabel">Mock only</span><button type="button" data-go="away:2">Scan it</button></div></div>`
        : `<div class="settings">${top('Scan in')}${qr('away-device')}${hint(`Show this code to ${ADMIN}.`)}</div>` },
      { acts: 'away', cap: 'The admin’s device knows it is on the list and shows its code back. No lock: nothing on the list changes.', view: s => s === 'admin'
        ? `<div class="settings">${top('Add a device')}${result('<b>Caspian’s tablet is on the list.</b> It is missing the new group secret.')}${qr('wren-device')}${hint('Let it scan this code.')}</div>`
        : `<div class="settings">${top('Scan in')}<div class="camera"><span>Scan the admin’s code</span></div><div class="mockonly"><span class="mocklabel">Mock only</span><button type="button" data-go="away:3">Scan it</button></div></div>` },
      { acts: 'away', cap: 'Up to date.', view: s => s === 'admin' ? groupPage('admin') : `<div class="settings">${top(GROUP)}${result('<b>Up to date.</b> This device has the new group secret.', 'good')}${ghost('… the group’s page as a member sees it …')}</div>` },
      { acts: 'away', cap: 'By file: a file made after the removal carries the new secret.', view: s => s === 'admin'
        ? `<div class="settings">${top('Share')}${hint('A file made after a removal carries the new group secret for every remaining device.')}</div>`
        : `<div class="settings">${top('Open a file')}<div class="card"><h3>Choose a file from ${ADMIN}</h3><p>Made after the removal.</p></div><button type="button" class="listrow" data-go="away:3"><span class="grow"><b>Friday table 20 Dec.deck</b><small>2 MB</small></span>${svg('chev')}</button></div>` },
    ],
  })

  add({
    id: 'notlisted', title: 'Not on the list, removed', sides: [['new', 'This device']], steps: [
      { acts: 'new', cap: 'A device that is not on the list sees no data.', view: () => `<div class="settings">${top(GROUP)}<div class="empty"><h1>This device is not on the list</h1><p>${ADMIN} is the admin. Scan in with ${ADMIN} to be added.</p></div>${btn(`Scan in with ${ADMIN}`, { kind: 'primary', wide: true, go: 'add:0', side: 'new' })}</div>` },
      { acts: 'new', cap: 'A removed device: data hidden, nothing deleted by itself.', view: () => `<div class="settings">${top(GROUP)}<div class="empty"><h1>${ADMIN} removed this device</h1><p>The group’s data is hidden. Nothing was deleted.</p></div>${btn('Join again', { kind: 'primary', wide: true, go: 'add:0', side: 'new' })}${btn('Leave the group', { kind: 'red', wide: true, go: 'notlisted:2' })}</div>` },
      { acts: 'new', cap: 'Leaving asks first.', view: () => `<div class="settings">${top(GROUP)}${confirmCard('Leave group', 'Deletes the group’s data from this device. What no other device has is lost.', btn('Cancel', { kind: 'primary', go: 'notlisted:1' }), btn('Leave', { kind: 'red', go: 'notlisted:3' }))}</div>` },
      { acts: 'new', cap: 'After leaving.', view: () => `<div class="settings">${top('Settings')}<div class="empty"><h1>No group</h1><p>Start a group or scan in with one.</p></div>${ghost('… as today: + Group, Start a group, Scan in …')}</div>` },
    ],
  })

  add({
    id: 'moved', title: 'Your group has moved', sides: [['new', 'Old-version device']], steps: [
      { cap: 'An old-version device: no data shown.', view: () => `<div class="settings">${top('Settings')}<div class="empty"><h1>Your group has moved.</h1><p>Scan in with Norman.</p></div>${btn('Scan in', { kind: 'primary', wide: true, go: 'add:0', side: 'new' })}</div>` },
    ],
  })

  /** Decided by Norman (2026-12-21): key names, nothing more after Drop them, the red line only in the admin panel. */
  const QUESTIONS = []

  // ---------- drawing ----------
  const sc = () => SCREENS.find(s => s.id === S.screen)
  const step = () => sc().steps[S.step]
  const sideList = c => c.sides ?? [['admin', 'This device']]
  function indexPanel() {
    return `<div class="panelhead"><h2>Screens</h2><button type="button" class="kit-icon" data-act="closePanel" aria-label="Close">×</button></div><div id="index">${SCREENS.map((c, i) => `<button type="button" class="go" data-go="${c.id}:0"><span class="n">${i + 1}</span>${esc(c.title)}<small>${c.steps.length} ${c.steps.length === 1 ? 'step' : 'steps'}</small></button>`).join('')}</div><div class="settings-actions">${btn('Reset the mock data', { kind: 'quiet', act: 'reset' })}</div>`
  }
  function questionPanel() {
    return `<div class="panelhead"><h2>Open questions for Norman</h2><button type="button" class="kit-icon" data-act="closePanel" aria-label="Close">×</button></div>${QUESTIONS.length ? '<p>Only what the plan and your decisions leave open. The recommendation is in blue.</p>' : '<p class="empty">No open questions</p>'}${QUESTIONS.map(q => `<div class="question"><h3>${q[0]}</h3><p>${q[1]}</p><ul>${q[2].map((o, i) => `<li class="${i === q[3] ? 'rec' : ''}">${o}${i === q[3] ? ' (recommended)' : ''}</li>`).join('')}</ul></div>`).join('')}`
  }
  function lockSheet() {
    const l = S.lock
    return `<div class="sheetback"><div class="sheet"><h2>${l.make ? 'Set up a passkey' : l.key ? 'Add a security key' : 'Sign with the lock'}</h2><p>${esc(l.text)}</p><div class="key">${svg('key')}</div><p style="text-align:center">${l.make ? 'Use your password manager, fingerprint or PIN' : l.key ? 'Touch the security key' : hasKind('key') && hasKind('device') ? 'Use this device’s passkey, or touch a security key' : hasKind('key') ? 'Touch one of your security keys' : 'Use your fingerprint or PIN'}</p><div class="confirm-buttons">${btn('Cancel', { kind: 'quiet', act: 'closeLock' })}${btn('Confirm', { kind: 'primary', act: 'touch' })}</div></div></div>`
  }
  function render() {
    const c = sc(), st = step(), sides = sideList(c)
    if (!sides.some(x => x[0] === S.side)) S.side = sides[0][0]
    const pairSides = sides.filter(x => x[0] !== 'other')
    const showSides = S.pair && pairSides.length > 1 ? pairSides : [sides.find(x => x[0] === S.side)]
    const chrome = document.getElementById('bar')
    chrome.innerHTML = `<div class="row"><p class="version">Version 1 · Members update, made-up data</p><button type="button" class="barbtn" data-act="panel" data-arg="screens" aria-pressed="${S.panel === 'screens'}">Screens</button><button type="button" class="barbtn count" data-count="${QUESTIONS.length}" data-act="panel" data-arg="questions" aria-pressed="${S.panel === 'questions'}">Questions</button></div>
      ${sides.length > 1 ? `<div class="row"><span class="mocklabel">Viewing as</span><div id="as" class="kit-switch">${sides.map(x => `<button type="button" data-side="${x[0]}" aria-pressed="${!S.pair && S.side === x[0]}">${esc(x[1])}</button>`).join('')}</div></div>` : ''}
      <div class="row stepper"><button type="button" class="barbtn" data-act="prev" ${S.step === 0 ? 'disabled' : ''}>‹</button><span class="where">${S.screen === 'start' || true ? `${SCREENS.indexOf(c) + 1}. ${esc(c.title)}` : ''}${c.steps.length > 1 ? ` · step ${S.step + 1} of ${c.steps.length}` : ''}</span>${pairSides.length > 1 ? `<button type="button" class="barbtn pairbtn" data-act="pair" aria-pressed="${S.pair}">Side by side</button>` : ''}<button type="button" class="barbtn" data-act="next" ${S.step === c.steps.length - 1 ? 'disabled' : ''}>›</button></div>`
    const phones = showSides.map(x => `<section class="phone">${showSides.length > 1 || sides.length > 1 ? `<p class="whose">${esc(x[1])}</p>` : ''}${S.stub ? settingsStub() : st.view(x[0])}</section>`).join('')
    document.getElementById('view').innerHTML = `<p class="explain">${esc(st.cap)}</p>${st.mock && S.screen === 'group' ? mockToggles() : ''}<div class="phones ${showSides.length > 1 ? 'pair' : ''}">${phones}</div>`
    const panel = document.getElementById('panel')
    panel.innerHTML = S.panel ? `<div class="sheetback" data-act="closePanel"><div class="sheet">${S.panel === 'screens' ? indexPanel() : questionPanel()}</div></div>` : ''
    document.getElementById('lock').innerHTML = S.lock ? lockSheet() : ''
    refreshNeeds()
    history.replaceState(null, '', `#${S.screen}:${S.step}`)
  }
  function mockToggles() {
    const t = (k, label) => `<button type="button" aria-pressed="${k === 'waiting' ? S.waiting.length > 0 : k === 'nopasskey' ? !S.passkeys.length : S.flags[k]}" data-act="flag" data-arg="${k}">${label}</button>`
    return `<div class="mockonly"><span class="mocklabel">Mock only</span>${t('added', 'Result box “was added”')}${t('waiting', 'Waiting edits')}${t('server', 'Server online')}${t('nopasskey', 'No passkey')}</div>`
  }

  // ---------- state changes ----------
  function enterStep() {
    if (sc().id === 'server') {
      if (S.step < 3 && S.serverFlow) { S.flags.server = false; S.flags.added = false; S.serverFlow = false }
      if (S.step === 3 && !S.flags.server) { APPLY.addServer(); S.serverFlow = true }
      return
    }
    if (sc().id !== 'add') return
    if (S.step < 4 && S.lastAdded) {
      const { device, person, prev } = S.lastAdded
      if (prev) prev.device.label = prev.label
      S.devices = S.devices.filter(d => d !== device)
      if (person) S.people = S.people.filter(p => p !== person)
      S.lastAdded = null; S.flags.added = false
    }
    if (S.step === 4 && !S.lastAdded) APPLY.addDevice()
  }
  function go(dest, side) {
    const [id, n] = dest.split(':'), c = SCREENS.find(x => x.id === id)
    if (!c) return
    S.screen = id; S.step = Math.min(+n || 0, c.steps.length - 1); S.stub = false; S.lock = null; S.panel = null
    if (id !== 'passkeys') S.passkeyNote = ''
    const acts = c.steps[S.step].acts
    if (side) S.side = side
    else if (acts && sideList(c).some(x => x[0] === acts)) S.side = acts
    enterStep(); render(); window.scrollTo(0, 0)
  }
  const APPLY = {
    addDevice() {
      if (S.lastAdded) return
      const who = chosen(), known = S.people.some(p => p.name === who), person = known ? null : { name: who, online: true }
      if (person) S.people.push(person)
      const before = known ? devicesOf(who) : [], prev = before.length === 1 ? { device: before[0], label: before[0].label } : null
      if (prev) prev.device.label = S.f.label0.trim()
      const device = { id: `n${S.devices.length}`, who, label: before.length ? S.f.label.trim() : '', away: false, unseen: 0 }
      S.devices.push(device)
      S.lastAdded = { device, person, prev }
      S.flags.added = true; S.addedText = `${who} was added`
    },
    addPasskey() { S.passkeys.unshift(DEVICE_KEY()); S.flags.added = true; S.addedText = 'A passkey was added' },
    addStartKey() { S.f.keys.push(S.f.newKeyName.trim()); S.f.newKeyName = '' },
    addDevicePasskey() { S.passkeys.unshift(DEVICE_KEY()); S.passkeyNote = 'Passkey on this device was added.' },
    addSecurityKey() { const name = S.f.keyName.trim(); S.passkeys.push(SEC_KEY(name)); S.passkeyNote = `${name} was added.`; S.f.keyName = '' },
    addServer() { S.flags.server = true; S.flags.added = true; S.addedText = 'The server was added' },
    removeDevice() {
      if (S.target === 'server') { S.flags.server = false; S.lastRemoved = 'The server'; return }
      const d = S.devices.find(x => x.id === S.target) ?? S.devices[2]
      S.lastRemoved = devOwn(d).replace(/^./, c => c)
      S.devices = S.devices.filter(x => x !== d)
      S.removed.push({ who: d.who, when: 'Sun 20 Dec' })
      if (d.unseen) S.waiting.push({ id: `w${d.id}`, who: d.who, n: d.unseen, what: `a game and a deck change, made on ${d.who}’s removed device before the removal` })
    },
  }
  function applyNamed(name) {
    if (name?.startsWith('addWaiting:')) {
      const id = name.slice(11), w = S.waiting.find(x => x.id === id)
      if (w) { S.lastWaiting = `${w.n} edits from ${w.who} were added.`; S.waiting = S.waiting.filter(x => x !== w) }
    } else if (name?.startsWith('dropWaiting:')) {
      const id = name.slice(12), w = S.waiting.find(x => x.id === id)
      if (w) { S.lastDropped = `${w.n} edits from ${w.who} were dropped.`; S.waiting = S.waiting.filter(x => x !== w) }
    } else if (name?.startsWith('removePasskey:')) {
      const [removed] = S.passkeys.splice(+name.slice(14), 1)
      if (removed) S.passkeyNote = `${removed.name} was removed.`
    } else if (name) APPLY[name]?.()
  }
  // A key's name has to be new in the list (case and spaces at the ends don't count), so the keys can be told apart.
  const takenNames = k => (k === 'newKeyName' ? S.f.keys : k === 'keyName' ? S.passkeys.map(p => p.name) : null)
  const nameTaken = k => { const names = takenNames(k); const v = (S.f[k] ?? '').trim().toLowerCase(); return !!names && !!v && names.some(n => n.trim().toLowerCase() === v) }
  const needOk = key => key.split(',').every(k => (k === 'rc' ? rcMatches() : (S.f[k] ?? '').trim().length > 0 && !nameTaken(k)))
  const norm = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const rcMatches = () => norm(S.f.rc) === RECOVERY
  function refreshNeeds() {
    document.querySelectorAll('[data-need]').forEach(b => (b.disabled = !needOk(b.dataset.need)))
    for (const k of ['newKeyName', 'keyName']) {
      const f = document.querySelector(`[data-field=${k}]`)
      if (!f) continue
      f.setAttribute('aria-invalid', String(nameTaken(k)))
      let st = document.getElementById('keystate')
      if (!st) { st = document.createElement('p'); st.id = 'keystate'; f.closest('.fieldline').after(st) }
      st.textContent = nameTaken(k) ? 'A key with this name is already listed.' : ''
      st.style.color = 'var(--warn)'
    }
    const st = document.getElementById('rcstate')
    if (st) {
      const n = norm(S.f.rc).length
      st.className = ''
      st.textContent = rcMatches() ? 'The code matches.' : n >= RECOVERY.length ? 'The code does not match the one above. Check it and try again.' : n ? `${n} of ${RECOVERY.length} characters.` : ''
      st.style.color = rcMatches() ? 'var(--ok)' : n >= RECOVERY.length ? 'var(--warn)' : ''
      const f = document.querySelector('[data-field=rc]'); if (f) f.setAttribute('aria-invalid', String(!rcMatches() && n >= RECOVERY.length))
    }
  }

  function touch() {
    const l = S.lock; S.lock = null
    if (l.set) S.f[l.set] = true
    applyNamed(l.apply)
    return l.dest ? go(l.dest) : render()
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-go],[data-act],[data-side]')
    if (!t || (t.classList.contains('sheetback') && e.target !== t)) return
    if (t.dataset.go) return go(t.dataset.go, t.dataset.side)
    const a = t.dataset.act, arg = t.dataset.arg
    if (a) {
      if (a === 'back') { if (step().groupPage) { S.stub = true; S.flags.added = false } else if (S.step > 0) S.step--; else return go('group:0', 'admin'); render(); window.scrollTo(0, 0); return }
      if (a === 'prev' || a === 'next') return go(`${S.screen}:${S.step + (a === 'next' ? 1 : -1)}`)
      if (a === 'panel') { S.panel = S.panel === arg ? null : arg; return render() }
      if (a === 'closePanel') { S.panel = null; return render() }
      if (a === 'reset') { S = fresh(); return go('start:0', 'admin') }
      if (a === 'pair') { S.pair = !S.pair; return render() }
      if (a === 'sign') {
        S.lock = JSON.parse(arg)
        // No passkey on the list: the admin device signs alone, so nothing is asked (setting one up is the only exception).
        if (!S.passkeys.length && !S.lock.make && !S.lock.key) return touch()
        return render()
      }
      if (a === 'closeLock') { S.lock = null; return render() }
      if (a === 'touch') return touch()
      if (a === 'copyCode') { S.f.copied = true; return render() }
      if (a === 'fillRc') { S.f.rc = RECOVERY; return render() }
      if (a === 'wrongRc') { S.f.rc = RECOVERY.slice(0, -2) + 'XX'; return render() }
      if (a === 'pickPlayer') { S.f.player = arg; S.f.typing = false; return render() }
      if (a === 'newPlayer') { S.f.typing = !S.f.typing; return render() }
      if (a === 'pickRemove') { S.target = arg; return go('remove:1') }
      if (a === 'pickSource') { S.source = arg === 'today' ? 'today' : +arg; return render() }
      if (a === 'startWith') { S.passkeys = S.step === 4 ? S.f.keys.map(SEC_KEY) : [DEVICE_KEY()]; return go('start:6') }
      if (a === 'startWithout') { S.passkeys = []; return go('start:6') }
      if (a === 'fillKeys') { S.f.devKey = false; S.f.keys = ['YubiKey A', 'YubiKey B']; return go('start:4') }
      if (a === 'askDrop') { S.dropTarget = arg; return go('waiting:2') }
      if (a === 'passkeyState') { S.passkeys = arg === 'keys' ? [SEC_KEY('YubiKey A'), SEC_KEY('YubiKey B')] : arg === 'both' ? [DEVICE_KEY(), SEC_KEY('YubiKey A')] : arg === 'none' ? [] : [DEVICE_KEY()]; S.passkeyNote = ''; return render() }
      if (a === 'seedWaiting') { S.waiting = WAITING.map(w => ({ ...w })); return render() }
      if (a === 'flag') { if (arg === 'waiting') S.waiting = S.waiting.length ? [] : WAITING.map(w => ({ ...w })); else if (arg === 'nopasskey') S.passkeys = S.passkeys.length ? [] : [DEVICE_KEY()]; else S.flags[arg] = !S.flags[arg]; if (arg === 'added') S.addedText = 'Tobin was added'; return render() }
    }
    if (t.dataset.side) { S.side = t.dataset.side; S.pair = false; render() }
  })
  document.addEventListener('input', e => {
    const k = e.target.dataset?.field
    if (!k) return
    S.f[k] = e.target.value
    refreshNeeds()
  })
  document.addEventListener('toggle', e => { const id = e.target.dataset?.fold; if (id) S.open[id] = e.target.open }, true)

  const [hs, hn] = location.hash.slice(1).split(':')
  window.MEMBERS = { SCREENS, go, state: () => S, setSide: v => { S.side = v; render() }, setPair: v => { S.pair = v; render() } }
  if (SCREENS.some(x => x.id === hs)) go(`${hs}:${hn ?? 0}`)
  else go('start:0')
})()
