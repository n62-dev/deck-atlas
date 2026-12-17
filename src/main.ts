// First, so that the built-ins older phones lack exist before anything calls them.
import './polyfills'
import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { db } from './db/database'
import { settleOpenGroup } from './db/groups'
import { logStart } from './sync/log'
import { setSettles } from './ui/settle'

logStart()
// The open group was left in another window, or the storage was cleared: the first group the phone has opens instead (et-28).
void settleOpenGroup(db).then(again => again && location.reload(), () => {})
setSettles(document.documentElement)

export default mount(App, {
  target: document.getElementById('app')!,
})
