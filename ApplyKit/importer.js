import {readResume} from './read-resume.js';
import {extract,merge} from './extract.js';
import {getConfig,ready,endpoint} from './ai.js';
export function setupImporter(getProfile,commit){
  const $=id=>document.getElementById(id),dlg=$('ingest'),source=$('sourceText'),parse=$('parseResume');
  let cfg={},job=0,busy=false,cancel,profile,changes=[];
  function say(msg,bad=false){
    $('parseState').textContent=msg;$('parseState').classList.toggle('bad',bad);
  }
  function update(){
    const n=source.value.trim().length;
    $('wordCount').textContent=n+' / 30000 字';
    $('wordCount').classList.toggle('bad',n>30000);
    parse.disabled=busy||!ready(cfg)||!n||n>30000;
  }
  function lock(on){
    busy=on;source.readOnly=on;$('resumeFile').disabled=on;$('drop').inert=on;
    $('commitResume').disabled=on;$('sourceBack').disabled=on;update();
  }
  function returnToSource(){
    $('sourceStep').hidden=false;$('reviewStep').hidden=true;
    $('extracted').replaceChildren();changes=[];say('');update();
  }
  async function open(){
    profile=getProfile();
    $('destination').textContent='导入到「'+profile.name+'」';
    returnToSource();
    cfg=await getConfig();
    $('sendInfo').textContent=ready(cfg)?'仅在点击下方按钮后，才会将以上正文和字段名称发送至 '+new URL(endpoint(cfg.url).url).host+'（'+cfg.model+'）。可先删除不希望发送的内容。':'请先前往「AI 设置」保存接口、模型和密钥。文件只在本机读取。';
    lock(false);
    dlg.showModal();
  }
  $('upload').onclick=open;
  $('dismiss').onclick=()=>dlg.close();
  $('toConfig').onclick=()=>dlg.close();
  dlg.onclose=()=>{
    ++job;cancel?.abort();cfg={};$('resumeFile').value='';source.value='';
    $('fileName').textContent='选择简历，或拖放到这里';returnToSource();
  };
  async function file(f){
    if(!f||busy)return;
    const id=++job;lock(true);say('正在本机提取文字…');source.value='';$('fileName').textContent=f.name;
    try{
      const text=await readResume(f);
      if(job!==id)return;
      source.value=text;say(text.length>30000?'请将正文精简到 30000 字以内。':'已提取文字。请核对排版和内容，再开始解析。');
    }catch(e){if(id===job)say(e.message,true)}
    finally{if(job===id){lock(false);$('resumeFile').value=''}}
  }
  $('resumeFile').onchange=e=>file(e.target.files[0]);
  $('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over')};
  $('drop').ondragleave=()=>$('drop').classList.remove('over');
  $('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('over');file(e.dataTransfer.files[0])};
  source.oninput=()=>{update();say('')};
  function counts(){
    const n=changes.filter(x=>x.selected).length;
    const check=$('selectNew'),blank=changes.filter(x=>!x.old);
    check.disabled=!blank.length;check.checked=blank.length>0&&blank.every(x=>x.selected);
    check.indeterminate=!check.checked&&blank.some(x=>x.selected);
    $('reviewCount').textContent='已选 '+n+' / '+changes.length+' 项';
    $('commitResume').textContent='一键填入 '+n+' 项';$('commitResume').disabled=!n;
  }
  function review(){
    $('sourceStep').hidden=true;$('reviewStep').hidden=false;
    $('extracted').replaceChildren();let last;
    for(const x of changes){
      if(last!==x.title){
        const h=document.createElement('h3');h.textContent=x.title;$('extracted').append(h);last=x.title;
      }
      const label=document.createElement('label'),c=document.createElement('input'),v=document.createElement('span');
      c.type='checkbox';x.selected=c.checked=!x.old;v.textContent=x.value;
      if(x.old){
        const old=document.createElement('small');old.textContent='勾选将替换原值　'+x.old;v.append(old);
      }
      c.onchange=()=>{x.selected=c.checked;counts()};
      label.append(c,document.createTextNode(x.label),v);$('extracted').append(label);
    }
    counts();$('extracted').scrollTop=0;say('请核对栏目和经历顺序。已有且不同的值默认保留。');
  }
  $('sourceBack').onclick=returnToSource;
  $('selectNew').onchange=e=>{
    $('extracted').querySelectorAll('input').forEach((checkbox,i)=>{
      const x=changes[i];
      if(!x.old)x.selected=checkbox.checked=e.target.checked;
    });
    counts();
  };
  parse.onclick=async()=>{
    const id=++job;cancel=new AbortController();lock(true);say('正在解析简历，请保持此页打开。关闭可取消等待。');
    try{
      const rows=await extract(cfg,source.value.trim(),profile,cancel.signal);
      if(job!==id)return;
      lock(false);
      if(!rows.length){say('没有可新增的内容。可能已全部录入，或模型没有返回与原文一致的字段。');return}
      changes=rows;review();
    }catch(e){if(job===id){lock(false);say(e.message,true)}}
  };
  $('commitResume').onclick=async()=>{
    const chosen=changes.filter(x=>x.selected);
    if(!chosen.length||busy)return;
    lock(true);$('reviewStep').inert=true;
    try{
      await commit(merge(profile,chosen),chosen.length);dlg.close();
    }catch(e){say(e.message,true);lock(false);counts()}
    finally{$('reviewStep').inert=false}
  };
}
