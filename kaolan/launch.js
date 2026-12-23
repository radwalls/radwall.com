(async function () {
  'use strict'
  if (self !== top) return
  const token = location.hash.slice(1)
  history.replaceState(null, '', location.pathname)
  const status = document.querySelector('[role=status]')
  const unpack = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
  if (!token) {
    location.replace(document.querySelector('a').href)
    return
  }
  try {
    status.textContent = 'Opening your studio…'
    const key = await crypto.subtle.importKey('raw', unpack(token), 'AES-GCM', false, ['decrypt'])
    const res = await fetch('./studio.bin?v=2', {credentials:'omit',cache:'no-store'})
    if (!res.ok) throw Error('bundle unavailable')
    const payload = new Uint8Array(await res.arrayBuffer())
    const bytes = await crypto.subtle.decrypt({name:'AES-GCM',iv:payload.subarray(0,12)},key,payload.subarray(12))
    const files = JSON.parse(new TextDecoder().decode(bytes))
    const urls = {}
    for (const [name,[type,data]] of Object.entries(files)) {
      urls[name] = URL.createObjectURL(new Blob([unpack(data)],{type}))
    }
    const read = file => new TextDecoder().decode(unpack(files[file][1]))
    const inline = (src,name) => src.replaceAll(name,urls[name])
    const sheet = document.createElement('style')
    sheet.textContent = Object.keys(urls).filter(name=>/\.(woff2|otf|ttf|png)$/.test(name)).reduce(inline,read('style.css'))
    document.head.append(sheet)
    const icon = document.createElement('link')
    icon.rel='icon'
    icon.href=urls['mark.svg']
    document.head.append(icon)
    document.title='Kaolan · Radwall'
    const parts = read('index.html').split('<body>')[1].split('</body>')[0]
    document.body.innerHTML=inline(parts,'mark.svg')
    document.querySelector('#welcome').remove()
    const script = document.createElement('script')
    const program = ['presets.js','probe.js','main.js'].map(read).join('\n;\n')
      .replace('fetch(url)','fetch(localFiles[url])')
      .replace("addModule('amp.js')","addModule(localFiles['amp.js'])")
    script.src=URL.createObjectURL(new Blob(['const localFiles='+JSON.stringify(urls)+';\n',program],{type:'text/javascript'}))
    document.head.append(script)
  } catch {
    status.textContent='The private page could not open. Please sign in again.'
  }
})()
