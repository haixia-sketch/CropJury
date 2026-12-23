'use strict'
// Everything a reviewer needs travels inside the HTML, including lossless raster crops.
function runBallot(pairList, id, zh, tally, next) {
  const root = document.querySelector('main')
  const t = (a, b) => (zh ? b : a)
  const rows = pairList.map(() => ({ flip: crypto.getRandomValues(new Uint8Array(1))[0] & 1, vote: null }))
  let i = 0,
    finished = false
  function draw() {
    const row = rows[i],
      { complete, count, totals, votes } = tally(rows)
    document.documentElement.lang = zh ? 'zh-CN' : 'en'
    const name = (x) => (x === 2 ? t('Tie', '平局') : t('Source ', '来源 ') + (x + 1))
    const button = (a, label, active = false, disabled = false) =>
      `<button data-do="${a}" class="${active ? 'chosen' : ''}" ${disabled ? 'disabled' : ''}>${label}</button>`
    const code = 'CJ-' + id + ' / ' + votes.map((x) => (x === 2 ? '=' : x + 1)).join(' ')
    root.innerHTML = `<header><strong>◉　CropJury</strong><small>#${id}</small>${button('lang', t('中文', 'EN'))}</header>
    <h1>${finished ? t('Your picks', '你的选择') : t('Which crop looks better?', '哪边的细节更好？')}</h1>
    <p>${finished ? t('Send this line to the person who made the test. Nothing is sent automatically.', '把这行结果发给出题的人。页面不会自动发送任何信息。') : t('The order changes by crop. Vote on every pair to see the result.', '每组随机排列，全部选完后可揭晓结果。')}</p>
    ${
      finished
        ? `<div class="score">${totals.map((n, k) => `<span>${name(k)} <b>${n}</b></span>`).join('')}</div>
    <input aria-label="${t('Result', '结果')}" readonly value="${code}"><p>${t('1 and 2 identify the two source files. An equals sign means a tie.', '1 和 2 对应两份来源文件，等号表示平局。')}</p>`
        : ''
    }
    <div class="nav">${button('prev', '←', false, i === 0)} <b>${t('Detail', '局部')} ${i + 1} / ${rows.length}</b> ${button('next', '→', false, i === rows.length - 1)}</div>
    <section>${[0, 1].map((side) => `<article><img alt="${side ? 'B' : 'A'}" src="${pairList[i][side ^ row.flip]}">${button(String(side), finished ? name(side ^ row.flip) : t('Choose ', '选 ') + (side ? 'B' : 'A'), row.vote === side, finished)}</article>`).join('')}</section>
    <div class="nav">${finished ? `<b>${t('Your pick', '本局选择')} · ${name(votes[i])}</b>` : button('2', t('Tie', '平局'), row.vote === 2) + button('reveal', t('Reveal', '揭晓') + '　' + count + '/' + rows.length, complete, !complete)}</div>
    <footer>${t('Offline comparison · Your votes stay in this tab. Reloading starts over.', '离线盲测 · 选择仅保存在当前页面，刷新后会重来。')}</footer>`
    const input = document.querySelector('input')
    if (input) input.onclick = () => input.select()
  }
  function act(k) {
    if (k === 'lang') zh = !zh
    else if (k === 'prev') i = Math.max(0, i - 1)
    else if (k === 'next') i = Math.min(rows.length - 1, i + 1)
    else if (k === 'reveal' && tally(rows).complete) finished = true
    else if (!finished && ['0', '1', '2'].includes(k)) {
      rows[i].vote = Number(k)
      i = next(rows, i)
    } else return
    draw()
  }
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.target.tagName === 'INPUT') return
    const k = { a: '0', b: '1', t: '2', arrowleft: 'prev', arrowright: 'next' }[e.key.toLowerCase()]
    if (k) {
      e.preventDefault()
      act(k)
    }
  })
  root.onclick = (e) => {
    const b = e.target.closest('button')
    if (b && !b.disabled) act(b.dataset.do)
  }
  draw()
}
function ballotHTML(rows, id, zh = false, lib = typeof Jury === 'undefined' ? require('./core.js') : Jury) {
  if (!/^[A-F0-9]{8}$/.test(id) || !Array.isArray(rows) || !rows.length || rows.length > lib.maxPoints)
    throw Error('Invalid ballot')
  // Only copy raster data; never serialize source objects, names, editor state or votes.
  const data = rows.map((row) => {
    if (!Array.isArray(row) || row.length !== 2) throw Error('Invalid pair')
    return [0, 1].map((i) => {
      const raster = row[i]
      if (typeof raster !== 'string' || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(raster))
        throw Error('Expected PNG')
      return raster
    })
  })
  return `<!doctype html><html lang="${zh ? 'zh-CN' : 'en'}"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none';form-action 'none'">
  <title>CropJury · ${id}</title><style>
  *{box-sizing:border-box}body{margin:0;background:#f4f5ef;color:#17231e;font:16px system-ui,sans-serif}main{max-width:1200px;margin:auto;padding:clamp(12px,3vw,40px)}header,.nav,.score{display:flex;gap:16px;align-items:center;justify-content:center;flex-wrap:wrap}header{border-bottom:1px solid #d3d9cf;padding-bottom:15px}header strong{font-size:23px;margin-right:auto;letter-spacing:-1px}h1{font-size:clamp(24px,4vw,42px);letter-spacing:-.04em;margin-bottom:.25em}p,footer{color:#515e55}p{margin:6px 0 14px}.score{background:#193a2f;color:white;border-radius:14px;padding:18px}.score b{font-size:24px;color:#d9fc58;margin-left:7px}input,button{font:inherit;color:inherit;border:1px solid #c6cec3;border-radius:10px;background:white;padding:10px 16px;font-weight:600}button:not([disabled]){cursor:pointer}button:hover:not([disabled]),button.chosen{background:#d9fc58;border-color:#879840}button:disabled:not(.chosen){opacity:.55}input{width:100%;font-family:monospace;letter-spacing:1px;margin-top:12px}section{display:grid;grid-template-columns:1fr 1fr;gap:14px}article{min-width:0}article img,article button{display:block;width:100%;border-radius:13px}article img{aspect-ratio:1.5;object-fit:contain;background:#dadcd9;margin-bottom:8px}article button{height:48px}.nav{margin:14px auto}footer{font-size:13px;text-align:center;padding:10px}@media(max-width:650px){section{grid-template-columns:1fr;max-width:400px;margin:auto;gap:8px}article img{max-height:30vh}article button{height:40px;padding:6px}.nav{gap:7px;margin:8px 0}h1{margin-top:12px}p{font-size:13px}header strong{font-size:18px}header{gap:8px}}
  </style></head><body><main></main><noscript>Enable JavaScript to vote offline.</noscript>
  <script>(${runBallot.toString()})(${JSON.stringify(data)},"${id}",${!!zh},${lib.tally.toString()},${lib.next.toString()})<\/script>
  </body></html>`
}
if (typeof module !== 'undefined') module.exports = { ballotHTML }
