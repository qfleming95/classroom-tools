const {createWorker}=require('tesseract.js'),fs=require('fs'),path=require('path')
process.chdir(path.join(__dirname,'local','recognition'))
let next=0
async function run(){
 const w=await createWorker('eng',1,{langPath:path.join(path.dirname(require.resolve('@tesseract.js-data/eng')),'4.0.0_best_int'),cacheMethod:'none'})
 await w.setParameters({tessedit_pageseg_mode:'6',user_defined_dpi:'250'})
 while(next<828){
  const k=next++,n=1+Math.floor(k/3),name=n+'-'+k%3
  if(fs.existsSync(name+'.out')||!fs.existsSync(name+'.png'))continue
  const {data}=await w.recognize(name+'.png',{}, {blocks:true,text:false})
  const words=data.blocks.flatMap(b=>b.paragraphs.flatMap(p=>p.lines.flatMap(l=>l.words.map(t=>[t.text,t.confidence,t.bbox,t.symbols.map(c=>Math.round(c.confidence*100)/100)]))))
  fs.writeFileSync(name+'.out',JSON.stringify(words))
  if(k%90===0)console.log(n,new Date())
 }
 await w.terminate()
}
Promise.all(Array.from({length:5},run))
