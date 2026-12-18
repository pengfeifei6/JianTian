// 在隔离环境内运行。页面元素只保留于当前文档，向弹窗只返回字段描述。
globalThis.jtPageAction=async function pageAction(action, payload={}) {
  const box=globalThis.__jianTianV1 ||= {history:[]};
  const trim=s=>String(s||'').replace(/\s+/g,' ').trim().slice(0,90);
  const norm=s=>trim(s).toLowerCase().replace(/[\s*＊:：()（）·\-_，。]/g,'');
  function jobMeta(){
    if(payload.practice||!/^https?:$/.test(location.protocol))return null;
    let company='',title='';
    for(const el of document.querySelectorAll('script[type="application/ld+json"]')){
      if(el.textContent.length>300000)continue;
      try{
        const d=JSON.parse(el.textContent);
        const found=[d['@graph']||d].flat().filter(j=>[j?.['@type']].flat().includes('JobPosting'));
        if(found.length!==1)continue;
        company=trim(found[0].hiringOrganization?.name);title=trim(found[0].title);
        if(title)break;
      }catch{}
    }
    const value=selector=>trim([...document.querySelectorAll(selector)].find(el=>el.getClientRects().length&&el.textContent.length<100)?.textContent);
    const meaningful=s=>s&&!/^(?:投递简历|简历投递|投递申请|简历|申请职位|申请岗位|职位申请|填写简历|填写信息|申请信息|基本信息|个人信息|教育经历|网申|招聘|职位详情|岗位详情|招聘详情|校园招聘|社会招聘|首页|登录|欢迎.*|.*人才招聘|.*招聘官网|.*招聘系统)$/.test(s)&&!/@|https?:|[0-9]{8}/.test(s);
    const parts=document.title.split(/\s*(?:[|｜–—_]| - |·)\s*/).map(trim).filter(meaningful);
    const job=value('[itemprop="title"],.job-title,.position-title,.job-name,.jobName,.positionName,[class*="jobTitle"],[class*="positionTitle"],[class*="job-title"],[class*="position-name"]');
    const corp=value('[itemprop="hiringOrganization"],.company-name,.companyName,[class*="companyName"],[class*="company-name"]');
    const looksRole=s=>/工程师|实习生|经理|设计师|开发|研究员|运营|管培生|分析师|专员|助理|顾问|算法|销售|技术员|架构师|产品|测试|数据|前端|后端|项目管理/.test(s);
    const h=value('h1');
    title=title||(meaningful(job)?job:'')||(meaningful(h)&&looksRole(h)?h:'')||parts.find(looksRole)||'';
    const brand=parts.find(s=>s!==title&&/(?:招聘|校招|社招|科技|集团|公司|银行|证券|智能|汽车|软件|网络|研究院)$/.test(s));
    company=company||(meaningful(corp)?corp:'')||brand?.replace(/(?:校园|社会|官方)?招聘$|校招$|社招$/,'')||'';
    if(!company&&/(?:^|\.)nio\.jobs\.feishu\.cn$/.test(location.hostname))company='蔚来';
    if(!company&&parts.length===2&&title&&parts.includes(title))company=parts.find(s=>s!==title)||'';
    const recruiting=!!title&&!!company||/招聘|求职|网申|投递简历|职位申请|应聘/.test(document.title)||/(?:^|[./-])(?:jobs?|careers?|zhaopin|recruit|campus|ats)(?:[./-]|$)/i.test(location.hostname+location.pathname);
    return {title:trim(title),company:trim(company),url:location.href,recruiting};
  }
  if(action==='job')return jobMeta();
  const banned=/密码|口令|密钥|验证码|校验码|短信码|动态码|安全码|图形码|银行卡|银行账号|支付|登录|注册账号|签名|签字|本人承诺|同意|隐私政策|授权书|password|passcode|captcha|one.time.code|\botp\b|verifycode|smscode|credit.card|cc-number|api.key|cvv/i;
  const editable='[contenteditable="true"],[contenteditable="plaintext-only"],[contenteditable=""]';
  const many='input,textarea,select,'+editable;
  const head='h1,h2,h3,h4,h5,h6,legend,[role="heading"],[class*="section-title"],[class*="group-title"],[class*="card-title"],[class*="block-title"],[class*="module-title"],[class*="sectionTitle"],[class*="groupTitle"]';
  function inScrollArea(e){
    for(let p=e.parentElement;p;p=p.parentElement)if(p.scrollTop>0)return true;
    return false;
  }
  function visible(e){
    if(!e?.isConnected||!e.getClientRects().length||e.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
    const win=e.ownerDocument.defaultView;
    if(!win|| (win.frameElement && !visible(win.frameElement)))return false;
    const r=e.getBoundingClientRect();
    if(r.width<3||r.height<3||r.right+win.scrollX<=0||r.bottom+win.scrollY<=0&&!inScrollArea(e))return false;
    for(let p=e;p;p=p.parentElement||p.getRootNode().host){
      const css=win.getComputedStyle(p);
      if(css.display==='none'||css.visibility!=='visible'||css.opacity==='0'||css.contentVisibility==='hidden')return false;
    }
    return true;
  }
  function caption(el){
    if(!el)return '';
    const c=el.cloneNode(true);
    c.querySelectorAll('script,style,textarea,input,select,button,svg,[hidden],[aria-hidden="true"]').forEach(x=>x.remove());
    return trim(c.textContent);
  }
  function label(e){
    const ref=(e.getAttribute('aria-labelledby')||'').split(/\s+/).filter(Boolean).map(id=>caption(e.getRootNode().getElementById(id))).join(' ');
    return trim(ref||e.getAttribute('aria-label')||caption(e.labels?.[0]));
  }
  const selectWrap='.ant-select,.el-select,.arco-select,.semi-select,.ivu-select,.t-select,.van-dropdown-menu__item,.atsx-select,.ats-select,.byted-select,.auxo-select,.ud__select,.ud-select';
  const combo='[role=combobox],input[aria-autocomplete=list],input[aria-autocomplete=both],[aria-haspopup=listbox],input[readonly][placeholder^="请选择"],input[readonly][placeholder^="点击选择"],[class$="-select-selector"],[class*="-select-selector "],.ud__select-selector,.ud__select-trigger,.ud__select-selection,.byted-select-view,.auxo-select-view,'+selectWrap;
  const option='[role=option],.ant-select-item-option,.el-select-dropdown__item,.arco-select-option,.semi-select-option,.ivu-select-item,.t-select-option,[class*="-select-option"]:not([class*="-option-"]),[class*="-select-item-option"]:not([class*="content"]):not([class*="state"])';
  const popup='[role=listbox],.ant-select-dropdown,.el-select-dropdown,.arco-select-popup,.semi-select-option-list,.ivu-select-dropdown,.t-select__dropdown,[class*="-select-dropdown"],[class*="-select-popup"],.ud__select-dropdown,.ud__select-popup,.ud__select-option-list,[class*="selectDropdown"],[class*="SelectDropdown"]';
  const radioBox='[role=radiogroup],.ant-radio-group,.el-radio-group,.arco-radio-group,.semi-radioGroup';
  const itemBox='.ant-form-item,.el-form-item,.arco-form-item,.semi-form-field,.form-item,.form-group,.field-item';
  const selectedText='.ant-select-selection-item,.el-select__selected-item:not(.is-transparent),.arco-select-view-value,.semi-select-selection-text,.ivu-select-selected-value,.t-select__single,[class*="-select-selection-item"],[class*="-select-selection-value"],[class*="-select-value"]';
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const placeholder=v=>/^(?:请选择.*|请点击选择.*|未选择|未选|选择|[-—]+|选择一项|点击选择.*)$/.test(norm(v));
  function canonical(value,title){
    let s=norm(String(value).normalize('NFKC').trim().replace(/^(?:\[\d{1,4}\]|\d{1,4}\s*[-.、:：])\s*(?=[\u3400-\u9fff])/,''));
    if(/城市|所在地|工作地点|所在地点|现居地|居住地/.test(title))s=s.replace(/市$/,'');
    if(/性别/.test(title))s=s.replace(/^([男女])(?:性|生)$/,'$1');
    if(/学习形式|学习方式|学历类型|教育形式|是否.*全日制/.test(title))s=s.replace(/^(非?全日制)(?:统招|在职|普通|脱产)$/,'$1');
    if(/学历|教育程度|文化程度/.test(title))s=s.replace(/^(大学本科|本科|硕士研究生|博士研究生)(?:学士|学士学位|硕士学位|博士学位)$/,'$1');
    const names=[
      ['本科','大学本科','本科生','普通本科','本科毕业'],['大专','大学专科','专科','高职高专','专科生','大专学历'],
      ['硕士研究生','硕士','研究生硕士','硕士生'],['博士研究生','博士','研究生博士','博士生'],
      ['学士','学士学位'],['硕士','硕士学位'],['博士','博士学位'],['无学位','未获得学位','无'],
      ['中专','中等专业学校'],['高中','普通高中'],['共青团员','团员'],['中共党员','中国共产党党员','中共正式党员'],
      ['中共预备党员','预备党员'],['中国','中华人民共和国'],['身份证','居民身份证','中华人民共和国居民身份证','中国居民身份证','二代身份证'],
      ['是','是的','yes','true'],['否','不是','no','false']
    ];
    if(/全日制|学历类型|学习形式|学习方式|教育形式|培养形式|就读方式|就读形式/.test(title)){
      names.unshift(['是','是的','全日制','全日制学习','yes','true'],['否','不是','非全日制','非全日制学习','no','false']);
    }
    if(/是否接受|是否服从|能否|是否愿意/.test(title))names.unshift(['是','接受','服从','愿意','可以','能'],['否','不接受','不服从','不愿意','不可以','不能']);
    if(/学制/.test(title))return s.replace(/([一二三四五六七八九十])/g,m=>String('零一二三四五六七八九十'.indexOf(m))).replace(/年(制)?$/,'');
    if(/民族/.test(title))return s.replace(/族$/,'');
    if(/每周.*天/.test(title))return s.replace(/天(每周|\/周)?$/,'');
    if(/学位/.test(title)&&!/学历/.test(title))return s.replace(/学位$/,'')||s;
    return names.find(a=>a.includes(s))?.[0]||s;
  }
  function unique(items,value,title){
    const exact=items.filter(x=>norm(x.text)===norm(value));
    if(exact.length)return exact.length===1?exact[0]:null;
    const same=items.filter(x=>x.text&&canonical(x.text,title)===canonical(value,title));
    return same.length===1?same[0]:null;
  }
  function radioLabel(e){
    return label(e)||trim(e.nextSibling?.nodeType===3?e.nextSibling.textContent:'')||
      caption(e.nextElementSibling?.matches('span')?e.nextElementSibling:null)||e.value;
  }
  function groupTitle(e){
    const group=e.closest(radioBox);
    const item=e.closest(itemBox);
    const legend=e.closest('fieldset')?.querySelector(':scope>legend');
    return (group&&label(group))||caption(item?.querySelector('.ant-form-item-label label,.el-form-item__label,.arco-form-label,label:not(:has(input))'))||
      caption(legend)||nearby(group||e,true);
  }
  function selectable(e){
    return !e.matches(':disabled,[aria-disabled=true],[disabled],.is-disabled,.ant-select-disabled,.ant-select-item-option-disabled,.arco-select-disabled,.semi-select-disabled,.el-select__wrapper.is-disabled')&&!e.closest('[inert],[hidden],[aria-hidden=true]');
  }
  function radioVisible(e){
    return selectable(e)&&(visible(e)||[...(e.labels||[])].some(visible));
  }
  function control(e){
    return e.matches('[role=combobox],[aria-controls],[aria-owns]')?e:e.querySelector('[role=combobox],[aria-controls],[aria-owns],input:not([type=hidden])')||e;
  }
  function widgetText(e){
    const input=control(e);
    const selected=e.querySelector(selectedText);
    if(selected&&!selected.matches('.el-select__placeholder.is-transparent,.is-transparent,.is-placeholder')){
      const t=trim(selected.textContent);
      if(t&&!placeholder(t)&&!selected.querySelector('input'))return t;
    }
    const explicit=trim(input.getAttribute('aria-valuetext')||input.value||e.querySelector('input:not([type=hidden])')?.value);
    if(explicit&&!placeholder(explicit))return explicit;
    const copy=e.cloneNode(true);
    copy.querySelectorAll(popup+',svg,input,button,[hidden],[aria-hidden=true],script,style,[class*="placeholder"]').forEach(n=>n.remove());
    const text=trim(copy.textContent);
    return placeholder(text)||text===e.getAttribute('data-placeholder')?'':text;
  }
  function widgetDesc(e,kind){
    const trigger=kind==='choice'?control(e):e;
    const wrap=e.closest(itemBox);
    const title=fieldTitle(e,label(trigger)||label(e)||caption(wrap?.querySelector('.ant-form-item-label label,.el-form-item__label,.arco-form-label,.semi-form-field-label')),
      nearby(e,kind==='buttons'),trigger.placeholder||e.getAttribute('data-placeholder')||'');
    const group=section(e);
    if(!title||banned.test([title,group,trigger.id,trigger.name,trigger.placeholder,trigger.autocomplete].join(' '))||e.closest('[role=search]'))return null;
    return {title,kind,group,hint:trim(trigger.placeholder)};
  }
  function widgetButtons(e){
    return [...e.querySelectorAll('[role=radio]')].filter(o=>visible(o)&&selectable(o));
  }
  function widgetRead(r){
    if(r.widget==='buttons')return trim(r.e.querySelector('[role=radio][aria-checked=true]')?.textContent);
    return widgetText(r.e);
  }
  function safeOption(e){
    return selectable(e)&&visible(e)&&!e.closest('a[href],input,textarea,select,button:not([type=button]),[role=link],[aria-disabled=true],.is-disabled,[class*="option-disabled"]')&&!e.querySelector('a[href],button,input:not([type=hidden]),textarea,select');
  }
  function optionText(o){
    const body=o.querySelector('.ant-select-item-option-content,[class*="option-label"],[class*="option-content"],[class*="optionLabel"]');
    return caption(body||o)||trim(o.getAttribute('aria-label')||o.title);
  }
  function optionsIn(menu){
    const choices=[...menu.querySelectorAll(option+',.ud__select-option,.ud__select-option-item,[class*="selectOption"]')].filter(safeOption);
    if(choices.length)return choices.filter(x=>!choices.some(y=>x!==y&&y.contains(x)));
    const rows=[...menu.querySelectorAll('li:not(:has(li)),[data-option-index],[data-value],[role=menuitem],.arco-select-option-wrapper,[class*="dropdown-item"],[class*="suggestion-item"]')].filter(safeOption);
    if(rows.length)return rows.filter(x=>!rows.some(y=>x!==y&&y.contains(x)));
    // 有些招聘网站将每一行渲染为普通 div，文字单独包在 span 中。
    const win=menu.ownerDocument.defaultView;
    return [...menu.querySelectorAll('div,span')].filter(x=>{
      const t=trim(x.textContent);
      if(!t||t.length>85||!safeOption(x)||x.getBoundingClientRect().height>90)return false;
      if(x.parentElement!==menu&&win.getComputedStyle(x.parentElement).cursor==='pointer')return false;
      return win.getComputedStyle(x).cursor==='pointer'||x.parentElement===menu&&!x.querySelector('div');
    });
  }
  function floatingMenu(e){
    const doc=e.ownerDocument,win=doc.defaultView,r=e.getBoundingClientRect();
    const targets=new Set();
    for(const y of [r.bottom+12,r.top-12]){
      for(const node of doc.elementsFromPoint(r.left+r.width*.4,y)){
        if(node.contains(e)||e.contains(node)||node.closest('a[href],button,form button'))continue;
        const css=win.getComputedStyle(node);
        if(!['absolute','fixed'].includes(css.position)&&!node.matches('[role=listbox]'))continue;
        const rect=node.getBoundingClientRect();
        if(rect.width<r.width*.55||rect.width>Math.max(520,r.width*1.8)||rect.height<18)continue;
        if(Math.min(Math.abs(rect.top-r.bottom),Math.abs(rect.bottom-r.top))>20)continue;
        if(!node.querySelector('input:not([type=hidden]),textarea,select,a[href],button')&&visible(node))targets.add(node);
      }
    }
    return [...targets].filter(x=>![...targets].some(y=>x!==y&&x.contains(y)));
  }
  function relatedOptions(e,before){
    const root=e.getRootNode(),trigger=control(e);
    const ids=[trigger,e].flatMap(x=>['aria-controls','aria-owns'].flatMap(k=>(x.getAttribute(k)||'').split(/\s+/))).filter(Boolean);
    const menus=ids.map(id=>root.getElementById(id)||e.ownerDocument.getElementById(id)).filter(Boolean);
    for(const m of menus){
      const wrap=m.closest('.ant-select-dropdown,.el-select-dropdown,.arco-select-popup,[class*="-select-dropdown"]')||m;
      const options=optionsIn(wrap);
      if(options.length)return options;
    }
    const shown=[...new Set([root,e.ownerDocument])].flatMap(d=>[...d.querySelectorAll(popup)]).filter(x=>!before.has(x)&&visible(x)&&!x.parentElement?.closest(popup));
    if(shown.length===1)return optionsIn(shown[0]);
    if(shown.length>1)return [];
    const loose=[...e.ownerDocument.querySelectorAll(option)].filter(x=>!before.has(x)&&safeOption(x));
    if(loose.length)return new Set(loose.map(x=>x.parentElement)).size===1?loose:[];
    const nearby=floatingMenu(e).filter(m=>!before.has(m));
    return nearby.length===1?optionsIn(nearby[0]):[];
  }
  const maySuggest=r=>!r.before&&r.e.matches('input[type=text],input:not([type])')&&
    (/国籍|国家|地区|城市|籍贯|户籍|学校|院校|专业|学历|学位|民族|政治面貌|工作地点|所在地|毕业院校|公司名称|行业|学习形式/.test(r.desc.title+' '+(r.field||''))||
     r.e.hasAttribute('aria-controls')||r.e.closest('[class*="autocomplete" i],[class*="auto-complete" i],[class*="suggest" i]'));
  async function setWidget(r,value,probe=false){
    box.picking=true;
    try{return await chooseValue(r,value,probe)}finally{box.picking=false}
  }
  async function chooseValue(r,value,probe){
    const e=r.e,trigger=control(e),win=e.ownerDocument.defaultView;
    if(r.widget==='choice'||probe){
      const rect=e.getBoundingClientRect();
      if(rect.bottom<0||rect.top>win.innerHeight)e.scrollIntoView({block:'center',behavior:'instant'});
    }
    const before=new Set([...new Set([e.getRootNode(),e.ownerDocument])].flatMap(d=>[...d.querySelectorAll(popup+','+option)]).filter(visible));
    if(trigger.getAttribute('aria-expanded')!=='true'&&e.ownerDocument.activeElement!==trigger)for(const m of floatingMenu(e))before.add(m);
    if(trigger.getAttribute('aria-expanded')==='true'&&!trigger.hasAttribute('aria-controls')&&!trigger.hasAttribute('aria-owns')){
      const rect=e.getBoundingClientRect();
      const adjacent=[...before].filter(menu=>{
        if(!menu.matches(popup)||menu.parentElement?.closest(popup))return false;
        const m=menu.getBoundingClientRect();
        return m.left<rect.right&&m.right>rect.left&&Math.min(Math.abs(m.top-rect.bottom),Math.abs(m.bottom-rect.top))<=32;
      });
      if(adjacent.length===1)before.delete(adjacent[0]);
    }
    let opts=[],query,sawMenu=false;
    function candidates(){
      const items=relatedOptions(e,before);
      if(items.length||trigger.getAttribute('aria-expanded')==='true'||floatingMenu(e).some(x=>!before.has(x)))sawMenu=true;
      return items;
    }
    const topic=r.desc.title+' '+(r.field||'');
    const choose=items=>unique(items.filter(safeOption).map(o=>({o,text:optionText(o)})),value,topic);
    function press(node,open){
      for(const name of ['pointerover','mouseover','pointermove','mousemove','pointerdown','mousedown','pointerup','mouseup','click']){
        if(!node.isConnected||!visible(node))return;
        if(open&&(trigger.getAttribute('aria-expanded')==='true'||relatedOptions(e,before).length))return;
        if(!open&&!safeOption(node))return;
        const C=name.startsWith('pointer')?win.PointerEvent:win.MouseEvent;
        const rect=node.getBoundingClientRect();
        node.dispatchEvent(new C(name,{bubbles:true,cancelable:true,composed:true,view:win,button:0,buttons:name.endsWith('down')?1:0,pointerType:'mouse',isPrimary:true,detail:name==='click'?1:0,clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2}));
      }
    }
    const cancel=()=>{
      if(query?.isConnected&&query.value===value)assign({e:query},'');
      if((r.widget==='choice'||probe)&&(!query||!query.value))trigger.dispatchEvent(new win.KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}));
      return false;
    };
    if(r.widget==='buttons')opts=widgetButtons(e);
    else{
      if(trigger.matches('input[type=password],input[type=file],input[type=submit],input[type=image],input[type=reset],button:not([type=button])')||e.closest('a[href],button:not([type=button])')||e.querySelector('[aria-multiselectable=true]')||e.matches('.ant-select-multiple,.is-multiple,[aria-multiselectable=true]'))return false;
      const btn=e.querySelector('.ant-select-selector,.el-select__wrapper,.el-input__wrapper,.arco-select-view,.semi-select-selection,.ud__select-selector,[class*="-select-selector"]')||(visible(trigger)?trigger:e);
      const field=trigger.matches('input')?trigger:e.querySelector('input:not([type=hidden])');
      if(field&&visible(field)&&!field.readOnly)field.focus({preventScroll:true});
      if(trigger.getAttribute('aria-expanded')!=='true'&&(!probe||btn===field&&field.type==='text'))press(btn,true);
      for(let i=0;i<(probe?1:field&&!field.readOnly?6:24);i++){
        opts=candidates();
        if(choose(opts))break;
        if(probe)break;
        if(opts.length&&i>=3&&scrollBox(opts[0]))break;
        await wait(55);
      }
      // 虚拟列表只把当前窗口的小部分选项放到页面中。仅移动这次打开的菜单。
      function scrollBox(node){
        for(let p=node?.parentElement;p&&p!==e.ownerDocument.body;p=p.parentElement){
          if(p.scrollHeight>p.clientHeight+2&&p.clientHeight&&/auto|scroll/.test(win.getComputedStyle(p).overflowY))return p;
          if(p.matches(popup))break;
        }
      }
      async function findInPages(list){
        if(!list||choose(opts))return;
        const original=list.scrollTop;
        list.scrollTop=0;
        // 国家和地区可超过 240 项，按可见高度翻页，保留交叠行以免漏掉边界选项。
        const step=Math.max(1,Math.floor(list.clientHeight*.85));
        const pages=Math.min(90,Math.ceil(list.scrollHeight/step)+2);
        for(let i=0;i<pages&&list.isConnected;i++){
          await wait(55);
          if(query?query.value!==value:widgetRead(r)!==r.before)break;
          opts=candidates();
          if(choose(opts)||list.scrollTop+list.clientHeight>=list.scrollHeight-1)break;
          list.scrollTop+=step;
        }
        if(!choose(opts))list.scrollTop=original;
      }
      if(!(field&&!field.readOnly&&visible(field)))await findInPages(scrollBox(opts[0]));
      // 可搜索的组合框需要先输入关键词，等远端候选出现后再选中唯一的完整名称。
      if(!choose(opts)&&field&&visible(field)&&selectable(field)&&!field.readOnly&&field.value===''&&
          ['text','search'].includes(field.type)&&!banned.test([field.name,field.placeholder,field.id,field.autocomplete].join(' '))&&
          value.length<=80&&!value.includes('\n')&&widgetRead(r)===r.before){
        query=field;
        query.focus({preventScroll:true});
        if(query.value)return false;
        set(query,'value',value);
        query.dispatchEvent(new win.InputEvent('input',{bubbles:true,composed:true,inputType:'insertText',data:value}));
        for(let i=0;i<30;i++){
          await wait(65);
          if(!query.isConnected||query.value!==value)return cancel();
          opts=candidates();
          if(choose(opts))break;
          if(probe&&!sawMenu&&i>=(/国籍|地区|国家/.test(topic)?13:6)){
            query.dispatchEvent(new win.Event('change',{bubbles:true,composed:true}));
            await wait(70);
            opts=candidates();
            if(!sawMenu){
              if(query.getRootNode().activeElement===query)query.blur();
              await wait(100);
              return query.isConnected&&query.value===value?'text':false;
            }
          }
        }
        if(!choose(opts)&&query.value===value)await findInPages(scrollBox(opts[0]));
      }
    }
    const result=choose(opts);
    if(!result||!e.isConnected||!selectable(e)||!selectable(trigger)||
       (query?query.value!==value:widgetRead(r)!==r.before))return cancel();
    const owner=result.o;
    const shell=owner.closest(popup)||floatingMenu(e).find(x=>x.contains(owner));
    owner.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    // 点击实际承载文字的子元素。事件冒泡到行，兼容监听在子元素和行上的两种组件。
    const leaf=[...owner.querySelectorAll('span,div,strong,em,b')].reverse().find(x=>safeOption(x)&&norm(optionText(x))===norm(result.text));
    press(leaf||owner,false);
    for(let i=0;i<15;i++){
      await wait(45);
      const selected=owner.getAttribute('aria-selected')==='true'||owner.getAttribute('data-selected')==='true';
      const closed=shell?!visible(shell):!visible(owner);
      if(!selected&&!closed&&r.widget!=='buttons')continue;
      if(canonical(widgetRead(r),topic)!==canonical(result.text,topic))continue;
      const focused=trigger.getRootNode().activeElement;
      if(focused&&(focused===query||focused===trigger||e.contains(focused)))focused.blur();
      await wait(100);
      if(canonical(widgetRead(r),topic)!==canonical(result.text,topic))return false;
      return true;
    }
    return cancel();
  }

  // 飞书招聘等页面常把栏目、必填星号、提示和控件放在不同的容器里。
  // 按文档顺序索引可见的标题，遇到另一个控件便切断，避免借用上一题或读到已选内容。
  const sections=/^(?:第[一二三四五六七八九十\d]+[段条项]?)?(?:基本信息|个人(?:信息|资料|基本信息)|教育(?:经历|背景|信息|情况)|学习经历|学历信息|求职意向|申请信息|应聘信息|工作(?:经历|经验)|实习(?:经历|经验)|项目(?:经历|经验)|校园经历|社会实践|获奖(?:经历|情况)|语言能力|证书信息|培训经历|家庭(?:情况|成员|信息)|紧急联系人|其他(?:信息|资料)|补充信息|作品|社交账号)(?:[一二三四五六七八九十\d]+)?$/;
  const ranges=/^(?:起止(?:日期|年月|时间)|(?:在校|教育|就读|学习|工作|实习|项目|任职|培训)(?:起止)?(?:时间|日期|年月)|时间段|日期范围|时间范围)$/;
  const marker=many+','+combo+','+radioBox;
  const hints=/^(?:最多可选|仅限|请注意|无准确|如无|例如|如有|示例|格式为|请按|最多输入|不得超过|请先|无须填写|请输入$|请选择$|至$|必填$|选填$|添加$|删除$)/;
  const contexts=new WeakMap(),indexed=new WeakSet();
  function context(e){
    const root=e.getRootNode();
    if(!indexed.has(root)){
      indexed.add(root);
      const doc=e.ownerDocument,walker=doc.createTreeWalker(root,5);
      const ignore='script,style,template,noscript,svg,button,a[href],textarea,select,option,[role=option],[role=listbox],[role=radio],[contenteditable=true],[hidden],[inert],[aria-hidden=true],'+combo;
      let group='',texts=[],lastRange=null,el;
      while((el=walker.nextNode())){
        if(el.nodeType===3){
          const v=trim(el.data).replace(/^[*＊\s]+|[*＊:：\s]+$/g,'');
          const a=el.parentElement;
          if(!a||!v||v.length>80||!/[\u3400-\u9fff]/.test(v)||hints.test(v)||a.closest(ignore))continue;
          const line=doc.createRange();line.selectNodeContents(el);
          const rect=line.getBoundingClientRect();
          if(!rect.width||!rect.height||!visible(a)&&doc.defaultView.getComputedStyle(a).display!=='contents')continue;
          if(sections.test(norm(v))){
            group=v;texts=[];lastRange=null;continue;
          }
          if(!banned.test(v)&&(/@|https?:\/\/|\d{7,}/.test(v)||/[\n。；]/.test(v)&&v.length>42))continue;
          texts.push({v,rect,node:a});if(texts.length>6)texts.shift();
          continue;
        }
        if(!el.matches(marker)||el.matches('input[type=hidden]')||el.parentElement?.closest(combo+',[role=listbox]'))continue;
        if(!visible(el))continue;
        const r=el.getBoundingClientRect();
        // 允许标题位于上方或左侧，忽略另一列、上一行以及不在同一表单的文本。
        const choices=texts.filter(({node,rect:t})=>el.closest('form')===node.closest('form')&&
          t.bottom>=r.top-146&&t.top<=r.bottom+4&&t.left<=r.right+15&&t.right>=r.left-350);
        let title=choices.at(-1)?.v||'';
        const pair=choices.find(x=>ranges.test(norm(x.v)));
        const bounds=el.closest('form')||root;
        if(pair&&el.matches('input')){
          // 日期标题也可能是日期容器的前一个兄弟节点，先找最近的一对输入框。
          let container=el.parentElement,inputs=[];
          while(container){
            inputs=[...container.querySelectorAll('input:not([type=hidden])')].filter(visible);
            if(inputs.length>=2||container===bounds)break;
            container=container.parentElement;
          }
          if(inputs?.length===2&&inputs[0]===el){
            const edu=/教育|学习经历|学历信息/.test(group)||/入学|毕业/.test(trim(container.textContent)+trim(container.previousElementSibling?.textContent));
            title=edu?'入学时间':'开始时间';
            lastRange={next:inputs[1],end:edu?'毕业时间':'结束时间'};
          }
        }else if(lastRange?.next===el&&!title){
          title=lastRange.end;lastRange=null;
        }else lastRange=null;
        contexts.set(el,{title,group,paired:title==='入学时间'||title==='毕业时间'||title==='开始时间'||title==='结束时间'});
        texts=[];
      }
    }
    return contexts.get(e)||{};
  }
  function fieldTitle(e,explicit,near,hint){
    const ctx=context(e),clean=v=>trim(v).replace(/^[*＊\s]+|[*＊:：\s]+$/g,'');
    if(banned.test(explicit)||banned.test(near))return clean(banned.test(explicit)?explicit:near);
    const meaningful=v=>/[\u3400-\u9fff]/.test(v)&&!hints.test(v)&&!sections.test(norm(v))&&!placeholder(v);
    if(ctx.paired&&(!meaningful(explicit)||ranges.test(norm(explicit))))return ctx.title;
    if(meaningful(explicit))return clean(explicit);
    if(meaningful(near)&&(!ctx.title||norm(near)===norm(ctx.title)))return clean(near);
    if(meaningful(hint)&&!ctx.title)return clean(hint);
    return ctx.title||clean(near)||clean(explicit)||clean(hint);
  }
  function nearby(e,radio){
    for(let p=e.parentElement,n=0;p&&n<5;p=p.parentElement,n++){
      if(p.matches('body,form,html'))break;
      if(!radio&&p.querySelectorAll(many).length>1)break;
      if(radio&&p.querySelectorAll(radioBox).length>1)break;
      const l=p.querySelector(':scope > legend,:scope > label,:scope > [class*="label"],:scope > dt,:scope > th');
      if(l&&!l.querySelector('input[type=radio]')&&caption(l))return caption(l);
      const str=trim([...p.childNodes].filter(c=>c.nodeType===3).map(c=>c.textContent).join(''));
      if(str&&str.length<45&&!radio)return str;
      const first=p.firstElementChild;
      if(first&&first!==e&&!first.contains(e)&&!first.matches(many+','+head)&&!first.querySelector(many)&&caption(first).length<45&&caption(first))return caption(first);
      if(p.matches('td')&&p.previousElementSibling?.matches('th,td')&&!p.previousElementSibling.querySelector(many))return caption(p.previousElementSibling);
    }
    return '';
  }
  function section(e){
    for(let p=e,n=0;p&&n<10;p=p.parentElement,n++){
      const prev=p.previousElementSibling;
      if(prev?.matches(head)&&caption(prev))return caption(prev);
      const a=p.parentElement;
      if(!a)break;
      const h=[...a.children].filter(x=>x.matches(head)&&(x.compareDocumentPosition(p)&4)).pop();
      if(h&&caption(h))return caption(h);
      if(a.matches('fieldset,section,[role=group]')&&a.getAttribute('aria-label'))return trim(a.getAttribute('aria-label'));
    }
    return context(e).group||'';
  }
  function describe(e,radios,manual=false){
    const title=fieldTitle(e,radios?groupTitle(e):label(e),radios?'':nearby(e,false),e.placeholder||e.title||(/[\u3400-\u9fff]/.test(e.name)?e.name:''));
    let group=section(e);
    if(radios&&group===title)group=section(e.closest('fieldset')||e);
    const hint=trim(e.placeholder);
    if((!title&&!manual)||banned.test([title,group,hint,e.name,e.id,e.autocomplete].join(' '))||e.closest('[role=search]'))return null;
    return {title,group,hint,kind:radios?'radio':e.matches(editable)?'textarea':e.type};
  }
  const lookup=e=>e.matches('input[role=combobox],input[aria-autocomplete=list],input[aria-autocomplete=both],input[list]');
  const usable=(e,manual=false)=>(e.type==='radio'?radioVisible(e):visible(e))&&!e.matches(':disabled,[readonly],[aria-disabled=true],[aria-readonly=true]')&&(manual||!lookup(e))&&
    (['text','email','tel','url','number','month','date','textarea','select-one','radio'].includes(e.type)||
     (e.matches(editable)&&e.isContentEditable&&!e.parentElement?.isContentEditable&&!e.querySelector(':scope > :not(br)')));
  const read=r=>r.widget?widgetRead(r):r.radios?r.radios.findIndex(x=>x.checked):r.e.matches(editable)?r.e.textContent:r.e.value;
  const empty=r=>r.widget?!widgetRead(r):r.radios?read(r)===-1:r.e.type==='select-one'?(!r.e.value||placeholder(r.e.selectedOptions[0]?.text)):!read(r).trim();
  if(action==='scan'){
    box.ref=crypto.randomUUID?.()||Math.random().toString(36);
    const ref=box.ref;
    box.rows=[];
    const roots=new Set();
    let blocked=0,readonly=0,untitled=0;
    function scan(root){
      if(!root||roots.has(root))return;
      roots.add(root);
      const seen=new Set();
      for(const e of root.querySelectorAll('*')){
        if(e.shadowRoot)scan(e.shadowRoot);
        if(e.matches('iframe')&&visible(e)){
          try{if(e.contentDocument)scan(e.contentDocument);else blocked++}catch{blocked++}
        }
        if(seen.has(e)||!e.matches(marker)||e.closest('[role=listbox],[role=option]'))continue;
        if(e.matches('input')&&lookup(e)&&/^搜索|^查找/.test(e.placeholder)&&!e.hasAttribute('aria-controls')&&!e.hasAttribute('aria-expanded'))continue;
        const widget=e.matches(combo)&&!e.matches('select')&&!e.closest('[role=listbox]')?'choice':
          e.matches(radioBox)&&e.querySelector('[role=radio]')&&!e.querySelector('input[type=radio]')?'buttons':'';
        if(widget){
          for(const child of e.querySelectorAll(many+','+combo+','+radioBox))seen.add(child);
          if(!visible(e)||!selectable(e)||!selectable(control(e))||e.matches('[aria-multiselectable=true]')||control(e).matches('input[type=password],input[type=file],input[type=hidden]'))continue;
          const desc=widgetDesc(e,widget);
          if(!desc){if(!label(e)&&!context(e).title)untitled++;continue}
          const row={e,widget,desc};row.before=read(row);desc.filled=!empty(row);desc.id=box.rows.length;
          box.rows.push(row);continue;
        }
        if(!e.matches(many))continue;
        if(!usable(e)){
          if(e.matches('[readonly],[aria-readonly=true],:disabled')&&visible(e))readonly++;
          continue;
        }
        let radios;
        if(e.type==='radio'){
          const parent=e.closest(radioBox+',fieldset');
          if(!e.name&&!parent)continue;
          radios=[...(parent||root).querySelectorAll('input[type="radio"]')].filter(x=>x.name===e.name&&x.form===e.form);
          radios.forEach(x=>seen.add(x));
          if(radios.length<2||radios.length>30)continue;
        }
        const desc=describe(e,radios);
        if(!desc){if(!label(e)&&!context(e).title&&!e.placeholder)untitled++;continue}
        const row={e,radios,desc};
        row.before=read(row);
        row.desc.filled=!empty(row);
        row.desc.id=box.rows.length;
        box.rows.push(row);
      }
    }
    scan(payload.practice ? document.getElementById('demo') : document);
    const retry=payload.retry||0;
    if(!box.rows.length&&!payload.practice&&retry<2){
      await wait(retry?700:300);
      if(box.ref!==ref)return {stale:true};
      return pageAction('scan',{...payload,retry:retry+1});
    }
    return {ref,fields:box.rows.map(r=>r.desc),blocked,readonly,untitled,job:jobMeta()};
  }
  function set(e,prop,val){
    const win=e.ownerDocument.defaultView;
    const proto=win[e.tagName==='SELECT'?'HTMLSelectElement':e.tagName==='TEXTAREA'?'HTMLTextAreaElement':'HTMLInputElement'].prototype;
    Object.getOwnPropertyDescriptor(proto,prop).set.call(e,val);
  }
  function assign(r,v){
    let target=r.e;
    if(r.radios){
      target=r.radios[v]||r.radios[read(r)]||r.e;
      if(v>=0&&target.name&&!target.checked){target.click();return}
      if(!target.name)for(const radio of r.radios)if(radio!==target)set(radio,'checked',false);
      set(target,'checked',v>=0);
    }else if(target.matches(editable))target.textContent=v;
    else set(target,'value',v);
    const w=target.ownerDocument.defaultView;
    for(const name of ['input','change'])target.dispatchEvent(new w.Event(name,{bubbles:true,composed:true}));
  }
  function parse(r,value){
    const e=r.e;
    if(e.matches(editable))return value;
    if(r.radios||e.type==='select-one'){
      const list=r.radios||[...e.options];
      const items=list.map((o,i)=>({i,o,text:trim(r.radios?radioLabel(o):o.text)}))
        .filter(({o})=>selectable(o)&&(!r.radios||radioVisible(o)));
      let match=unique(items,value,r.desc.title+' '+(r.field||''));
      if(!match){
        const exact=items.filter(x=>x.o.value===value&&x.o.value!=='on'&&!/^\d+$/.test(value));
        if(exact.length===1)match=exact[0];
      }
      if(!match)return null;
      return r.radios?match.i:match.o.value;
    }
    const date=value.match(/^(\d{4})[-./年](\d{1,2})(?:[-./月](\d{1,2})日?)?月?$/);
    if(date){
      const ym=date[1]+'-'+date[2].padStart(2,'0');
      if(e.type==='month')value=ym;
      else if(e.type==='date')value=date[3]?ym+'-'+date[3].padStart(2,'0'):'';
      else if(/年[月度]$/.test(r.desc.title)&&!date[3])value=ym;
      else if(/yyyy\/mm/i.test(e.placeholder))value=value.replace(/-/g,'/');
      else if(/yyyy-mm(?!-dd)/i.test(e.placeholder))value=ym;
    }
    if(!value||e.maxLength>=0&&value.length>e.maxLength)return null;
    const test=e.cloneNode(false);
    test.value=value;
    if(test.value!==value||!test.validity.valid)return null;
    return value;
  }
  function stable(r){
    if(r?.widget){
      const next=widgetDesc(r.e,r.widget);
      return visible(r.e)&&selectable(r.e)&&next?.title===r.desc.title&&next.group===r.desc.group;
    }
    if(!r||!usable(r.e,r.manual))return false;
    const next=describe(r.e,r.radios,r.manual);
    return next&&['title','group','hint','kind'].every(k=>next[k]===r.desc[k]);
  }
  if(action==='target'||action==='pick'){
    const e=payload.element;
    const widget=e?.closest?.(selectWrap)||e?.closest?.(combo);
    const searchOnly=e?.matches?.('input')&&/^搜索|^查找/.test(e.placeholder)&&!e.hasAttribute('aria-controls')&&!e.hasAttribute('aria-expanded');
    if(widget&&!widget.matches('select')&&!searchOnly){
      if(!visible(widget)||!selectable(widget)||!selectable(control(widget))||widget.closest('[role=listbox]'))return null;
      const desc=widgetDesc(widget,'choice');
      if(!desc)return null;
      const row={e:widget,widget:'choice',desc,manual:true,field:payload.field,before:widgetText(widget)};
      if(action==='target')return {...desc,filled:!!row.before};
      if(!payload.value||row.before||!['title','group','hint','kind'].every(k=>payload.desc?.[k]===desc[k]))return {done:0};
      if(!await setWidget(row,payload.value))return {done:0};
      box.history.push([{...row,after:read(row)}]);if(box.history.length>5)box.history.shift();
      return {done:1,confirmedOption:true};
    }
    if(!e?.matches(many)||!usable(e,true)||e.type==='radio')return null;
    const desc=describe(e,null,true);
    if(!desc)return null;
    if(action==='target')return {...desc,filled:!empty({e}),lookup:lookup(e)};
    if(!payload.value||!['title','group','hint','kind'].every(k=>payload.desc?.[k]===desc[k]))return null;
    const row={e,desc,manual:true,field:payload.field,before:read({e})};
    if(e.matches(editable)&&!empty(row))return {done:0};
    let value=payload.value, caret=null;
    if(!empty(row)&&['text','textarea','tel','url'].includes(e.type)&&e.selectionStart!=null){
      caret=e.selectionStart+value.length;
      value=e.value.slice(0,e.selectionStart)+value+e.value.slice(e.selectionEnd);
    }
    const v=parse(row,value);
    if(v===null||v===row.before)return {done:0};
    if(maySuggest(row)&&v.length<=80&&!lookup(e)){
      const selected=await setWidget(row,v,true);
      if(!selected)return {done:0};
      if(selected===true)row.widget='choice';
    }else assign(row,v);
    if(caret!==null&&e.isConnected)e.setSelectionRange(caret,caret);
    await new Promise(resolve=>setTimeout(resolve,100));
    if(!e.isConnected||!row.widget&&read(row)!==v)return {done:0};
    box.history.push([{...row,after:read(row)}]);
    if(box.history.length>5)box.history.shift();
    try{e.animate([{outline:'3px solid #1bbe9b'},{outline:'3px solid transparent'}],1400)}catch{}
    return {done:1,confirmedOption:!!row.widget};
  }
  if(action==='undo'){
    let done=0;
    const last=box.history.pop()||[];
    for(const r of last.reverse()){
      try{
        if(!stable(r)||read(r)!==r.after)continue;
        if(r.widget){
          const clear=r.e.querySelector('.ant-select-clear,.el-select__clear,.el-icon-circle-close,[aria-label="清空"],[aria-label="清除"]');
          if(!clear||!safeOption(clear)||r.before)continue;
          clear.click();await wait(80);
        }else assign(r,r.before);
        if(read(r)===r.before)done++;
      }catch{}
    }
    return {done,skipped:last.length-done};
  }
  if(action!=='apply'||!box.rows||box.ref!==payload.ref)return {stale:true};
  const changed=[], failed=[],reasons={};
  function skip(id,why){failed.push(id);reasons[id]=why}
  for(const {id,value,field} of payload.items){
    const r=box.rows[id];
    try{
      if(!stable(r)||!empty(r)||read(r)!==r.before){skip(id,'网页已变化或已有内容');continue}
      r.field=field;
      if(r.widget){
        if(await setWidget(r,value))changed.push({...r,after:read(r)});
        else skip(id,'选项不唯一或未确认，请手选');
        continue;
      }
      let v=parse(r,value);
      if(v===null&&r.e.type==='select-one'&&[...r.e.options].every(o=>!o.value||o.disabled||placeholder(o.text))){
        for(let i=0;i<20&&v===null;i++){
          await wait(60);
          if(!empty(r)||!r.e.isConnected)break;
          v=parse(r,value);
        }
        if(!stable(r)||!empty(r)||read(r)!==r.before){skip(id,'网页已变化或已有内容');continue}
      }
      if(v===null){skip(id,r.radios||r.e.type==='select-one'?'没有唯一匹配的选项':'格式或长度不符');continue}
      if(maySuggest(r)&&v.length<=80){
        const selected=await setWidget(r,v,true);
        if(!selected){skip(id,'候选项未确认，请手动选择');continue}
        if(selected===true)r.widget='choice';
      }else assign(r,v);
      changed.push({...r,after:r.widget?read(r):v});
    }catch{skip(id,'控件不支持，请手动核对')}
  }
  await new Promise(resolve=>setTimeout(resolve,180));
  const success=[];
  for(const r of changed){
    if(!r.e.isConnected||read(r)!==r.after){skip(r.desc.id,'页面未保留填写结果');continue}
    success.push(r);
    const el=r.radios?.[r.after]||r.e;
    try{el.animate([{outline:'3px solid #21b894',outlineOffset:'2px'},{outline:'2px solid transparent',outlineOffset:'5px'}],2800)}catch{}
  }
  if(success.length){box.history.push(success);if(box.history.length>5)box.history.shift()}
  box.rows=null;
  return {done:success.length,failed,reasons,widgets:success.filter(r=>r.widget).length};
};
