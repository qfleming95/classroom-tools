const groups = [
  [1,35,'Alphabet'], [35,41,'Alphabet Review and Longer Words'],
  [42,53,'Digraphs'], [54,62,'VCe'], [63,68,'Reading Longer Words'],
  [69,76,'Ending Spelling Patterns'], [77,83,'R-Controlled Vowels'],
  [84,88,'Long Vowel Teams'], [89,94,'Other Vowel Teams'],
  [95,98,'Diphthongs and Silent Letters'], [99,106,'Suffixes and Prefixes'],
  [107,110,'Suffix Spelling Changes'], [111,118,'Low Frequency Spelling'],
  [119,128,'Additional Affixes']
]
if (location.protocol !== 'file:') {
  document.querySelector('nav').insertAdjacentHTML('beforeend', '<a href="../">Literacy Tools</a>')
}
const main = document.querySelector('main')
const escapeText = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const label = ([a,b,name]) => a+'–'+b+' · '+name
let query = '', group = '', zoom = false

function home() {
  document.title = 'UFLI · Lessons'
  function tile([id,title]) {
    const name = escapeText('Lesson '+id+' · '+title).replaceAll('"','&quot;')
    return `<a class="tile" href="#/lesson/${id}" title="${name}" aria-label="${name}">${id}</a>`
  }
  main.innerHTML = `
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
      ? '<section><h2>Getting Ready</h2><div class="grid">'+intro.map(tile).join('')+'</div></section>' : ''
    groups.forEach((g,i)=>{
      if (group && group!==String(i)) return
      const items = book.filter(([id,title]) => {
        const n = parseInt(id)
        return n>=g[0] && n<=g[1] && (id.startsWith(q) || title.toLowerCase().includes(q) || g[2].toLowerCase().includes(q))
      })
      if (items.length) html += `<section><h2>${g[2]}</h2><div class="grid">${items.map(tile).join('')}</div></section>`
    })
    document.getElementById('results').innerHTML = html || '<p>No matching lessons.</p>'
  }
  input.oninput = select.onchange = filter
  filter()
  directoryReview()
}

// Source text and IPA are separate so reviewing a printed character never
// silently substitutes a pronunciation. Ambiguous OCR stays visible.
const sounds = new Map([
  ['ă','æ'],['ĕ','ɛ'],['ĭ','ɪ'],['ŏ','ɑ'],['ŭ','ʌ'],['ā','eɪ'],['ē','i'],
  ['ī','aɪ'],['ō','oʊ'],['ū','u'],['yū','ju'],['oo','ʊ'],['sh','ʃ'],['ch','tʃ'],
  ['j','dʒ'],['y','j'],['r','ɹ'],['g','ɡ'],['t̲h̲','ð'],['th','θ'],['zh','ʒ'],
  ['aw','ɔ'],['oi','ɔɪ'],['ow','aʊ'],['ar','ɑɹ'],['er','ɝ'],['or','ɔɹ'],
  ['air','ɛɹ'],['ear','ɪɹ'],['ng','ŋ']
])
let ipa = false
function display(t) {
  return escapeText(ipa ? t.replace(/\/([^/\s]+)\//gu,(raw,s)=>sounds.has(s)?'/'+sounds.get(s)+'/':raw) : t)
}

const rows = new Map()
const storageKey = 'ufli-proof-v1'
let changes = {}
try { changes = JSON.parse(localStorage.getItem(storageKey) || '{}') || {} } catch {}
function indexLine(k,page,side,line) {
  const [y,level,cells,score,flags] = line
  const key = [page,side,y].join('-')
  const source = cells.map(c=>c[2])
  rows.set(key,{key,k,page,side,y,level,cells,score,flags,source})
}
book.forEach(([id,title,pages,banner],k)=>{
  pages.forEach((cols,p)=>{
    const page = 2*k+p+1
    indexLine(k,page,2,[165,3,[[0,1580,banner]],null,['Manually transcribed']])
    cols.forEach((col,side)=>col.forEach(line=>indexLine(k,page,side,line)))
  })
})
function validEdit(row,edit) {
  return row && edit && edit.original===JSON.stringify(row.source)
    && Array.isArray(edit.text) && edit.text.length===row.source.length
    && edit.text.every(s=>typeof s==='string')
}
// Match the original cells so a shifted row cannot inherit an edit after re-OCR.
const imported = typeof corrections === 'undefined' ? {} : corrections
function correction(row) {
  const local = changes[row.key]
  if (validEdit(row,local)) return local
  const saved = imported[row.key]
  if (validEdit(row,saved)) return saved
}
const checked = row=>Boolean(correction(row))
const values = row=>correction(row)?.text ?? row.source
const cutoffKey = 'ufli-review-cutoff'
const cutoffs = Array.from({length:34}, (_,i)=>67+i)
let reviewCutoff = 82
try {
  const saved = Number(localStorage.getItem(cutoffKey))
  if (cutoffs.includes(saved)) reviewCutoff = saved
} catch {}
const needsReview = row=>Number.isFinite(row.score) && row.score < reviewCutoff && !checked(row)
function queue(k) {
  return Array.from(rows.values()).filter(row=>(k===undefined || row.k===k) && needsReview(row))
}

function directoryReview() {
  const bar=main.querySelector('.bar')
  bar.insertAdjacentHTML('beforeend',`
    <select aria-label="Review confidence threshold" title="Review lines scoring below this percentage">
      ${cutoffs.map(n=>`<option value="${n}">Below ${n}%</option>`).join('')}
    </select>
    <button class="proof"></button><button class="export">Export text</button><button class="backup">Backup</button><button class="restore">Restore</button><input hidden type="file" accept=".json">`)
  const cutoff=bar.querySelector('select:last-of-type')
  const button=bar.querySelector('.proof')
  function updateReview() {
    const pending=queue()
    button.textContent='Review '+pending.length.toLocaleString()
    button.disabled=!pending.length
    button.onclick=()=>review(pending[0],true)
  }
  cutoff.value=String(reviewCutoff)
  cutoff.onchange=()=>{
    reviewCutoff=Number(cutoff.value)
    try { localStorage.setItem(cutoffKey, String(reviewCutoff)) } catch {}
    updateReview()
  }
  updateReview()
  bar.querySelector('.export').onclick=()=>{
    const lines=[]
    for(const row of rows.values()){
      if(row.level===3)lines.push('', 'Lesson '+book[row.k][0]+' · Page '+(row.page+61))
      lines.push(values(row).join('\t'))
    }
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}))
    a.download='UFLI-transcript.txt'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  bar.querySelector('.backup').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(changes)],{type:'application/json'}))
    a.download='ufli-corrections.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  const file=bar.querySelector('[type=file]')
  bar.querySelector('.restore').onclick=()=>file.click()
  file.onchange=async()=>{
    if(!file.files.length)return
    try {
      const imported=Object.entries(JSON.parse(await file.files[0].text()))
      const valid=imported.filter(([key,v])=>validEdit(rows.get(key),v))
      if(!valid.length) return alert('No matching corrections in this file.')
      if(!confirm('Restore '+valid.length+' matching lines? These will replace any edits to the same lines.'))return
      const merged={...changes,...Object.fromEntries(valid)}
      localStorage.setItem(storageKey,JSON.stringify(merged))
      changes=merged
      home()
    } catch { alert('Could not restore this backup. Check the file and browser storage.') }
  }
}

function lineHTML(row) {
  const label=checked(row)?'Reviewed':needsReview(row)?'Check this line':'Edit this line'
  const text=values(row)
  const cells=row.cells.map(([x,w],i)=>{
    const next=row.cells.find((cell,j)=>j>i && text[j])?.[0]??790
    const start=i===0 && x<80 ? 0 : Math.min(760,x)
    const width=Math.max(20,next-start)
    return `<span style="left:${start/7.9}%;width:${width/7.9}%">${display(text[i])||' '}</span>`
  })
  const content=row.level===3?display(text[0]):cells.join('')
  return `<div class="line level${row.level} ${needsReview(row)?'flagged':''}" data-key="${row.key}" title="${label}"><button aria-label="${label}" class="marker">${checked(row)?'✓':needsReview(row)?'•':'·'}</button>${content||' '}</div>`
}
function transcript(cols,page) {
  return `<div class="paper">${lineHTML(rows.get(page+'-2-165'))}<div class="columns">${cols.map((col,side)=>
    '<div>'+col.map(([y])=>lineHTML(rows.get([page,side,y].join('-')))).join('')+'</div>'
  ).join('')}</div></div>`
}

let scan=false
function lesson(k) {
  const [id,title,pages] = book[k]
  document.title = 'UFLI · Lesson '+id+' · '+title
  const link = (i,text) => book[i] ? `<a class="btn" href="#/lesson/${book[i][0]}">${text} ${book[i][0]}</a>` : ''
  const pending=queue(k)
  main.innerHTML = `<small>${groups.filter(([a,b])=>parseInt(id)>=a && parseInt(id)<=b).map(g=>g[2]).join(' / ')}</small>
    <h1>Lesson ${id} · ${escapeText(title)}</h1>
    <p class="muted">Draft transcription. Orange dots mark unreviewed lines scoring below ${reviewCutoff}%. Click any line to compare it with the book.</p>
    <div class="tools">${link(k-1,'←') || '<a class="btn" href="#/lesson/J">← J</a>'}<button>Text</button><button>IPA</button><button>Scan</button><button>Zoom</button><button class="proof" ${pending.length?'':'disabled'}>Review ${pending.length}</button>${link(k+1,'Next')}</div>
    ${pages.map((cols,j)=>{
      const page=2*k+j+1
      return `<figure><figcaption>Page ${page+61} · ${j+1} of 2</figcaption><div class="sheet">
        ${scan?`<img src="local/scans/${page}.jpg" alt="Lesson ${id}, printed page ${page+61}">`:transcript(cols,page)}</div></figure>`
    }).join('')}
    <div class="bar">${link(k-1,'Previous')}<a href="#" class="btn">All lessons</a>${link(k+1,'Next')}</div>`
  const buttons = main.querySelectorAll('.tools button')
  main.classList.toggle('zoom',zoom)
  ;[!scan&&!ipa,!scan&&ipa,scan,zoom].forEach((on,i)=>buttons[i].setAttribute('aria-pressed',on))
  buttons[0].onclick=()=>{scan=false;ipa=false;lesson(k)}
  buttons[1].onclick=()=>{scan=false;ipa=true;lesson(k)}
  buttons[2].onclick=()=>{scan=true;lesson(k)}
  buttons[3].onclick=()=>{zoom=!zoom;lesson(k)}
  buttons[4].onclick=()=>review(pending[0])
  main.querySelectorAll('.paper').forEach(p=>p.onclick=e=>{
    const target=e.target.closest('[data-key]')
    if(target && (e.target.closest("button") || !window.getSelection().toString()))review(rows.get(target.dataset.key))
  })
}

function review(first,global=false) {
  const dialog=document.createElement('dialog')
  document.body.append(dialog)
  const list=queue(global?undefined:first.k)
  if(!list.includes(first))list.unshift(first)
  let index=list.indexOf(first)
  const refresh=()=>global?home():lesson(first.k)
  dialog.onclose=()=>{dialog.remove();refresh()}
  dialog.showModal()
  function show(){
    const row=list[index]
    const {key,k,page,y,side,flags,score}=row
    const x=(page%2?35:85)+(side===1?790:0)
    const width=side===2?1580:790
    const height=side===2?130:46
    dialog.innerHTML=`<div class="bar"><strong>Lesson ${book[k][0]} · Page ${page+61}</strong><small>${index+1} / ${list.length}</small><button class="close">Close</button></div>
    <p>${score==null?'No OCR score':'Lowest character score '+score+'%'} · ${flags.filter(flag=>flag!=='Below 98%').join(' · ')||'OCR check'}</p>
    <svg viewBox="${x} ${y-height/2-36} ${width} ${height+72}" aria-label="Original line in context">
      <image href="local/scans/${page}.jpg" width="1700" height="2200"/>
      <rect x="${x}" y="${y-height/2}" width="${width}" height="${height}" fill="none" stroke="#ed7428" stroke-width="2"/>
    </svg>
    <form><p>Match the printed line, including punctuation. Leave an extra OCR entry blank to remove it.</p>
    <div class="fields">${row.source.map((_,i)=>`<input aria-label="Text ${i+1}" autocomplete="off" spellcheck="false">`).join('')}</div>
    <div class="symbols">${['ă','ĕ','ĭ','ŏ','ŭ','ā','ē','ī','ō','ū','ə','ŋ','t̲h̲','→','’','*'].map(s=>`<button type="button">${s}</button>`).join('')}</div>
    <div class="bar"><button type="button" class="back" ${index===0?'disabled':''}>Previous</button><button type="button" class="skip">Skip</button><button type="button" class="reset">Reset</button><button class="save">Save & next</button></div>
    <small>Enter saves this line in this browser. Use Backup on the lesson directory to keep a copy.</small></form>`
    const fields=[...dialog.querySelectorAll('input')]
    let field=fields[0]
    fields.forEach((el,i)=>{el.value=values(row)[i];el.onfocus=()=>field=el})
    field.focus()
    dialog.querySelectorAll('.symbols button').forEach(b=>b.onclick=()=>{
      field.setRangeText(b.textContent,field.selectionStart,field.selectionEnd,'end')
      field.focus()
    })
    dialog.querySelector('.close').onclick=()=>dialog.close()
    dialog.querySelector('.back').onclick=()=>{index--;show()}
    function advance(){if(++index===list.length)dialog.close();else show()}
    dialog.querySelector('.skip').onclick=advance
    function commit(edit){
      const next={...changes}
      if(edit)next[key]=edit
      else delete next[key]
      try {localStorage.setItem(storageKey,JSON.stringify(next))}
      catch {alert('Could not save. Check browser storage before continuing.');return false}
      changes=next
      return true
    }
    dialog.querySelector('.reset').onclick=()=>{if(commit(null))show()}
    dialog.querySelector('form').onsubmit=e=>{
      e.preventDefault()
      if(commit({original:JSON.stringify(row.source),text:fields.map(f=>f.value)}))advance()
    }
  }
  show()
}


function gettingReady(k) {
  const [id,title,url,slides] = ready[k]
  document.title = 'UFLI · Lesson '+id
  main.innerHTML = `<small>Getting Ready</small><h1>Lesson ${id} · ${title}</h1>
    <p>These lessons are outside the scanned book. Slides and speaker notes from your PowerPoint, with sounds adapted to IPA. Animation previews are still images.</p>
    <div class="tools">${k?'<a class="btn" href="#/lesson/'+ready[k-1][0]+'">Previous</a>':''}
    ${location.protocol === 'file:' ? '<a class="btn" target="_blank" rel="noopener" href="'+url+'">Open slides ↗</a>' : ''}
    <a class="btn" href="#/lesson/${ready[k+1]?.[0]||1}">Next</a></div>
    ${slides.map((s,i)=>`<article><small>Slide ${i+1} of ${slides.length}</small><img loading="lazy" src="local/${id}-${i+1}.jpg" alt="Lesson ${id}, slide ${i+1}"><div>${escapeText(s)}</div></article>`).join('')}`
}
function route() {
  document.body.classList.toggle('directory', !location.hash.startsWith('#/lesson/'))
  const intro = ready.findIndex(([id])=>location.hash==='#/lesson/'+id)
  if (intro>=0) {gettingReady(intro);window.scrollTo(0,0);return}
  const k = book.findIndex(([id])=>location.hash==='#/lesson/'+id)
  if (k<0) home()
  else lesson(k)
  window.scrollTo(0,0)
}
window.addEventListener('hashchange',route)
route()
