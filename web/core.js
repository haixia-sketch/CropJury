'use strict'
const Jury = (() => {
  const aspect = 3 / 2,
    maxPoints = 8,
    maxBytes = 40 * 1024 * 1024,
    maxPixels = 36e6
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
  function validSize(w, h) {
    if (
      !Number.isInteger(w) ||
      !Number.isInteger(h) ||
      w < 16 ||
      h < 16 ||
      w > 16384 ||
      h > 16384 ||
      w * h > maxPixels
    )
      throw Error('dimensions')
    return { w, h }
  }
  // Check the encoded dimensions before handing a potentially large raster to the browser.
  function header(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const n = v.byteLength
    if (n > maxBytes) throw Error('size')
    const u = (i) => v.getUint8(i),
      word = (i) => v.getUint16(i),
      be = (i) => v.getUint32(i)
    const tag = (i) => String.fromCharCode(u(i), u(i + 1), u(i + 2), u(i + 3))
    if (n >= 33 && be(0) === 0x89504e47 && be(4) === 0x0d0a1a0a && tag(12) === 'IHDR') {
      for (let i = 8; i + 12 <= n; i += be(i) + 12) {
        if (tag(i + 4) === 'acTL') throw Error('animated')
        if (tag(i + 4) === 'IDAT') break
      }
      return { ...validSize(be(16), be(20)), mime: 'image/png' }
    }
    if (n >= 30 && tag(0) === 'RIFF' && tag(8) === 'WEBP') {
      const read = (k) => u(k) + u(k + 1) * 256 + u(k + 2) * 65536
      const kind = tag(12)
      let w, h
      if (kind === 'VP8X') {
        if (u(20) & 2) throw Error('animated')
        w = read(24) + 1
        h = read(27) + 1
      } else if (kind === 'VP8L' && u(20) === 47) {
        w = (read(21) & 16383) + 1
        h = ((v.getUint32(21, true) >>> 14) & 16383) + 1
      } else if (kind === 'VP8 ' && read(23) === 0x2a019d) {
        w = v.getUint16(26, true) & 16383
        h = v.getUint16(28, true) & 16383
      } else throw Error('format')
      return { ...validSize(w, h), mime: 'image/webp' }
    }
    if (n >= 4 && word(0) === 0xffd8) {
      let i = 2
      while (i + 4 < n && u(i) === 255) {
        while (i < n && u(i) === 255) i++
        if (i + 3 > n) break
        const type = u(i++)
        if (type === 0xda || type === 0xd9) break
        if (type === 1 || (type >= 0xd0 && type <= 0xd8)) continue
        const len = word(i)
        if (len < 2 || i + len > n) break
        if (type >= 0xc0 && type <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(type) && len >= 8)
          return { ...validSize(word(i + 5), word(i + 3)), mime: 'image/jpeg' }
        i += len
      }
    }
    throw Error('format')
  }
  function ratio(pair) {
    const [a, b] = pair.map((x) => validSize(x.width, x.height)).map((s) => s.w / s.h)
    if (Math.max(a, b) / Math.min(a, b) > 1.005) throw Error('shape')
    return (a + b) / 2
  }
  // Geometry lives in normalized image coordinates, never in CSS or backing-store pixels.
  function frame(p, r) {
    const z = clamp(p.z, 1, 16),
      w = Math.min(1, aspect / r) / z,
      h = Math.min(1, r / aspect) / z
    return { x: clamp(p.x, w / 2, 1 - w / 2), y: clamp(p.y, h / 2, 1 - h / 2), z, w, h }
  }
  function move(p, next, r) {
    const a = frame(p, r),
      b = frame({ ...p, ...next }, r)
    const changed = ['x', 'y', 'z'].some((k) => Math.abs(a[k] - b[k]) > 1e-7)
    if (changed) {
      Object.assign(p, { x: b.x, y: b.y, z: b.z, vote: null })
    }
    return changed
  }
  function sample(image, p, r) {
    const { x, y, w, h } = frame(p, r)
    return [(x - w / 2) * image.width, (y - h / 2) * image.height, w * image.width, h * image.height]
  }
  // Both arrays come from getImageData on the same-sized crops. Replace the
  // first scratch buffer with an equal blend. Premultiplying RGB keeps hidden
  // colors in transparent pixels out of both the blend and the difference.
  function blendAndMeasure(a, b) {
    if (a.length !== b.length || a.length % 4) throw Error('pixels')
    const delta = new Uint8Array(a.length / 4)
    for (let i = 0, j = 0; i < a.length; i += 4, j++) {
      const x = a[i + 3],
        y = b[i + 3],
        sum = x + y
      let peak = Math.abs(x - y) * 255
      for (let k = i; k < i + 3; k++) {
        const left = a[k] * x,
          right = b[k] * y
        peak = Math.max(peak, Math.abs(left - right))
        a[k] = sum ? Math.round((left + right) / sum) : 0
      }
      a[i + 3] = Math.round(sum / 2)
      delta[j] = Math.round(peak / 255)
    }
    return delta
  }
  // A fixed lightness ramp keeps the same scale across details and both
  // source orders. A gain change recolors only the cached differences.
  const ramp = [
    [15, 27, 38],
    [20, 97, 105],
    [59, 174, 140],
    [182, 229, 102],
    [255, 253, 191],
  ]
  const colors = Array.from({ length: 256 }, (_, i) => {
    const pos = (i / 255) * (ramp.length - 1)
    const stop = Math.min(ramp.length - 2, Math.floor(pos))
    return ramp[stop].map((v, k) => Math.round(v + (ramp[stop + 1][k] - v) * (pos - stop)))
  })
  function colorize(delta, rgba, gain) {
    if (rgba.length !== delta.length * 4) throw Error('pixels')
    if (!Number.isInteger(gain) || gain < 1 || gain > 32) throw Error('gain')
    for (let i = 0, k = 0; i < delta.length; i++, k += 4) {
      const rgb = colors[Math.min(255, delta[i] * gain)]
      rgba[k] = rgb[0]
      rgba[k + 1] = rgb[1]
      rgba[k + 2] = rgb[2]
      rgba[k + 3] = 255
    }
  }
  const randomSide = () => crypto.getRandomValues(new Uint8Array(1))[0] % 2
  const sessionId = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(4)), (x) => x.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  function point(x, y, z, r, random = randomSide) {
    const rect = frame({ x, y, z }, r)
    return { x: rect.x, y: rect.y, z: rect.z, flip: random(), vote: null }
  }
  function start(r, demo = false) {
    const initial = demo
      ? [
          [0.576, 0.172, 4.05],
          [0.703, 0.499, 4.8],
          [0.654, 0.716, 4.7],
        ]
      : [
          [0.5, 0.5, 2.5],
          [0.3, 0.33, 3.2],
          [0.7, 0.67, 3.2],
        ]
    return initial.map(([x, y, z]) => point(x, y, z, r))
  }
  function next(points, i) {
    for (let n = 1; n <= points.length; n++) {
      const j = (i + n) % points.length
      if (points[j].vote === null) return j
    }
    return i
  }
  // vote is a displayed side. The underlying image can be different for each detail.
  function tally(points) {
    const votes = points.map((p) => (p.vote === null ? null : p.vote === 2 ? 2 : p.vote ^ p.flip))
    const totals = [0, 0, 0]
    for (const x of votes) if (x !== null) totals[x]++
    return { votes, totals, complete: !votes.includes(null), count: totals.reduce((a, b) => a + b, 0) }
  }
  function countReplies(input) {
    if (typeof input !== 'string' || input.length > 64000) throw Error('limit')
    let code = '',
      count = 0,
      repeats = 0
    const totals = [0, 0, 0],
      details = [],
      seen = new Set()
    const lines = input.split(/\r\n?|\n/)
    for (const [i, text] of lines.entries()) {
      const line = text.trim()
      if (!line) continue
      const match = /^CJ-([0-9A-F]{8})\s*\/\s*([12=](?:[ \t]+[12=]){0,7})$/i.exec(line)
      if (!match) throw Error('format ' + (i + 1))
      const codeInLine = match[1].toUpperCase(),
        votes = match[2].replace(/[ \t]/g, '')
      if (!count) {
        code = codeInLine
        for (const _ of votes) details.push([0, 0, 0])
      }
      if (codeInLine !== code || details.length !== votes.length) throw Error('different ' + (i + 1))
      if (seen.has(votes)) repeats++
      seen.add(votes)
      for (const [n, pick] of Array.from(votes).entries()) {
        const k = '12='.indexOf(pick)
        details[n][k]++
        totals[k]++
      }
      count++
    }
    return { code, count, repeats, totals, details }
  }
  return {
    aspect,
    maxPoints,
    maxBytes,
    maxPixels,
    clamp,
    validSize,
    header,
    ratio,
    frame,
    move,
    sample,
    blendAndMeasure,
    ramp,
    colorize,
    randomSide,
    sessionId,
    point,
    start,
    next,
    tally,
    countReplies,
  }
})()
if (typeof module !== 'undefined') module.exports = Jury
