import { describe, expect, it } from 'vitest'
import packageJson from '../package.json?raw'
import readme from '../README.md?raw'

const scripts = (JSON.parse(packageJson) as { scripts: Record<string, string> }).scripts

describe('README', () => {
    it.each([
        ['npm run dev', 'dev'],
        ['npm run setup', 'setup'],
        ['npm run commit', 'commit'],
        ['npm run tsc', 'tsc'],
        ['npm run lint', 'lint'],
        ['npm run format:check', 'format:check'],
        ['npm run format', 'format'],
        ['npm test', 'test'],
        ['npm run build', 'build'],
        ['npm run preview', 'preview'],
        ['npm run validate', 'validate']
    ])('documents the %s command', (command, scriptName) => {
        expect(readme).toContain(command)
        expect(scripts[scriptName]).toBeDefined()
    })

    it('credits the original author', () => {
        expect(readme).toContain('https://github.com/paoloiulita/trudvang-legends-rune-draw')
    })
})
