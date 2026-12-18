// 只提取文本。PDF 和压缩包解析库随扩展提供，解析期间不调用 AI。
async function readPdf(buffer){
  const pdf=await import('./vendor/pdf.min.mjs');
  pdf.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href;
  const task=pdf.getDocument({data:new Uint8Array(buffer),isEvalSupported:false,useWasm:false,
    cMapUrl:new URL('./vendor/cmaps/',import.meta.url).href,cMapPacked:true,disableFontFace:true});
  try{
    const locked=new Promise((_,reject)=>{task.onPassword=()=>reject(Error('PDF 需要密码'))});
    const doc=await Promise.race([task.promise,locked]);
    if(doc.numPages>40)throw Error('简历页数超过 40 页，请保留需要的页面后重试。');
    const pages=[];
    for(let i=1;i<=doc.numPages;i++){
      const page=await doc.getPage(i);
      const {items}=await page.getTextContent();
      let text='',last;
      for(const item of items){
        if(typeof item.str!=='string')continue;
        if(last&&!text.endsWith('\n')){
          if(Math.abs(last.transform[5]-item.transform[5])>Math.max(item.height*.7,3))text+='\n';
          else if(item.transform[4]-last.transform[4]-last.width>1.5)text+=' ';
        }
        text+=item.str+(item.hasEOL?'\n':'');last=item;
      }
      pages.push(text.trim());page.cleanup();
    }
    return pages.join('\n\n');
  }finally{await task.destroy()}
}
async function readDocx(buffer){
  const zip=await globalThis.JSZip.loadAsync(buffer);
  if(!zip.file('word/document.xml'))throw Error('没有找到 Word 正文。');
  const files=zip.file(/^word\/(?:header\d+|document|footer\d+)\.xml$/);
  const rank=f=>f.name.includes('header')?0:f.name.includes('footer')?2:1;
  const out=[];
  let total=0;
  for(const f of files.sort((a,b)=>rank(a)-rank(b))){
    const xml=await new Promise((resolve,reject)=>{
      let data='';
      const stream=f.internalStream('string');
      stream.on('data',s=>{
        total+=s.length;
        if(total>12000000){stream.pause();reject(Error('Word 正文过大，请改为粘贴简历文字。'));return}
        data+=s;
      }).on('error',reject).on('end',()=>resolve(data)).resume();
    });
    if(/<!DOCTYPE/i.test(xml))throw Error('异常的文档格式。');
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    if(doc.querySelector('parsererror'))throw Error('文档解析失败。');
    for(const para of doc.getElementsByTagNameNS('*','p')){
      const parts=[];
      for(const x of para.getElementsByTagNameNS('*','*')){
        if(x.closest('p')&&x.closest('p')!==para)continue;
        if(x.localName==='t')parts.push(x.textContent);
        if(x.localName==='tab'||x.localName==='br')parts.push(' ');
      }
      if(parts.length)out.push(parts.join(''));
    }
  }
  return out.join('\n');
}
export async function readResume(file){
  if(file.size>15*1024*1024)throw Error('文件超过 15 MB，请压缩或直接粘贴文字。');
  const ext=file.name.split('.').pop().toLowerCase(),buffer=await file.arrayBuffer();
  let text='';
  if(ext==='pdf'){
    try{text=await readPdf(buffer)}
    catch{throw Error('无法读取 PDF，请使用未加密、40 页以内的文字版 PDF，或粘贴正文。')}
  }else if(ext==='docx'){
    try{text=await readDocx(buffer)}
    catch{throw Error('无法读取 Word 文件。请另存为未加密的 DOCX 或粘贴正文。')}
  }else if(['txt','md'].includes(ext)){
    try{text=new TextDecoder('utf-8',{fatal:true}).decode(buffer)}
    catch{text=new TextDecoder('gb18030').decode(buffer)}
  }else throw Error('支持文字版 PDF、DOCX、TXT 和 Markdown。旧版 DOC 请先另存为 DOCX。');
  text=text.replace(/\r\n?/g,'\n').replace(/\u0000/g,'').replace(/\n{3,}/g,'\n\n').trim();
  if(!text)throw Error('没有提取到文字。扫描件或图片请先转成文字，再粘贴到下方。');
  return text;
}
