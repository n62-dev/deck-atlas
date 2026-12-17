// node tools/move-old-data/run.mjs backup.json "Friday table"
// Node can't run the app's TypeScript as it is, because its files import each other without endings. Vite can.
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const { module } = await runnerImport(fileURLToPath(new URL('command.ts', import.meta.url)), { configFile: false, logLevel: 'error' })
try {
  await module.run(process.argv[2], process.argv[3])
} catch (error) {
  // A `Stop` says it all. Anything else is a bug.
  const stop = error instanceof Error && error.constructor.name === 'Stop'
  console.error(stop ? `Stopped, no file was written.\n${error.message}` : error)
  process.exitCode = 1
}
