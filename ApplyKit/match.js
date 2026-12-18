import {groups,catalog} from './schema.js';
import {ask} from './ai.js';
import {pairedStudy} from './options.js';
export function normalize(s){
  return String(s||'').normalize('NFKC').replace(/[(（](?:必填|选填|非必填|可选|必选|请填写|可不填|单选|多选|单位.{0,5}|[yYmMdD年月日./-]+)[)）]/g,'')
    .replace(/[\s*＊:：·_()（）【】\-[\]。?？]/g,'').replace(/^(?:请)?(?:输入|填写|选择|填入|补充)(?:您|你)?的?/,'').replace(/^(?:您的|你的)/,'').replace(/(?:必填|选填|单选)$/,'').replace(/^是否(?:为|是)/,'是否');
}
function section(s){
  const n=normalize(s);
  return groups.find(g=>[g.name,...g.aliases].some(a=>n.includes(a)))?.id;
}
const third=/紧急|亲属|家属|家庭|父亲|母亲|配偶|证明人|上级|同事|联系人|推荐人|推荐者|内推人|监护人|导师|朋友|亲友|父母|兄弟|姐妹/;
const protect=/身份证|证件号|护照号|学号|证书编号|证书号码|毕业证号|学位证号|银行卡|社保号|紧急联系|证明人/;
function ordinal(group){
  const clean=String(group||'').normalize('NFKC').replace(/\s/g,'');
  const m=clean.match(/第([一二三四五六七八九十]|[1-9]\d?)(?:段|条|次|个|份|项|所|学历|教育|工作|项目|实习)/)||
    clean.match(/(?:^|[^\d])([1-9]\d?|[一二三四五六七八九十])(?:[)】\]]|$)/);
  return m?Number(m[1])||'零一二三四五六七八九十'.indexOf(m[1]):0;
}
const groupById=new Map(groups.map(g=>[g.id,g]));
function equivalentFields(profile){
  const all=catalog(profile);
  for(const f of all){
    if(f.group!=='edu'||f.value||!['edu8','edu9'].includes(f.id))continue;
    const alt=f.id==='edu8'?'edu9':'edu8';
    f.value=pairedStudy(alt,profile.rows.edu[f.index][alt])?.[1]||'';
  }
  return all;
}
// 模型只提名候选项。再次检查网页问题和本地字段是否具有可验证的共同含义。
function direct(row,f){
  if(!f?.value||f.manual||row.locked||!row.canAsk)return false;
  const compact=s=>normalize(s).replace(/电子信箱|邮件地址|电子邮件/g,'邮箱')
    .replace(/联络电话|手机号码|移动号码/g,'手机号').replace(/院校|大学/g,'学校')
    .replace(/希望|想要|期望|心仪|意愿|目标/g,'意向').replace(/办公|任职/g,'工作')
    .replace(/目前居住|现在居住|目前|常住|居住/g,'现居').replace(/称呼|全名/g,'姓名')
    .replace(/就读方向|主修学科/g,'专业').replace(/何时|什么时候/g,'时间')
    .replace(/何地|哪里|哪座城市|哪个城市/g,'城市').replace(/到岗/g,'入职');
  const t=compact(row.title),labels=[f.label,...f.aka].map(compact);
  // 复合条件和额外限定不能仅凭部分相同的关键词作答。
  const requirements=t.match(/在校|应届|统招|在读|国内|海外|双学位|辅修|第一专业|第二专业|非全日制|能否|是否|英文|拼音|排名|编号|证号|分数|总分|满分|专业方向|专业类别|邮编|街道|区县|省份|校区|详细|省市|学制|国籍|政治面貌/g)||[];
  if(requirements.length&&!labels.some(s=>requirements.every(k=>s.includes(k))))return false;
  if(/城市|地点|所在地/.test(t)&&!labels.some(s=>/城市|地点|所在地|现居地/.test(s)))return false;
  if(/(?:家庭|学校|公司|单位|收件|寄送)地址/.test(t)&&!labels.some(s=>s.includes('地址')))return false;
  if(/(?:入学|入职|毕业|出生|离职)(?:时间|日期|年月)/.test(t)&&!['month','date'].includes(f.type))return false;
  if(/是否|能否/.test(f.label)&&!/是否|能否|可否|吗|与否/.test(t))return false;
  const degree=t.match(/学历|学位|学习形式|全日制/);
  if(degree&&!labels.some(s=>s.includes(degree[0])))return false;
  if(row.kind==='email'&&!f.value.includes('@')||row.kind==='tel'&&!/电话|手机/.test(f.label))return false;
  if(/意向|求职|应聘/.test(t)&&!['intent','other'].includes(f.group))return false;
  if(/现居|户籍|籍贯|出生|毕业|入学|入职|离职|备用|最高|第一学历|第二意向/.test(t)){
    const topic=t.match(/现居|户籍|籍贯|出生|毕业|入学|入职|离职|备用|最高|第一学历|第二意向/)[0];
    if(!labels.some(s=>s.includes(topic)))return false;
  }
  if(/为什么|理由|原因|请描述|请介绍|谈谈|如何|举例|阐述|详细说明/.test(t)&&f.type!=='area')return false;
  const meaningful=s=>s.replace(/时间|日期|名称|本人|个人|应聘|意向|当前|您的|是否|填写|号码|信息|地址|情况|其他|开始|结束|经历|工作|说明|描述|内容|主要|所属|相关|具体|所在|补充|联系|单位|类别|种类|方式/g,'');
  const text=meaningful(t);
  return labels.some(s=>{
    if(s.length>=2&&t.includes(s)&&meaningful(s).length>=2)return true;
    const token=meaningful(s);
    for(let i=0;i+1<token.length;i++)if(text.includes(token.slice(i,i+2)))return true;
    return false;
  });
}
export async function plan(scan,profile,cfg,scope=''){
  const db=equivalentFields(profile);
  const all=db.filter(f=>f.value&&(!scope||f.group===scope));
  const pool=all.filter(f=>!f.manual&&!protect.test(f.label)&&!['family','emergency'].includes(f.group));
  const counter=new Map(),rows=[];
  const byName=new Map();
  for(const f of db)for(const a of new Set([f.label,...f.aka].map(normalize))){
    if(!byName.has(a))byName.set(a,[]);
    byName.get(a).push(f);
  }
  let existing=0,notice='',aiCount=0,analyzed=0;
  const degreeGroups=new Set(scan.fields.filter(t=>/^(?:学历|学历层次|教育程度)$/.test(normalize(t.title))).map(t=>t.group));
  for(const t of scan.fields){
    let g=section(t.group);
    let title=normalize(t.title);
    // 同一栏已单独询问学历时，第二个下拉常用于询问学习形式。仅按网页实际选项精确选取。
    if(title==='学历类型'&&degreeGroups.has(t.group)&&['choice','select-one','radio','buttons'].includes(t.kind))title='学习形式';
    if(!g)g=section(title);
    if(g){
      const info=groupById.get(g);
      for(const name of [info.name,...info.aliases]){
        if(title.startsWith(name)&&byName.has(title.slice(name.length))&&!byName.has(title)){
          title=title.slice(name.length);break;
        }
      }
    }
    const words=[title];
    if(t.hint&&/^(?:请输入|请选择|填写|请填写)$/.test(t.title))words.push(normalize(t.hint));
    if(!g&&scope)g=scope;
    const thirdParty=third.test(t.group+' '+title)||['family','emergency'].includes(g);
    let hits=words.flatMap(a=>byName.get(a)||[]);
    const known=hits.length>0;
    if(!g&&new Set(hits.map(f=>f.group)).size>1){
      const primary=hits.filter(f=>normalize(f.label)===title);
      if(primary.length&&new Set(primary.map(f=>f.group)).size===1&&!thirdParty)hits=primary;
    }
    if(g&&hits.some(f=>f.group===g))hits=hits.filter(f=>f.group===g);
    else if(g==='edu'&&/^最高(学历|学位|文化程度)/.test(title))hits=hits.filter(f=>f.group==='base');
    else if(g&&g!=='base'&&g!=='other'&&groupById.get(g)?.multi)hits=[];
    if(thirdParty)hits=hits.filter(f=>['family','emergency'].includes(f.group)||third.test(f.label));
    else hits=hits.filter(f=>!['family','emergency'].includes(f.group));
    const keys=new Set(hits.map(f=>f.id));
    let f;
    if(keys.size===1){
      const id=hits[0].id;
      const n=ordinal(t.group);
      const i=!groupById.get(hits[0].group).multi?0:n?n-1:counter.get(id)||0;
      f=hits.find(h=>h.index===i);
      counter.set(id,i+1);
    }
    if(t.filled){existing++;continue}
    if(scope&&g&&g!==scope&&g!=='base')continue;
    const locked=thirdParty||protect.test(title)||!!f?.manual;
    const match=f?.value&&(!scope||scope===f.group)?f:null;
    const row={...t,groupId:g,match,locked,auto:!!match&&!locked,method:match?'本地':'',canAsk:(!known||!!match)&&!locked&&!thirdParty&&/[\u3400-\u9fff]/.test(title),
      reason:locked?'仅手动填写':f&&!f.value?'简历中此项为空':!match&&known?'栏目或经历未对应':!match?'未找到对应资料':''};
    rows.push(row);
  }
  const pending=rows.filter(t=>t.canAsk);
  if(cfg&&pending.length&&pool.length){
    for(let start=0;start<pending.length;start+=60){
      const targets=pending.slice(start,start+60);
      const sources=pool;
      try{
        const maps=await ask(cfg,targets,sources);
        analyzed+=targets.length;
        for(const [i,f] of maps){
          const row=targets[i];
          // 已知字段只能被确认，不能由模型改成另一段经历或另一种资料。
          if(row.match){
            if(f===row.match){row.method='AI 核对';aiCount++}
            continue;
          }
          if(!f||row.groupId&&row.groupId!==f.group&&!['base','other'].includes(row.groupId)&&f.group!=='other')continue;
          const ord=ordinal(row.group);
          if(groupById.get(f.group).multi){
            if(ord?f.index!==ord-1:f.index!==0||rows.some(x=>x.match?.key===f.key))continue;
          }
          if(!direct(row,f))continue;
          row.match=f;row.auto=true;row.method='AI';row.reason='';aiCount++;
        }
        notice='AI 已分析 '+analyzed+' 项，确认匹配 '+aiCount+' 项。';
      }catch(e){notice+=' AI 请求失败，保留已匹配项。'+e.message;break}
    }
  }else if(cfg&&rows.length)notice=pool.length?'剩余项缺少对应资料或需手动确认，未调用 AI。':'此范围内没有可自动填写的资料。';
  const skipped=[
    scan.untitled?'未识别标题 '+scan.untitled+' 项':'',
    scan.readonly?'只读或禁用 '+scan.readonly+' 项':'',
    scan.blocked?'跨域区域 '+scan.blocked+' 个':''
  ].filter(Boolean).join('，');
  if(skipped)notice+=' '+skipped+'，请手动核对。';
  if(!scan.fields.length)notice='未识别到可操作的字段。'+notice+' 请展开表单或刷新网页后重试。';
  return {rows,existing,notice:notice.trim(),all,blocked:scan.blocked,ref:scan.ref,total:scan.fields.length};
}
