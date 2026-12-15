import { offline } from '../offline/vite-plugin.ts'

// Saved on the phone like the app, so that the page still opens without the cable or address it was loaded from.
export default { base: './', plugins: [offline()] }
