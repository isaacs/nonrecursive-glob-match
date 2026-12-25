import { spawnSync } from 'node:child_process'
import { assert, test } from 'ubqtest'
import { Matcher } from '../src/index.js'

// The cached states must give the same results as the first time.
// This pattern has a state for each set of positions of the last 17
// chars that are `a`, so random strings fill the cache, and it is
// cleared many times. A string matches if the char 17 from the end
// is `a`.
test('cache that fills up', () => {
  const m = new Matcher('@(*a' + '?'.repeat(16) + ')')
  let seed = 1
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    return (seed >> 16) & 1 ? 'a' : 'b'
  }
  let fails = 0
  for (let i = 0; i < 200; i++) {
    const s = Array.from({ length: 500 }, rnd).join('')
    if (m.test(s) !== (s.at(-17) === 'a')) fails++
  }
  assert.equal(fails, 0)
})

// a dotfile starts at its own state, and the others must not
// reuse it
test('dotfile start state', () => {
  const m = new Matcher('@(*.js)')
  assert.equal(m.test('.a.js'), false)
  assert.equal(m.test('a.js'), true)
  assert.equal(m.test('.b.js'), false)
  assert.equal(m.test('b.js'), true)
  const d = new Matcher('@(*.js)', { dot: true })
  assert.equal(d.test('.a.js'), true)
  assert.equal(d.test('a.js'), true)
})

// chars that are not ASCII use the same cached states
test('non-ASCII chars', () => {
  const m = new Matcher('@(*é)')
  assert.equal(m.test('aé'), true)
  assert.equal(m.test('bé'), true)
  assert.equal(m.test('éb'), false)
  assert.equal(m.test('é😀é'), true)
  assert.equal(m.test('é😀'), false)
})

// GHSA-69rp-mmxg-f33g: a new char that leads to a known state is kept
// too, so the cache must also be cleared when no new state is made.
// If one pattern kept each of these chars, the heap would be
// exhausted before the loop ends.
test(
  'many chars that lead to known states are not all kept',
  { timeout: 30_000 },
  () => {
    const index = new URL('../src/index.ts', import.meta.url).href
    // The source imports its files with a `.js` name, so the hook
    // gives the `.ts` file when node finds no `.js` file.
    const script = `
    import { registerHooks } from 'node:module'
    registerHooks({
      resolve: (spec, context, next) => {
        try {
          return next(spec, context)
        } catch (er) {
          if (!spec.endsWith('.js')) throw er
          return next(spec.slice(0, -3) + '.ts', context)
        }
      },
    })
    const { Matcher } = await import(${JSON.stringify(index)})
    const m = new Matcher('@(*.txt|*.json)')
    let s = ''
    for (let cp = 0x80; cp <= 0x10ffff; cp++) {
      if (cp === 0xd800) cp = 0xe000
      s += String.fromCodePoint(cp)
      if (s.length < 100) continue
      if (!m.test(s + '.txt') || m.test(s + '.md')) {
        throw new Error('wrong result')
      }
      s = ''
    }
    console.log('ok')
  `
    const res = spawnSync(
      process.execPath,
      ['--max-old-space-size=32', '--input-type=module', '-e', script],
      { encoding: 'utf8' },
    )
    assert.equal(res.stdout.trim(), 'ok', 'process survives')
    assert.equal(res.status, 0, 'exit code 0')
  },
)
