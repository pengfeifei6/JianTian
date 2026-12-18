import {load,current,groups,catalog} from './schema.js';
import {plan} from './match.js';
import {ready,getConfig} from './ai.js';
import {pageAction} from './page.js';
import {siteControls} from './site.js';
import {directoryRequest} from './directory.js';
import './float.js';
import {rememberJob} from './jobs.js';
const $=id=>document.getElementById(id);
const demo=!!$('demo'), state=await load(), cfg=await getConfig();
const [tab]=demo?[null]:await chrome.tabs.query({active:true,currentWindow:true});
const show=(msg='',bad=false)=>{$('status').textContent=msg;$('status').classList.toggle('bad',bad)};
function create(tag,text='',cl=''){
  const e=document.createElement(tag);e.textContent=text;e.className=cl;return e;
}
let docId,report,busy=false;
async function run(action,data={}){
  if(demo)return pageAction(action,{...data,practice:true});
  if(!tab?.id||!/^https?:\/\//i.test(tab.url||''))throw Error('请在普通招聘网页中使用。练习页请直接使用页内面板。');
  const target=action==='apply'?{tabId:tab.id,documentIds:[docId]}:{tabId:tab.id};
  let first;
  try{[first]=await chrome.scripting.executeScript({target,func:pageAction,args:[action,data]})}
  catch{throw Error('无法操作此页。请确认页面允许扩展访问，刷新后重新打开插件。')}
  if(!first?.result||first.result.stale)throw Error('表单已变化，请重新预览。');
  if(action==='scan')docId=first.documentId;
  return first.result;
}
function lock(on){
  busy=on;
  for(const id of ['controls','confirm','details','undo','quick','reset'])if($(id))$(id).inert=on;
}
async function job(fn){
  if(busy)return;
  lock(true);
  try{await fn()}catch(e){reset();show(e.message,true)}finally{lock(false)}
}
function reset(){
  $('details').style.maxHeight='';report=null;$('controls').hidden=false;$('confirm').hidden=true;
  $('details').hidden=true;$('details').replaceChildren();$('quick').textContent='快捷复制';show();
}
function summary(){
  reset();
  const entries=catalog(current(state)).filter(f=>f.value);
  $('size').textContent=entries.length+' 项资料可用';
  $('scope').replaceChildren(new Option('全部栏目',''));
  for(const g of groups)if(entries.some(f=>f.group===g.id))$('scope').append(new Option(g.name,g.id));
  $('fill').disabled=$('preview').disabled=$('quick').disabled=!entries.length;
  if(!entries.length)show('请先点「管理简历」，填写并保存常用资料。');
}
function updateCaption(){
  $('fill').textContent=$('useAI').checked?'AI 一键填写':'一键填写';
}
function refreshDirectory(){
  const ai=$('useAI').checked;
  if(demo){
    globalThis.jtDirectory.ai=ai;globalThis.jtDirectory.refresh();
  }else if(tab?.id&&chrome.scripting){
    chrome.scripting.executeScript({target:{tabId:tab.id},func:enabled=>{
      const d=globalThis.jtDirectory;if(d?.active){d.ai=enabled;d.refresh()}
    },args:[ai]}).catch(()=>{});
  }
}
$('host').textContent=demo?'本机练习 · 网页不会提交':/^https?:/.test(tab?.url||'')?'当前网站　'+new URL(tab.url).host:'请切换到招聘网页后再打开';
$('profile').replaceChildren(...state.profiles.map(p=>new Option(p.name,p.id)));
$('profile').value=state.active;
$('profile').onchange=async e=>{
  state.active=e.target.value;summary();await chrome.storage.local.set({active:state.active});refreshDirectory();
};
$('scope').onchange=reset;
$('useAI').disabled=!ready(cfg);$('useAI').checked=ready(cfg)&&!!cfg.enabled;
$('useAI').onchange=()=>{reset();updateCaption();refreshDirectory()};
$('settings').textContent=ready(cfg)?'AI 设置 ↗':cfg.url?'补充密钥 ↗':'配置接口 ↗';
$('settings').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('manage.html#ai')});
$('manage').onclick=()=>chrome.runtime.openOptionsPage();
if(!demo){
  const openJobs=id=>chrome.tabs.create({url:chrome.runtime.getURL('manage.html#jobs'+(id?'/'+id:''))});
  $('jobs').onclick=()=>openJobs();
  $('track').onclick=()=>job(async()=>{
    const meta=await run('job');
    await openJobs(await rememberJob(meta,current(state),true));
  });
}
function draw(){
  const {rows,all}=report;
  $('details').replaceChildren();$('details').hidden=false;
  $('confirm').hidden=false;$('controls').hidden=true;
  const frag=document.createDocumentFragment();
  function refresh(){
    const count=rows.filter(r=>r.chosen&&r.match).length;
    $('apply').textContent='填入 '+count+' 项';$('apply').disabled=!count;
  }
  const template=create('select');template.append(new Option('请选择资料来源',''));
  for(const f of all)template.append(new Option(f.title,f.key));
  for(const r of rows){
    const item=create('div','','item'),label=create('label'),check=create('input'),select=template.cloneNode(true),value=create('small'),badge=create('span','','tag');
    check.type='checkbox';
    label.append(check,document.createTextNode((r.group?r.group+' · ':'')+r.title),badge);
    select.setAttribute('aria-label',r.title+' 的资料来源');
    select.value=r.match?.key||'';
    function display(){
      check.disabled=!r.match;check.checked=!!r.chosen;
      badge.textContent=r.locked||r.match?.manual?'手动':r.method||'待匹配';
      value.textContent=r.match?(r.match.manual&&!r.chosen?'勾选后显示内容':r.match.value):r.reason||'未选择资料';
    }
    check.onchange=()=>{r.chosen=check.checked;display();refresh()};
    select.onchange=()=>{
      r.match=all.find(f=>f.key===select.value);r.method='手动';r.chosen=!!r.match;display();refresh();
    };
    display();item.append(label,select,value);frag.append(item);
  }
  $('details').append(frag);$('details').scrollTop=0;refresh();
}
function notes(r){
  return ['识别 '+r.total+' 项，保留原值 '+r.existing+' 项。',r.notice].filter(Boolean).join(' ');
}
async function scan(preview){
  reset();show('正在识别当前页…');
  const info=await run('scan');
  if($('useAI').checked)show('识别到 '+info.fields.length+' 项，正在匹配，请保持面板打开…');
  report=await plan(info,current(state),$('useAI').checked?cfg:null,$('scope').value);
  report.job=info.job;
  for(const r of report.rows)r.chosen=r.auto;
  if(!report.rows.length){
    show(!report.total?report.notice:notes(report)+(report.existing===report.total?'所有已识别项都有内容。':'所选范围内没有空白项。'),!report.total);return;
  }
  if(preview){
    show('检测到 '+report.rows.length+' 个空白项。'+notes(report)+' 可改选或取消勾选。');
    draw();return;
  }
  await apply();
}
async function apply(){
  const data=report;
  const items=data.rows.filter(r=>r.chosen&&r.match).map(r=>({id:r.id,field:r.match.label,value:r.match.value}));
  show('正在填写并核对…');
  const {done,failed,reasons={},widgets}=items.length?await run('apply',{ref:data.ref,items}):{done:0,failed:[]};
  if(done&&!demo){
    try{if(await rememberJob(data.job,current(state)))data.notice+=' 已记入投递记录。'}
    catch{data.notice+=' 岗位记录保存失败，可手动记录。'}
  }
  reset();
  const pending=data.rows.filter(r=>!r.chosen||failed.includes(r.id));
  show('已填 '+done+' 项，待处理 '+pending.length+' 项。'+notes(data)+(widgets?' 自定义选项可能需手动撤销。':'')+(pending.length?'\n剩余项可直接在网页补填。':''),!!failed.length);
  if(pending.length){
    $('details').hidden=false;$('details').style.maxHeight=demo?'160px':'92px';
    for(const r of pending)$('details').append(create('small',(r.group?r.group+' · ':'')+r.title+'　'+(reasons[r.id]||r.reason||'未勾选'),'pair'));
  }
}
$('preview').onclick=()=>job(()=>scan(true));
$('fill').onclick=()=>job(()=>scan(false));
$('apply').onclick=()=>job(apply);
$('back').onclick=reset;
$('undo').onclick=()=>job(async()=>{
  reset();const {done,skipped}=await run('undo');
  show(done||skipped?'已撤销 '+done+' 项，跳过 '+skipped+' 项。':'当前页没有可撤销的填写。');
});
$('quick').onclick=()=>{
  const open=$('quick').textContent==='返回填写';reset();if(open)return;
  $('quick').textContent='返回填写';$('controls').hidden=true;$('details').hidden=false;
  const filter=create('input');filter.type='search';filter.placeholder='搜索字段名或别名';
  const list=create('div');$('details').append(filter,list);filter.focus();
  const data=catalog(current(state)).filter(x=>x.value);
  function update(){
    list.replaceChildren();
    for(const f of data.filter(f=>[f.title,...f.aka].some(a=>a.includes(filter.value.trim())))){
      const row=create('div','','copyline'),b=create('button','复制','link');
      row.append(create('span',f.title),b);list.append(row);
      b.onclick=async()=>{
        try{await navigator.clipboard.writeText(f.value);b.textContent='已复制';setTimeout(()=>b.textContent='复制',1200)}
        catch{show('浏览器未允许复制，请从简历页面手动复制。',true)}
      };
    }
  }
  filter.oninput=update;update();
};
summary();updateCaption();
if(demo){
  $('reset').onclick=()=>{location.reload()};
  globalThis.jtDirectory=globalThis.jtMountDirectory(directoryRequest,true);
}else siteControls(tab).then(refreshDirectory).catch(()=>{});
