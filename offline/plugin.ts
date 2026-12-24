import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { brushCharacters, filesToSave } from './files.ts'

const root = join(import.meta.dirname, '..')

/** Adds `service-worker.js` to the build, with the list of files that belong to this version of the game. */
export function offlineCopy(): Plugin {
  return {
    name: 'offline-copy',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const outputs = Object.values(bundle)
        const styles = outputs.map((output) => (output.fileName.endsWith('.css') && 'source' in output ? String(output.source) : '')).join('')
        const extras = readdirSync(join(root, 'public'))
        const files = filesToSave([...outputs.map(({ fileName }) => fileName), ...extras], styles, brushCharacters(join(root, 'src/ui')))
        const template = readFileSync(join(root, 'offline/service-worker.js'), 'utf8')
        const page = bundle['index.html']
        const contents = [template, ...files, page && 'source' in page ? String(page.source) : '', ...extras.map((file) => readFileSync(join(root, 'public', file), 'base64'))]
        const version = createHash('sha256').update(contents.join('\n')).digest('hex').slice(0, 12)
        const source = template.replace('__FILES__', JSON.stringify(files)).replace('__VERSION__', version)
        this.emitFile({ type: 'asset', fileName: 'service-worker.js', source })
      },
    },
  }
}
