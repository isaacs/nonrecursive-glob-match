import { assert, test } from 'ubqtest'
import { Matcher } from '../src/index.js'

// Each pattern is one chain with a class at the end, so there is no
// literal suffix, and the nodes after the last `*` are tried only at
// the end of the string.
const cases: [pattern: string, yes: string[], no: string[]][] = [
  ['*a[b]', ['ab', 'xab', 'abab'], ['a', 'b', 'aba', 'abx']],
  ['*[ab]', ['a', 'xb'], ['', 'ax']],
  ['a*[b]', ['ab', 'axb', 'abb'], ['a', 'b', 'aba']],
  ['*a*[b]', ['ab', 'xaxb', 'aab'], ['b', 'ba', 'xb']],
  ['*a?[b]*[c]', ['axbc', 'aaxbxc', 'xaxbc'], ['abc', 'axcb', 'axb']],
  ['[a]**', ['a', 'ab'], ['', 'b']],
]

for (const [pattern, yes, no] of cases) {
  const m = new Matcher(pattern)
  for (const s of yes) {
    test(`${pattern} ${s}`, () => assert.equal(m.test(s), true))
  }
  for (const s of no) {
    test(`${pattern} ${s}`, () => assert.equal(m.test(s), false))
  }
}

test('a long chain after the last star is tried once', () => {
  const n = 100_000
  const m = new Matcher('*' + 'a'.repeat(n) + 'b[!b]')
  assert.equal(m.test('a'.repeat(2 * n)), false)
  assert.equal(m.test('a'.repeat(n) + 'a'.repeat(n) + 'bc'), true)
})

test('a long run of unclosed [ is scanned once', () => {
  const n = 100_000
  const m = new Matcher('*' + '['.repeat(n))
  assert.equal(m.test('x' + '['.repeat(n)), true)
  assert.equal(m.test('x' + '['.repeat(n - 1)), false)
})

// from the second `[`, the `]` of the posix class name closes a class
// of the chars `:`, `a`, `l`, `p`, and `h`
test('a posix class name after an unclosed [ is a class', () => {
  const m = new Matcher('*[[:alpha:]')
  assert.equal(m.test('[a'), true)
  assert.equal(m.test('[:'), true)
  assert.equal(m.test('[b'), false)
  assert.equal(m.test('[[:alpha:]'), false)
})

test('a long literal suffix is collected once', () => {
  const n = 1_000_000
  const m = new Matcher('*' + 'a'.repeat(n) + 'b')
  assert.equal(m.test('x' + 'a'.repeat(n) + 'b'), true)
  assert.equal(m.test('x' + 'a'.repeat(n) + 'c'), false)
})
