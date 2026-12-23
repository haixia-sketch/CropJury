// Embed the same audited assets served by Pages. No packages or remote requests.
const fs = require('node:fs')
const path = require('node:path')
const read = (file, encoding = 'utf8') => fs.readFileSync(path.join(__dirname, 'web', file), encoding)
const embed = (file, mime) => 'data:' + mime + ';base64,' + read(file, 'base64')
const scripts = []
const doc = read('index.html')
  .replace(/href="mark.svg"/g, () => 'href="' + embed('mark.svg', 'image/svg+xml') + '"')
  .replace(/<link rel="stylesheet" href="([\w.-]+)">/g, (_, file) => '<style>' + read(file) + '</style>')
  .replace(/<script defer src="([\w.-]+)"><\/script>/g, (_, file) => {
    scripts.push('<script>' + read(file).replace(/<\/script/gi, '<\\/script') + '</script>')
    return ''
  })
  .replace('</body>', () => scripts.join('\n') + '</body>')
  .replace('data-photo="kingfisher.jpg"', () => 'data-photo="' + embed('kingfisher.jpg', 'image/jpeg') + '"')
if (scripts.length < 2 || /<script defer src=|<link rel="stylesheet"|data-photo="kingfisher.jpg"/.test(doc))
  throw Error('Check the HTML asset references')
const dir = path.join(__dirname, 'dist')
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(path.join(dir, 'CropJury.html'), doc)
console.log('Built dist/CropJury.html')
