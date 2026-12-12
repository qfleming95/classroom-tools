const groups = [
  [1,35,'Alphabet'], [35,41,'Alphabet Review and Longer Words'],
  [42,53,'Digraphs'], [54,62,'VCe'], [63,68,'Reading Longer Words'],
  [69,76,'Ending Spelling Patterns'], [77,83,'R-Controlled Vowels'],
  [84,88,'Long Vowel Teams'], [89,94,'Other Vowel Teams'],
  [95,98,'Diphthongs and Silent Letters'], [99,106,'Suffixes and Prefixes'],
  [107,110,'Suffix Spelling Changes'], [111,118,'Low Frequency Spelling'],
  [119,128,'Additional Affixes']
]
const main = document.querySelector('main')
const escapeText = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const label = ([a,b,name]) => a+'–'+b+' · '+name
let query = '', group = '', draft = false, zoom = false

function home() {
  document.title = 'UFLI · Lessons'
  main.innerHTML = `<h1>UFLI Foundations</h1>
    <p class="muted">148 lesson pages · A–J and 1–128 · North American IPA in lesson titles</p>
    <div class="bar"><input type="search" aria-label="Find a lesson" placeholder="Lesson number, topic or sound">
    <select aria-label="Lesson group"><option value="">All groups</option>
    <option value="ready">A–J · Getting Ready</option>
    ${groups.map((g,i)=>`<option value="${i}">${label(g)}</option>`).join('')}</select></div>
    <div id="results"></div>`
  const input = main.querySelector('input'), select = main.querySelector('select')
  input.value = query
  select.value = group
  function filter() {
    query = input.value
    group = select.value
    const q = query.trim().toLowerCase().replace(/^lesson\s+/,'')
    const intro = ready.filter(([id,title])=>('getting ready '+id+' '+title).toLowerCase().includes(q))
    let html = (!group || group==='ready') && intro.length
      ? '<section><h2>A–J · Getting Ready</h2><div class="grid">'+intro.map(([id,title])=>
        `<a class="tile" href="#/lesson/${id}"><strong>Lesson ${id}</strong><span>${title}</span></a>`).join('')+'</div></section>' : ''
    groups.forEach((g,i)=>{
      if (group && group!==String(i)) return
      const items = book.filter(([id,title]) => {
        const n = parseInt(id)
        return n>=g[0] && n<=g[1] && (id.startsWith(q) || title.toLowerCase().includes(q) || g[2].toLowerCase().includes(q))
      })
      if (items.length) html += `<section><h2>${label(g)}</h2><div class="grid">${items.map(([id,title])=>
        `<a class="tile" href="#/lesson/${id}"><strong>Lesson ${id}</strong><span>${escapeText(title)}</span></a>`).join('')}</div></section>`
    })
    document.getElementById('results').innerHTML = html || '<p>No matching lessons.</p>'
  }
  input.oninput = select.onchange = filter
  filter()
}

// Keep each table cell aligned with its position on the printed page.
function transcript(cols,page,title) {
  let svg = '<svg viewBox="0 0 1700 2200" fill="#122f50" font-size="31">'
  // Preserve the printed objective and any rows skipped by both OCR passes.
  let gaps = '<rect width="1700" height="214"/>'
  cols.forEach((rows,j)=>{
    const left = (page%2 ? 35 : 85)+790*j
    for (const offset of [0,395]) {
      let start = 214
      for (const [y,heading,cells] of [...rows,[2110,true,[]]]) {
        if (!heading && !cells.some(([x,w])=>x<offset+395 && x+w>offset)) continue
        if (y-18-start>20) gaps += `<rect x="${left+offset}" y="${start}" width="395" height="${y-18-start}"/>`
        start = y+18
      }
    }
  })
  svg += `<title>${escapeText(title)}</title><defs><clipPath id="gaps${page}">${gaps}</clipPath></defs>
    <image href="local/scans/${page}.jpg" width="1700" height="2200" clip-path="url(#gaps${page})"/>`
  cols.forEach((rows,j)=>{
    const left = (page%2 ? 35 : 85)+790*j
    for (const [y,heading,cells] of rows) {
      if (heading) svg += `<rect x="${left+10}" y="${y-18}" width="765" height="37" fill="#dbe8f6"/>`
      for (const [x,w,t] of cells) {
        svg += `<text x="${left+x}" y="${y+10}" font-weight="${heading?700:400}" textLength="${w}" lengthAdjust="spacingAndGlyphs">${escapeText(t)}</text>`
      }
    }
  })
  return svg+'</svg>'
}

