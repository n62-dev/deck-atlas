// First, so that the built-ins older phones lack exist before anything calls them.
import './polyfills'
import { mount } from 'svelte'
import './app.css'
import './ui/kit.css'
import App from './App.svelte'
import { db } from './db/database'
import { followOtherWindows, hasOldGroup, removeEmpty, settleOpenGroup } from './db/groups'
import { logStart } from './sync/log'
import { moved } from './ui/moved.svelte'
import { setSettles } from './ui/settle'

logStart()
// The open group was left in another window, or the storage was cleared: the first group the phone has opens instead (et-28). Then
// databases a start that didn't finish left empty go (E4-1).
void settleOpenGroup(db).then(again => (again ? location.reload() : removeEmpty(db))).catch(() => {})
// Another window opened another group: this one follows, so it never shares the old one (E4-3).
followOtherWindows(db)
// A phone with a group of the old format says so, until it has scanned in to the new one.
void hasOldGroup().then(old => (moved.old = old)).catch(() => {})
setSettles(document.documentElement)

export default mount(App, {
  target: document.getElementById('app')!,
})
