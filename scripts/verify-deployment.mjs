// Run once after publication. This script reads main and Pages and never deploys.
// --local runs the same clean-checkout tests before publication, without a Pages verdict.
// Uses the locked Vite (MIT) and Playwright (Apache-2.0) packages from the Pages workflow.
// See node_modules/vite/LICENSE.md and node_modules/@playwright/test/{LICENSE,NOTICE}.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
assert(!args.length || (args.length === 1 && args[0] === '--local'), 'Use --local or no arguments.')
const root = fileURLToPath(new URL('../', import.meta.url))
const repository = 'https://github.com/imagine-art/OpenFal.git'
const version = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()
const parent = join(root, '.evidence')
mkdirSync(parent, { recursive: true })
const scratch = mkdtempSync(join(parent, 'verify-'))
const checkout = join(scratch, 'checkout')

// Never pass provider credentials, live-test switches or capture flags to fresh installs and tests.
const env = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  LANG: process.env.LANG,
  PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH,
  CI: '1',
  GIT_TERMINAL_PROMPT: '0',
  TMPDIR: scratch,
  SCREEN_BROWSER: existsSync('/Applications/Google Chrome.app') ? 'chrome' : 'chromium',
}
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: checkout, env, stdio: 'inherit' })
const git = (...args) => execFileSync('git', args, { cwd: checkout, env, encoding: 'utf8' }).trim()
function verifyMain() {
  const [main] = git('ls-remote', '--exit-code', repository, 'refs/heads/main').split(/\s+/)
  assert.equal(main, version, 'The checkout must match the current published main revision.')
}
function suite(directory, suffix) {
  const files = readdirSync(join(checkout, directory)).filter(f => f.endsWith(suffix))
  assert(files.length, 'Missing tests under ' + directory)
  run(process.execPath, '--test', '--test-concurrency=1', ...files.map(f => join(directory, f)))
}
async function freePort() {
  const socket = createServer().listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const { port } = socket.address()
  await new Promise(resolve => socket.close(resolve))
  return String(port)
}

try {
  execFileSync('git', ['clone', '--quiet', '--local', '--no-hardlinks', '--no-checkout', root, checkout], { env })
  git('checkout', '--quiet', '--detach', version)
  assert.equal(git('status', '--porcelain'), '', 'Expected a clean checkout.')
  if (!args.length) verifyMain()
  console.log('Checking OpenFal', version)
  run('npm', 'ci', '--ignore-scripts', '--no-audit', '--no-fund')
  run('npm', 'ci', '--prefix', 'runtime', '--ignore-scripts', '--no-audit', '--no-fund')
  suite('tests', '.unit.mjs')
  suite('runtime/tests', '.test.mjs')
  run('python3', '-B', '-m', 'unittest', 'discover', '-s', 'runtime/tests', '-p', '*_test.py')
  const venv = join(scratch, 'sdk-env')
  run('python3', '-m', 'venv', venv)
  env.OPENFAL_SDK_PYTHON = join(venv, process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
  run(env.OPENFAL_SDK_PYTHON, '-m', 'pip', 'install', '--disable-pip-version-check', '--no-input',
    '-r', 'runtime/sdk/requirements.txt')
  suite('runtime/sdk', '.test.mjs')
  env.OPENFAL_TEST_PORT = await freePort()
  run('npm', 'test', '--', '--workers=1', '--forbid-only')
  run(process.execPath, 'docs/build-screen-guide.mjs', '--site')
  run(process.execPath, 'docs/check-screens.mjs')
  assert.equal(git('status', '--porcelain', '--untracked-files=no'), '', 'Tests changed tracked files.')
  if (args.length) {
    console.log('Clean checkout passed. Publication was not checked.')
  } else {
    run(process.execPath, 'scripts/verify-pages.mjs')
    verifyMain()
    console.log('Clean checkout and published site passed for', version)
  }
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
