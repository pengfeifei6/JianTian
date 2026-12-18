(() => {
  if(globalThis.jtDirectory?.active)return;
  globalThis.jtDirectory=globalThis.jtMountDirectory(async msg=>{
    const response=await chrome.runtime.sendMessage({channel:'directory',...msg});
    if(response?.error)throw Error(response.error);
    return response?.data;
  });
})();