function lesson(k) {
  const [id,title,pages] = book[k]
  document.title = 'UFLI · Lesson '+id+' · '+title
  const link = (i,text) => book[i] ? `<a class="btn" href="#/lesson/${book[i][0]}">${text} ${book[i][0]}</a>` : ''
  main.innerHTML = `<small>${groups.filter(([a,b])=>parseInt(id)>=a && parseInt(id)<=b).map(g=>g[2]).join(' / ')}</small>
    <h1>Lesson ${id} · ${escapeText(title)}</h1>
    <p class="muted">The draft uses automated transcription and partial IPA conversion. Check sounds and word lists against the scan.</p>
    <div class="tools">${link(k-1,'←') || '<a class="btn" href="#/lesson/J">← J</a>'}<button>Scan</button><button>Transcript</button><button>Zoom</button>${link(k+1,'Next')}</div>
    ${pages.map((cols,j)=>{
      const page = 2*k+j+1
      return `<figure><figcaption>Page ${page+61} · ${j+1} of 2</figcaption><div class="sheet">
        <img src="local/scans/${page}.jpg" width="1700" height="2200" style="height:auto" alt="Lesson ${id}, printed page ${page+61}">
        ${transcript(cols,page,'Lesson '+id+' · '+title)}</div></figure>`
    }).join('')}
    <div class="bar">${link(k-1,'Previous')}<a href="#" class="btn">All lessons</a>${link(k+1,'Next')}</div>`
  const buttons = main.querySelectorAll('button')
  function update() {
    main.classList.toggle('zoom',zoom)
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',[!draft,draft,zoom][i]))
    main.querySelectorAll('img,svg').forEach(el=>el.toggleAttribute('hidden',el.tagName==='IMG'?draft:!draft))
  }
  buttons[0].onclick = ()=>{draft=false; update()}
  buttons[1].onclick = ()=>{draft=true; update()}
  buttons[2].onclick = ()=>{zoom=!zoom; update()}
  update()
}
function gettingReady(k) {
  const [id,title,url,slides] = ready[k]
  document.title = 'UFLI · Lesson '+id
  main.innerHTML = `<small>Getting Ready</small><h1>Lesson ${id} · ${title}</h1>
    <p>These lessons are outside the scanned book. Slides and speaker notes from your PowerPoint, with sounds adapted to IPA. Open the deck for animations.</p>
    <div class="tools">${k?'<a class="btn" href="#/lesson/'+ready[k-1][0]+'">Previous</a>':''}
    <a class="btn" target="_blank" rel="noopener" href="${url}">Open slides ↗</a>
    <a class="btn" href="#/lesson/${ready[k+1]?.[0]||1}">Next</a></div>
    ${slides.map((s,i)=>`<article><small>Slide ${i+1} of ${slides.length}</small><img loading="lazy" src="local/${id}-${i+1}.jpg" alt="Lesson ${id}, slide ${i+1}"><div>${escapeText(s)}</div></article>`).join('')}`
}
function route() {
  const intro = ready.findIndex(([id])=>location.hash==='#/lesson/'+id)
  if (intro>=0) {gettingReady(intro);window.scrollTo(0,0);return}
  const k = book.findIndex(([id])=>location.hash==='#/lesson/'+id)
  if (k<0) home()
  else lesson(k)
  window.scrollTo(0,0)
}
window.addEventListener('hashchange',route)
route()
