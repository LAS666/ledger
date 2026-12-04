(() => {
  'use strict';
  const KEY = 'local-ledger-v1';
  const $ = id => document.getElementById(id);
  const THEME_KEY = 'local-ledger-theme-v1';
  const THEMES = {
    fortune: {name:'招财进宝', color:'#ed6245', art:'招财福袋和小狗'},
    snow: {name:'雪中品茶', color:'#668ab9', art:'雪夜里窗边喝茶的小狗'},
    christmas: {name:'圣诞快乐', color:'#294f55', art:'圣诞树和庆祝圣诞节的小狗'},
    home: {name:'居家日常', color:'#78966e', art:'坐在绿色摇椅上的小狗'},
    lucky: {name:'幸运满满', color:'#80ad31', art:'四叶草上的两只小狗'},
    autumn: {name:'秋意浓浓', color:'#b96e49', art:'秋日长椅上的两只小狗'},
    hardwork: {name:'辛勤劳作', color:'#d4a331', art:'花丛里的蜜蜂装扮小狗'}
  };
  function applyTheme(key, save=false){
    if(!Object.prototype.hasOwnProperty.call(THEMES,key))key='fortune';
    const theme=THEMES[key];
    document.documentElement.dataset.theme=key;
    $('theme-name').textContent=theme.name;
    document.querySelector('meta[name="theme-color"]').content=theme.color;
    document.querySelector('.hero-art').setAttribute('aria-label',theme.art);
    document.querySelectorAll('[data-theme-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeChoice===key)));
    if(save){try{localStorage.setItem(THEME_KEY,key);}catch(_){showToast('主题已切换，本次选择未能保存');}}
  }

  const expenseCategories = ['餐饮','交通','日用品','购物','住房','医疗','娱乐','学习','通讯','人情','旅行','其他'];
  const incomeCategories = ['工资','奖金','兼职','理财','退款','红包','其他'];
  const catIcons = {'餐饮':'cat-food','交通':'cat-transit','日用品':'cat-daily','购物':'cat-shopping','住房':'cat-housing','医疗':'cat-medical','娱乐':'cat-entertainment','学习':'cat-learning','通讯':'cat-communication','人情':'cat-social','旅行':'cat-travel','其他':'cat-other','工资':'cat-salary','奖金':'cat-bonus','兼职':'cat-parttime','理财':'cat-investment','退款':'cat-refund','红包':'cat-redpacket'};
  const catStyles = {
    'cat-food':'food','cat-transit':'transit','cat-daily':'daily','cat-shopping':'shopping','cat-housing':'housing','cat-medical':'medical',
    'cat-entertainment':'entertainment','cat-learning':'learning','cat-communication':'communication','cat-social':'social','cat-travel':'travel','cat-other':'other',
    'cat-salary':'salary','cat-bonus':'bonus','cat-parttime':'parttime','cat-investment':'investment','cat-refund':'refund','cat-redpacket':'redpacket',
    bag:'bag',tag:'tag',grid:'tag'
  };
  const pad = n => String(n).padStart(2,'0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
  const nowMonth = () => today().slice(0,7);
  const id = () => (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  const asCents = n => Math.round(Number(n)*100);
  const money = cents => (cents < 0 ? '−' : '')+'¥'+(Math.abs(cents)/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const MAX_CENTS = 99999999999;
  let entries = [], readError = false, selectedMonth = nowMonth(), filter = 'all', editingId = null, formType = 'expense', opened = null, toastTimer;
  let chartWindowMonth = '', chartWindowStart = 1, chartPointerStart = null, chartTouchStart = null, lastChartPointerEnd = 0, suppressChartClickUntil = 0;
  const modalStack = [];
  let categoryTarget = null, calendarYear = 2026, calendarMonth = 1, calendarMode = 'days', yearPage = 2020;
  const validDate = s => { if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false; const [y,m,d]=s.split('-').map(Number); if(y<1900||m<1||m>12||d<1)return false; return d<=new Date(y,m,0).getDate(); };
  function normalize(list){
    if(!Array.isArray(list))throw Error('账目格式不正确');
    const used = new Set();
    return list.map(e=>{
      if(!e||typeof e!=='object'||!['expense','income'].includes(e.type)||!validDate(e.date)||typeof e.category!=='string'||!e.category.trim()||e.category.length>100||!Number.isFinite(Number(e.amount))||asCents(e.amount)<=0||asCents(e.amount)>MAX_CENTS||Math.abs(Number(e.amount)*100-asCents(e.amount))>0.001)throw Error('存在无效金额、日期或分类');
      let entryId = typeof e.id==='string'&&e.id?e.id:id(); if(used.has(entryId))entryId=id(); used.add(entryId);
      return {id:entryId,type:e.type,amount:asCents(e.amount)/100,category:e.category.trim(),date:e.date,note:typeof e.note==='string'?e.note.slice(0,100):'',createdAt:typeof e.createdAt==='string'?e.createdAt:''};
    });
  }
  function showStorageError(message){$('storage-error').textContent=message;$('storage-error').hidden=false;}
  function load(){
    try { const raw=localStorage.getItem(KEY); entries=raw?normalize(JSON.parse(raw)):[]; readError=false; $('storage-error').hidden=true; }
    catch(e){readError=true;showStorageError('无法读取本地账目。请保留原有网站数据，并尝试导入之前的备份。');}
  }
  function persist(next, allowReplace=false){
    if(readError&&!allowReplace){showToast('请先恢复本地账目');return false;}
    try{localStorage.setItem(KEY,JSON.stringify(next));entries=next;readError=false;$('storage-error').hidden=true;return true;}
    catch(e){showStorageError('本地存储写入失败，请检查浏览器权限或剩余空间。');showToast('保存失败，原记录未更改');return false;}
  }
  function showToast(message){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,2200);}
  function makeIcon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','icon');svg.setAttribute('aria-hidden','true');const use=document.createElementNS('http://www.w3.org/2000/svg','use');use.setAttribute('href','#i-'+name);svg.append(use);return svg;}
  function options(select, values, selected){select.replaceChildren(...values.map(v=>{const o=document.createElement('option');o.value=Array.isArray(v)?v[0]:v;o.textContent=Array.isArray(v)?v[1]:v;return o;}));if([...select.options].some(o=>o.value===selected))select.value=selected;}
  function refreshCategories(){const categories=[...new Set([...expenseCategories,...incomeCategories,...entries.map(e=>e.category)])];options($('category-filter'),[['all','分类'],...categories],$('category-filter').value||'all');}
  function render(){
    syncFilterCategory();
    const [y,m]=selectedMonth.split('-');$('month-label').textContent=`${y}年${Number(m)}月`;
    const thisMonth=selectedMonth===nowMonth();const prefix=thisMonth?'本月':`${Number(m)}月`;
    $('expense-label').textContent=prefix+'支出';$('income-label').textContent=prefix+'收入';$('balance-label').textContent=prefix+'结余';
    const monthly=entries.filter(e=>e.date.startsWith(selectedMonth));
    const exp=monthly.reduce((s,e)=>s+(e.type==='expense'?asCents(e.amount):0),0),inc=monthly.reduce((s,e)=>s+(e.type==='income'?asCents(e.amount):0),0);
    $('month-expense').textContent=money(exp);$('month-income').textContent=money(inc);$('month-balance').textContent=money(inc-exp);$('month-balance').classList.toggle('expense',inc<exp);
    const query=$('search').value.trim().toLowerCase(),cat=$('category-filter').value;
    const shown=monthly.filter(e=>(filter==='all'||filter===e.type)&&(cat==='all'||cat===e.category)&&(!query||(e.category+' '+e.note).toLowerCase().includes(query))).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));
    const recent=shown.slice(0,20);
    const list=$('entry-list');list.replaceChildren();
    if(!recent.length){const empty=document.createElement('div');empty.className='empty';empty.append(makeIcon('list'));const label=document.createElement('span');label.textContent=monthly.length?'没有符合条件的记录':'本月还没有记账记录';empty.append(label);list.append(empty);renderStats();return;}
    const frag=document.createDocumentFragment();
    for(const e of recent){
      const row=document.createElement('button');row.type='button';row.className='entry';row.setAttribute('aria-label',`编辑${e.category}，${e.type==='income'?'收入':'支出'}${money(asCents(e.amount))}`);row.addEventListener('click',()=>openEntry(e));
      const icon=document.createElement('span'),name=catIcons[e.category]||(e.type==='income'?'bag':'tag');icon.className='entry-icon cat-'+(catStyles[name]||'tag');icon.append(makeIcon(name));
      const main=document.createElement('span');main.className='entry-main';const title=document.createElement('span');title.className='entry-title';title.textContent=e.category;const meta=document.createElement('span');meta.className='entry-meta';const [yy,mm,dd]=e.date.split('-');meta.textContent=`${Number(mm)}月${Number(dd)}日`+(e.note?' · '+e.note:'');main.append(title,meta);
      const amt=document.createElement('span');amt.className='entry-amount '+e.type;amt.textContent=(e.type==='income'?'+ ':'− ')+money(asCents(e.amount));row.append(icon,main,amt);frag.append(row);
    }
    list.append(frag);
    renderStats();
  }
  function dateObject(value){const [y,m,d]=value.split('-').map(Number);return new Date(y,m-1,d);}
  function isoDate(date){return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;}
  function shortDate(value){const [y,m,d]=value.split('-').map(Number);return `${m}月${d}日`;}
  function periodTotals(start,end){
    return entries.reduce((tot,e)=>{if(e.date>=start&&e.date<=end){const cents=asCents(e.amount);if(e.type==='income')tot.income+=cents;else tot.expense+=cents;}return tot;},{income:0,expense:0});
  }
  function appendSvg(parent,tag,attrs={},textContent=''){
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,value] of Object.entries(attrs))el.setAttribute(key,String(value));
    if(textContent!==undefined&&textContent!==null)el.textContent=textContent;
    parent.append(el);return el;
  }
  function niceChartMax(maxCents){
    if(maxCents<=0)return 10000;
    const raw=maxCents/100,base=Math.pow(10,Math.floor(Math.log10(raw))),ratio=raw/base;
    const step=ratio<=1?1:ratio<=2?2:ratio<=5?5:10;
    return step*base*100;
  }
  function compactAxisMoney(cents){const yuan=cents/100;if(yuan===0)return '0';if(yuan>=10000)return (yuan/10000).toFixed(yuan>=100000?0:1)+'万';return yuan>=1000?(yuan/1000).toFixed(yuan>=10000?0:1)+'千':String(Math.round(yuan));}
  function latestAvailableDay(year,month,daysInMonth){
    const monthKey=`${String(year).padStart(4,'0')}-${pad(month)}`;
    const currentMonth=nowMonth();
    if(monthKey===currentMonth)return Math.min(daysInMonth,Number(today().slice(8,10)));
    return monthKey<currentMonth?daysInMonth:0;
  }
  function ensureChartWindow(year,month,daysInMonth){
    const latestDay=latestAvailableDay(year,month,daysInMonth);
    if(chartWindowMonth!==selectedMonth){
      chartWindowMonth=selectedMonth;
      chartWindowStart=Math.max(1,latestDay-6);
    }
    const maxStart=Math.max(1,latestDay-6);
    chartWindowStart=Math.max(1,Math.min(chartWindowStart,maxStart));
    // Always reserve a seven-day window. Days after the latest available date
    // remain visible on the x-axis but are rendered as empty slots, not zeroes.
    const startDay=chartWindowStart,endDay=Math.min(daysInMonth,startDay+6);
    return {startDay,endDay,count:endDay-startDay+1,maxStart,latestDay};
  }
  function shiftChartWindow(direction){
    const [year,month]=selectedMonth.split('-').map(Number),daysInMonth=new Date(year,month,0).getDate();
    const range=ensureChartWindow(year,month,daysInMonth);
    const next=Math.max(1,Math.min(range.maxStart,chartWindowStart+direction));
    if(next===chartWindowStart)return;
    chartWindowStart=next;
    $('chart-point-detail').dataset.selectedDate='';
    $('chart-point-detail').textContent='';
    renderExpenseChart();
  }
  function chartPointLabel(cents){
    const yuan=cents/100;
    if(yuan>=100000)return `${Math.round(yuan/10000)}万`;
    if(yuan>=10000)return `${(yuan/10000).toFixed(1).replace(/\.0$/,'')}万`;
    if(yuan>=1000)return `${(yuan/1000).toFixed(1).replace(/\.0$/,'')}千`;
    return yuan.toFixed(2).replace(/\.00$/,'').replace(/(\.\d)0$/,'$1');
  }
  // Shape-preserving cubic Bezier curve (PCHIP). Two-point segments use a
  // gentle cubic ease instead of a straight line. Three or more points use
  // monotone tangents, so sharp spending changes stay smooth without overshoot.
  function smoothChartPath(points){
    if(!points || !points.length)return '';
    if(points.length===1)return `M ${points[0][0]} ${points[0][1]}`;
    if(points.length===2){
      const a=points[0],b=points[1],dx=b[0]-a[0];
      if(dx<=0)return `M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`;
      const reach=dx*0.38;
      return `M ${a[0]} ${a[1]} C ${(a[0]+reach).toFixed(2)} ${a[1].toFixed(2)} ${(b[0]-reach).toFixed(2)} ${b[1].toFixed(2)} ${b[0].toFixed(2)} ${b[1].toFixed(2)}`;
    }

    const n=points.length;
    const h=[],delta=[],tangent=new Array(n).fill(0);
    for(let i=0;i<n-1;i++){
      h[i]=points[i+1][0]-points[i][0];
      if(h[i] <= 0) return points.reduce((path,p,i)=>path+(i?` L ${p[0]} ${p[1]}`:`M ${p[0]} ${p[1]}`),'');
      delta[i]=(points[i+1][1]-points[i][1])/h[i];
    }

    const endpoint=(h0,h1,d0,d1)=>{
      let m=((2*h0+h1)*d0-h0*d1)/(h0+h1);
      if(Math.sign(m)!==Math.sign(d0))m=0;
      else if(Math.sign(d0)!==Math.sign(d1)&&Math.abs(m)>Math.abs(3*d0))m=3*d0;
      return m;
    };
    tangent[0]=endpoint(h[0],h[1],delta[0],delta[1]);
    tangent[n-1]=endpoint(h[n-2],h[n-3],delta[n-2],delta[n-3]);

    for(let i=1;i<n-1;i++){
      const before=delta[i-1],after=delta[i];
      if(before===0||after===0||Math.sign(before)!==Math.sign(after)){
        tangent[i]=0;
      }else{
        const w1=2*h[i]+h[i-1],w2=h[i]+2*h[i-1];
        tangent[i]=(w1+w2)/(w1/before+w2/after);
      }
    }

    // Fritsch-Carlson limiter keeps each segment between its two data values.
    for(let i=0;i<n-1;i++){
      if(delta[i]===0){tangent[i]=0;tangent[i+1]=0;continue;}
      const alpha=tangent[i]/delta[i],beta=tangent[i+1]/delta[i];
      const magnitude=alpha*alpha+beta*beta;
      if(magnitude>9){
        const scale=3/Math.sqrt(magnitude);
        tangent[i]=scale*alpha*delta[i];
        tangent[i+1]=scale*beta*delta[i];
      }
    }

    let d=`M ${points[0][0]} ${points[0][1]}`;
    for(let i=0;i<n-1;i++){
      const a=points[i],b=points[i+1],step=h[i]/3;
      const c1x=a[0]+step,c1y=a[1]+tangent[i]*step;
      const c2x=b[0]-step,c2y=b[1]-tangent[i+1]*step;
      d+=` C ${c1x.toFixed(2)} ${c1y.toFixed(2)} ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${b[0].toFixed(2)} ${b[1].toFixed(2)}`;
    }
    return d;
  }

  // When one day's spend is far larger than the others, a linear Y axis
  // compresses small days against the baseline. Switch to log1p only for
  // wide ranges; labels and tooltips continue to show the exact yuan values.
  function chartUsesCompressedScale(values){
    const positive=values.filter(v=>v>0).map(v=>v/100).sort((a,b)=>a-b);
    if(positive.length<2)return false;
    const min=positive[0],max=positive[positive.length-1];
    return max>=100 && max/min>=12;
  }
  function chartScaleValue(cents,compressed){
    const yuan=Math.max(0,cents)/100;
    return compressed?Math.log1p(yuan):yuan;
  }
  function chartAxisTicks(maxCents,compressed){
    if(!compressed)return Array.from({length:5},(_,i)=>maxCents*i/4);
    const maxYuan=maxCents/100,candidates=[0];
    for(let power=1;power<=maxYuan;power*=10){
      for(const factor of [1,2,5]){
        const value=factor*power;
        if(value<maxYuan)candidates.push(Math.round(value*100));
      }
    }
    candidates.push(maxCents);
    const unique=[...new Set(candidates)].sort((a,b)=>a-b);
    const top=chartScaleValue(maxCents,true),selected=[0];
    for(const fraction of [.25,.5,.75]){
      const target=top*fraction;
      let best=unique[0],distance=Infinity;
      for(const value of unique){
        const next=Math.abs(chartScaleValue(value,true)-target);
        if(next<distance){best=value;distance=next;}
      }
      if(!selected.includes(best))selected.push(best);
    }
    if(!selected.includes(maxCents))selected.push(maxCents);
    return selected.sort((a,b)=>a-b);
  }
  function renderExpenseChart(){
    const [year,month]=selectedMonth.split('-').map(Number),daysInMonth=new Date(year,month,0).getDate();
    const range=ensureChartWindow(year,month,daysInMonth);
    const todayKey=today(),daily=[];
    for(let day=range.startDay;day<=range.endDay;day++){
      const date=`${String(year).padStart(4,'0')}-${pad(month)}-${pad(day)}`;
      const hasEntry=entries.some(e=>e.date===date);
      const hasData=date<=todayKey||hasEntry;
      const cents=hasData?entries.reduce((sum,e)=>sum+(e.type==='expense'&&e.date===date?asCents(e.amount):0),0):null;
      daily.push({date,day,cents});
    }
    const monthTotal=entries.reduce((sum,e)=>sum+(e.type==='expense'&&e.date.startsWith(selectedMonth)?asCents(e.amount):0),0);
    $('chart-month-caption').textContent=`${year}年${month}月 · ${pad(month)}-${pad(range.startDay)} — ${pad(month)}-${pad(range.endDay)}`;
    $('chart-month-expense').textContent=money(monthTotal);
    const svg=$('expense-chart');svg.replaceChildren();svg.setAttribute('tabindex','0');svg.setAttribute('role','group');
    const W=360,H=230,L=48,R=352,T=42,B=182,plotW=R-L,plotH=B-T;
    const actualValues=daily.filter(d=>d.cents!==null).map(d=>d.cents);
    const max=niceChartMax(Math.max(0,...actualValues));
    const compressedScale=chartUsesCompressedScale(actualValues);
    const scaleTop=chartScaleValue(max,compressedScale)||1;
    svg.setAttribute('aria-label',`${year}年${month}月${range.startDay}日至${range.endDay}日每日支出平滑曲线图${compressedScale?'，金额跨度较大，纵轴使用自适应压缩刻度':''}，可左右滑动切换日期范围`);
    const line=getComputedStyle(document.documentElement).getPropertyValue('--chart-line').trim()||'#d95c43';
    const fill=getComputedStyle(document.documentElement).getPropertyValue('--chart-fill').trim()||'#f7b28c';
    const grid=getComputedStyle(document.documentElement).getPropertyValue('--chart-grid').trim()||'#ead8c7';
    const muted=getComputedStyle(document.documentElement).getPropertyValue('--muted').trim()||'#947462';
    const x=i=>L+(range.count<=1?plotW/2:(i/(range.count-1))*plotW);
    const y=v=>B-(chartScaleValue(v,compressedScale)/scaleTop)*plotH;
    const defs=appendSvg(svg,'defs');
    const gradient=appendSvg(defs,'linearGradient',{id:'expense-area-gradient',x1:'0',x2:'0',y1:'0',y2:'1'});
    appendSvg(gradient,'stop',{offset:'0%','stop-color':fill,'stop-opacity':'.52'});
    appendSvg(gradient,'stop',{offset:'100%','stop-color':fill,'stop-opacity':'.035'});
    const axisTicks=chartAxisTicks(max,compressedScale);
    axisTicks.forEach((val,index)=>{
      const yy=y(val);
      appendSvg(svg,'line',{x1:L,y1:yy,x2:R,y2:yy,stroke:grid,'stroke-width':1,'stroke-dasharray':index===0?'0':'3 5'});
      appendSvg(svg,'text',{x:L-9,y:yy+4,'text-anchor':'end',fill:muted,'font-size':10.5,'font-family':'inherit'},compactAxisMoney(val));
    });
    // Split at dates with no data, so future/empty slots stay blank instead of
    // being misrepresented as zero-spend points or connected by a false line.
    const segments=[];let segment=[];
    daily.forEach((d,i)=>{
      if(d.cents===null){if(segment.length)segments.push(segment);segment=[];return;}
      segment.push({d,i,point:[x(i),y(d.cents)]});
    });
    if(segment.length)segments.push(segment);
    segments.forEach(items=>{
      const points=items.map(item=>item.point),linePath=smoothChartPath(points);
      if(points.length>1){
        const areaPath=`${linePath} L ${points[points.length-1][0]} ${B} L ${points[0][0]} ${B} Z`;
        appendSvg(svg,'path',{d:areaPath,fill:'url(#expense-area-gradient)'});
        appendSvg(svg,'path',{d:linePath,fill:'none',stroke:line,'stroke-width':3.2,'stroke-linecap':'round','stroke-linejoin':'round'});
      }
    });
    const selectedDate=$('chart-point-detail').dataset.selectedDate||'';
    daily.forEach((d,i)=>{
      const px=x(i);
      if(d.cents!==null){
        const py=y(d.cents),active=d.date===selectedDate,label=chartPointLabel(d.cents);
        if(active)appendSvg(svg,'line',{x1:px,y1:T,x2:px,y2:B,stroke:line,'stroke-width':1.2,'stroke-dasharray':'3 4',opacity:'.48'});
        const labelWidth=Math.max(22,Math.min(48,label.length*5.8+12)),labelX=Math.max(L-2,Math.min(R-labelWidth+2,px-labelWidth/2)),labelY=Math.max(3,py-27);
        appendSvg(svg,'rect',{x:labelX,y:labelY,width:labelWidth,height:18,rx:9,fill:fill,opacity:'.62'});
        appendSvg(svg,'text',{x:labelX+labelWidth/2,y:labelY+12.3,'text-anchor':'middle',fill:line,'font-size':10.5,'font-weight':800,'font-family':'inherit'},label);
        appendSvg(svg,'circle',{cx:px,cy:py,r:active?6:4.2,fill:line,stroke:'#fffaf2','stroke-width':active?2.5:1.7,'data-point-index':i,'aria-label':`${d.date}支出${money(d.cents)}`});
      }
      // Keep all seven dates visible, including future days with no data yet.
      appendSvg(svg,'text',{x:px,y:B+23,'text-anchor':'middle',fill:muted,'font-size':10.5,'font-family':'inherit'},`${pad(month)}-${pad(d.day)}`);
    });
    if(!actualValues.length)appendSvg(svg,'text',{x:W/2,y:112,'text-anchor':'middle',fill:muted,'font-size':12,'font-family':'inherit'},'暂无数据');
    if(selectedDate&&!daily.some(d=>d.date===selectedDate&&d.cents!==null)){$('chart-point-detail').dataset.selectedDate='';$('chart-point-detail').textContent='';}
    svg.onclick=event=>{
      if(Date.now()<suppressChartClickUntil)return;
      const rect=svg.getBoundingClientRect();if(!rect.width||!rect.height)return;
      const px=(event.clientX-rect.left)/rect.width*W,py=(event.clientY-rect.top)/rect.height*H;
      if(px<L-3||px>R+3||py<T-5||py>B+8)return;
      const index=Math.max(0,Math.min(range.count-1,Math.round((px-L)/plotW*(range.count-1))));
      const item=daily[index];if(item.cents===null){$('chart-point-detail').dataset.selectedDate='';$('chart-point-detail').textContent=`${shortDate(item.date)} · 暂无数据`;return;}
      showChartPoint(item.date,item.cents);
    };
    // Swipe left to view the previous week; swipe right to return toward the latest week.
    svg.onpointerdown=event=>{
      if(event.pointerType==='mouse'&&event.button!==0)return;
      chartPointerStart={x:event.clientX,y:event.clientY};
      if(event.currentTarget.setPointerCapture){try{event.currentTarget.setPointerCapture(event.pointerId);}catch(_){}}
    };
    svg.onpointerup=event=>{
      if(!chartPointerStart)return;
      const dx=event.clientX-chartPointerStart.x,dy=event.clientY-chartPointerStart.y;chartPointerStart=null;lastChartPointerEnd=Date.now();
      if(Math.abs(dx)>36&&Math.abs(dx)>Math.abs(dy)*1.15){suppressChartClickUntil=Date.now()+500;shiftChartWindow(dx<0?-1:1);}
    };
    svg.onpointercancel=()=>{chartPointerStart=null;};
    // Touch fallback for older mobile browsers without Pointer Events.
    svg.ontouchstart=event=>{
      const touch=event.changedTouches&&event.changedTouches[0];
      if(touch)chartTouchStart={x:touch.clientX,y:touch.clientY};
    };
    svg.ontouchend=event=>{
      const touch=event.changedTouches&&event.changedTouches[0],start=chartTouchStart;chartTouchStart=null;
      if(!touch||!start||Date.now()-lastChartPointerEnd<500)return;
      const dx=touch.clientX-start.x,dy=touch.clientY-start.y;
      if(Math.abs(dx)>36&&Math.abs(dx)>Math.abs(dy)*1.15){suppressChartClickUntil=Date.now()+500;shiftChartWindow(dx<0?-1:1);}
    };
    svg.ontouchcancel=()=>{chartTouchStart=null;};
    svg.onkeydown=event=>{
      if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
      event.preventDefault();shiftChartWindow(event.key==='ArrowLeft'?-1:1);
    };
  }
  function rankingMoney(cents){
    return money(cents).replace(/\.00$/,'').replace(/(\.\d)0$/,'$1');
  }
  function renderExpenseRanking(){
    const [year,month]=selectedMonth.split('-').map(Number);
    const totals=new Map();
    for(const entry of entries){
      if(entry.type!=='expense'||!entry.date.startsWith(selectedMonth))continue;
      totals.set(entry.category,(totals.get(entry.category)||0)+asCents(entry.amount));
    }
    const totalExpense=[...totals.values()].reduce((sum,cents)=>sum+cents,0);
    const ranked=[...totals.entries()]
      .map(([category,cents])=>({category,cents}))
      .filter(item=>item.cents>0)
      .sort((a,b)=>b.cents-a.cents||a.category.localeCompare(b.category,'zh-CN'))
      .slice(0,3);

    const title=$('expense-ranking-title');
    title.textContent=selectedMonth===nowMonth()?'本月支出排行榜':`${month}月支出排行榜`;
    $('expense-ranking-period').textContent=`${year}年${pad(month)}月`;
    const list=$('expense-ranking-list');
    list.replaceChildren();
    list.dataset.count=String(ranked.length);
    list.style.gridTemplateColumns=ranked.length?`repeat(${ranked.length},minmax(0,1fr))`:'';
    list.style.width='100%';
    list.style.maxWidth=ranked.length?`${(ranked.length/3)*100}%`:'';
    if(!ranked.length){
      const empty=document.createElement('div');
      empty.className='ranking-empty';
      empty.textContent='本月暂无支出记录';
      list.append(empty);
      return;
    }

    const rankColors=[
      'var(--chart-line)',
      'color-mix(in srgb,var(--chart-line) 76%,#e6b24c)',
      'color-mix(in srgb,var(--chart-line) 66%,#64a69b)'
    ];
    const fragment=document.createDocumentFragment();
    ranked.forEach((item,index)=>{
      const percent=totalExpense>0?item.cents/totalExpense*100:0;
      const percentText=percent>0&&percent<1?'<1%':`${Math.round(percent)}%`;
      const iconName=categoryIcon(item.category,false);
      const card=document.createElement('article');
      card.className='ranking-item';
      card.style.setProperty('--rank-color',rankColors[index]);
      card.setAttribute('aria-label',`第${index+1}名，${item.category}，本月支出${money(item.cents)}，占本月总支出${percentText}`);

      const percentBadge=document.createElement('span');
      percentBadge.className='ranking-percent';
      percentBadge.textContent=percentText;

      const icon=document.createElement('span');
      icon.className=`ranking-icon ${iconName}`;
      icon.append(makeIcon(iconName));

      const name=document.createElement('span');
      name.className='ranking-name';
      name.textContent=item.category;

      const amount=document.createElement('strong');
      amount.className='ranking-amount';
      amount.textContent=rankingMoney(item.cents);
      amount.title=money(item.cents);

      card.append(percentBadge,icon,name,amount);
      fragment.append(card);
    });
    list.append(fragment);
  }
  function showChartPoint(date,value){$('chart-point-detail').dataset.selectedDate=date;$('chart-point-detail').textContent=`${shortDate(date)} · 支出 ${money(value)}`;renderExpenseChart();}
  function renderStats(){
    if(!$('stats-page'))return;
    const now=today(),todayTotals=periodTotals(now,now),current=dateObject(now),monday=new Date(current);monday.setDate(current.getDate()-((current.getDay()+6)%7));
    const sunday=new Date(monday);sunday.setDate(monday.getDate()+6);
    const year=current.getFullYear();
    const yearTotals=periodTotals(`${year}-01-01`,`${year}-12-31`);
    const weekTotals=periodTotals(isoDate(monday),isoDate(sunday));
    for(const [prefix,totals] of [['today',todayTotals],['week',weekTotals],['year',yearTotals]]){
      const balance=totals.income-totals.expense;
      $(`stat-${prefix}-income`).textContent=money(totals.income);
      $(`stat-${prefix}-expense`).textContent=money(totals.expense);
      const balanceNode=$(`stat-${prefix}-balance`);
      balanceNode.textContent=money(balance);
      balanceNode.classList.toggle('negative',balance<0);
    }
    renderExpenseChart();
    renderExpenseRanking();
  }
  let activePage='ledger';
  function setPage(page,scroll=true){
    const nextPage=page==='stats'?'stats':'ledger';
    if(nextPage==='stats'&&activePage!=='stats'){
      chartWindowMonth='';
      chartPointerStart=null;chartTouchStart=null;
      $('chart-point-detail').dataset.selectedDate='';$('chart-point-detail').textContent='';
    }
    activePage=nextPage;
    $('ledger-page').hidden=activePage!=='ledger';$('stats-page').hidden=activePage!=='stats';
    $('hero-title').textContent=activePage==='ledger'?'记账本':'收支统计';
    document.querySelectorAll('[data-page]').forEach(b=>{const active=b.dataset.page===activePage;b.classList.toggle('active',active);b.setAttribute('aria-current',String(active?'page':'false'));});
    if(activePage==='stats')renderStats();
    if(scroll)window.scrollTo({top:0,behavior:'smooth'});
  }
  document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>setPage(b.dataset.page)));

  // Child pickers open above the editor; closing them never resets the form.
  function openModal(name, nested=false, trigger=null){
    if(opened&&!nested){while(modalStack.length)closeModal(opened);}
    const focus=trigger||document.activeElement;
    if(opened){$(opened).inert=true;$(opened).setAttribute('aria-hidden','true');}
    modalStack.push({name,focus,trigger});opened=name;
    $(name).hidden=false;$(name).inert=false;$(name).removeAttribute('aria-hidden');
    $(name).style.zIndex=String(5+modalStack.length-1);
    if(trigger)trigger.setAttribute('aria-expanded','true');
    document.body.classList.add('no-scroll');document.querySelector('.shell').inert=true;
    const sheet=$(name).querySelector('.sheet');sheet.scrollTop=0;sheet.focus({preventScroll:true});
  }
  function closeModal(name){
    if(opened!==name)return;
    const item=modalStack.pop();$(name).hidden=true;$(name).inert=false;
    if(item.trigger)item.trigger.setAttribute('aria-expanded','false');
    opened=modalStack.length?modalStack[modalStack.length-1].name:null;
    if(opened){$(opened).inert=false;$(opened).removeAttribute('aria-hidden');}
    else{document.body.classList.remove('no-scroll');document.querySelector('.shell').inert=false;}
    if(item.focus&&document.contains(item.focus)&&item.focus.getClientRects().length)item.focus.focus({preventScroll:true});
  }
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>closeModal(b.dataset.close)));
  document.querySelectorAll('.overlay').forEach(o=>o.addEventListener('click',e=>{if(e.target===o)closeModal(o.id);}));
  document.addEventListener('keydown',e=>{if(!opened)return;if(e.key==='Escape'){closeModal(opened);return;}if(e.key==='Tab'){const els=[...$(opened).querySelectorAll('button,input,select,textarea')].filter(el=>!el.hidden&&!el.disabled&&el.getClientRects().length);if(!els.length)return;const first=els[0],last=els[els.length-1];if(e.shiftKey&&(document.activeElement===first||!els.includes(document.activeElement))){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
  function updateType(type, cat){formType=type;document.querySelectorAll('[data-type]').forEach(b=>{const active=b.dataset.type===type;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));});const categories=[...new Set([...(type==='income'?incomeCategories:expenseCategories),...entries.filter(e=>e.type===type).map(e=>e.category),...(cat?[cat]:[])])];options($('category'),categories,cat||'');syncEntryCategory();}
  function categoryIcon(value, isIncome=false){return value==='all'?'grid':(Object.prototype.hasOwnProperty.call(catIcons,value)?catIcons[value]:(isIncome?'bag':'tag'));}
  function syncFilterCategory(){const value=$('category-filter').value||'all';$('filter-category-label').textContent=value==='all'?'分类':value;$('filter-category-open').classList.toggle('has-selection',value!=='all');$('filter-category-open').setAttribute('aria-label',value==='all'?'按分类筛选':'按分类筛选：'+value);}
  function syncEntryCategory(){const value=$('category').value;const icon=categoryIcon(value,formType==='income');$('entry-category-label').textContent=value;$('entry-category-icon').className='picker-field-icon cat-'+(catStyles[icon]||'tag');$('entry-category-icon').replaceChildren(makeIcon(icon));}
  function formatDate(value){if(!validDate(value))return '选择日期';const [y,m,d]=value.split('-').map(Number);return `${y}年${m}月${d}日`;}
  function syncEntryDate(){$('entry-date-label').textContent=formatDate($('date').value);}
  function openCategory(target){
    categoryTarget=target;const select=$(target),current=select.value;
    const trigger=$(target==='category-filter'?'filter-category-open':'entry-category-open');
    $('category-title').textContent=target==='category-filter'?'筛选分类':'选择分类';
    const grid=$('category-options');grid.replaceChildren();
    for(const option of select.options){
      const value=option.value;const b=document.createElement('button');b.type='button';b.className='category-choice';b.dataset.category=value;b.setAttribute('aria-pressed',String(value===current));
      const icon=categoryIcon(value,target==='category'&&formType==='income');
      const bubble=document.createElement('span');bubble.className='choice-icon cat-'+(catStyles[icon]||'tag');bubble.append(makeIcon(icon));
      const label=document.createElement('span');label.className='choice-label';label.textContent=value==='all'?'全部分类':option.textContent;
      const check=document.createElement('span');check.className='choice-check';check.append(makeIcon('check'));b.append(bubble,label,check);
      b.addEventListener('click',()=>{select.value=value;if(categoryTarget==='category-filter'){render();}else syncEntryCategory();closeModal('category-modal');});grid.append(b);
    }
    openModal('category-modal',target==='category',trigger);
  }
  $('filter-category-open').addEventListener('click',()=>openCategory('category-filter'));
  $('entry-category-open').addEventListener('click',()=>openCategory('category'));
  function dayValue(year,month,day){return String(year).padStart(4,'0')+'-'+pad(month)+'-'+pad(day);}
  function setCalendarMode(mode){calendarMode=mode;if(mode==='years')yearPage=Math.floor(calendarYear/12)*12;renderCalendar();}
  function renderCalendar(){
    const jump=$('calendar-jump-panel');jump.hidden=calendarMode==='days';$('calendar-days').hidden=calendarMode!=='days';
    $('calendar-year').textContent=calendarYear+'年';$('calendar-month').textContent=calendarMonth+'月';
    $('calendar-year').setAttribute('aria-expanded',String(calendarMode==='years'));$('calendar-month').setAttribute('aria-expanded',String(calendarMode==='months'));
    $('calendar-prev').setAttribute('aria-label',calendarMode==='years'?'上一组年份':calendarMode==='months'?'上一年':'上一个月');
    $('calendar-next').setAttribute('aria-label',calendarMode==='years'?'下一组年份':calendarMode==='months'?'下一年':'下一个月');
    $('calendar-prev').disabled=calendarMode==='years'?yearPage<=1900:calendarYear<=1900&&(calendarMode==='months'||calendarMonth===1);
    $('calendar-next').disabled=calendarMode==='years'?yearPage+11>=9999:calendarYear>=9999&&(calendarMode==='months'||calendarMonth===12);
    $('calendar-current').textContent='已选 '+formatDate($('date').value);
    if(calendarMode!=='days'){
      jump.replaceChildren();const values=calendarMode==='years'?Array.from({length:12},(_,i)=>yearPage+i).filter(v=>v>=1900&&v<=9999):Array.from({length:12},(_,i)=>i+1);
      for(const value of values){const b=document.createElement('button');b.type='button';b.className='calendar-jump-choice';b.textContent=value+(calendarMode==='years'?'年':'月');b.setAttribute('aria-pressed',String(value===(calendarMode==='years'?calendarYear:calendarMonth)));b.addEventListener('click',()=>{if(calendarMode==='years'){calendarYear=value;calendarMode='months';}else{calendarMonth=value;calendarMode='days';}renderCalendar();});jump.append(b);}return;
    }
    const grid=$('calendar-grid');grid.replaceChildren();
    const first=new Date(calendarYear,calendarMonth-1,1),offset=(first.getDay()+6)%7,days=new Date(calendarYear,calendarMonth,0).getDate(),selected=$('date').value,localToday=today();
    // Always six weeks, so the sheet does not jump when moving between months.
    for(let i=0;i<42;i++){
      const day=i-offset+1;
      if(day<1||day>days){const empty=document.createElement('span');empty.className='calendar-blank';empty.setAttribute('aria-hidden','true');grid.append(empty);continue;}
      const value=dayValue(calendarYear,calendarMonth,day);const b=document.createElement('button');b.type='button';b.className='calendar-day';b.dataset.date=value;b.textContent=String(day);b.setAttribute('aria-label',formatDate(value));b.setAttribute('aria-pressed',String(value===selected));
      if(value===localToday){b.classList.add('is-today');b.setAttribute('aria-current','date');}
      b.addEventListener('click',()=>chooseDate(value));grid.append(b);
    }
  }
  function chooseDate(value){if(!validDate(value))return;$('date').value=value;syncEntryDate();closeModal('date-modal');}
  function moveCalendar(delta){
    if(calendarMode==='years'){yearPage+=delta*12;}
    else if(calendarMode==='months'){calendarYear=Math.max(1900,Math.min(9999,calendarYear+delta));}
    else{const next=calendarYear*12+calendarMonth-1+delta;if(next<1900*12||next>9999*12+11)return;calendarYear=Math.floor(next/12);calendarMonth=next%12+1;}
    renderCalendar();
  }
  $('calendar-prev').addEventListener('click',()=>moveCalendar(-1));$('calendar-next').addEventListener('click',()=>moveCalendar(1));
  $('calendar-year').addEventListener('click',()=>setCalendarMode(calendarMode==='years'?'days':'years'));
  $('calendar-month').addEventListener('click',()=>setCalendarMode(calendarMode==='months'?'days':'months'));
  $('calendar-today').addEventListener('click',()=>chooseDate(today()));
  $('entry-date-open').addEventListener('click',()=>{const value=validDate($('date').value)?$('date').value:today();[calendarYear,calendarMonth]=value.split('-').map(Number);calendarMode='days';renderCalendar();openModal('date-modal',true,$('entry-date-open'));});
  function openEntry(e){editingId=e?e.id:null;$('entry-form').reset();$('form-title').textContent=e?'编辑记录':'记一笔';$('save-btn').textContent=e?'保存修改':'保存记账';$('delete-btn').hidden=!e;$('form-error').hidden=true;updateType(e?e.type:'expense',e?.category);$('amount').value=e?Number(e.amount).toFixed(2):'';$('date').value=e?e.date:(selectedMonth===nowMonth()?today():selectedMonth+'-01');$('note').value=e?.note||'';syncEntryDate();openModal('entry-modal');}
  $('add-entry').addEventListener('click',()=>openEntry());document.querySelectorAll('[data-type]').forEach(b=>b.addEventListener('click',()=>updateType(b.dataset.type)));
  $('entry-form').addEventListener('submit',e=>{e.preventDefault();const value=$('amount').value.trim().replace(',','.');const cents=asCents(value);if(!/^\d+(?:\.\d{0,2})?$|^\.\d{1,2}$/.test(value)||!Number.isFinite(cents)||cents<1||cents>MAX_CENTS||!validDate($('date').value)){$('form-error').textContent='请输入有效金额（最多两位小数）和日期';$('form-error').hidden=false;return;}const old=entries.find(x=>x.id===editingId);if(editingId&&!old){showToast('该记录已不存在');closeModal('entry-modal');return;}
    const record={id:editingId||id(),type:formType,amount:cents/100,category:$('category').value,date:$('date').value,note:$('note').value.trim(),createdAt:old?.createdAt||new Date().toISOString()};
    const next=editingId?entries.map(x=>x.id===editingId?record:x):[...entries,record];if(!persist(next))return;selectedMonth=record.date.slice(0,7);filter='all';document.querySelectorAll('[data-filter]').forEach(b=>{const active=b.dataset.filter==='all';b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});$('search').value='';refreshCategories();$('category-filter').value='all';closeModal('entry-modal');render();showToast(editingId?'修改已保存':'记账成功');});
  $('delete-btn').addEventListener('click',()=>{if(!editingId||!confirm('确定删除这条记录吗？'))return;if(persist(entries.filter(e=>e.id!==editingId))){closeModal('entry-modal');refreshCategories();render();showToast('记录已删除');}});
  document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(c=>{const active=c===b;c.classList.toggle('active',active);c.setAttribute('aria-pressed',String(active));});render();}));
  $('category-filter').addEventListener('change',render);$('search').addEventListener('input',render);$('search-toggle').addEventListener('click',()=>{const show=$('search-wrap').hidden;$('search-wrap').hidden=!show;$('search-toggle').setAttribute('aria-expanded',String(show));if(show)$('search').focus();else{$('search').value='';render();}});
  // V5: Home month dialog uses custom year/month grids, never native selects.
  let homeYear, homeMonth, homePeriodMode = null, homeYearPage;
  function yearStart(year){return 1900+Math.floor((year-1900)/12)*12;}
  function renderHomePeriod(){
    $('home-year-label').textContent=homeYear+'年';$('home-month-label').textContent=homeMonth+'月';
    $('home-year-open').setAttribute('aria-expanded',String(homePeriodMode==='year'));
    $('home-month-open').setAttribute('aria-expanded',String(homePeriodMode==='month'));
    const panel=$('home-period-panel');panel.hidden=!homePeriodMode;
    if(!homePeriodMode)return;
    const isYear=homePeriodMode==='year', grid=$('home-period-grid');
    $('home-period-nav').classList.toggle('months-mode',!isYear);
    $('home-year-prev').hidden=!isYear;$('home-year-next').hidden=!isYear;
    $('home-year-prev').disabled=homeYearPage<=1900;$('home-year-next').disabled=homeYearPage+11>=9999;
    $('home-period-range').textContent=isYear?homeYearPage+' — '+Math.min(9999,homeYearPage+11)+'年':homeYear+'年 · 选择月份';
    grid.setAttribute('aria-label',isYear?'年份选项':'月份选项');grid.replaceChildren();
    const values=isYear?Array.from({length:12},(_,i)=>homeYearPage+i).filter(y=>y<=9999):Array.from({length:12},(_,i)=>i+1);
    for(const value of values){
      const button=document.createElement('button');button.type='button';button.className='calendar-jump-choice';button.dataset[isYear?'year':'month']=String(value);
      button.textContent=value+(isYear?'年':'月');button.setAttribute('aria-pressed',String(value===(isYear?homeYear:homeMonth)));
      button.addEventListener('click',()=>{
        if(isYear){homeYear=value;homePeriodMode='month';renderHomePeriod();$('home-month-open').focus({preventScroll:true});}
        else{homeMonth=value;homePeriodMode=null;renderHomePeriod();$('home-month-open').focus({preventScroll:true});}
      });grid.append(button);
    }
  }
  function toggleHomePeriod(mode){homePeriodMode=homePeriodMode===mode?null:mode;if(homePeriodMode==='year')homeYearPage=yearStart(homeYear);renderHomePeriod();}
  $('home-year-open').addEventListener('click',()=>toggleHomePeriod('year'));
  $('home-month-open').addEventListener('click',()=>toggleHomePeriod('month'));
  $('home-year-prev').addEventListener('click',()=>{if(homeYearPage>1900){homeYearPage-=12;renderHomePeriod();}});
  $('home-year-next').addEventListener('click',()=>{if(homeYearPage+11<9999){homeYearPage+=12;renderHomePeriod();}});
  $('month-open').addEventListener('click',()=>{[homeYear,homeMonth]=selectedMonth.split('-').map(Number);homeYearPage=yearStart(homeYear);homePeriodMode=null;renderHomePeriod();openModal('month-modal',false,$('month-open'));});
  $('month-apply').addEventListener('click',()=>{selectedMonth=String(homeYear).padStart(4,'0')+'-'+pad(homeMonth);closeModal('month-modal');render();});
  $('month-current').addEventListener('click',()=>{selectedMonth=nowMonth();closeModal('month-modal');render();});
  $('theme-open').addEventListener('click',()=>openModal('theme-modal'));
  document.querySelectorAll('[data-theme-choice]').forEach(b=>b.addEventListener('click',()=>{applyTheme(b.dataset.themeChoice,true);if(activePage==='stats')renderStats();closeModal('theme-modal');}));
  $('backup-open').addEventListener('click',()=>openModal('backup-modal'));
  const makeBackupText=()=>JSON.stringify({version:1,exportedAt:new Date().toISOString(),entries},null,2);
  const backupFileName=()=>`local-ledger-backup-${today()}.json`;
  async function tryShareBackupFile(text,fileName){
    if(typeof File==='undefined'||!navigator.share||!navigator.canShare)return false;
    try{
      const file=new File([text],fileName,{type:'application/json'});
      if(!navigator.canShare({files:[file]}))return false;
      await navigator.share({files:[file],title:'记账本 JSON 备份'});
      return true;
    }catch(error){
      if(error&&error.name==='AbortError')return 'cancelled';
      return false;
    }
  }
  $('export-btn').addEventListener('click',async()=>{
    if(readError){showToast('本地账目无法读取，不能导出');return;}
    const backupText=makeBackupText();
    const fileName=backupFileName();
    const isWeChat=/MicroMessenger/i.test(navigator.userAgent||'');
    if(isWeChat){
      const shared=await tryShareBackupFile(backupText,fileName);
      if(shared==='cancelled')return;
      if(shared){closeModal('backup-modal');showToast('已打开系统分享，请保存 JSON 备份');return;}
      $('export-json-content').value=backupText;
      $('export-file-name').textContent=fileName;
      closeModal('backup-modal');
      openModal('export-fallback-modal');
      return;
    }
    const blob=new Blob([backupText],{type:'application/json;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;
    a.download=fileName;
    a.style.display='none';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    closeModal('backup-modal');
    showToast('备份已导出');
  });
  $('export-copy-btn').addEventListener('click',async()=>{
    const field=$('export-json-content');
    const text=field.value;
    let copied=false;
    try{
      if(navigator.clipboard&&navigator.clipboard.writeText){
        await navigator.clipboard.writeText(text);
        copied=true;
      }
    }catch(error){}
    if(!copied){
      try{
        field.focus();
        field.select();
        field.setSelectionRange(0,field.value.length);
        copied=document.execCommand('copy');
      }catch(error){}
    }
    showToast(copied?'JSON 内容已复制，请粘贴并保存为 .json 文件':'请长按文本框，全选并复制 JSON 内容');
  });
  $('export-fallback-close').addEventListener('click',()=>closeModal('export-fallback-modal'));
  // V8: accessible JSON import flow with iOS-friendly manual paste and Clipboard API fallback.
  let pendingImport = null;
  const defaultPasteHelp = 'iPhone / iPad：点按文本框后长按，选择“粘贴”。如果无法读取剪贴板，也可以直接在这里粘贴。';

  function clearImportPreview(){
    pendingImport=null;
    $('import-file-card').hidden=true;
    $('import-confirm').disabled=true;
    $('import-error').hidden=true;
    $('import-error').textContent='';
    $('import-warning-text').textContent=`导入会替换当前浏览器中的 ${entries.length} 条账目。建议先导出当前账目作为备份。`;
  }
  function updatePasteInputState(){
    const value=$('import-json-text').value;
    const trimmed=value.trim();
    $('import-parse-json').disabled=!trimmed;
    $('import-paste-count').textContent=trimmed?`${trimmed.length.toLocaleString('zh-CN')} 个字符`:'等待粘贴内容';
    clearImportPreview();
    $('import-file').value='';
  }
  function setImportMode(mode){
    const paste=mode==='paste';
    if(!paste&&document.activeElement===$('import-json-text'))$('import-json-text').blur();
    $('import-mode-file').classList.toggle('is-active',!paste);
    $('import-mode-paste').classList.toggle('is-active',paste);
    $('import-mode-file').setAttribute('aria-pressed',String(!paste));
    $('import-mode-paste').setAttribute('aria-pressed',String(paste));
    $('import-file-panel').hidden=paste;
    $('import-paste-panel').hidden=!paste;
    $('import-file').value='';
    $('import-json-text').value='';
    $('import-paste-help').querySelector('span').textContent=defaultPasteHelp;
    $('import-paste-count').textContent='等待粘贴内容';
    $('import-parse-json').disabled=true;
    clearImportPreview();
  }
  function resetImportSheet(){
    setImportMode('file');
    $('import-file-name').textContent='';
    $('import-file-count').textContent='';
    $('import-warning-text').textContent=`导入会替换当前浏览器中的 ${entries.length} 条账目。建议先导出当前账目作为备份。`;
  }
  function prepareImportedEntries(text,fileName='粘贴的 JSON'){
    const clean=String(text||'').replace(/^\uFEFF/,'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'').trim();
    if(!clean)throw Error('请先粘贴 JSON 内容');
    const parsed=JSON.parse(clean);
    const source=Array.isArray(parsed)?parsed:(parsed&&Array.isArray(parsed.entries)?parsed.entries:null);
    if(!source)throw Error('备份文件中未找到有效的 entries 数组');
    const imported=normalize(source);
    pendingImport=imported;
    $('import-file-name').textContent=fileName;
    $('import-file-count').textContent=`包含 ${imported.length} 条有效记账记录`;
    $('import-file-card').hidden=false;
    $('import-warning-text').textContent=`确认后将用这 ${imported.length} 条记录替换当前浏览器中的 ${entries.length} 条账目。`;
    $('import-confirm').disabled=false;
    $('import-error').hidden=true;
    $('import-error').textContent='';
    if(fileName==='粘贴的 JSON 内容'){
      $('import-paste-count').textContent=`已识别 ${imported.length} 条记录`;
      $('import-paste-help').querySelector('span').textContent='JSON 格式正确。确认导入前，请核对记录数量并阅读下方替换提示。';
    }
  }
  function showImportError(error){
    pendingImport=null;
    $('import-file-card').hidden=true;
    $('import-confirm').disabled=true;
    $('import-error').textContent='无法读取这个备份：'+(error&&error.message||'JSON 格式不正确');
    $('import-error').hidden=false;
  }
  function readFileAsText(file){
    if(typeof file.text==='function')return file.text();
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(String(reader.result||''));
      reader.onerror=()=>reject(reader.error||Error('文件读取失败'));
      reader.readAsText(file,'UTF-8');
    });
  }

  $('import-btn').addEventListener('click',()=>{resetImportSheet();openModal('import-modal',true,$('import-btn'));});
  $('import-mode-file').addEventListener('click',()=>setImportMode('file'));
  $('import-mode-paste').addEventListener('click',()=>setImportMode('paste'));
  $('import-choose-file').addEventListener('click',()=>{
    clearImportPreview();
    $('import-file').value='';
    $('import-file').click();
  });
  $('import-file').addEventListener('change',async()=>{
    const file=$('import-file').files&&$('import-file').files[0];
    if(!file)return;
    clearImportPreview();
    try{prepareImportedEntries(await readFileAsText(file),file.name);}
    catch(e){showImportError(e);}
  });

  const importTextField=$('import-json-text');
  importTextField.addEventListener('input',updatePasteInputState);
  importTextField.addEventListener('change',updatePasteInputState);
  importTextField.addEventListener('paste',()=>window.setTimeout(updatePasteInputState,0));
  importTextField.addEventListener('compositionend',updatePasteInputState);
  $('import-paste-clear').addEventListener('click',()=>{
    importTextField.value='';
    updatePasteInputState();
    $('import-paste-help').querySelector('span').textContent=defaultPasteHelp;
  });
  $('import-clipboard-read').addEventListener('click',async()=>{
    const help=$('import-paste-help').querySelector('span');
    if(!window.isSecureContext||!navigator.clipboard||typeof navigator.clipboard.readText!=='function'){
      help.textContent='当前浏览器不支持自动读取剪贴板。请点按文本框后长按，选择“粘贴”。';
      showToast('请在文本框中长按并选择“粘贴”');
      return;
    }
    try{
      const clipboardText=await navigator.clipboard.readText();
      if(!clipboardText.trim()){
        help.textContent='剪贴板目前没有文字内容。请先复制 JSON，再尝试读取，或直接在文本框中长按粘贴。';
        showToast('剪贴板没有可粘贴的文字');
        return;
      }
      importTextField.value=clipboardText;
      updatePasteInputState();
      help.textContent='已读取剪贴板。请检查内容，再点击“解析并预览”。';
      showToast('已读取剪贴板内容');
    }catch(error){
      help.textContent='浏览器未允许读取剪贴板。请点按文本框，长按并选择“粘贴”。';
      showToast('无法自动读取，请在文本框中长按粘贴');
    }
  });
  $('import-parse-json').addEventListener('click',()=>{
    try{prepareImportedEntries(importTextField.value,'粘贴的 JSON 内容');}
    catch(e){showImportError(e);}
  });
  $('import-confirm').addEventListener('click',()=>{
    if(!pendingImport)return;
    if(persist(pendingImport,true)){
      const count=pendingImport.length;pendingImport=null;refreshCategories();closeModal('import-modal');closeModal('backup-modal');render();showToast(`导入完成，共 ${count} 条记录`);
    }
  });
  $('import-cancel').addEventListener('click',()=>{pendingImport=null;closeModal('import-modal');});
  window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){load();refreshCategories();render();}if(e.key===THEME_KEY||e.key===null){try{applyTheme(localStorage.getItem(THEME_KEY));}catch(_){applyTheme('fortune');}if(activePage==='stats')renderStats();}});
  applyTheme(document.documentElement.dataset.theme);
  load();refreshCategories();render();
  if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')) navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
