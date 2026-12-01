(() => {
  'use strict';
  const KEY = 'local-ledger-v1';
  const $ = id => document.getElementById(id);
  const THEME_KEY = 'local-ledger-theme-v1';
  const THEMES = {
    fortune: {name:'招财进宝', color:'#ed6245', art:'招财福袋和小狗'},
    snow: {name:'雪中品茶', color:'#668ab9', art:'雪夜里窗边喝茶的小狗'},
    christmas: {name:'圣诞快乐', color:'#294f55', art:'圣诞树和庆祝圣诞节的小狗'}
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
  const catIcons = {'餐饮':'food','交通':'bus','日用品':'cart','购物':'cart','住房':'home','医疗':'heart','娱乐':'star','学习':'star','旅行':'bus','工资':'bag','奖金':'bag','兼职':'bag','理财':'coins','退款':'wallet','红包':'bag'};
  const catStyles = {food:'food',bus:'bus',cart:'cart',home:'home',heart:'heart',star:'star',bag:'bag',coins:'star',wallet:'bag',tag:'tag'};
  const pad = n => String(n).padStart(2,'0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
  const nowMonth = () => today().slice(0,7);
  const id = () => (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  const asCents = n => Math.round(Number(n)*100);
  const money = cents => (cents < 0 ? '−' : '')+'¥'+(Math.abs(cents)/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const MAX_CENTS = 99999999999;
  let entries = [], readError = false, selectedMonth = nowMonth(), filter = 'all', editingId = null, formType = 'expense', opened = null, toastTimer;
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
    const list=$('entry-list');list.replaceChildren();
    if(!shown.length){const empty=document.createElement('div');empty.className='empty';empty.append(makeIcon('list'));const label=document.createElement('span');label.textContent=monthly.length?'没有符合条件的记录':'本月还没有记账记录';empty.append(label);list.append(empty);return;}
    const frag=document.createDocumentFragment();
    for(const e of shown){
      const row=document.createElement('button');row.type='button';row.className='entry';row.setAttribute('aria-label',`编辑${e.category}，${e.type==='income'?'收入':'支出'}${money(asCents(e.amount))}`);row.addEventListener('click',()=>openEntry(e));
      const icon=document.createElement('span'),name=catIcons[e.category]||(e.type==='income'?'bag':'tag');icon.className='entry-icon cat-'+(catStyles[name]||'tag');icon.append(makeIcon(name));
      const main=document.createElement('span');main.className='entry-main';const title=document.createElement('span');title.className='entry-title';title.textContent=e.category;const meta=document.createElement('span');meta.className='entry-meta';const [yy,mm,dd]=e.date.split('-');meta.textContent=`${Number(mm)}月${Number(dd)}日`+(e.note?' · '+e.note:'');main.append(title,meta);
      const amt=document.createElement('span');amt.className='entry-amount '+e.type;amt.textContent=(e.type==='income'?'+ ':'− ')+money(asCents(e.amount));row.append(icon,main,amt);frag.append(row);
    }
    list.append(frag);
  }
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
  document.addEventListener('keydown',e=>{if(!opened)return;if(e.key==='Escape'){closeModal(opened);return;}if(e.key==='Tab'){const els=[...$(opened).querySelectorAll('button,input,select')].filter(el=>!el.hidden&&!el.disabled&&el.getClientRects().length);if(!els.length)return;const first=els[0],last=els[els.length-1];if(e.shiftKey&&(document.activeElement===first||!els.includes(document.activeElement))){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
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
  document.querySelectorAll('[data-theme-choice]').forEach(b=>b.addEventListener('click',()=>{applyTheme(b.dataset.themeChoice,true);closeModal('theme-modal');}));
  $('backup-open').addEventListener('click',()=>openModal('backup-modal'));
  $('export-btn').addEventListener('click',()=>{if(readError){showToast('本地账目无法读取，不能导出');return;}const backup={version:1,exportedAt:new Date().toISOString(),entries};const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='local-ledger-backup-'+today()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);closeModal('backup-modal');showToast('备份已导出');});
  $('import-btn').addEventListener('click',()=>$('import-file').click());$('import-file').addEventListener('change',async()=>{const f=$('import-file').files[0];if(!f)return;try{const data=JSON.parse(await f.text());const imported=normalize(Array.isArray(data)?data:data.entries);if(!confirm(`将导入 ${imported.length} 条记录，覆盖本机现有账目。确定继续吗？`))return;if(persist(imported,true)){refreshCategories();closeModal('backup-modal');render();showToast('导入完成');}}catch(e){showToast('导入失败：'+(e.message||'文件格式不正确'));}finally{$('import-file').value='';}});
  window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){load();refreshCategories();render();}if(e.key===THEME_KEY||e.key===null){try{applyTheme(localStorage.getItem(THEME_KEY));}catch(_){applyTheme('fortune');}}});
  applyTheme(document.documentElement.dataset.theme);
  load();refreshCategories();render();
  if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')) navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
