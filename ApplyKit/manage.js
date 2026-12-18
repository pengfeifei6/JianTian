import {groups,fieldsFor,catalog,newProfile,load,current} from './schema.js';
import {optionsFor,pairedStudy} from './options.js';
import {normalize} from './match.js';
import {setupImporter} from './importer.js';
import {mountJobs} from './job-view.js';
import {readJobs,jobLock,restoreJobs} from './jobs.js';
import {endpoint,ask,ready,getConfig,saveConfig,releaseHost} from './ai.js';
const $=id=>document.getElementById(id);
function el(tag,text,cl){
  const e=document.createElement(tag);
  if(text)e.textContent=text;
  if(cl)e.className=cl;
  return e;
}
function btn(text,fn,cl='link'){
  const b=el('button',text,cl);b.type='button';b.onclick=fn;return b;
}
const s=await load();
let p=current(s), group=groups[0], timer, revision=0, stale=false, queue=Promise.resolve();
function toast(msg){
  $('toast').textContent=msg;$('toast').hidden=false;clearTimeout(timer);
  timer=setTimeout(()=>$('toast').hidden=true,3000);
}
function save(){
  const rev=++revision;
  $('saved').textContent='保存中…';
  const copy=structuredClone(s);
  queue=queue.then(async()=>{
    if(stale)throw Error('其他页面已修改资料，请刷新');
    await chrome.storage.local.set(copy);
    if(rev===revision){$('saved').textContent='已保存在本机';$('saved').classList.remove('bad')}
  }).catch(()=>{
    $('saved').textContent=stale?'资料已更新，请刷新':'保存失败，请导出备份';
    $('saved').classList.add('bad');
  });
}
function fingerprint(x){return JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v)}
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area!=='local'||!changes.profiles)return;
  if(fingerprint(changes.profiles.newValue)===fingerprint(s.profiles))return;
  if($('saved').textContent==='保存中…')return;
  stale=true;
  $('saved').textContent='另一页已修改，请刷新';
  $('saved').classList.add('bad');
  $('resume').inert=true;
  toast('请刷新本页，以加载另一页保存的资料。');
});
function mark(){
  const all=catalog(p),num=all.filter(f=>f.value).length;
  $('filled').textContent='已填 '+num+' / '+all.length+' 项';
  $('bar').value=Math.round(100*num/all.length);$('ratio').textContent=$('bar').value+'%';
  for(const g of groups){
    const part=all.filter(f=>f.group===g.id);
    $('count'+g.id).textContent=part.filter(f=>f.value).length+'/'+part.length;
  }
  $('amount').textContent='共 '+s.profiles.length+' 份简历。接口设置和密钥不在备份内。';
}
function choose(g){
  group=g;$('search').value='';render();window.scrollTo(0,0);
}
const icons=[
'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2q0-4 8-4t8 4v2',
'M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v7',
'M21 12a9 9 0 1 1-9-9M16 12a4 4 0 1 1-4-4M12 12L22 2',
'M3 7h18v13H3zM8 7V4h8v3M3 12q9 4 18 0M12 12v4',
'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
'M5 3h10l4 4v14H5zM9 11h6M9 15h5M14 3v5h5',
'M12 3l3 6 7 1-5 5 1 6-6-3-6 3 1-6-5-5 7-1z'
];
groups.forEach((g,i)=>{
  const b=btn(g.name,()=>choose(g),'');b.id='go'+g.id;
  const ico=el('small','', 'muted');ico.id='count'+g.id;
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');path.setAttribute('d',icons[[0,1,2,3,3,4,6,1,2,5,6,5,4,5,1,0,0,4][i]]);
  for(const [attr,v] of Object.entries({stroke:'currentColor',fill:'none','stroke-width':'1.7','stroke-linejoin':'round','stroke-linecap':'round'}))path.setAttribute(attr,v);
  svg.append(path);b.prepend(svg);b.append(ico);$('sections').append(b);
});
function field(g,f,row,i){
  const wrap=el('div',null,'field'+(f.type==='area'?' full':''));
  const label=el('label',f.label);label.htmlFor='input'+f.id+'_'+i;
  label.title=f.aka.length?'别名　'+f.aka.join('、'):f.label;
  const title=el('div',null,'pair');title.append(label);
  if(f.manual)title.append(el('span','手动','tag'));
  const count=(f.group?f.aka:p.aliases?.[f.id])?.length||0;
  const editNames=btn(count?'别名 '+count:'＋ 别名',()=>aliasDialog(g,f),'link aliasEdit'+(count?' hasAlias':''));
  editNames.title='管理「'+f.label+'」的网页别名';
  editNames.setAttribute('aria-label',editNames.title);title.append(editNames);
  if(f.group)title.append(btn('编辑字段',()=>custom(g,f)));
  function change(v){
    const old=row[f.id]||'';
    row[f.id]=v;
    if(g.id==='edu'){
      const pair=pairedStudy(f.id,v),before=pairedStudy(f.id,old);
      const partner=pair?.[0]||before?.[0];
      if(partner&&(!row[partner]||row[partner]===before?.[1]||pairedStudy(partner,row[partner]))){
        row[partner]=pair?.[1]||'';
        const other=$('input'+partner+'_'+i);
        if(other)other.value=row[partner];
      }
    }
    mark();save();
  }
  const list=optionsFor(f);
  wrap.append(title);
  function paint(free=false){
    const old=row[f.id]||'';
    const select=list&&!free;
    const input=el(select?'select':f.type==='area'?'textarea':'input');
    input.id=label.htmlFor;input.autocomplete='off';
    wrap.replaceChildren(title);
    title.querySelector('.mode')?.remove();
    if(select){
      input.append(new Option('请选择（可留空）',''));
      for(const item of new Set([...list,...(old?[old]:[])]))input.append(new Option(item,item));
      input.onchange=()=>change(input.value);
    }else{
      if(f.type!=='area')input.type=f.type;
      input.maxLength=24000;input.oninput=()=>change(input.value);
    }
    if(list&&!/^(是否|能否|有无)/.test(f.label))title.append(btn(free?'返回选项':'手动输入',()=>{paint(!free);$(label.htmlFor).focus()},'link mode'));
    input.value=old;wrap.append(input);
  }
  paint();return wrap;
}
function render(){
  $('profiles').replaceChildren(...s.profiles.map(r=>new Option(r.name,r.id)));
  $('profiles').value=s.active;
  const q=normalize($('search').value);
  for(const g of groups)$('go'+g.id).classList.toggle('on',!q&&g===group);
  $('section').textContent=q?'搜索结果':group.name;
  $('desc').textContent=q?'按字段名称或别名查找，可直接编辑。':group.multi?'多段经历按顺序匹配，同一字段共用别名。':'点击字段旁的「别名」，添加不同网申页面上的叫法。';
  $('addCustom').hidden=!!q;
  $('body').replaceChildren();$('end').replaceChildren();
  for(const g of q?groups:[group]){
    const fields=fieldsFor(p,g).filter(f=>!q||[f.label,...f.aka].some(a=>normalize(a).includes(q)));
    if(!fields.length)continue;
    const list=p.rows[g.id];
    list.forEach((row,i)=>{
      const block=el('div',null,'block');
      if(g.multi||q){
        const head=el('div',null,'pair rowHead'),buttons=el('div',null,'actions');
        head.append(el('h3',g.name+(g.multi?' '+(i+1):'')),buttons);
        if(q)buttons.append(btn('进入栏目',()=>choose(g)));
        else{
          function move(to){[list[i],list[to]]=[list[to],list[i]];save();render()}
          if(i)buttons.append(btn('上移',()=>move(i-1)));
          if(i<list.length-1)buttons.append(btn('下移',()=>move(i+1)));
          buttons.append(btn(list.length===1?'清空':'删除',()=>{
            if(confirm('确定移除本条'+g.name+'的所有内容？')){
              if(list.length===1)list[0]={};else list.splice(i,1);save();render();
            }
          },'link danger'));
        }
        block.append(head);
      }
      const grid=el('div',null,'grid');
      fields.forEach(f=>grid.append(field(g,f,row,i)));block.append(grid);$('body').append(block);
    });
  }
  if(!$('body').children.length)$('body').append(el('p',q?'没有匹配的字段，试试更短的关键词。':'还没有字段。点击右上角「自定义字段」开始添加。','empty'));
  $('end').hidden=!!q;
  if(!q){
    if(group.multi)$('end').append(btn('＋ 再添加一条',()=>{
      p.rows[group.id].push({});save();render();$('body').lastElementChild.scrollIntoView({block:'start'});
    },''));
    const next=groups[groups.indexOf(group)+1];
    if(next)$('end').append(btn('下一项　'+next.name+' →',()=>choose(next)));
  }
  mark();
}
$('search').oninput=render;
function activate(id){
  s.active=id;p=current(s);save();choose(groups[0]);
}
$('profiles').onchange=e=>activate(e.target.value);
function dialog(title,ok,handler){
  $('dialogTitle').textContent=title;
  $('inputs').replaceChildren();$('dialogBtns').replaceChildren();
  const submit=el('button',ok,'primary');submit.type='submit';
  $('dialogBtns').append(submit);
  $('editor').onsubmit=e=>{e.preventDefault();if(handler()!==false)$('edit').close()};
  $('edit').showModal();
}
$('close').onclick=()=>$('edit').close();
function entry(title,val='',options=null){
  const l=el('label',title),input=el(options?'select':'input');
  if(options)for(const [k,v] of Object.entries(options))input.append(new Option(v,k));
  input.value=val;input.maxLength=80;input.autocomplete='off';
  l.append(input);$('inputs').append(l);return input;
}
function profileEdit(create){
  dialog(create?'新建简历':'管理简历',create?'创建':'保存名称',()=>{
    const name=input.value.trim();
    if(!name||s.profiles.some(r=>r.name===name&&(create||p.id!==r.id))){input.setCustomValidity('请填写不重复的简历名称');input.reportValidity();return false}
    if(!create){p.name=name;save();render();return}
    const copy=kind.value==='copy'?structuredClone(p):newProfile();
    copy.name=name;copy.id=crypto.randomUUID();s.profiles.push(copy);activate(copy.id);
  });
  const input=entry('简历名称',create?'':p.name);input.maxLength=40;input.required=true;input.oninput=()=>input.setCustomValidity('');input.focus();
  const kind=create?entry('初始内容','blank',{blank:'空白简历',copy:'复制当前简历和自定义字段'}):null;
  if(!create){
    $('dialogBtns').prepend(btn('复制为新简历',()=>{$('edit').close();profileEdit(true);$('inputs').querySelector('select').value='copy'}));
    $('dialogBtns').prepend(btn('删除简历',()=>{
      if(!confirm('确定永久删除「'+p.name+'」及其中的自定义字段？'))return;
      s.profiles=s.profiles.filter(r=>r.id!==p.id);
      if(!s.profiles.length)s.profiles.push(newProfile());
      $('edit').close();activate(s.profiles[0].id);
    },'link danger'));
  }
}
$('create').onclick=()=>profileEdit(true);$('rename').onclick=()=>profileEdit(false);
function aliasDialog(g,f){
  const defaults=g.fields.find(x=>x.id===f.id)?.aka||[];
  const own=f.group?f.aka:p.aliases?.[f.id]||[];
  const reserved=new Set([f.label,...defaults].map(normalize));
  const used=new Map();
  for(const other of fieldsFor(p,g)){
    if(other.id!==f.id)for(const n of [other.label,...other.aka])used.set(normalize(n),other.label);
  }
  dialog('字段别名 · '+f.label,'保存别名',()=>{
    const names=[],seen=new Set(reserved);
    for(const raw of input.value.split(/[\n，,、；;]/)){
      const name=raw.trim(),key=normalize(name);
      if(!key||seen.has(key))continue;
      const conflict=used.get(key);
      if(conflict||name.length>80){
        input.setCustomValidity(conflict?'「'+name+'」已用于本栏的「'+conflict+'」，请换一个名称。':'每个别名最多 80 个字符。');
        input.reportValidity();return false;
      }
      seen.add(key);names.push(name);
    }
    if(f.group)f.aka=names;
    else{
      p.aliases||={};
      if(names.length)p.aliases[f.id]=names;else delete p.aliases[f.id];
    }
    save();render();toast(names.length?'已保存 '+names.length+' 个自定义别名':'已清空自定义别名');
  });
  const info=el('p','仅对当前简历生效。网申表上的这些名称都会匹配「'+f.label+'」。','aliasHelp');
  $('inputs').append(info);
  if(defaults.length){
    const chips=el('div','','aliasDefaults');
    for(const name of defaults)chips.append(el('span',name));
    $('inputs').append(el('label','内置别名'),chips);
  }
  const l=el('label','我的别名'),input=el('textarea');
  input.id='aliasList';input.maxLength=2400;input.rows=4;input.value=own.join('\n');
  input.placeholder='每行一个，或用逗号分隔';input.oninput=()=>input.setCustomValidity('');
  l.append(input);$('inputs').append(l,el('small','每行一个，或用逗号分隔。删除相应文字再保存即可移除。别名可能用于 AI 匹配，请只填字段名称。'));
  $('dialogBtns').prepend(btn('清空自定义别名',()=>{input.value='';input.setCustomValidity('');input.focus()}));
  input.focus();
}
function custom(g,f){
  dialog((f?'编辑字段':'添加字段')+' · '+g.name,'保存字段',()=>{
    const label=name.value.trim(),aka=aliases.value.split(/[，,、;；\n]/).map(v=>v.trim()).filter(Boolean);
    const used=fieldsFor(p,g).filter(x=>x.id!==f?.id).flatMap(x=>[x.label,...x.aka]).map(normalize);
    if(!normalize(label)||[label,...aka].some(a=>used.includes(normalize(a)))){
      name.setCustomValidity('名称和别名不能与本栏已有字段重复。');name.reportValidity();return false;
    }
    const options=[...new Set(values.value.split(/[，,、;；\n]/).map(s=>s.trim()).filter(Boolean))];
    if(type.value==='list'&&!options.length){values.setCustomValidity('请至少填写一个选项');values.reportValidity();return false}
    const def={label,aka,id:f?.id||'c'+crypto.randomUUID(),group:g.id,manual:check.checked,type:type.value==='list'?'text':type.value,options:type.value==='list'?options:[]};
    if(f)Object.assign(f,def);else p.custom.push(def);
    save();choose(g);document.getElementById('input'+def.id+'_0')?.focus();
  });
  const name=entry('字段名称',f?.label);name.placeholder='例如　个人开源贡献';name.required=true;name.focus();
  const aliases=entry('网页别名（用逗号分隔）',f?.aka.join('，'));aliases.maxLength=2400;aliases.placeholder='开源经历，开源社区贡献';
  name.oninput=aliases.oninput=()=>name.setCustomValidity('');
  const type=entry('输入方式',f?.options?.length?'list':f?.type||'text',{text:'单行文字',list:'下拉选择',area:'多行文字',date:'日期（年、月、日）',month:'月份（年、月）'});
  const values=entry('可选内容（用逗号分隔）',f?.options?.join('，'));values.maxLength=2000;values.placeholder='是，否，待确认';
  values.oninput=()=>values.setCustomValidity('');
  type.onchange=()=>{values.parentElement.hidden=type.value!=='list';values.setCustomValidity('')};type.onchange();
  if(f&&p.rows[g.id].some(r=>r[f.id])){
    if(f.type!=='text')type.disabled=true;
    else for(const o of type.options)o.disabled=!['text','list'].includes(o.value);
  }
  const l=el('label',null,'check'),check=el('input');check.type='checkbox';check.checked=!!f?.manual||['family','emergency'].includes(g.id);
  l.append(check,'仅允许在预览或浮窗中手动点选');$('inputs').append(l,el('small','保存后在简历中填写内容。请勿把个人答案写进名称或别名。'));
  if(f)$('dialogBtns').prepend(btn('删除字段',()=>{
    if(!confirm('删除本字段和本简历中所有对应内容？'))return;
    p.custom=p.custom.filter(x=>x!==f);p.rows[g.id].forEach(r=>delete r[f.id]);
    save();$('edit').close();render();
  },'link danger'));
}
$('addCustom').onclick=()=>custom(group);
const tracker=mountJobs(s,toast);
function route(){
  const [key,id]=location.hash.slice(1).split('/');
  const tab=['resume','jobs','ai','backup'].includes(key)?key:'resume';
  for(const a of document.querySelectorAll('nav a')){
    const id=a.hash.slice(1);a.classList.toggle('on',id===tab);$(id).hidden=id!==tab;
  }
  if(tab==='jobs')tracker.open(id);
  window.scrollTo(0,0);
}
window.onhashchange=route;render();route();
setupImporter(()=>p,async(next,n)=>{
  await queue;
  const live=await chrome.storage.local.get('profiles');
  if(stale||p.id!==next.id||fingerprint(live.profiles)!==fingerprint(s.profiles))throw Error('简历已在其他页面修改，请刷新后重新导入。');
  const previous=s.profiles;
  s.profiles=previous.map(r=>r.id===next.id?next:r);
  try{await chrome.storage.local.set({profiles:s.profiles,active:next.id})}
  catch{s.profiles=previous;throw Error('本机存储写入失败，请导出备份后检查空间。')}
  p=next;choose(groups[0]);toast('已将 '+n+' 项资料填入「'+p.name+'」');
});
const msg=(text,bad=false)=>{$('response').textContent=text;$('response').classList.toggle('bad',bad)};
function hint(){
  try{$('actual').textContent='实际请求地址　'+endpoint($('url').value).url}
  catch{$('actual').textContent='支持基础地址或以 /chat/completions 结尾的完整地址。'}
}
let savedUrl='',savedKey='';
async function configView(){
  const cfg=await getConfig();
  savedUrl=cfg.url||'';savedKey=cfg.key||'';
  for(const k of ['url','key','model'])$(k).value=cfg[k]||'';
  $('remember').checked=!!cfg.remember;$('enabled').checked=cfg.enabled!==false;
  $('aiState').textContent=ready(cfg)?'已配置':cfg.url?'需补充密钥':'仅本地匹配';
  hint();
}
$('url').oninput=()=>{
  hint();
  if(savedKey&&savedKey===$('key').value&&savedUrl!==$('url').value.trim()){
    $('key').value='';msg('地址已更改，请重新输入密钥。');
  }
};
function readForm(){
  const cfg={url:$('url').value.trim(),model:$('model').value.trim(),key:$('key').value.trim(),remember:$('remember').checked,enabled:$('enabled').checked};
  endpoint(cfg.url);
  if(!ready(cfg))throw Error('请填写模型名称和接口密钥。');
  return cfg;
}
async function connect(test){
  try{
    const cfg=readForm();
    const granted=await chrome.permissions.request({origins:[endpoint(cfg.url).origin]});
    if(!granted)throw Error('未获得接口访问权限，本地匹配仍然可用。');
    if(test){
      $('test').disabled=true;msg('正在用虚构字段测试接口…');
      const result=await ask(cfg,[{title:'联系电子邮箱',group:'基本信息'}],[{title:'基本信息 · 邮箱',aka:['电子邮件']}]);
      if(!result.get(0))throw Error('接口已响应，但示例匹配失败。请检查模型能否遵循格式要求。');
      msg('连接成功，示例匹配正确。若更改过配置，请点击「授权并保存」。');
    }else{
      await saveConfig(cfg);await configView();msg('设置已保存。可在插件弹窗里切换 AI 辅助。');
    }
  }catch(e){msg(e.message,true)}finally{$('test').disabled=false}
}
$('config').onsubmit=e=>{e.preventDefault();connect(false)};
$('test').onclick=()=>connect(true);
$('forget').onclick=async()=>{
  const cfg=await getConfig();
  await chrome.storage.local.remove('ai');await chrome.storage.session.remove('tempKey');
  if(cfg.url)await releaseHost(cfg.url);
  await configView();msg('已清除保存的接口设置及密钥。');
};
await configView();
$('export').onclick=async()=>{
  let applications;
  try{applications=await readJobs()}catch{toast('读取投递记录失败，请重试。');return}
  const blob=new Blob([JSON.stringify({format:'jiantian-1',profiles:s.profiles,applications},null,2)],{type:'application/json'});
  const a=el('a');a.href=URL.createObjectURL(blob);a.download='简填-个人资料-'+new Date().toLocaleDateString('sv-SE')+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
function restore(item){
  const r=newProfile();
  if(typeof item.name!=='string'||!item.name.trim()||!Array.isArray(item.custom)||!item.rows)throw Error();
  r.name=item.name.slice(0,40);
  if(item.aliases!==undefined){
    if(!item.aliases||typeof item.aliases!=='object'||Array.isArray(item.aliases))throw Error();
    for(const g of groups)for(const f of g.fields){
      const names=item.aliases[f.id];
      if(names===undefined)continue;
      if(!Array.isArray(names)||!names.every(n=>typeof n==='string'&&n.trim()&&n.length<=80)||names.join('\n').length>2400)throw Error();
      r.aliases[f.id]=[...new Set(names)];
    }
  }
  const ids=new Set();
  for(const f of item.custom){
    if(!/^c[a-f0-9-]{36}$/.test(f.id)||ids.has(f.id)||!groups.some(g=>g.id===f.group)||!['text','area','month','date'].includes(f.type)||typeof f.label!=='string'||!Array.isArray(f.aka)||!f.aka.every(x=>typeof x==='string'))throw Error();
    ids.add(f.id);
    const options=Array.isArray(f.options)?f.options.filter(x=>typeof x==='string'&&x.trim()):[];
    r.custom.push({id:f.id,group:f.group,label:f.label,aka:f.aka,type:f.type,manual:!!f.manual,options});
  }
  for(const g of groups){
    const rows=item.rows[g.id];
    if(!Array.isArray(rows)||!rows.length||(!g.multi&&rows.length!==1))throw Error();
    r.rows[g.id]=rows.map(values=>{
      const row={};
      for(const f of fieldsFor(r,g)){
        const v=values[f.id];
        if(v!==undefined){
          if(typeof v!=='string')throw Error();
          row[f.id]=v;
        }
      }
      return row;
    });
  }
  return r;
}
$('import').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  const out=$('importStatus');out.classList.remove('bad');
  try{
    const data=JSON.parse(await file.text());
    if(data.format!=='jiantian-1'||!Array.isArray(data.profiles)||!data.profiles.length)throw Error();
    const list=data.profiles.map(restore);
    const imported=restoreJobs(data.applications??[],new Map(list.map((x,i)=>[data.profiles[i].id,x.id])));
    if(!confirm('将新增 '+list.length+' 份简历，恢复 '+imported.length+' 条投递记录，重复记录会跳过。是否继续？'))return;
    const names=new Set(s.profiles.map(x=>x.name));
    for(const r of list){
      const base=r.name.slice(0,32);
      for(let n=1;names.has(r.name);n++)r.name=base+'（导入'+n+'）';
      names.add(r.name);
    }
    await queue;
    if(stale)throw Error();
    const before=s.profiles;
    s.profiles=before.concat(list);
    let added=0;
    try{await jobLock(async()=>{
      const applications=await readJobs();
      for(const row of imported)if(!applications.some(x=>x.id===row.id)){applications.push(row);added++}
      await chrome.storage.local.set({profiles:s.profiles,applications});
    })}catch{ s.profiles=before;throw Error() }
    render();out.textContent='已导入 '+list.length+' 份简历，恢复 '+added+' 条投递记录，跳过 '+(imported.length-added)+' 条重复记录。';
  }catch{out.textContent='导入失败，请刷新后检查文件格式和本机存储空间。';out.classList.add('bad')}
  finally{e.target.value=''}
};
