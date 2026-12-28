import { assert, describe, test } from 'ubqtest'
import { Matcher } from '../src/index.js'

// [:print:] is every character other than a control character
test('[:print:]', () => {
  const m = new Matcher('[[:print:]]')
  assert.equal(m.test('a'), true)
  assert.equal(m.test(' '), true)
  assert.equal(m.test('é'), true)
  assert.equal(m.test('\x01'), false)
  assert.equal(m.test('\x7f'), false)
  assert.equal(new Matcher('[^[:print:]]').test('\x01'), true)
})

// in ascii, [:punct:] is every visible character that is not a
// letter or a digit, so it includes symbols like $ and +
describe('[:punct:]', () => {
  const m = new Matcher('[[:punct:]]', { dot: true })
  for (let i = 0x21; i < 0x7f; i++) {
    const c = String.fromCharCode(i)
    if (c === '/' || c === '.') continue
    test(JSON.stringify(c), () => {
      assert.equal(m.test(c), !/[a-z0-9]/i.test(c))
    })
  }
  test('space', () => assert.equal(m.test(' '), false))
})

test('literal carets in character classes', () => {
  const caret = new Matcher('[\\^]')
  assert.equal(caret.test('^'), true)
  assert.equal(caret.test('b'), false)

  const afterRange = new Matcher('[z-a^]')
  assert.equal(afterRange.test('^'), true)
  assert.equal(afterRange.test('b'), false)

  const range = new Matcher('[\\^-b]')
  assert.equal(range.test('b'), true)
  assert.equal(range.test('c'), false)
})

describe('class that cannot match, in an extglob', () => {
  const cases: [glob: string, match: string[], noMatch: string[]][] = [
    ['@(a|[b-a])', ['a'], ['b', '[b-a]']],
    ['@([b-a]|a)', ['a'], ['b', '[b-a]']],
    ['x@(a|[b-a]).js', ['xa.js'], ['xb.js', 'x.js']],
    ['a?([b-a])', ['a'], ['ab']],
    ['a*([b-a])', ['a'], ['ab']],
    ['!([b-a])', ['a', 'b'], []],
    ['@(a|[a-[:alpha:]b])', ['a'], ['b']],
    // negated, it matches any character
    ['[!b-a]', ['a', 'x'], ['', 'ab']],
    ['@(a|[!b-a])', ['a', 'x'], ['ab']],
    ['!([!b-a])', ['ab'], ['a', 'x']],
    // outside of an alternative, nothing can match
    ['a[b-a]', [], ['a', 'ab', 'a[b-a]']],
    ['[b-a]a', [], ['a', 'ba']],
    ['[a-[:alpha:]b]', [], ['a', 'b']],
  ]
  for (const [glob, match, noMatch] of cases) {
    test(glob, () => {
      const m = new Matcher(glob)
      for (const s of match) assert.equal(m.test(s), true, s)
      for (const s of noMatch) assert.equal(m.test(s), false, s)
    })
  }
})
