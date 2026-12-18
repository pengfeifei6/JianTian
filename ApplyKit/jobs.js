// 投递记录与简历分开存储，管理页、工具栏和后台共用同一把写锁。
export const stages=['待投递','已投递','简历筛选','笔试','面试中','等待反馈','薪资沟通','已录用','已入职','未通过','已婉拒','已撤回'];
export const closed=status=>['已入职','未通过','已婉拒','已撤回'].includes(status);
export const localDate=(time=new Date())=>new Date(+time-time.getTimezoneOffset()*60000).toISOString().slice(0,16);
export const today=()=>localDate().slice(0,10);
export function jobLink(raw){
  if(!raw)return '';
  let url;
  try{url=new URL(raw)}catch{throw Error('请填写完整的岗位链接。')}
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw Error('岗位链接只支持不带账号密码的网页地址。');
  function scrub(params){
    for(const name of [...params.keys()]){
      if(/^(?:utm_.*|from|source|ref|referer|tracking|spm|code|state|ticket|key|signature|sign|auth|sid|sso|phone|email|name|mobile|user_?id|applicant_?id|candidate_?id|resume_?id)$|token|session|password|secret|credential|access_key/i.test(name))params.delete(name);
    }
  }
  scrub(url.searchParams);
  if(url.hash){
    const hash=url.hash.slice(1);
    if(hash.includes('?')){
      const idx=hash.indexOf('?'),params=new URLSearchParams(hash.slice(idx+1));
      scrub(params);url.hash=hash.slice(0,idx)+(params.size?'?'+params:'');
    }else if(hash.includes('=')||!/[\/]/.test(hash))url.hash='';
  }
  return url.href;
}
function identity(link){
  if(!link)return '';
  const u=new URL(link);
  const params=[...u.searchParams,...new URLSearchParams(u.hash.split('?')[1]||'')];
  const key=params.find(([k,v])=>v&&/^(job|position|post|requisition|recruit)_?id$/i.test(k));
  if(key)return u.origin+'#'+key[0].toLowerCase().replace('_','')+'='+key[1];
  const resource=u.pathname.match(/^(.*\/(?:positions?|jobs?|postings?)\/(?:\d+|[a-f0-9-]{20,}))(?:\/(?:detail|apply|application))?\/?$/i);
  if(resource)return u.origin+resource[1]+u.hash;
  u.searchParams.sort();
  return u.href.replace(/\/$/,'');
}
export const similar=(a,b)=>a.url&&b.url&&[a.url,...(a.sources||[])].some(s=>identity(s)===identity(b.url));
export function fresh(profile){
  const at=Date.now();
  return {id:crypto.randomUUID(),company:'',title:'',url:'',status:stages[0],city:'',department:'',salary:'',channel:'',contact:'',notes:'',priority:'普通',task:'',follow:'',applied:'',
    profileId:profile?.id||'',profileName:profile?.name||'',created:at,updated:at,uses:0,sources:[],rounds:[],history:[]};
}
export function stage(entry,status){
  if(!stages.includes(status))throw Error('请选择投递阶段。');
  if(!entry.history.length||status!==entry.status)entry.history.push({at:Date.now(),status});
  entry.status=status;
  if(status==='待投递')entry.applied='';
  else if(!entry.applied&&status==='已投递')entry.applied=today();
}
export const jobLock=fn=>navigator.locks.request('jt-applications',fn);
export const readJobs=async()=> (await chrome.storage.local.get('applications')).applications||[];
export async function mutate(change){
  return jobLock(async()=>{
    const list=await readJobs();
    const result=await change(list);
    if(result!==null)await chrome.storage.local.set({applications:list});
    return result;
  });
}
export async function rememberJob(meta,profile,manual=false){
  if(!meta?.url||(!manual&&!meta.recruiting))return null;
  if(!manual&&(await chrome.storage.local.get('autoJobs')).autoJobs===false)return null;
  const url=jobLink(meta.url);
  const company=meta.company||new URL(url).hostname,title=meta.title||'岗位待补充';
  return mutate(list=>{
    const key=identity(url);
    const hasId=/#\w+id=|\/(?:positions?|jobs?|postings?)\/(?:\d+|[a-f0-9-]{20,})$/i.test(key);
    let item=list.find(row=>similar(row,{url})&&(hasId||!meta.title||!row.detectedTitle||meta.title===row.detectedTitle));
    if(!item){
      item=Object.assign(fresh(profile),{company,title,url,detectedTitle:meta.title||'',sources:[url]});
      stage(item,'待投递');list.unshift(item);
    }
    if(!manual){
      item.uses++;
      item.updated=Date.now();
      item.profileId=profile.id;item.profileName=profile.name;
      if(!item.detectedTitle&&meta.title){
        if(item.title==='岗位待补充')item.title=meta.title;
        item.detectedTitle=meta.title;
      }
      if(item.company===new URL(url).hostname&&meta.company)item.company=meta.company;
    }
    return item.id;
  });
}
export function nextStep(item){
  if(closed(item.status))return null;
  const pending=item.rounds.filter(r=>r.state==='已安排'&&r.at).map(r=>({time:r.at,label:r.name}));
  if(item.follow)pending.push({time:item.follow,label:item.task||'跟进进度'});
  return pending.sort((a,b)=>a.time.localeCompare(b.time))[0]||null;
}
export const roundKeys=['name','at','state','method','place','person','questions','answer','feedback','review','improve'];
// 仅恢复白名单字段，拒绝非法链接，重新关联导入后的简历副本。
export function restoreJobs(rows,profileMap){
  if(!Array.isArray(rows))throw Error();
  const str=x=>{if(typeof x!=='string')throw Error();return x};
  const stamp=x=>{if(!Number.isFinite(x)||isNaN(+new Date(x)))throw Error();return x};
  const dt=x=>{if(x&&(!/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d)?$/.test(x)||isNaN(+new Date(x))))throw Error();return x};
  return rows.map(raw=>{
    const clean=fresh();
    if(!/^[a-f0-9-]{36}$/.test(str(raw.id))||!stages.includes(raw.status)||!Number.isSafeInteger(raw.uses)||raw.uses<0)throw Error();
    for(const k of Object.keys(clean))if(typeof clean[k]==='string')clean[k]=str(raw[k]);
    if(!clean.company.trim()||!clean.title.trim())throw Error();
    clean.detectedTitle=str(raw.detectedTitle??'');
    clean.created=stamp(raw.created);clean.updated=stamp(raw.updated);clean.uses=raw.uses;
    clean.profileId=profileMap.get(clean.profileId)||'';
    clean.url=jobLink(clean.url);clean.sources=raw.sources.map(s=>jobLink(str(s))).filter(Boolean);
    dt(clean.follow);dt(clean.applied);
    clean.history=raw.history.map(h=>{
      if(!stages.includes(h.status))throw Error();
      return {at:stamp(h.at),status:h.status};
    });
    clean.rounds=raw.rounds.map(r=>{
      const round={id:crypto.randomUUID()};
      for(const k of roundKeys)round[k]=str(r[k]);
      dt(round.at);return round;
    });
    return clean;
  });
}
export function jobTable(list){
  const header=['公司','岗位','阶段','岗位链接','简历','填表次数','投递日期','城市','部门','薪酬','渠道','联系人','优先级','跟进时间','待办','岗位备注','面试轮次','时间','状态','形式','地点或会议','面试官','面试内容','我的回答','反馈','心得','改进计划'];
  const table=[header];
  for(const a of list){
    for(const r of a.rounds.length?a.rounds:[{}])table.push([a.company,a.title,a.status,a.url,a.profileName,a.uses,a.applied,a.city,a.department,a.salary,a.channel,a.contact,a.priority,a.follow,a.task,a.notes,...roundKeys.map(k=>r[k])]);
  }
  const cell=x=>{const s=String(x??'');return '"'+(/^\s*[=+@\-]/.test(s)?"'":'')+s.replace(/"/g,'""')+'"'};
  return '\uFEFF'+table.map(row=>row.map(cell).join(',')).join('\r\n');
}
