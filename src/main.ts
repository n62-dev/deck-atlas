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
// No pinch zoom anywhere: an iPhone ignores the page's user-scalable=no. Two fingers anywhere (Atlas's list and map, Chronicle) made the
// page lift and drop back, the zoom's bounce, after which the way back was drawn clipped and took no taps until the area opened again
// (Norman, 2026-12-21). WebKit's gesture events, and its touch `scale`, which changes only in a pinch: a scroll or a finger resting while
// another taps keeps 1. Other browsers keep to the viewport tag and have neither.
// Only where gesture events exist (WebKit): elsewhere a touchmove listener that isn't passive would hold up every scroll.
if ('ongesturestart' in window) {
  const noPinch = (event: Event) => event.preventDefault()
  document.addEventListener('gesturestart', noPinch)
  document.addEventListener('gesturechange', noPinch)
  document.addEventListener('touchmove', event => {
    const scale = (event as TouchEvent & { scale?: number }).scale
    if (scale !== undefined && scale !== 1) event.preventDefault()
  }, { passive: false })
}

export default mount(App, {
  target: document.getElementById('app')!,
})
