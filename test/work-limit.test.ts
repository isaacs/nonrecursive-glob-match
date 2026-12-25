import { assert, test } from 'ubqtest'
import { Matcher } from '../src/index.js'

// GHSA-5r2g-5pfx-4x5m: nested negations can make the number of
// distinct runs grow very fast. Such a test() call throws, in place
// of taking minutes and GBs.
const nested = (depth: number, body: number) =>
  '*!('.repeat(depth) + '?'.repeat(body) + ')'.repeat(depth)

for (const [depth, body, n] of [
  [1, 2048, 2048],
  [2, 255, 255],
  [3, 128, 255],
  [6, 32, 255],
] as const) {
  test(`depth ${depth}, body ${body}, ${n} chars`, () => {
    const m = new Matcher(nested(depth, body))
    assert.throws(() => m.test('a'.repeat(n)), RangeError)
  })
}

test('normal negations are not limited', () => {
  const m = new Matcher('!(*.min).js')
  assert.equal(m.test('a'.repeat(250) + '.js'), true)
  assert.equal(m.test('a'.repeat(250) + '.min.js'), false)
  const n = new Matcher('!(*.@(js|ts)|*test*)')
  assert.equal(n.test('a'.repeat(4000) + '.md'), true)
  assert.equal(n.test('a'.repeat(4000) + '.ts'), false)
  assert.equal(new Matcher(nested(3, 8)).test('a'.repeat(255)), true)
})

test('a matcher still works after it throws', () => {
  const m = new Matcher(nested(3, 128))
  assert.throws(() => m.test('a'.repeat(255)), RangeError)
  assert.equal(m.test('a'), true)
  assert.equal(m.test(''), true)
})

// GHSA-5prq-qm3m-j776: many negations, each with many distinct
// runs. The work to tell the runs apart is in the limit.
const wide = (negs: number, body: number) =>
  `*@(${Array.from({ length: negs }, () => `!(${'?'.repeat(body)})`).join('|')})`

for (const [negs, body, n] of [
  [1000, 20, 40],
  [2000, 10, 20],
] as const) {
  test(`${negs} negations, body ${body}, ${n} chars`, () => {
    const m = new Matcher(wide(negs, body))
    const start = performance.now()
    for (let i = 0; i < 2; i++) {
      try {
        m.test('a'.repeat(n))
      } catch (er) {
        assert(er instanceof RangeError)
      }
    }
    assert(performance.now() - start < 1000)
  })
}
