// 与网页脚本隔离，只有用户点选时才将对应的值写到目标控件。
globalThis.jtMountDirectory=function mount(request,practice=false){
  const page=globalThis.jtPageAction, events=new AbortController(),docs=new WeakSet();
  let host,root,input,selected,records,queued,busy=false,epoch=0,dragged=false;
  const opened=new Set();
  const ui={active:true,close:()=>{hide();events.abort();ui.active=false},refresh:()=>{if(input){records=null;open(input).catch(fail)}}};
  const node=(name,txt='',cls='')=>{
    const el=document.createElement(name);
    if(txt)el.textContent=txt;
    if(cls)el.className=cls;
    return el;
  };
  const button=(label,fn,cls='')=>{
    const b=node('button',label,cls);b.type='button';
    b.onclick=e=>{if(e.isTrusted)fn(e)};
    return b;
  };
  const css=`
    :host{all:initial!important;display:block!important;position:fixed!important;left:var(--jt-x,auto)!important;top:var(--jt-y,12px)!important;width:min(324px,calc(100vw - 20px))!important;z-index:2147483647!important;color-scheme:light!important}
    *{box-sizing:border-box;font:inherit;color:inherit;letter-spacing:0}
    main{background:#fff;border:1px solid #d9e4fa;border-radius:17px;box-shadow:0 16px 52px #17347329,0 3px 12px #18357110;color:#142746;font:14px/1.5 "Microsoft YaHei UI","PingFang SC",sans-serif;overflow:hidden;display:flex;flex-direction:column;max-height:min(585px,calc(100dvh - 24px));text-align:left}
    header,footer,.row,summary,nav{display:flex;gap:9px;align-items:center}
    header{padding:14px 15px 10px;cursor:move;touch-action:none;user-select:none}
    b,summary{font-weight:650}
    header b{font-size:16px}header span{font-size:12px;overflow:hidden;color:#61738e;white-space:nowrap;text-overflow:ellipsis;flex:1}
    i{font-size:16px;font-style:normal;background:#2856db;color:white;border-radius:8px;width:28px;height:28px;display:grid;place-items:center;font-weight:bold}
    button,input{font:inherit;border:0;border-radius:7px;background:transparent;padding:4px 6px}
    button,summary{cursor:pointer}button{color:#2657d3}button:focus-visible,input:focus{outline:2px solid #7598fc}
    header button{font-size:18px;color:#60718b;padding:0 5px}
    button:hover,summary:hover{background:#eff4ff}
    nav{margin:0 14px 10px;border-radius:8px;background:#eff5ff;color:#2856ce;padding:8px 10px;font-size:12px}
    nav b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;font-size:13px}
    input{border:1px solid #d7e0ef;padding:8px 11px;margin:0 14px 9px;width:calc(100% - 28px);font-size:13px}
    section{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:0 11px 4px;min-height:45px}
    summary{justify-content:space-between;padding:8px 6px;font-size:13px;border-radius:6px;list-style:none}
    summary:before{content:"›";font:20px/18px system-ui;color:#7088b4}
    details[open] summary:before{transform:rotate(90deg)}
    summary span{flex:1}summary small{border-radius:12px;background:#eef3fb;color:#61769b;padding:0 7px;font-size:12px}
    details+details{border-top:1px solid #eff2f8}
    .row{justify-content:space-between;width:100%;text-align:left;font-size:13px;padding:8px 8px 8px 17px;color:#243b5f}
    .row span{max-width:46%;overflow-wrap:anywhere;color:#50617c}
    .row strong{flex:1;min-width:0;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}
    .row:hover strong{color:#1d53d6}
    .row:hover strong:after{content:" ↵";font-weight:bold}
    .row:hover{background:#edf4ff}
    p{margin:0;padding:8px 15px;color:#566983;font-size:12px;white-space:pre-line;overflow-wrap:anywhere}
    footer{padding:10px 14px 13px;border-top:1px solid #e6ecf6;justify-content:space-between;font-size:13px}
    .primary{background:#2758dd;color:white;padding:8px 13px;font-weight:600}
    .primary:hover{background:#1945b9}
    button:disabled{opacity:.6;cursor:wait}
    [hidden]{display:none}
  `;
  const area=node('main'),title=node('span'),target=node('b'),search=node('input'),list=node('section'),note=node('p'),head=node('header');
  const batch=button('一键填写',all,'primary'),undo=button('撤销',restore);
  const say=text=>note.textContent=text;
  function hide(){
    epoch++;host?.remove();input=null;selected=null;records=null;queued=null;dragged=false;
    search.value='';list.replaceChildren();opened.clear();title.textContent='';say('');
  }
  function position(x,y){
    const rect=area.getBoundingClientRect();
    host.style.setProperty('--jt-x',Math.max(8,Math.min(x,innerWidth-rect.width-9))+'px','important');
    host.style.setProperty('--jt-y',Math.max(8,Math.min(y,innerHeight-rect.height-10))+'px','important');
  }
  function align(){
    if(!host?.isConnected)return;
    const r=host.getBoundingClientRect();
    if(dragged)position(r.left,r.top);
    else position(innerWidth-r.width-20,Math.min(90,innerHeight*.13));
  }
  function mount(){
    if(!host){
      host=node('div');
      root=host.attachShadow({mode:'closed'});
      const sheet=new CSSStyleSheet();sheet.replaceSync(css);root.adoptedStyleSheets=[sheet];
      const close=button('×',hide);close.title='关闭浮窗 (Esc)';close.setAttribute('aria-label','关闭浮窗');
      head.append(node('i','简'),node('b','简填'),title,close);
      const dest=node('nav');dest.append(node('span','当前填写'),target);
      search.type='search';search.autocomplete='off';search.placeholder='搜索栏目、字段或内容';
      search.oninput=draw;
      note.setAttribute('role','status');
      const foot=node('footer');foot.append(batch,undo,button('管理简历 ↗',()=>request({action:'manage'}).catch(fail)));
      area.append(head,dest,search,list,note,foot);root.append(area);
      area.addEventListener('keydown',e=>{if(e.key==='Escape')hide();e.stopPropagation()});
      area.addEventListener('click',e=>e.stopPropagation());
      head.onpointerdown=e=>{
        if(e.target.closest('button'))return;
        const r=host.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;
        head.setPointerCapture(e.pointerId);
        head.onpointermove=m=>{dragged=true;position(m.clientX-dx,m.clientY-dy)};
        head.onlostpointercapture=()=>head.onpointermove=null;
      };
      new ResizeObserver(align).observe(area);
    }
    if(!host.isConnected)document.documentElement.append(host);
    align();
  }
  function draw(){
    list.replaceChildren();
    if(!records)return;
    const q=search.value.trim().toLowerCase(),tree=new Map();
    for(const field of records.fields){
      if(q&&![field.section,field.label,...field.aka,field.manual?'':field.value].some(v=>v.toLowerCase().includes(q)))continue;
      const key=field.section+'#'+field.index;
      if(!tree.has(key))tree.set(key,[]);
      tree.get(key).push(field);
    }
    if(!tree.size){list.append(node('p',q?'没有相应资料，试试字段别名。':'尚未录入资料。点击下方「管理简历」导入或填写。'));return}
    for(const [key,items] of tree){
      const d=node('details'),s=node('summary'),first=items[0];
      const multi=records.fields.some(f=>f.group===first.group&&f.index!==first.index);
      s.append(node('span',first.section+(multi||first.index?' · 第 '+(first.index+1)+' 条':'')),node('small',String(items.length)));
      d.open=!!q||opened.has(key);
      s.onclick=e=>{
        if(!e.isTrusted||q)return;
        if(d.open)opened.delete(key);else opened.add(key);
      };
      d.append(s);
      for(const f of items){
        const b=button('',()=>pick(f),'row');
        b.append(node('span',f.label),node('strong',f.manual?'••••  手动':f.value));
        b.title=f.manual?'手动填写此项':f.value;b.onmousedown=e=>e.preventDefault();
        d.append(b);
      }
      list.append(d);
    }
  }
  const fail=()=>say('操作未完成，请刷新页面后重新打开简填。');
  async function remember(job){
    if(practice||!records)return '';
    try{
      const id=await request({action:'log',job:job||await page('job'),id:records.id});
      return id?' 已记入投递记录。':'';
    }catch{return ' 岗位记录未保存。'}
  }
  function lock(on){
    busy=on;batch.disabled=undo.disabled=on;list.inert=on;
    if(!on&&queued){
      const next=queued;queued=null;
      if(next.isConnected)open(next).catch(fail);
    }
  }
  async function open(e){
    if(busy||!ui.active)return;
    const id=++epoch;
    const desc=await page('target',{element:e});
    if(id!==epoch)return;
    if(!desc){hide();return}
    const same=input===e&&records;
    input=e;selected=desc;
    target.textContent=desc.title||'当前输入框';
    if(same)return;
    mount();
    const previous=records;records=null;list.replaceChildren();
    search.value='';say('正在加载简历…');
    try{
      const data=await request({action:'list'});
      if(id!==epoch)return;
      records=data;
      if(typeof ui.ai==='boolean')records.ai=ui.ai;
      title.textContent=records.name;
      if(previous?.id!==records.id)opened.clear();
      const field=records.fields.find(f=>[f.label,...f.aka].some(a=>desc.title.replace(/[：:*＊\s]/g,'').replace(/^请(输入|填写|选择)/,'')===a))||records.fields[0];
      if(field&&!opened.size)opened.add(field.section+'#'+field.index);
      batch.textContent=records.ai?'AI 一键填写':'一键填写';
      say(desc.kind==='choice'?(desc.filled?'该下拉框已选择，请先在网页清空再点选。':'点选资料，尝试选择对应选项。'):desc.filled?(['text','textarea','tel','url'].includes(desc.kind)?'将在光标处插入，选中的文字会被替换。':'点选将替换当前值，可撤销。'):'点选资料填入当前框，拖动标题栏可移动。');
      draw();align();
    }catch{if(id===epoch){input=null;fail()}}
  }
  async function pick(f){
    if(busy||!input)return;
    const e=input;
    lock(true);say('正在填写并核对选项…');
    try{
      const result=await page('pick',{element:e,desc:selected,field:f.label,value:f.value});
      if(!result)say('目标已变化，请重新点击填写框。');
      else if(!result.done)say('未填入，请检查内容、长度或选项格式。');
      else{
        say(selected?.lookup?'已输入「'+f.label+'」，请再选择网页的候选项。':'已填入「'+f.label+'」，可撤销。'+await remember());
        if(e.isConnected&&input===e&&!queued&&!result.confirmedOption&&selected?.kind!=='choice')e.focus({preventScroll:true});
      }
    }catch{fail()}finally{lock(false)}
  }
  async function restore(){
    if(busy)return;
    lock(true);
    try{
      const r=await page('undo');
      say(r.done?'已撤销 '+r.done+' 项。':'没有可撤销的内容，已手改的值会保留。');
    }catch{fail()}finally{lock(false)}
  }
  async function all(){
    if(busy||!records)return;
    lock(true);say('正在匹配当前页…');
    const id=epoch;
    try{
      const scan=await page('scan',{practice});
      if(scan.stale){say('页面已重新扫描，请再试一次。');return}
      const plan=await request({action:'fill',scan,id:records.id,ai:records.ai});
      if(epoch!==id)return;
      if(!scan.fields.length){say(plan.notice);return}
      const result=await page('apply',{ref:scan.ref,items:plan.items});
      if(result.stale){say('网页已变化，请重新点击填写框。');return}
      const pending=(plan.pending||0)+result.failed.length;
      say('已填 '+result.done+' 项，识别 '+scan.fields.length+' 项，保留原值 '+(plan.existing||0)+' 项。'+(pending?'另有 '+pending+' 项待处理。':'')+plan.notice+
        (result.failed.length?' 部分控件请手选。':'')+(result.widgets?' 自定义选项可能需手动撤销。':'')+(result.done?await remember(scan.job):''));
    }catch{fail()}finally{lock(false)}
  }
  function watch(doc){
    if(!doc||docs.has(doc))return;
    docs.add(doc);
    const opts={capture:true,signal:events.signal};
    function inspect(event){
      if(!event.isTrusted||!ui.active)return;
      const first=event.composedPath()[0];
      if(first===host||practice&&!first.closest?.('#demo'))return;
      const field=first.closest?.('input,textarea,select,[role=combobox],[aria-haspopup=listbox],.ant-select,.el-select,.arco-select,.semi-select,.ud__select,.ud__select-selector,[class$="-select-selector"]');
      if(busy||globalThis.__jianTianV1?.picking){
        if(busy&&event.type==='click'&&field)queued=field;
        return;
      }
      if(field)open(field).catch(fail);
      else if(first.isContentEditable||first.closest?.('[role="textbox"]'))hide();
    }
    doc.addEventListener('click',inspect,opts);
    doc.addEventListener('focusin',inspect,opts);
    doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&host?.isConnected)hide()},opts);
    function frame(e){try{if(e?.tagName==='IFRAME')watch(e.contentDocument)}catch{}}
    doc.querySelectorAll('iframe').forEach(frame);
    doc.addEventListener('load',e=>frame(e.target),opts);
  }
  watch(document);
  window.addEventListener('resize',align,{signal:events.signal});
  return ui;
};
