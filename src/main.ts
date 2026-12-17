// First, so that the built-ins older phones lack exist before anything calls them.
import './polyfills'
import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'

export default mount(App, {
  target: document.getElementById('app')!,
})
