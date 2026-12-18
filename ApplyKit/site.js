// 首次点击工具栏图标只开当前文档。用户选择记住本站后才注册持久脚本。
const files=['page-core.js','float.js','start.js'];
const $=id=>document.getElementById(id);
export async function siteControls(tab){
  const toggle=$('toggleFloat'),remember=$('rememberSite'),hint=$('floatHint');
  if(!tab?.id||!/^https?:/.test(tab.url||'')||!chrome.scripting){
    toggle.disabled=remember.disabled=true;hint.textContent='请在目标网申网页上开启浮窗。';return;
  }
  const u=new URL(tab.url),origin=u.protocol+'//'+u.hostname+'/*';
  const target={tabId:tab.id};
  const registered=async()=> (await chrome.scripting.getRegisteredContentScripts()).find(x=>x.id.startsWith('jt-site-')&&x.matches.includes(origin));
  async function change(on){
    if(on)await chrome.scripting.executeScript({target,files});
    else await chrome.scripting.executeScript({target,func:()=>globalThis.jtDirectory?.close()});
    toggle.textContent=on?'暂停本页':'开启本页';
    hint.textContent=on?'点击网页输入框，在右侧点选资料。':'本页已暂停。点击「开启本页」恢复。';
  }
  function err(){hint.textContent='未能开启，请刷新招聘页后重试。'}
  toggle.disabled=remember.disabled=true;
  try{
    remember.checked=!!await registered();
    const [prior]=await chrome.scripting.executeScript({target,func:()=>globalThis.jtDirectory?.active??null});
    if(prior?.result===false)await change(false);
    else await change(true);
  }catch{err()}
  toggle.disabled=remember.disabled=false;
  toggle.onclick=()=>change(toggle.textContent!=='暂停本页').catch(err);
  remember.onchange=async()=>{
    remember.disabled=true;
    try{
      if(remember.checked){
        const ok=await chrome.permissions.request({origins:[origin]});
        if(!ok){remember.checked=false;hint.textContent='未记住此站。本页仍可使用。';return}
        if(!await registered())await chrome.scripting.registerContentScripts([{id:'jt-site-'+crypto.randomUUID(),js:files,matches:[origin],persistAcrossSessions:true,runAt:'document_idle'}]);
        await change(true);
      }else{
        const row=await registered();
        if(row)await chrome.scripting.unregisterContentScripts({ids:[row.id]});
        const {ai}=await chrome.storage.local.get('ai');
        if(!ai?.url||new URL(ai.url).hostname!==u.hostname)await chrome.permissions.remove({origins:[origin]});
        hint.textContent='已取消自动显示。刷新后需再点一次插件。';
      }
    }catch{remember.checked=!!await registered();err()}
    finally{remember.disabled=false}
  };
}
