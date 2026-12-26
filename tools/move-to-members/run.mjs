// Moving the group, the reading half: the old backup file and the old key in, a plain file of the group's records out.
//   npm run move-to-members -- <old backup file> <output file>
// See README.md. The key is typed at a hidden prompt, never given as an argument or in the environment.
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const [input, output, ...more] = process.argv.slice(2)
if (!input || !output || more.length) {
  console.error('Usage: npm run move-to-members -- <old backup file> <output file>')
  process.exit(2)
}

// Vite runs the app's TypeScript as it is; see README.md.
const { moveToMembers, Problem } = (
  await runnerImport(fileURLToPath(new URL('move.ts', import.meta.url)), { configFile: false, logLevel: 'error' })
).module

try {
  await moveToMembers(input, output, askHidden, (/** @type {string} */ line) => console.log(line))
  console.log(`\nWritten: ${output}. It holds the group's data unencrypted: delete it after the move.`)
} catch (error) {
  // Only our own messages: any other could quote the data.
  const { name, message } = error instanceof Error ? error : { name: 'unknown', message: '' }
  console.error(error instanceof Problem ? message : `Something unexpected went wrong (${name}). Nothing was written.`)
  process.exit(1)
}

/** One line from the keyboard, with nothing shown while it is typed. */
function askHidden() {
  const { stdin, stdout } = process
  if (!stdin.isTTY) return Promise.reject(new Problem('Run this in a terminal: the key is typed at a prompt that hides it.'))
  return new Promise(resolve => {
    let typed = ''
    stdout.write('Old group key (not shown while you type): ')
    stdin.setRawMode(true)
    stdin.setEncoding('utf8')
    stdin.resume()
    stdin.on('data', function onData(chunk) {
      // Text, since setEncoding.
      for (const character of String(chunk)) {
        if (character === '\u0003') {
          stdout.write('\n')
          process.exit(130)
        } else if (character === '\r' || character === '\n') {
          stdin.setRawMode(false)
          stdin.pause()
          stdin.off('data', onData)
          stdout.write('\n')
          return resolve(typed)
        } else if (character === '\u007f' || character === '\b') typed = typed.slice(0, -1)
        else typed += character
      }
    })
  })
}
