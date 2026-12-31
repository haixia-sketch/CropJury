'use strict'
const $ = (s) => document.querySelector(s)
const root = $('#app'),
  dlg = $('#dialog')
let zh = navigator.language.toLowerCase().startsWith('zh')
const t = (a, b) => (zh ? b : a)
const icons = {
  pair: '<rect x="3" y="4" width="7" height="16" rx="1.8"/><rect x="14" y="4" width="7" height="16" rx="1.8"/>',
  wipe: '<path d="M12 2v20M8 5H4v14h4M16 5h4v14h-4"/>',
  diff: '<circle cx="9" cy="12" r="7"/><circle cx="15" cy="12" r="7"/><path d="M12 8v8"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  prev: '<path d="m14.5 6-6 6 6 6"/>',
  next: '<path d="m9.5 6 6 6-6 6"/>',
  more: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4.5 2.6C12.4 12.3 12 13 12 14m0 3h.01"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  share:
    '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4m0 11-6.8-4"/>',
  zoom: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6M7 10h6M10 7v6"/>',
  chart: '<path d="M5 19v-6m7 6V5m7 14V9" stroke-width="3"/>',
  reload: '<path d="M4 4v6h6M4.3 10a8 8 0 1 1 2 8"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  equal: '<path d="M5 9h14M5 15h14"/>',
  tick: '<path d="m5 12 5 5L20 6"/>',
  move: '<path d="M12 2v20M2 12h20M9 5l3-3 3 3m0 14-3 3-3-3M5 9l-3 3 3 3m14 0 3-3-3-3"/>',
  crop: '<path d="M6 3v13a2 2 0 0 0 2 2h13M3 6h13a2 2 0 0 1 2 2v13"/>',
  trash: '<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  image:
    '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="1.5"/><path d="m4 18 5-5 2 2 4-5 6 7"/>',
}
const icon = (k) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[k]}</svg>`
const btn = (cmd, text, cls = '', extra = '') =>
  `<button type="button" data-cmd="${cmd}" class="${cls}" ${extra}>${text}</button>`
const mini = (cmd, key, name, disabled = false) =>
  btn(cmd, icon(key), 'mini', `aria-label="${name}" title="${name}" ${disabled ? 'disabled' : ''}`)
const num = (n) => String(n).padStart(2, '0')
function escapeText(s) {
  const temp = document.createElement('span')
  temp.textContent = s
  return temp.innerHTML
}
let photos = [],
  points = [],
  names = [],
  at = 0,
  ratio = 1,
  demo = false,
  wipe = false,
  diff = false,
  gain = 8,
  heat = null,
  split = 50,
  token = 0,
  id = '',
  drag = null,
  slots = [],
  timer,
  working = false
const srcName = (i) => t('Source ', '来源 ') + (i + 1)
const label = (i) =>
  demo ? [t('Original photo', '原照片'), t('One-third resolution', '缩小至三分之一')][i] : names[i]
function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
function notice(msg) {
  const n = $('#notice')
  n.textContent = msg
  n.hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => (n.hidden = true), 3700)
}
function popup(title, content, footer = '') {
  dlg.innerHTML = `<div class="dialog-top"><h2 id="modal-title">${title}</h2>${mini('close', 'close', t('Close', '关闭'))}</div><div class="content">${content}</div>${footer ? ' <div class="dialog-bottom">' + footer + '</div>' : ''}`
  if (!dlg.open) dlg.showModal()
}
function save(blob, name) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(blob)
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 45000)
}
function release(list) {
  for (const img of list) img.close?.()
}
function install(list, files = [], example = false) {
  const r = Jury.ratio(list),
    initial = Jury.start(r, example)
  release(photos)
  photos = list
  names = files
  ratio = r
  demo = example
  points = initial
  at = 0
  wipe = false
  diff = false
  gain = 8
  heat = null
  split = 50
  id = Jury.sessionId()
  slots = []
  drag = null
  dlg.close()
  render()
}
async function example() {
  if (working) return
  const job = ++token
  const photo = new Image()
  photo.src = document.body.dataset.photo
  try {
    await photo.decode()
    if (job !== token) return
    const mini = canvas(Math.floor(photo.naturalWidth / 3), Math.floor(photo.naturalHeight / 3))
    const g = mini.getContext('2d')
    g.imageSmoothingQuality = 'high'
    g.drawImage(photo, 0, 0, mini.width, mini.height)
    install([photo, mini], [], true)
  } catch {
    if (job === token) {
      root.textContent = t('Could not open the demo.', '示例未能加载。')
      newPair()
    }
  }
}
function newPair() {
  if (working) return
  slots = [null, null]
  popup(
    t('Compare two images', '比较两张图片'),
    `<p>${t('Use the same framing. Different resolutions are fine. Drop two files here or choose them below.', '请选择构图一致的两张图片，分辨率可以不同。把两个文件一起拖进来，或分别选择。')}</p>
  <div class="file-pair">${[0, 1].map((i) => `<label>${icon('image')}<b>${srcName(i)}</b><span id="name${i}">${t('Choose image', '选择图片')}</span><input type="file" data-slot="${i}" accept="image/png,image/jpeg,image/webp" aria-label="${srcName(i)}"></label>`).join('')}</div>
  <input type="file" id="both" accept="image/png,image/jpeg,image/webp" multiple hidden>
  ${btn('both', t('Choose both files together', '同时选择两张图片'), 'quiet')}
  <p class="muted">${t('Still JPEG, PNG or WebP · Up to 36 MP and 40 MiB each. Current votes reset when you start a new pair.', '支持静态 JPEG、PNG 和 WebP，每张最多 3600 万像素、40 MiB。开始新一组会清除本轮投票。')}</p>
  <p class="error" role="alert" id="file-error"></p>`,
    btn('example', t('Open demo', '加载示例'), 'secondary') +
      btn('start', t('Start blind test', '开始盲测'), 'primary', 'disabled'),
  )
}
function setFiles(list) {
  slots = Array.from(list).slice(0, 2)
  if (list.length !== 2 || !slots[0] || !slots[1])
    $('#file-error').textContent = t('Choose exactly two files.', '请选择两张图片。')
  else $('#file-error').textContent = ''
  for (const i of [0, 1]) $('#name' + i).textContent = slots[i]?.name || t('Choose image', '选择图片')
  $('[data-cmd=start]').disabled = list.length !== 2 || !slots[0] || !slots[1]
}
const messages = () => ({
  size: t('One image exceeds 40 MiB.', '有图片超过 40 MiB。'),
  dimensions: t(
    'Use images from 16 px per side up to 16,384 px, with at most 36 million pixels each.',
    '每边应为 16 至 16384 像素，每张不超过 3600 万像素。',
  ),
  shape: t(
    'Aspect ratios differ by over 0.5%. Match the framing first so the same details line up.',
    '两张图宽高比相差超过 0.5%，请先对齐构图再比较。',
  ),
  animated: t('Use still frames instead of animated images.', '请先将动图保存为单帧图片。'),
  format: t('Choose a valid JPEG, PNG or WebP image.', '请使用有效的 JPEG、PNG 或 WebP 图片。'),
})
async function importPair() {
  if (working || !slots[0] || !slots[1]) return
  const job = ++token,
    list = [],
    files = slots.slice()
  working = true
  const start = $('[data-cmd=start]')
  start.disabled = true
  start.textContent = t('Opening…', '载入中…')
  dlg.querySelectorAll('input,button:not([data-cmd=close])').forEach((b) => (b.disabled = true))
  try {
    for (const f of files) {
      if (f.size > Jury.maxBytes) throw Error('size')
      const bytes = new Uint8Array(await f.arrayBuffer())
      const meta = Jury.header(bytes)
      const img = await createImageBitmap(new Blob([bytes], { type: meta.mime }), {
        imageOrientation: 'from-image',
      })
      list.push(img)
      if (job !== token || !dlg.open) {
        release(list)
        return
      }
    }
    install(
      list,
      files.map((f) => f.name),
    )
  } catch (e) {
    release(list)
    if (job === token && $('#file-error')) {
      $('#file-error').textContent = messages()[e.message] || messages().format
      start.textContent = t('Start blind test', '开始盲测')
      dlg.querySelectorAll('input,button').forEach((b) => (b.disabled = false))
    }
  } finally {
    working = false
  }
}
function render() {
  document.documentElement.lang = t('en', 'zh-CN')
  document.title = t('CropJury · Blind photo comparison', 'CropJury · 图片细节盲测')
  root.innerHTML = `<header><div class="shell header-in"><div class="brand"><img alt="" src="${document.querySelector('link[rel=icon]').href}">CropJury</div>
  <div class="local">${icon('lock')}${t('On this device', '仅在本机处理')}</div><span class="flex"></span>
  ${mini('help', 'more', t('How it works', '使用帮助'))}${btn('lang', t('中文', 'EN'), 'quiet lang')}${btn('new', icon('plus') + t('New pair', '新建对比'), 'primary')}</div></header>
  <main class="shell">
  <div class="heading"><div><div class="kicker"><span></span>${demo ? t('DEMO  /  KINGFISHER', '示例  /  翠鸟') : t('BLIND COMPARISON', '双图盲测')}</div>
  <h1 id="question"></h1></div>
  <div class="actions">${btn('share', icon('share') + t('Share blind test', '分享盲测'), 'secondary')}${btn('results', icon('chart') + '<span id="results-label"></span>', 'accent')}</div></div>
  <div class="toolbar"><div class="switch" role="group" aria-label="${t('View', '查看模式')}">${btn('pair', icon('pair') + t('Side by side', '并排'))}${btn('wipe', icon('wipe') + t('Wipe', '滑动'))}${btn('diff', icon('diff') + t('Difference', '差异'), '', `aria-keyshortcuts="D" title="${t('Toggle the difference map', '切换差异图')} (D)"`)}</div>
  <div class="navigator">${mini('prev', 'prev', t('Previous detail', '上一处'))}<b id="step"></b>${mini('next', 'next', t('Next detail', '下一处'))}</div>
  <label class="zoom">${icon('zoom')}<input type="range" min="1" max="16" step=".05" id="zoom" aria-label="${t('Magnification', '放大倍数')}"><output id="scale"></output></label></div>
  <section class="views" id="views" aria-label="${t('Matching crops', '同步局部')}">
  ${[0, 1].map((side) => `<div class="view"><canvas class="photo" id="img${side}" width="1200" height="800" aria-label="${side ? 'B' : 'A'}"></canvas><b class="tag">${side ? 'B' : 'A'}</b></div>`).join('')}
  <div id="wipe-line" aria-hidden="true"><i>‹ ›</i></div><input id="wipe" type="range" aria-label="${t('Wipe position', '分隔线位置')}" min="1" max="99" value="${split}"></section>
  <div class="picks">${[0, 2, 1].map((v) => btn('pick' + v, `${v === 2 ? icon('equal') : ''}<span>${v === 2 ? t('Tie', '平局') : t('Pick ', '选 ') + (v ? 'B' : 'A')}</span><kbd>${['A', 'B', 'T'][v]}</kbd>`, 'pick')).join('')}</div>
  <div id="diff-tools" hidden>
    <span class="legend">${t('Same', '相同')}<i style="background:linear-gradient(to right,${Jury.ramp.map((rgb) => 'rgb(' + rgb.join(',') + ')').join(',')})"></i>${t('Larger change', '差异大')}</span>
    <label class="gain">${t('Gain', '增益')}<input type="range" id="gain" min="1" max="32" step="1" value="${gain}"><output for="gain" id="gain-label"></output></label>
    ${btn('back', t('Back to A/B', '返回对比') + '<kbd>D</kbd>', 'primary')}
  </div>
  <div id="hint" class="hint">${icon('move')}<span>${t('Drag either crop to pan both. A and B shuffle for each detail.', '拖动图片可同步平移。每个局部的 A、B 都随机排列。')}</span></div>
  <div id="diff-hint" class="hint" hidden>${t('Brighter areas show larger differences. Drag to pan or raise the gain to see subtle changes.', '越亮的地方差异越大。拖动可同步平移，提高增益可看清细微差别。')}</div>
  <section class="rack"><div class="map"><canvas id="map" aria-label="${t('Choose the center of the crop', '定位局部中心')}"></canvas></div>
  <div class="rail"><div class="rail-head"><b>${t('Details', '查看局部')}</b><span id="pending"></span><span class="flex"></span>${mini('remove', 'trash', t('Remove this detail', '移除此局部'))}</div>
  <div class="film" id="film"></div></div>
  <div class="meta"><span>${icon('crop')} ${t('Crop dimensions', '局部尺寸')}</span><b id="dimensions"></b>${btn('reset', icon('reload') + t('Restart voting', '重置投票'), 'quiet')}</div>
  </section>
  <footer><span>CropJury　v0.2.0</span>${btn('count', t('Tally replies', '汇总回票'), 'quiet')}${btn('help', t('Guide & credits', '帮助与来源'), 'quiet')}<a href="https://github.com/haixia-sketch/CropJury" target="_blank" rel="noreferrer">GitHub ↗</a></footer>
  </main><div class="sr" role="status" id="progress"></div>`
  $('#drop').textContent = t('Drop two images to compare', '放入两张图片开始对比')
  bindScene()
  makeFilm()
  refresh()
}
function paint(c, index, pt, opacity = 1) {
  const g = c.getContext('2d')
  g.save()
  if (opacity === 1) g.clearRect(0, 0, c.width, c.height)
  g.globalAlpha = opacity
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  const img = photos[index]
  g.drawImage(img, ...Jury.sample(img, pt, ratio), 0, 0, c.width, c.height)
  g.restore()
}
function thumb(i) {
  const c = $('#thumb' + i)
  paint(c, 0, points[i])
  paint(c, 1, points[i], 0.5)
}
function makeFilm() {
  $('#film').innerHTML =
    points
      .map((p, i) =>
        btn(
          'spot' + i,
          `<canvas id="thumb${i}" width="162" height="108"></canvas><span>${num(i + 1)}</span><i>${icon('tick')}</i>`,
          'tile',
          `aria-label="${t('Detail ', '局部 ') + (i + 1)}"`,
        ),
      )
      .join('') +
    btn('add', icon('plus') + t('Add', '添加'), 'add', points.length >= Jury.maxPoints ? 'disabled' : '')
  points.forEach((_, i) => thumb(i))
}
function drawMap() {
  const c = $('#map')
  c.width = 360
  c.height = 226
  const g = c.getContext('2d'),
    w = Math.min(c.width, c.height * ratio),
    h = w / ratio,
    l = (c.width - w) / 2,
    top = (c.height - h) / 2
  g.fillStyle = '#27312c'
  g.fillRect(0, 0, 360, 226)
  photos.forEach((img, i) => {
    g.globalAlpha = i ? 0.5 : 1
    g.drawImage(img, l, top, w, h)
  })
  g.globalAlpha = 1
  const p = Jury.frame(points[at], ratio),
    x = l + (p.x - p.w / 2) * w,
    y = top + (p.y - p.h / 2) * h
  g.fillStyle = '#06110a77'
  g.beginPath()
  g.rect(l, top, w, h)
  g.rect(x, y, p.w * w, p.h * h)
  g.fill('evenodd')
  g.strokeStyle = '#e0ff66'
  g.lineWidth = 4
  g.strokeRect(x, y, p.w * w, p.h * h)
  points.forEach((q, j) => {
    if (j === at) return
    g.beginPath()
    g.arc(l + q.x * w, top + q.y * h, 7, 0, Math.PI * 2)
    g.fillStyle = '#fff'
    g.fill()
    g.lineWidth = 2
    g.strokeStyle = '#14231f'
    g.stroke()
  })
}
function recolor() {
  if (!diff || !heat) return
  Jury.colorize(heat.delta, heat.pixels.data, gain)
  $('#img1').getContext('2d').putImageData(heat.pixels, 0, 0)
  $('#gain-label').textContent = gain + '×'
  $('#gain').setAttribute('aria-valuetext', gain + '×')
}
function drawDifference() {
  const read = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height)
  const left = $('#img0'),
    blend = read(left),
    pixels = read($('#img1'))
  heat = { delta: Jury.blendAndMeasure(blend.data, pixels.data), pixels }
  left.getContext('2d').putImageData(blend, 0, 0)
  recolor()
}
function drawCrops() {
  const p = points[at],
    f = Jury.frame(p, ratio)
  for (const side of [0, 1]) paint($('#img' + side), side ^ p.flip, p)
  heat = null
  if (diff) {
    try {
      drawDifference()
    } catch {
      // Unbundled file:// images may be readable for display only.
      diff = false
      notice(
        t(
          'Cannot read crop pixels. Try the offline editor or choose local files.',
          '无法读取局部像素，请使用单文件离线版或选择本机图片。',
        ),
      )
      return refresh()
    }
  }
  $('#zoom').value = p.z
  $('#scale').textContent = Number(p.z.toFixed(2)) + '×'
  $('#dimensions').textContent =
    Array.from(
      new Set(photos.map((photo) => Math.round(photo.width * f.w) + ' × ' + Math.round(photo.height * f.h))),
    )
      .sort((a, b) => parseInt(b) - parseInt(a))
      .join('  /  ') + ' px'
  drawMap()
  thumb(at)
}
function refresh() {
  const r = Jury.tally(points),
    pt = points[at]
  $('#step').textContent = num(at + 1) + ' / ' + num(points.length)
  $('#pending').textContent = r.count + ' / ' + points.length + ' ' + t('voted', '已选')
  $('#progress').textContent = $('#pending').textContent + ' · ' + $('#step').textContent
  $('#results-label').textContent = r.complete
    ? t('Reveal results', '揭晓结果')
    : t('Results', '结果') + ' ' + r.count + '/' + points.length
  $('[data-cmd=results]').disabled = !r.complete
  $('[data-cmd=remove]').disabled = points.length <= 1
  const mode = diff ? 'diff' : wipe ? 'wipe' : 'pair'
  $('#question').textContent = diff
    ? t('Where do they differ?', '哪些地方有差异？')
    : t('Which crop looks better?', '哪边的细节更好？')
  $('#views').classList.toggle('wiping', mode === 'wipe')
  $('#views').classList.toggle('difference', diff)
  $('.picks').hidden = $('#hint').hidden = diff
  $('#diff-tools').hidden = $('#diff-hint').hidden = !diff
  $('#views').style.setProperty('--split', split + '%')
  $('#wipe').value = split
  for (const cmd of ['pair', 'wipe', 'diff'])
    $('[data-cmd=' + cmd + ']').setAttribute('aria-pressed', String(cmd === mode))
  document.querySelectorAll('.tile').forEach((el, i) => {
    el.setAttribute('aria-pressed', String(i === at))
    el.classList.toggle('done', points[i].vote !== null)
  })
  for (const i of [0, 1, 2]) $('[data-cmd=pick' + i + ']').setAttribute('aria-pressed', String(pt.vote === i))
  const tags = diff ? [t('50/50 blend', '等权叠图'), t('Difference', '差异图')] : ['A', 'B']
  for (const side of [0, 1]) {
    const photo = $('#img' + side)
    photo.parentElement.classList.toggle('picked', !diff && pt.vote === side)
    photo.parentElement.querySelector('.tag').textContent = tags[side]
    photo.setAttribute('aria-label', tags[side])
  }
  $('[data-cmd=prev]').disabled = at === 0
  $('[data-cmd=next]').disabled = at === points.length - 1
  const tile = $('[data-cmd=spot' + at + ']'),
    rail = $('#film')
  if (
    tile.offsetLeft < rail.scrollLeft ||
    tile.offsetLeft + tile.offsetWidth > rail.scrollLeft + rail.clientWidth
  )
    rail.scrollLeft = tile.offsetLeft - rail.clientWidth / 2 + tile.offsetWidth / 2
  drawCrops()
}

function update(patch) {
  const p = points[at],
    hadVote = p.vote !== null
  if (!Jury.move(p, patch, ratio)) return
  id = Jury.sessionId()
  if (hadVote) {
    notice(t('Crop changed. Vote again for this detail.', '该局部已更改，请重新选择。'))
    refresh()
  } else drawCrops()
}
function bindScene() {
  $('#gain').oninput = (e) => {
    gain = Number(e.target.value)
    recolor()
  }
  $('#zoom').oninput = (e) => update({ z: Number(e.target.value) })
  $('#wipe').oninput = (e) => {
    split = Number(e.target.value)
    $('#views').style.setProperty('--split', split + '%')
  }
  for (const c of document.querySelectorAll('.photo,#map')) {
    c.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return
      drag = {
        c,
        box: c.getBoundingClientRect(),
        p: Jury.frame(points[at], ratio),
        x: e.clientX,
        y: e.clientY,
        at,
      }
      c.setPointerCapture(e.pointerId)
      if (c.id === 'map') c.onpointermove(e)
    }
    c.onpointermove = (e) => {
      if (!drag || drag.c !== c || !e.isPrimary || drag.at !== at) return
      const { box, p, x, y } = drag
      if (c.id === 'map') {
        const w = Math.min(360, 226 * ratio),
          h = w / ratio
        update({
          x: (((e.clientX - box.x) / box.width) * 360 - (360 - w) / 2) / w,
          y: (((e.clientY - box.y) / box.height) * 226 - (226 - h) / 2) / h,
        })
      } else
        update({
          x: p.x - ((e.clientX - x) / box.width) * p.w,
          y: p.y - ((e.clientY - y) / box.height) * p.h,
        })
    }
    c.onlostpointercapture = () => {
      drag = null
    }
    c.onpointercancel = () => {
      drag = null
    }
  }
}
function changeIndex(i) {
  at = Jury.clamp(i, 0, points.length - 1)
  drag = null
  split = 50
  refresh()
}
function vote(v) {
  if (diff) {
    notice(t('Return to A/B to vote. Press D or Escape.', '请先返回对比再投票，可按 D 或 Esc。'))
    return
  }
  if (![0, 1, 2].includes(v)) return
  points[at].vote = v
  changeIndex(Jury.next(points, at))
  if (Jury.tally(points).complete) {
    notice(t('All votes in. Reveal when ready.', '已选完，可以揭晓结果了。'))
    $('[data-cmd=results]').focus({ preventScroll: true })
  }
}
function keyRows() {
  return [0, 1]
    .map(
      (k) =>
        `<div class="key-row"><b>${srcName(k)}</b><span dir="auto">${escapeText(label(k))}</span><small>${photos[k].width} × ${photos[k].height}</small></div>`,
    )
    .join('')
}
function countDialog() {
  popup(
    t('Tally replies', '汇总回票'),
    `<p>${t('Paste one result per line from the same test. You can tally an earlier test even without the original images.', '每行粘贴一份回传结果，须来自同一场盲测。不需要重开原图，也能汇总过去的盲测。')}</p>
  <textarea rows="4" id="replies" spellcheck="false" aria-label="${t('Reply lines', '回传结果')}" placeholder="CJ-14ABCDEF / 1 2 =&#10;CJ-14ABCDEF / 1 1 2"></textarea>
  <div id="counts" aria-live="polite"></div><p class="muted">${t('Match the ID against your private key. Each valid line counts once, including identical picks. These are informal votes with no identity checks. Closing clears the text.', '请用对照表核对编号。每个有效行都计一次，相同选择也会累计。盲测不验证投票者身份，关窗后清空文本。')}</p>`,
  )
  const area = $('#replies'),
    out = $('#counts')
  area.oninput = () => {
    try {
      const data = Jury.countReplies(area.value)
      if (!data.count) {
        out.replaceChildren()
        return
      }
      out.innerHTML = `<div class="ticket"><b>#${data.code}</b>${data.count} ${t('replies', '份回票')}</div>
      <table><thead><tr><th>${t('Detail', '局部')}</th><th>${srcName(0)}</th><th>${srcName(1)}</th><th>${t('Tie', '平局')}</th></tr></thead><tbody>${[...data.details, data.totals].map((arr, k) => `<tr><th>${k === data.details.length ? t('Total', '合计') : num(k + 1)}</th>${arr.map((n) => '<td>' + n + '</td>').join('')}</tr>`).join('')}</tbody></table>
      ${data.repeats ? `<p class="muted">${t('Identical lines counted again', '重复选择仍计入')} · ${data.repeats}</p>` : ''}`
    } catch (e) {
      const [reason, line] = e.message.split(' ')
      out.textContent =
        reason === 'limit'
          ? t('Use fewer than 64,001 characters.', '最多 64000 字。')
          : t('Check line ', '请检查第 ') +
            line +
            t(' · ', ' 行 · ') +
            (reason === 'format'
              ? t('Invalid reply.', '格式无效。')
              : t('Different test ID or length.', '盲测编号或局部数量不一致。'))
    }
  }
  area.focus()
}
function share() {
  popup(
    t('Share a blind test', '分享盲测'),
    `<p>${t('Send one HTML file. Reviewers can open it offline, make their picks and send you the result line. Nothing is collected automatically.', '保存一份 HTML，朋友用浏览器离线打开，选完后把结果行发给你。没有自动收集功能。')}</p>
  <div class="ticket"><b>#${id}</b><span>${points.length} ${t('pairs', '组')} · 900 × 600 px</span></div>
  <p>${t('The file includes both visible crops at every position. Check for private details. A wide crop may show the whole picture.', '文件包含每个位置的两张局部图。请检查画面里的敏感信息，低倍数可能展示整张图。')}</p>
  <p class="muted">${t('The file omits filenames, original metadata and your votes. The order is hidden for casual comparison only.', '文件不含原文件名、原图元数据和你的选择。随机换位只用于日常盲测。')}</p>
  <details><summary>${t('Show my private source key', '展开本机来源对照表')}</summary>${keyRows()}</details><p class="muted">${t('Save the key separately to interpret replies after you close this tab. It includes your filenames.', '保存来源对照表，关闭后也能看懂回传结果。对照表包括文件名，请自己保留。')}</p>${btn('count', t('Already have replies? Tally them here', '已有回票？点此汇总'), 'quiet')}`,
    btn('key', t('Save private key', '保存本机对照表'), 'secondary') +
      btn('ballot', icon('download') + t('Save ballot HTML', '保存盲测 HTML'), 'primary'),
  )
}
function downloadKey() {
  const lines = [
    'CropJury #' + id,
    '',
    ...[0, 1].map(
      (i) =>
        srcName(i) + ' — ' + JSON.stringify(label(i)) + ' · ' + photos[i].width + ' × ' + photos[i].height,
    ),
    '',
    t(
      'In the reply, 1 and 2 refer to the sources above. = means a tie.',
      '回传结果中的 1 和 2 对应上面的两张图，等号表示平局。',
    ),
    ...points.map((p, i) => {
      const f = Jury.frame(p, ratio)
      return (
        num(i + 1) +
        '   x ' +
        (f.x * 100).toFixed(2) +
        '%   y ' +
        (f.y * 100).toFixed(2) +
        '%   ×' +
        f.z.toFixed(2)
      )
    }),
  ]
  save(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }), 'CropJury-' + id + '-private.txt')
}
async function downloadBallot() {
  if (working) return
  working = true
  const b = $('[data-cmd=ballot]'),
    old = b.innerHTML
  b.disabled = true
  const raster = canvas(900, 600),
    data = []
  try {
    for (const [i, p] of points.entries()) {
      b.textContent = i + 1 + ' / ' + points.length
      await new Promise((r) => setTimeout(r, 12))
      if (!dlg.open || !b.isConnected) return
      data.push(
        [0, 1].map((k) => {
          paint(raster, k, p)
          return raster.toDataURL('image/png')
        }),
      )
    }
    const file = ballotHTML(data, id, zh)
    save(new Blob([file], { type: 'text/html;charset=utf-8' }), 'CropJury-' + id + '.html')
    dlg.close()
    notice(t('Ballot ready. Keep the key for yourself.', '盲测文件已生成。对照表请自己保留。'))
  } catch {
    notice(t('Export failed. Try fewer details.', '导出失败，请减少局部数量。'))
  } finally {
    working = false
    b.innerHTML = old
    b.disabled = false
  }
}
function result() {
  const { totals, votes, complete } = Jury.tally(points)
  if (!complete) return
  const lead =
    totals[0] === totals[1]
      ? t('Even split', '两边平分')
      : t('More votes for ', '更多票投给了') + srcName(totals[0] > totals[1] ? 0 : 1)
  popup(
    t('Your results', '盲测结果'),
    `<div class="result"><strong>${lead}</strong><div>${totals.map((n, i) => `<span>${i === 2 ? t('Ties', '平局') : srcName(i)} <b>${n}</b></span>`).join('')}</div></div>
  ${keyRows()}
  <div class="history">${points.map((p, i) => `<div><span>${num(i + 1)}</span><span>A · ${srcName(p.flip)}</span><span>B · ${srcName(1 - p.flip)}</span><b>${votes[i] === 2 ? t('Tie', '平局') : t('Picked ', '选了') + (p.vote ? 'B' : 'A')}</b></div>`).join('')}</div>
  <p class="muted">${t('The PNG shows both crops with neutral source numbers and your picks. Check the visible content before sharing.', 'PNG 会展示两张局部、来源编号及你的选择，省去文件名。分享前请检查可见内容。')}</p>`,
    btn('reset', t('Vote again', '再选一次'), 'secondary') +
      btn('sheet', icon('download') + t('Save results PNG', '保存结果 PNG'), 'primary'),
  )
}
async function sheet() {
  const r = Jury.tally(points)
  if (!r.complete || working) return
  working = true
  try {
    const c = canvas(1500, 245 + points.length * 535)
    const g = c.getContext('2d'),
      temp = canvas(690, 460)
    g.fillStyle = '#f4f5ef'
    g.fillRect(0, 0, c.width, c.height)
    const write = (s, x, y, size, color = '#17231e') => {
      g.fillStyle = color
      g.font = '600 ' + size + 'px "Segoe UI", system-ui'
      g.fillText(s, x, y)
    }
    write('CropJury   /   #' + id, 52, 66, 42)
    write(t('Ties', '平局') + '  ' + r.totals[2], 1270, 66, 30)
    for (const k of [0, 1])
      write(srcName(k) + '    ·    ' + r.totals[k] + t(' votes', ' 票'), 50 + 710 * k, 141, 34)
    for (const [i, p] of points.entries()) {
      const y = 182 + i * 535
      for (const k of [0, 1]) {
        const x = 50 + 710 * k
        paint(temp, k, p)
        g.fillStyle = '#d7dfd4'
        g.fillRect(x, y, 690, 460)
        g.drawImage(temp, x, y)
        const picked = r.votes[i] === k
        g.fillStyle = picked ? '#d9fc58' : '#e2e7df'
        g.fillRect(x, y + 460, 690, 55)
        write(
          num(i + 1) +
            '     ' +
            (r.votes[i] === 2
              ? t('Tie', '平局')
              : picked
                ? t('Selected', '入选')
                : t('Alternative', '另一版')),
          x + 17,
          y + 497,
          25,
        )
      }
    }
    write(t('Personal preference · Matching details', '个人偏好  ·  同位置对比'), 50, c.height - 30, 25)
    const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/png'))
    if (!blob) throw Error('No PNG')
    save(blob, 'CropJury-' + id + '-results.png')
  } catch {
    notice(t('PNG export failed.', 'PNG 导出失败。'))
  } finally {
    working = false
  }
}

function help() {
  popup(
    t('A two-minute blind test', '两分钟学会盲测'),
    `<h3>1　${t('Choose two versions', '选两版')}</h3>
  <p>${t('Start with the demo, or drop two images of the same subject. For a fair test, match the framing first. Each crop is sampled at the same relative coordinates and displayed at the same size.', '先用示例，或拖入同一画面的两个版本。请先对齐构图。每组按相同比例位置取景，统一显示大小。')}</p>
  <h3>2　${t('Check the details', '检查细节')}</h3><p>${t('Add up to eight details. Drag a crop or use the map to move it. Use the slider to zoom and Wipe for a moving split. Changing the crop clears its vote.', '最多可查看八处。拖动图片或点击小地图调整位置，用滑杆放大，也可用滑动模式对照。更改取景会清空该处投票。')}</p>
  <p>${t('Press D for an equal blend and a map of the current crop. Raise Gain to highlight small pixel changes. Bright areas show where the images differ most. Press D again to compare and vote. This view stays out of shared ballots and result sheets.', '按 D 查看当前局部的等权叠图和差异图。提高增益能看清微小差异。画面越亮，表示两版差异越大。再按 D 返回盲选。差异图不会进入盲测文件或结果图。')}</p>
  <h3>3　${t('Vote, then reveal', '盲选再揭晓')}</h3><p>${t('Press A, B or T for a tie. Use ← and → to revisit a vote. Source order is randomized per detail. Results reflect personal preference. Reloading clears the session.', '按 A、B 或 T 键选择或判平，左右键返回其他局部。每个局部独立随机排列，结果只代表个人偏好。刷新会清除本轮数据。')}</p>
  <p class="muted">${t('The demo compares a photograph with a version reduced to one third in each dimension.', '示例将原照片与长宽分别缩小到三分之一的版本对比。')} <a href="https://commons.wikimedia.org/wiki/File:Alcedo_Atthis_881594.jpg" target="_blank" rel="noreferrer">LubosHouska · CC0</a></p>`,
  )
}
function handle(cmd) {
  if (cmd === 'close') {
    token++
    dlg.close()
    return
  }
  if (working) return
  if (cmd === 'new') return newPair()
  if (cmd === 'both') return $('#both').click()
  if (cmd === 'start') return importPair()
  if (cmd === 'example') return example()
  if (!points.length) return
  if (cmd === 'lang') {
    zh = !zh
    return render()
  }
  if (cmd === 'help') return help()
  if (cmd === 'share') return share()
  if (cmd === 'count') return countDialog()
  if (cmd === 'key') return downloadKey()
  if (cmd === 'ballot') return downloadBallot()
  if (cmd === 'results') return result()
  if (cmd === 'sheet') return sheet()
  if (cmd === 'diff' || cmd === 'back') {
    diff = cmd === 'diff' && !diff
    drag = null
    refresh()
    const mode = diff ? 'diff' : wipe ? 'wipe' : 'pair'
    $('[data-cmd=' + mode + ']').focus({ preventScroll: true })
    return
  }
  if (cmd === 'pair' || cmd === 'wipe') {
    diff = false
    drag = null
    wipe = cmd === 'wipe'
    split = 50
    return refresh()
  }
  if (cmd === 'prev' || cmd === 'next') return changeIndex(at + (cmd === 'prev' ? -1 : 1))
  if (cmd.startsWith('spot')) return changeIndex(Number(cmd.slice(4)))
  if (cmd.startsWith('pick')) return vote(Number(cmd.slice(4)))
  if (cmd === 'reset') {
    return popup(
      t('Start voting again?', '重新投票？'),
      `<p>${t('Keep the crops, clear every vote and shuffle the order.', '保留局部位置，清空全部选择并重新随机排列。')}</p>`,
      btn('close', t('Cancel', '取消'), 'secondary') + btn('restart', t('Restart', '重新开始'), 'primary'),
    )
  }
  if (cmd === 'restart') {
    diff = false
    points = points.map((p) => Jury.point(p.x, p.y, p.z, ratio))
    dlg.close()
    changeIndex(0)
    return
  }
  if (cmd === 'remove' && points.length > 1) {
    if (points[at].vote !== null)
      return popup(
        t('Remove this detail?', '移除此局部？'),
        `<p>${t('Its vote will be removed too.', '这处的选择也会一并移除。')}</p>`,
        btn('close', t('Cancel', '取消'), 'secondary') + btn('delete', t('Remove', '移除'), 'primary'),
      )
    cmd = 'delete'
  }
  if (cmd === 'delete' && points.length > 1) {
    points.splice(at, 1)
    id = Jury.sessionId()
    dlg.close()
    makeFilm()
    return changeIndex(at)
  }
  if (cmd === 'add' && points.length < Jury.maxPoints) {
    const candidates = [
      [0.3, 0.68],
      [0.7, 0.32],
      [0.5, 0.33],
      [0.2, 0.5],
      [0.74, 0.7],
      [0.48, 0.8],
      [0.5, 0.5],
      [0.8, 0.5],
      [0.5, 0.2],
    ]
    const nearest = ([x, y]) => Math.min(...points.map((p) => Math.hypot(x - p.x, y - p.y)))
    const [x, y] = candidates.sort((a, b) => nearest(b) - nearest(a))[0]
    points.push(Jury.point(x, y, Math.max(points[at].z, 3), ratio))
    id = Jury.sessionId()
    makeFilm()
    changeIndex(points.length - 1)
    notice(t('Drag to frame the new detail.', '拖动图片，选好要比较的局部。'))
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cmd]')
  if (b && !b.disabled) handle(b.dataset.cmd)
})
dlg.addEventListener('cancel', () => token++)
dlg.addEventListener('close', () => {
  if (!dlg.open) {
    dlg.replaceChildren()
    slots = []
  }
})
dlg.addEventListener('change', (e) => {
  const el = e.target
  if (!el.files?.length) return
  if (el.id === 'both') setFiles(el.files)
  else {
    slots[Number(el.dataset.slot)] = el.files[0]
    setFiles(slots)
  }
  el.value = ''
})
document.addEventListener('keydown', (e) => {
  if (working || !points.length || dlg.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
  if (e.target.tagName === 'INPUT' && e.key.startsWith('Arrow')) return
  if (e.shiftKey && e.key.startsWith('Arrow')) {
    const p = Jury.frame(points[at], ratio)
    const dx = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    const dy = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    e.preventDefault()
    update({ x: p.x + (dx * p.w) / 16, y: p.y + (dy * p.h) / 16 })
    return
  }
  const k = {
    a: 'pick0',
    b: 'pick1',
    t: 'pick2',
    d: 'diff',
    escape: diff && 'back',
    arrowleft: 'prev',
    arrowright: 'next',
  }[e.key.toLowerCase()]
  if (k) {
    e.preventDefault()
    handle(k)
  }
})
document.addEventListener('dragover', (e) => {
  e.preventDefault()
  if (!working && !dlg.open && e.dataTransfer.types.includes('Files')) $('#drop').hidden = false
})
document.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) $('#drop').hidden = true
})
document.addEventListener('drop', (e) => {
  e.preventDefault()
  $('#drop').hidden = true
  if (!working && e.dataTransfer.files.length) {
    newPair()
    setFiles(e.dataTransfer.files)
  }
})
root.textContent = t('Opening the example…', '正在打开示例…')
example()
