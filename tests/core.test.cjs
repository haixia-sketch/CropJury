const test = require('node:test'),
  assert = require('node:assert/strict')
const fs = require('node:fs'),
  path = require('node:path')
const j = require('../web/core.js')
const { ballotHTML } = require('../web/ballot.js')
const close = (a, b) => assert(Math.abs(a - b) < 1e-7, a + ' vs ' + b)
test('the bundled demo is the expected JPEG', () => {
  const bytes = fs.readFileSync(path.resolve(__dirname, '../web/kingfisher.jpg'))
  assert.deepEqual(j.header(bytes), { w: 3886, h: 2186, mime: 'image/jpeg' })
  const demo = j.start(3886 / 2186, true)
  assert.equal(demo.length, 3)
  for (const spot of demo) assert.equal(spot.vote, null)
})
test('normalized rectangles stay aligned at different source resolutions', () => {
  const small = { width: 800, height: 500 },
    large = { width: 3200, height: 2000 }
  const ratio = j.ratio([small, large])
  for (const z of [1, 2.35, 7, 16]) {
    const p = { x: 0.25, y: 0.59, z }
    const a = j.sample(small, p, ratio),
      b = j.sample(large, p, ratio)
    a.forEach((v, i) => close(v * 4, b[i]))
    close(a[2] / a[3], 1.5)
  }
})
test('corners, portrait images, panoramas and extreme zoom are bounded', () => {
  for (const r of [0.01, 0.25, 0.667, 1, 1.5, 2.7, 7, 25]) {
    const img = { width: r * 1000, height: 1000 }
    for (const x of [-1, 0, 0.23, 0.5, 1, 1.2])
      for (const y of [0, 0.5, 1])
        for (const z of [0, 1, 1.5, 16, 30]) {
          const [l, top, w, h] = j.sample(img, { x, y, z }, r)
          assert(l >= -1e-7 && top >= -1e-7 && l + w <= img.width + 1e-7 && top + h <= img.height + 1e-7)
          close(w / h, 1.5)
          assert(w > 0 && h > 0)
        }
  }
})
test('minor rounding is allowed but incompatible frames are rejected', () => {
  assert(
    j.ratio([
      { width: 1920, height: 1080 },
      { width: 1280, height: 719 },
    ]),
  )
  assert.throws(
    () =>
      j.ratio([
        { width: 1920, height: 1080 },
        { width: 1200, height: 1200 },
      ]),
    /shape/,
  )
})
test('both flip combinations for each vote map back to the underlying source', () => {
  for (const flip of [0, 1])
    for (const vote of [null, 0, 1, 2]) {
      const r = j.tally([{ flip, vote }])
      assert.equal(r.votes[0], vote === null ? null : vote === 2 ? 2 : flip ? 1 - vote : vote)
      assert.equal(r.complete, vote !== null)
    }
})
test('all 8-point layouts can vote for the same source without a left-side bias', () => {
  for (let mask = 0; mask < 256; mask++) {
    const pts = Array.from({ length: 8 }, (_, i) => j.point(0.5, 0.5, 2, 1, () => (mask >> i) & 1))
    pts.forEach((p) => (p.vote = p.flip))
    assert.deepEqual(j.tally(pts).totals, [8, 0, 0])
    pts[4].vote = 2
    assert.deepEqual(j.tally(pts).totals, [7, 0, 1])
  }
})
test('voting advances to the next unvoted detail with wraparound', () => {
  const rows = [{ vote: 0 }, { vote: null }, { vote: 1 }, { vote: 2 }]
  assert.equal(j.next(rows, 2), 1)
  rows[1].vote = 2
  assert.equal(j.next(rows, 2), 2)
})
test('only a real change of view clears that vote', () => {
  const ps = [j.point(0, 0.5, 3, 1.5), j.point(0.5, 0.5, 3, 1.5)]
  for (const p of ps) p.vote = 1
  assert.equal(j.move(ps[0], { x: -2 }, 1.5), false)
  assert.deepEqual(
    ps.map((p) => p.vote),
    [1, 1],
  )
  assert(j.move(ps[0], { z: 5 }, 1.5))
  assert.deepEqual(
    ps.map((p) => p.vote),
    [null, 1],
  )
  assert(!j.tally(ps).complete)
})
test('detects PNG, animated PNG and huge dimensions before decoding', () => {
  const data = Buffer.alloc(48)
  Buffer.from('89504e470d0a1a0a', 'hex').copy(data)
  data.writeUInt32BE(13, 8)
  data.write('IHDR', 12)
  data.writeUInt32BE(300, 16)
  data.writeUInt32BE(170, 20)
  assert.deepEqual(j.header(data), { w: 300, h: 170, mime: 'image/png' })
  data.write('acTL', 37)
  assert.throws(() => j.header(data), /animated/)
  data.write('IDAT', 37)
  data.writeUInt32BE(1000000, 16)
  assert.throws(() => j.header(data), /dimensions/)
})
test('small, corrupt and incorrectly labelled files cannot pass the format check', () => {
  for (const text of ['', '\xFF\xD8\xFF\xFF', '<svg/>', 'GIF89a', 'data:image/png;base64,ABC']) {
    assert.throws(() => j.header(Buffer.from(text, 'binary')), /format/)
  }
  assert.throws(() => j.validSize(7000, 6000), /dimensions/)
  assert.throws(() => j.validSize(16385, 16), /dimensions/)
})
test('all three supported WebP headers are read, animation flagged', () => {
  const data = Buffer.alloc(40)
  data.write('RIFF')
  data.write('WEBP', 8)
  for (const type of ['VP8X', 'VP8L', 'VP8 ']) {
    data.fill(0, 20)
    data.write(type, 12)
    if (type === 'VP8X') {
      data.writeUIntLE(319, 24, 3)
      data.writeUIntLE(239, 27, 3)
    }
    if (type === 'VP8L') {
      data[20] = 47
      data.writeUInt32LE(319 + (239 << 14), 21)
    }
    if (type === 'VP8 ') {
      data.writeUIntLE(0x2a019d, 23, 3)
      data.writeUInt16LE(320, 26)
      data.writeUInt16LE(240, 28)
    }
    assert.deepEqual(j.header(data), { w: 320, h: 240, mime: 'image/webp' })
  }
  data.write('VP8X', 12)
  data[20] = 2
  assert.throws(() => j.header(data), /animated/)
})
const tiny = 'data:image/png;base64,YQ=='
test('ballot has a strict crop-only boundary and never copies editor metadata', () => {
  const row = [tiny, tiny]
  row.title = 'private-name.raw'
  row.vote = 'MY_PRIVATE_VOTE'
  const html = ballotHTML([row], 'F1AB0112', true)
  assert(html.includes('F1AB0112') && html.includes("default-src 'none'"))
  assert(!/private-name|MY_PRIVATE_VOTE|https?:|fetch\(/i.test(html))
  assert.equal(html.split(tiny).length, 3)
})
test('reject markup, links, oversized ballots and malformed rows', () => {
  for (const bad of ['</script>', 'https://example.org/test', 'data:image/svg+xml;base64,QQ==', tiny + '"']) {
    assert.throws(() => ballotHTML([[bad, tiny]], '2026DDCC'))
  }
  for (const rows of [[], [[tiny]], Array(9).fill([tiny, tiny])])
    assert.throws(() => ballotHTML(rows, 'AAEE1199'))
  assert.throws(() => ballotHTML([[tiny, tiny]], 'AA</title>'))
})

test('offline reply tally preserves ties, line count and coincident picks', () => {
  const r = j.countReplies('CJ-00acbdef / 1 = 2\r\nCJ-00ACBDEF / 2 2 =\n\nCJ-00ACBDEF / 2 2 =')
  assert.deepEqual(r, {
    code: '00ACBDEF',
    count: 3,
    totals: [1, 5, 3],
    details: [
      [1, 2, 0],
      [0, 2, 1],
      [0, 1, 2],
    ],
    repeats: 1,
  })
  assert.equal(j.countReplies('').count, 0)
})
test('does not silently mix test IDs, malformed lines or different point counts', () => {
  const first = 'CJ-C1010000 / 1 2 =\n'
  for (const other of ['CJ-C1010001 / 1 2 =', 'CJ-C1010000 / 1 2'])
    assert.throws(() => j.countReplies(first + other), /different 2/)
  for (const bad of ['CJ-C1010000 / 1 2 = 1 2 = 1 2 =', '<img>', 'CJ-C1010000 / 3 2 ='])
    assert.throws(() => j.countReplies(first + bad), /format 2/)
  assert.throws(() => j.countReplies('X'.repeat(64001)), /limit/)
})

test('the difference view gives the same blend and map with either A/B order', () => {
  const first = [10, 50, 80, 255, 0, 0, 0, 255, 15, 20, 25, 255]
  const second = [11, 29, 84, 255, 250, 100, 0, 255, 15, 20, 25, 255]
  for (const [a, b] of [
    [first, second],
    [second, first],
  ]) {
    const scratch = Uint8ClampedArray.from(a),
      other = Uint8ClampedArray.from(b)
    const delta = j.blendAndMeasure(scratch, other)
    assert.deepEqual([...delta], [21, 250, 0])
    assert.deepEqual([...scratch], [11, 40, 82, 255, 125, 50, 0, 255, 15, 20, 25, 255])
    assert.deepEqual([...other], b)
  }
})

test('hidden RGB is ignored, alpha changes and semitransparent colors remain visible', () => {
  const a = [231, 17, 99, 0, 65, 77, 89, 0, 255, 0, 0, 128, 0, 0, 0, 255]
  const b = [4, 6, 8, 0, 1, 3, 9, 255, 0, 0, 255, 128, 0, 0, 0, 253]
  for (const [left, right] of [
    [a, b],
    [b, a],
  ]) {
    const pixels = Uint8ClampedArray.from(left)
    const delta = j.blendAndMeasure(pixels, right)
    assert.deepEqual([...delta], [0, 255, 128, 2])
    assert.deepEqual([...pixels], [0, 0, 0, 0, 1, 3, 9, 128, 128, 0, 128, 128, 0, 0, 0, 254])
  }
})

test('gain amplifies subtle differences, clips at the top and can be reversed', () => {
  const delta = Uint8Array.of(0, 1, 8, 255)
  const colors = new Uint8ClampedArray(16)
  j.colorize(delta, colors, 1)
  const base = colors.slice()
  assert.deepEqual([...base.slice(0, 4)], [...j.ramp[0], 255])
  assert.deepEqual([...base.slice(12)], [...j.ramp.at(-1), 255])
  j.colorize(delta, colors, 8)
  assert.deepEqual(colors.slice(4, 8), base.slice(8, 12))
  j.colorize(delta, colors, 32)
  assert.deepEqual(colors.slice(8, 12), base.slice(12))
  assert.deepEqual(colors.slice(0, 4), base.slice(0, 4))
  j.colorize(delta, colors, 1)
  assert.deepEqual(colors, base)
  assert.deepEqual([...delta], [0, 1, 8, 255])
})

test('difference helpers reject unmatched buffers and invalid gain', () => {
  assert.throws(() => j.blendAndMeasure([1], [2]), /pixels/)
  assert.throws(() => j.blendAndMeasure([1, 2, 3, 4], []), /pixels/)
  assert.throws(() => j.colorize([1], [], 1), /pixels/)
  for (const gain of [-1, 0, 1.25, NaN, 33]) {
    assert.throws(() => j.colorize([1], new Uint8ClampedArray(4), gain), /gain/)
  }
})
