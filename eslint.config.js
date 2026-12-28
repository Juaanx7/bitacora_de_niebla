import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

const SIN_ALMACENAMIENTO = 'El almacenamiento del navegador se usa solo desde src/progreso.'
const SIN_NAVEGADOR = 'src/reglas es TypeScript puro: sin navegador, fechas ni azar propios.'

const ALMACENAMIENTO = ['localStorage', 'sessionStorage', 'indexedDB', 'caches', 'cookieStore']

export default tseslint.config(
  { ignores: ['dist', 'materiales', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  tseslint.configs.strict,
  { files: ['**/*.js'], languageOptions: { globals: globals.node } },
  { files: ['src/**/*.{ts,tsx}'], ...reactHooks.configs.flat.recommended },

  // Límite 1: nadie toca el almacenamiento del navegador salvo progreso.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/progreso/**', 'src/reglas/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...ALMACENAMIENTO.map((name) => ({ name, message: SIN_ALMACENAMIENTO })),
      ],
      'no-restricted-properties': [
        'error',
        ...[...ALMACENAMIENTO, 'cookie'].map((property) => ({
          property,
          message: SIN_ALMACENAMIENTO,
        })),
      ],
    },
  },

  // Límite 2: reglas no importa nada de afuera de su carpeta ni usa el entorno.
  {
    files: ['src/reglas/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!\\./(?!.*\\.\\.))',
              message: 'src/reglas no importa nada de afuera de su carpeta.',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: 'ImportExpression', message: 'src/reglas no usa importaciones dinámicas.' },
      ],
      'no-restricted-globals': [
        'error',
        ...Object.keys(globals.browser)
          .concat('Date', 'process', 'globalThis')
          .map((name) => ({ name, message: SIN_NAVEGADOR })),
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: SIN_NAVEGADOR },
      ],
    },
  },
)
