import {load,current,catalog} from './schema.js';
import {ready,getConfig} from './ai.js';
import {plan} from './match.js';
import {rememberJob} from './jobs.js';

export async function directoryRequest(msg){
  if(msg.action==='manage')return chrome.runtime.openOptionsPage();
  const state=await load(),p=current(state),cfg=await getConfig();
  if(msg.action==='log'){
    const profile=state.profiles.find(x=>x.id===msg.id);
    if(!profile)return null;
    return rememberJob(msg.job,profile);
  }
  if(msg.action==='list'){
    return {id:p.id,name:p.name,ai:!!(ready(cfg)&&cfg.enabled),
      fields:catalog(p).filter(f=>f.value).map(({label,aka,group,section,index,value,manual})=>
        ({label,aka,group,section,index,value,manual}))};
  }
  if(msg.action==='fill'){
    if(p.id!==msg.id)throw Error('简历已切换，请重新点击输入框。');
    const report=await plan(msg.scan,p,msg.ai&&ready(cfg)?cfg:null);
    const items=report.rows.filter(r=>r.auto&&r.match?.value).map(r=>({id:r.id,field:r.match.label,value:r.match.value}));
    return {items,notice:report.notice,pending:report.rows.length-items.length,existing:report.existing};
  }
  throw Error('请重新打开简填。');
}
