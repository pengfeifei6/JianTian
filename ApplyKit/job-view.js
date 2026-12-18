import {stages,closed,fresh,stage,localDate,today,jobLink,readJobs,mutate,similar,nextStep,jobTable} from './jobs.js';
const $=id=>document.getElementById(id);
function el(tag,text='',css=''){
  const node=document.createElement(tag);
  if(css)node.className=css;
  if(text)node.textContent=text;
  return node;
}
function box(css,...nodes){
  const div=el('div','',css);div.append(...nodes);return div;
}
function button(id,title,action,css='link'){
  const b=el('button',title,css);b.type='button';if(id)b.id=id;b.onclick=action;return b;
}
function chooser(title,options,value){
  const s=el('select');s.setAttribute('aria-label',title);
  for(const o of options)s.add(Array.isArray(o)?new Option(o[1],o[0]):new Option(o,o));
  if(value!==undefined)s.value=value;
  return s;
}
const when=s=>s.replace('T',' ');
const stamp=n=>when(localDate(new Date(n)));
const isDue=x=>nextStep(x)?.time.slice(0,10)<=today();
const inProcess=x=>x.status!=='待投递'&&!closed(x.status)&&x.status!=='已录用';
const chip=s=>el('span',s,'jobChip '+(s==='已录用'||s==='已入职'?'won':closed(s)||s==='待投递'?'quiet':''));
const icons=[
 'M3 7h18v13H3z M8 7V4h8v3 M3 12h18 M10 12v2h4v-2',
 'M4 5h16v12h-9l-5 4v-4H4z M8 9h8 M8 13h4',
 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M12 7v5l3 2 M4 3 2 5 M20 3l2 2',
 'M7 3h10v6a5 5 0 1 1-10 0z M7 5H3v1a5 5 0 0 0 5 5 M17 5h4v1a5 5 0 0 1-5 5 M12 14v6 M7 21h10'
];
function icon(n){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',icons[n]);svg.append(path);return svg;
}
const stats=[
 ['allJobs','全部岗位',()=>true],['activeJobs','进行中',inProcess],['dueJobs','到期跟进',isDue],['wonJobs','录用及入职',x=>['已录用','已入职'].includes(x.status)]
];
export function mountJobs(state,toast){
  let list=[],selected='',view=0,seq=0;
  const filter=$('jobFilter'),q=$('jobSearch'),order=$('jobOrder'),detail=$('jobDetail'),dialog=$('jobDialog');
  let expanded=false;
  $('stageExpand').onclick=()=>{
    expanded=!expanded;
    $('stageExpand').textContent=expanded?'收起岗位 ▴':'展开岗位 ▾';
    $('stageExpand').setAttribute('aria-expanded',String(expanded));
    board();
  };
  filter.add(new Option('全部阶段',''));for(const s of stages)filter.add(new Option(s,s));
  function reset(n=0){
    view=n;filter.value='';q.value='';order.value=n===2?'next':'recent';
  }
  async function refresh(id){
    const n=++seq;
    try{
      const {applications=[],autoJobs=true}=await chrome.storage.local.get(['applications','autoJobs']);
      if(seq!==n)return;
      list=applications;$('autoJobs').checked=autoJobs;
      if(id)selected=id;
      draw();
    }catch(e){toast('投递记录加载失败，请刷新后重试。');console.error(e)}
  }
  // 总览始终用全部记录。列表搜索和阶段筛选不会影响各阶段的实际数量。
  function board(){
    const buckets=new Map(stages.map(s=>[s,[]]));
    for(const x of list)buckets.get(x.status)?.push(x);
    const area=$('stageBoard'),previous=new Map([...area.querySelectorAll('.stageJobs')].map(e=>[e.dataset.stage,e.scrollTop]));
    area.replaceChildren(...stages.map((status,i)=>{
      const rows=buckets.get(status);
      const card=box('stageCard');
      card.dataset.tone=i===0?'draft':i<=2?'sent':i<=5?'interview':i<=8?'offer':'closed';
      const on=view===0&&filter.value===status;
      const b=button('','',()=>{
        reset();if(!on)filter.value=status;
        draw();
        if(innerWidth<=730||expanded)$('jobList').parentElement.scrollIntoView({block:'start'});
      },'stageFilter');
      b.setAttribute('aria-pressed',String(on));
      b.title=on?'查看全部岗位':'只看「'+status+'」的岗位';
      const bar=el('span','','stageBar'),fill=el('i');
      fill.style.width=(list.length?100*rows.length/list.length:0)+'%';bar.append(fill);
      b.append(box('pair',el('span',status),el('strong',String(rows.length),'stageCount')),bar);
      card.append(b);
      if(expanded){
        const links=box('stageJobs');links.dataset.stage=status;
        if(!rows.length)links.append(el('small','暂无岗位'));
        for(const x of rows.sort((a,b)=>b.updated-a.updated)){
          const open=button('','',()=>{
            reset();selected=x.id;draw();
            detail.scrollIntoView({block:'start'});
          },'stageJob');
          open.title=x.company+' · '+x.title;
          open.append(el('b',x.company),el('small',x.title));
          links.append(open);
        }
        card.append(links);
      }
      return card;
    }));
    for(const e of area.querySelectorAll('.stageJobs'))e.scrollTop=previous.get(e.dataset.stage)||0;
  }
  function draw(){
    board();
    $('jobStats').replaceChildren(...stats.map(([id,title,test],i)=>{
      const b=button(id,'',()=>{reset(i);draw()},'stat');
      b.setAttribute('aria-pressed',String(view===i&&!filter.value));
      b.append(el('span',title),el('b',String(list.filter(test).length)));
      return b;
    }));
    const phrase=q.value.trim().toLowerCase();
    const matches=x=>[x.company,x.title,x.department,x.city,x.notes,x.profileName,x.contact,x.channel,x.task,x.salary,x.url,...x.rounds.flatMap(r=>Object.values(r))].join(' ').toLowerCase().includes(phrase);
    const active=list.filter(x=>stats[view][2](x)&&(!filter.value||filter.value===x.status)&&matches(x));
    active.sort((a,b)=>{
      if(order.value==='next')return (nextStep(a)?.time||'z').localeCompare(nextStep(b)?.time||'z')||b.updated-a.updated;
      if(order.value==='sent')return b.applied.localeCompare(a.applied)||b.updated-a.updated;
      return b.updated-a.updated;
    });
    $('jobN').textContent='共 '+active.length+' 个岗位';
    $('jobCSV').disabled=!list.length;
    const item=active.find(x=>x.id===selected)||active[0];selected=item?.id||'';
    $('jobList').replaceChildren(...active.map(x=>{
      const b=button('','',()=>{selected=x.id;draw()},'jobItem');
      b.setAttribute('aria-pressed',String(x===item));
      const step=nextStep(x);
      b.append(box('pair',el('strong',x.company),chip(x.status)),el('span',x.title),
        el('small',step?when(step.time).slice(5)+' · '+step.label:[x.city,x.applied?x.applied+' 投递':stamp(x.updated).slice(0,10)+' 更新'].filter(Boolean).join(' · '),isDue(x)?'jobDue':''));
      return b;
    }));
    if(!item){
      detail.replaceChildren(box('jobEmpty',icon(0),el('h2',list.length?'没有符合条件的岗位':'从第一个岗位开始'),
        el('p',list.length?'试试其他关键词或阶段。':'在招聘网站使用简填，或在这里添加已经投递的岗位。'),
        button('',list.length?'查看全部岗位':'＋ 新增岗位',()=>{if(list.length){reset();draw()}else edit()},'primary')));
      return;
    }
    showItem(item);
  }
  function showItem(x){
    const controls=box('actions');
    if(x.url){
      const link=el('a','打开岗位 ↗','jobOpen');link.href=jobLink(x.url);link.target='_blank';link.rel='noopener noreferrer';controls.append(link);
    }
    controls.append(button('jobEdit','编辑岗位',()=>edit(x),''));
    const status=chooser('当前投递阶段',stages,x.status);status.id='jobStage';
    status.onchange=()=>update(x,row=>stage(row,status.value)).catch(fail);
    const top=box('jobIntro',box('pair',box('jobIdentity',el('span',Array.from(x.company)[0],'companyLogo'),box('',el('h2',x.company),el('p',x.title))),controls));
    const info=box('jobFacts');
    for(const [k,v] of [['当前阶段',status],['投递日期',x.applied||'未记录'],['使用简历',x.profileName||'未关联'],['工作城市',x.city||'未填写'],['所属部门',x.department],['薪酬待遇',x.salary],['投递渠道',x.channel],['联系人',x.contact]]){
      if(v)info.append(box('',el('small',k),typeof v==='string'?el('div',v):v));
    }
    top.append(info);
    const meta=box('pair',el('small',[x.priority+'优先级',x.uses?'填写 '+x.uses+' 次':'手动记录',stamp(x.updated)+' 更新'].join('  ·  ')));
    if(x.status==='待投递')meta.append(button('jobSent','确认已投递',()=>update(x,row=>stage(row,'已投递')).catch(fail),'primary'));
    top.append(meta);
    if(x.notes)top.append(box('jobNotes',el('small','职位描述与备注'),el('div',x.notes)));
    detail.replaceChildren(top);
    const step=nextStep(x);
    const track=box('jobTask'+(isDue(x)?' due':''),icon(2),box('',el('b',step?when(step.time)+' · '+step.label:x.task||'安排下一步'),
      el('p',step&&step.time!==x.follow&&x.follow?when(x.follow)+' · '+(x.task||'跟进进度'):closed(x.status)?'该岗位已结束跟进。':step?(isDue(x)?'今天或更早的待办，请确认进度。':'下一项日程'):x.follow?when(x.follow):'记录下一次联系、笔试或面试时间。')),
      button('jobTask','设置跟进',()=>task(x)));
    detail.append(track);
    const rounds=box('rounds',box('pair',el('h3','面试与笔试 · '+x.rounds.length),button('roundAdd','＋ 新增轮次',()=>round(x),'primary')));
    if(!x.rounds.length)rounds.append(el('p','可为每一轮记录时间、面试题、回答、反馈和心得。','roundEmpty'));
    for(const r of [...x.rounds].sort((a,b)=>b.at.localeCompare(a.at))){
      const article=el('article','','roundCard');
      article.append(box('pair',box('actions',el('b',r.name),chip(r.state)),box('actions',
        button('','编辑',()=>round(x,r),'link roundEdit'),
        button('','删除',()=>{if(confirm('删除这轮记录及其中的面试笔记？'))update(x,a=>a.rounds=a.rounds.filter(y=>y.id!==r.id)).catch(fail)},'link danger roundDelete'))));
      article.append(el('p',[when(r.at),r.method,r.place,r.person].filter(Boolean).join('  ·  '),'roundMeta'));
      for(const [k,v] of [['面试内容',r.questions],['我的回答',r.answer],['对方反馈',r.feedback],['面试心得',r.review],['下次改进',r.improve]]){
        if(v)article.append(box('roundLine',el('small',k),el('div',v)));
      }
      rounds.append(article);
    }
    detail.append(rounds);
    const history=el('details','','jobHistory');
    history.append(el('summary','阶段记录 · '+x.history.length));
    for(const h of [...x.history].reverse())history.append(box('actions',el('small',stamp(h.at)),el('span',h.status)));
    detail.append(box('pair jobFoot',history,button('jobRemove','删除岗位',async()=>{
      if(!confirm('删除「'+x.company+' · '+x.title+'」及所有轮次记录？'))return;
      try{await update(x,null);toast('岗位已删除')}catch(e){fail(e)}
    },'link danger')));
  }

  function fail(e){toast(e.message||'保存失败，请重试。');refresh()}
  async function update(x,action){
    const id=await mutate(rows=>{
      const entry=x?rows.find(row=>row.id===x.id):fresh(state.profiles.find(p=>p.id===state.active));
      if(!entry||x&&entry.updated!==x.updated)throw Error('记录刚刚有更新，请关闭编辑框后重新打开。');
      if(!action){rows.splice(rows.indexOf(entry),1);return ''}
      action(entry);
      if(!x)rows.unshift(entry);
      entry.updated=Math.max(Date.now(),entry.updated+1);
      return entry.id;
    });
    if(!x)reset();
    await refresh(id);
  }
  function form(title,values,specs,save){
    $('jobHeading').textContent=title;$('jobInputs').replaceChildren();$('jobError').textContent='';
    for(const [name,label,type='text',hint='',full=false] of specs){
      const field=Array.isArray(type)?chooser(label,type):el(type==='area'?'textarea':'input');
      if(field.tagName==='INPUT')field.type=type;
      if(label.endsWith('*'))field.required=true;
      field.name=name;field.value=values[name]??'';
      if(hint)field.placeholder=hint;
      const holder=el('label',label,full?'full':'');holder.append(field);$('jobInputs').append(holder);
    }
    const f=$('jobForm');
    f.onsubmit=async e=>{
      e.preventDefault();if($('jobSave').disabled)return;
      const data=Object.fromEntries([...new FormData(f)].map(([k,v])=>[k,v.trim()]));
      $('jobSave').disabled=true;
      try{await save(data);dialog.close();toast('已保存在本机')}
      catch(e){$('jobError').textContent=e.message||'保存失败，请检查存储空间。';$('jobError').scrollIntoView({block:'nearest'})}
      finally{$('jobSave').disabled=false}
    };
    dialog.showModal();dialog.scrollTop=0;
  }
  function edit(x){
    const profiles=state.profiles.map(p=>[p.id,p.name]);
    if(x&&x.profileId&&!profiles.some(([id])=>id===x.profileId))profiles.push([x.profileId,x.profileName+'（已删除）']);
    const values=x||fresh(state.profiles.find(p=>p.id===state.active));
    form(x?'编辑岗位':'新增岗位',values,[
      ['company','公司名称 *'],['title','岗位名称 *'],['url','岗位链接','url','https://',true],
      ['status','投递阶段',stages],['applied','投递日期','date'],['profileId','关联简历',[['','不关联'],...profiles]],['priority','优先级',['重点','普通','低']],
      ['city','工作城市'],['department','部门或团队'],['channel','投递渠道','text','官网、内推、招聘会等'],['contact','联系人及联系方式'],
      ['salary','薪酬待遇','text','薪资、奖金、福利等'],['follow','下次跟进','datetime-local'],
      ['task','跟进事项','text','例如，联系招聘负责人确认进度',true],
      ['notes','职位描述与备注','area','岗位要求、准备计划、录用条件或决策理由',true]
    ],async data=>{
      if(!data.company||!data.title)throw Error('请填写公司和岗位名称。');
      data.url=jobLink(data.url);
      if(data.applied&&data.status==='待投递')data.status='已投递';
      const {status,...fields}=data;
      if(!x&&data.url&&list.some(item=>similar(item,data))&&!confirm('这个链接已记录过。仍要单独新增一条岗位记录吗？'))throw Error('已有相同链接，未新增记录。');
      await update(x,entry=>{
        if(entry.url&&entry.url!==data.url&&!entry.sources.includes(entry.url))entry.sources.push(entry.url);
        Object.assign(entry,fields);
        entry.profileName=state.profiles.find(p=>p.id===data.profileId)?.name||(data.profileId?entry.profileName:'');
        stage(entry,status);
      });
    });
    const status=$('jobForm').elements.namedItem('status'),date=$('jobForm').elements.namedItem('applied');
    status.onchange=()=>{if(status.value==='待投递')date.value='';else if(status.value==='已投递'&&!date.value)date.value=today()};
  }
  function task(x){
    form('设置跟进',x,[['follow','跟进时间','datetime-local','',true],['task','下一步','text','清空两项即可取消这条跟进',true]],
      data=>update(x,row=>Object.assign(row,data)));
  }
  function round(x,r){
    form(r?'编辑轮次':'新增轮次',r||{name:'第 '+(x.rounds.length+1)+' 轮',state:'待反馈',method:'视频面试',at:localDate()},[
      ['name','轮次名称 *','text','技术一面、主管面、笔试等'],['at','时间','datetime-local'],
      ['state','本轮进度',['已安排','待反馈','通过','未通过','已取消','已完成']],['method','形式',['视频面试','现场面试','电话面试','笔试','在线测评','群面','其他']],
      ['person','面试官或联系人'],['place','地点或会议链接'],
      ['questions','面试内容与题目','area','记录具体问题、追问、笔试题或面试过程',true],
      ['answer','我的回答','area','当时的回答、项目案例和关键数据'],['feedback','对方反馈','area','评价、结果及后续安排'],
      ['review','面试心得','area','有哪些亮点和不足？'],['improve','下次改进','area','需复习的知识点、改进后的回答'],
      ['progress','同步岗位阶段',[['','保持当前阶段'],...stages],'',true]
    ],({progress,...data})=>{
      if(!data.name)throw Error('请填写轮次名称。');
      if(data.state==='已安排'&&!data.at)throw Error('已安排的面试需要填写时间。');
      return update(x,row=>{
        if(r)Object.assign(row.rounds.find(y=>y.id===r.id),data);
        else row.rounds.unshift({...data,id:crypto.randomUUID()});
        if(progress)stage(row,progress);
      });
    });
  }
  $('jobClose').onclick=$('jobCancel').onclick=()=>dialog.close();
  $('jobAdd').onclick=()=>edit();
  $('jobReset').onclick=()=>{reset();draw()};
  q.oninput=order.onchange=draw;
  filter.onchange=()=>{view=0;draw()};
  $('autoJobs').onchange=async e=>{
    try{await chrome.storage.local.set({autoJobs:e.target.checked});toast(e.target.checked?'已开启自动记录':'已关闭自动记录，已有记录保留')}
    catch(e){fail(e)}
  };
  $('jobCSV').onclick=()=>{
    const a=el('a');a.href=URL.createObjectURL(new Blob([jobTable(list)],{type:'text/csv;charset=utf-8'}));
    a.download='简填-投递记录-'+today()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2500);
  };
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==='local'&&(changes.applications||changes.autoJobs)&&!$('jobs').hidden)refresh();
  });
  window.addEventListener('focus',()=>{if(!$('jobs').hidden&&!dialog.open)refresh()});
  return {open(id){reset();refresh(id)}};
}
