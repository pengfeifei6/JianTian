import {directoryRequest} from './directory.js';
chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
chrome.runtime.onInstalled.addListener(({reason}) => {
  if (reason === 'install') chrome.runtime.openOptionsPage();
});
chrome.runtime.onMessage.addListener((msg,sender,send)=>{
  if(msg?.channel!=='directory'||sender.id!==chrome.runtime.id||sender.frameId!==0||!sender.tab||!/^https?:/.test(sender.url))return;
  directoryRequest(msg).then(data=>send({data})).catch(err=>send({error:err.message}));
  return true;
});
chrome.permissions.onRemoved.addListener(async({origins=[]})=>{
  if(!origins.length)return;
  const registered=await chrome.scripting.getRegisteredContentScripts();
  for(const item of registered.filter(r=>r.id.startsWith('jt-site-'))){
    if(!await chrome.permissions.contains({origins:item.matches})){
      await chrome.scripting.unregisterContentScripts({ids:[item.id]}).catch(()=>{});
    }
  }
});
