'use strict';
// Aritmética monetária em centavos e volumes em milésimos de litro.
const MAX_CENTS = 999999999999;
const MAX_ROWS = 20000;
const NATURE = 'SIMULAÇÃO FICTÍCIA';
const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
const headers = ['Nº','Data simulada','Horário simulado','UF','Valor simulado (R$)','Litros estimados','Natureza'];
function parseBR(value, label='Valor') {
  const s = String(value).trim().replace(/^R\$\s*/, '');
  if (!/^((\d+)|(\d{1,3}(\.\d{3})+))(,\d{1,2})?$/.test(s)) throw new Error(label+' inválido. Use o padrão brasileiro, por exemplo 4.567,89.');
  const [whole, fraction=''] = s.replace(/\./g,'').split(',');
  const n = BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
  if (n>BigInt(MAX_CENTS)) throw new Error(label+' acima do limite permitido.');
  return Number(n);
}
function formatBR(n, precision=2) {
  if (!Number.isSafeInteger(n) || n<0) throw new Error('Valor fora da faixa de precisão.');
  const s=String(n).padStart(precision+1,'0');
  if(precision===0) return s.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
  return s.slice(0,-precision).replace(/\B(?=(\d{3})+(?!\d))/g,'.')+','+s.slice(-precision);
}
const brl=n=>'R$ '+formatBR(n);
const sum=(a,f=x=>x)=>a.reduce((s,x)=>s+f(x),0);
function parseDate(s){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('Informe as duas datas.');
  const d=Date.parse(s+'T00:00:00Z');
  if(!Number.isFinite(d)||new Date(d).toISOString().slice(0,10)!==s||s<'1901-01-01') throw new Error('Data inválida (a partir de 1901).');
  return d;
}
const DAY=86400000;
const dateBR=iso=>iso.split('-').reverse().join('/');
const timeBR=minutes=>String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
function datesInRange(a,b){
  const start=parseDate(a),end=parseDate(b);
  if(end<start)throw new Error('A data final deve ser igual ou posterior à inicial.');
  if((end-start)/DAY>3650)throw new Error('Selecione um período de até 10 anos.');
  return Array.from({length:(end-start)/DAY+1},(_,i)=>new Date(start+i*DAY).toISOString().slice(0,10));
}
function shuffle(a,rng=Math.random){for(let i=a.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function splitTotal(total,groups){
  if(sum(groups,g=>g.pct)!==10000) throw new Error('Os percentuais precisam somar exatamente 100,00%.');
  if(groups.some(g=>g.pct<=0)) throw new Error('Cada percentual precisa ser maior que zero.');
  const shares=groups.map((g,i)=>{
    const x=BigInt(total)*BigInt(g.pct);
    return {...g, index:i, total:Number(x/10000n), remainder:Number(x%10000n)};
  });
  const remaining=total-sum(shares,g=>g.total);
  [...shares].sort((a,b)=>b.remainder-a.remainder||a.index-b.index).slice(0,remaining).forEach(g=>g.total++);
  return shares;
}
function feasible(total,min,max,n,unique){
  if(!Number.isSafeInteger(n)||n<1||n>MAX_ROWS)return false;
  const N=BigInt(n), T=BigInt(total), delta=unique?N*(N-1n)/2n:0n;
  if(unique&&n>max-min+1)return false;
  return N*BigInt(min)+delta<=T&&T<=N*BigInt(max)-delta;
}
function makeAmounts(total,min,max,count,unique,rng=Math.random){
  if(total<=0||min<=0||max<min)throw new Error('Confira os valores mínimo, máximo e total.');
  const low=Math.max(1,Math.ceil(total/max)), high=Math.min(MAX_ROWS,Math.floor(total/min));
  let n=count;
  if(n===null){
    if(low>high)throw new Error('Total incompatível com a faixa de valores ou limite de registros.');
    const ideal=Math.min(high,Math.max(low,Math.round(total/((min+max)/2))));
    n=null;
    for(let d=0;d<=Math.max(ideal-low,high-ideal);d++){
      if(ideal-d>=low&&feasible(total,min,max,ideal-d,unique)){n=ideal-d;break;}
      if(ideal+d<=high&&feasible(total,min,max,ideal+d,unique)){n=ideal+d;break;}
    }
  }
  if(n===null||!feasible(total,min,max,n,unique))throw new Error('Quantidade incompatível com o total, os limites e a opção de valores distintos. Ajuste os parâmetros.');
  const offset=unique?n*(n-1)/2:0;
  const room=total-n*min-offset;
  const q=Math.floor(room/n),rem=room%n;
  const a=Array.from({length:n},(_,i)=>min+q+(unique?i:0)+(i>=n-rem?1:0));
  const seen=unique?new Set(a):null;
  // Transfere centavos entre pares: nunca muda o total nem ultrapassa os limites.
  for(let k=0;k<n*12&&n>1;k++){
    let i=Math.floor(rng()*n),j=Math.floor(rng()*n);if(i===j)continue;
    const x=a[i],y=a[j],limit=Math.min(max-x,y-min);
    if(limit<=0)continue;
    const diff=1+Math.floor(rng()*limit),u=x+diff,v=y-diff;
    if(unique&&(u===v||seen.has(u)&&u!==x&&u!==y||seen.has(v)&&v!==x&&v!==y))continue;
    if(unique){seen.delete(x);seen.delete(y);seen.add(u);seen.add(v);}
    a[i]=u;a[j]=v;
  }
  if(sum(a)!==total||a.some(x=>x<min||x>max)||unique&&new Set(a).size!==n)throw new Error('Falha na conferência interna.');
  return shuffle(a,rng);
}
function volume(amount,price){
  const milli=(BigInt(amount)*1000n+BigInt(price)/2n)/BigInt(price);
  if(milli>BigInt(Number.MAX_SAFE_INTEGER))throw new Error('Volume calculado acima do limite permitido.');
  return Number(milli);
}
function simulate({total,price,min,max,start,end,groups,unique},rng=Math.random){
  if(![total,price,min,max].every(Number.isSafeInteger)||total<=0||price<=0||min<=0||max<min||total>MAX_CENTS)throw new Error('Confira os valores informados.');
  if(!groups.length||new Set(groups.map(g=>g.uf)).size!==groups.length||groups.some(g=>g.uf&&!UFS.includes(g.uf))||groups.length>1&&groups.some(g=>!g.uf))throw new Error('Escolha estados distintos. Para mais de uma distribuição, todas as UFs são obrigatórias.');
  if(groups.some(g=>g.count!==null&&(!Number.isSafeInteger(g.count)||g.count<1||g.count>MAX_ROWS)))throw new Error('Quantidade inválida.');
  const dates=datesInRange(start,end);
  let rows=[];
  const allocations=splitTotal(total,groups);
  for(const g of allocations){
    let amounts;
    try{amounts=makeAmounts(g.total,min,max,g.count,unique,rng);}catch(e){throw new Error((g.uf?g.uf+': ':'')+e.message);}
    if(rows.length+amounts.length>MAX_ROWS)throw new Error('O limite total é de 20.000 registros.');
    const schedule=shuffle(Array.from({length:amounts.length},(_,i)=>dates[Math.floor(i*dates.length/amounts.length)]),rng);
    rows.push(...amounts.map((amount,i)=>({uf:g.uf,date:schedule[i],minutes:Math.floor(rng()*1440),amount,liters:volume(amount,price)})));
  }
  rows.sort((a,b)=>a.date.localeCompare(b.date)||a.minutes-b.minutes||a.uf.localeCompare(b.uf));
  rows=rows.map((r,i)=>({...r,num:i+1}));
  if(sum(rows,r=>r.amount)!==total||!Number.isSafeInteger(sum(rows,r=>r.liters)))throw new Error('Falha na conferência de precisão.');
  return {rows, allocations};
}
const rowText=r=>[r.num,dateBR(r.date),timeBR(r.minutes),r.uf||'—',formatBR(r.amount),formatBR(r.liters,3),NATURE];
function csvText(rows){return '\ufeff'+[headers,...rows.map(rowText)].map(r=>r.join(';')).join('\r\n');}
// Exportação Office Open XML: células monetárias numéricas, não texto.
const xml=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const XML='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const spreadsheetNS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relationshipsNS='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageNS='http://schemas.openxmlformats.org/package/2006/relationships';
const textCell=(ref,text,s=0)=>'<c r="'+ref+'" s="'+s+'" t="inlineStr"><is><t xml:space="preserve">'+xml(text)+'</t></is></c>';
const numCell=(ref,num,s=0)=>'<c r="'+ref+'" s="'+s+'"><v>'+num+'</v></c>';
function decimal(n,p){
  const s=String(n).padStart(p+1,'0');return s.slice(0,-p)+'.'+s.slice(-p);
}
function worksheet(rows){
  const head='<row r="1">'+headers.map((h,i)=>textCell('ABCDEFG'[i]+'1',h,1)).join('')+'</row>';
  const body=rows.map((r,i)=>{
    const k=i+2,date=Math.round(parseDate(r.date)/DAY)+25569;
    return '<row r="'+k+'"'+(i>0&&i%50===0?' ht="26" customHeight="1"':'')+'>'+numCell('A'+k,r.num)+numCell('B'+k,date,2)+numCell('C'+k,r.minutes/1440,5)+textCell('D'+k,r.uf||'—')+numCell('E'+k,decimal(r.amount,2),3)+numCell('F'+k,decimal(r.liters,3),4)+textCell('G'+k,NATURE)+'</row>';
  }).join('');
  const end=rows.length+1,k=end+1;
  const total='<row r="'+k+'">'+textCell('D'+k,'TOTAL SIMULADO',1)+'<c r="E'+k+'" s="3"><f>SUM(E2:E'+end+')</f><v>'+decimal(sum(rows,r=>r.amount),2)+'</v></c><c r="F'+k+'" s="4"><f>SUM(F2:F'+end+')</f><v>'+decimal(sum(rows,r=>r.liters),3)+'</v></c>'+textCell('G'+k,NATURE,1)+'</row>';
  return XML+'<worksheet xmlns="'+spreadsheetNS+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="10" customWidth="1"/><col min="2" max="2" width="18" customWidth="1"/><col min="3" max="3" width="19" customWidth="1"/><col min="4" max="4" width="22" customWidth="1"/><col min="5" max="6" width="24" customWidth="1"/><col min="7" max="7" width="24" customWidth="1"/></cols><sheetData>'+head+body+total+'</sheetData><autoFilter ref="A1:G'+end+'"/></worksheet>';
}
const styles=XML+'<styleSheet xmlns="'+spreadsheetNS+'"><numFmts count="4"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00"/><numFmt numFmtId="166" formatCode="#,##0.000"/><numFmt numFmtId="167" formatCode="hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B344F"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="167" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
const crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function crc32(bytes){let n=0xffffffff;for(const b of bytes)n=crcTable[(n^b)&255]^(n>>>8);return (n^0xffffffff)>>>0;}
function zipStore(files){
  const enc=new TextEncoder(),parts=[],central=[];let offset=0,centralSize=0;
  const bytes=n=>{const a=new Uint8Array(n);return [a,new DataView(a.buffer)];};
  for(const [name,content] of Object.entries(files)){
    const fn=enc.encode(name),data=enc.encode(content),crc=crc32(data);
    const [local,l]=bytes(30);l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);l.setUint16(12,33,true);l.setUint32(14,crc,true);l.setUint32(18,data.length,true);l.setUint32(22,data.length,true);l.setUint16(26,fn.length,true);
    const [cd,c]=bytes(46);c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint16(14,33,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,fn.length,true);c.setUint32(42,offset,true);
    parts.push(local,fn,data);central.push(cd,fn);offset+=local.length+fn.length+data.length;centralSize+=cd.length+fn.length;
  }
  const [end,e]=bytes(22);e.setUint32(0,0x06054b50,true);e.setUint16(8,central.length/2,true);e.setUint16(10,central.length/2,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
  const result=new Uint8Array(offset+centralSize+22);let pos=0;for(const p of [...parts,...central,end]){result.set(p,pos);pos+=p.length;}return result;
}
function xlsxBytes(rows){
  const ufs=[...new Set(rows.map(r=>r.uf))].sort();
  const sheets=ufs.map((uf,i)=>({name:'Simulação'+(uf?' '+uf:''),rows:rows.filter(r=>r.uf===uf),id:i+1}));
  const files={};
  files['[Content_Types].xml']=XML+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map(s=>'<Override PartName="/xl/worksheets/sheet'+s.id+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';
  files['_rels/.rels']=XML+'<Relationships xmlns="'+packageNS+'"><Relationship Id="rId1" Type="'+relationshipsNS+'/officeDocument" Target="xl/workbook.xml"/></Relationships>';
  files['xl/workbook.xml']=XML+'<workbook xmlns="'+spreadsheetNS+'" xmlns:r="'+relationshipsNS+'"><sheets>'+sheets.map(s=>'<sheet name="'+xml(s.name)+'" sheetId="'+s.id+'" r:id="rId'+s.id+'"/>').join('')+'</sheets></workbook>';
  files['xl/_rels/workbook.xml.rels']=XML+'<Relationships xmlns="'+packageNS+'">'+sheets.map(s=>'<Relationship Id="rId'+s.id+'" Type="'+relationshipsNS+'/worksheet" Target="worksheets/sheet'+s.id+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+relationshipsNS+'/styles" Target="styles.xml"/></Relationships>';
  files['xl/styles.xml']=styles;sheets.forEach(s=>files['xl/worksheets/sheet'+s.id+'.xml']=worksheet(s.rows));return zipStore(files);
}
function mount(){
  const $=id=>document.getElementById(id);
  let result=null;
  function message(s,error=false){$('status').textContent=s;$('status').classList.toggle('error',error);}
  function resultMessage(s,error=false){$('result-status').textContent=s;$('result-status').classList.toggle('error',error);}
  function clear(msg='') {result=null;$('output').hidden=true;$('empty').hidden=false;$('body').replaceChildren();message(msg);}
  function groupRow(uf='',pct='',count=''){
    const wrap=document.createElement('div');wrap.className='group';
    const state=document.createElement('select');state.setAttribute('aria-label','Estado');
    for(const code of ['',...UFS]){const o=document.createElement('option');o.value=code;o.textContent=code||'Sem UF';state.append(o);}state.value=uf;
    const p=document.createElement('input');p.inputMode='decimal';p.placeholder='50,00';p.value=pct;p.setAttribute('aria-label','Percentual');
    const n=document.createElement('input');n.inputMode='numeric';n.placeholder='Auto';n.value=count;n.setAttribute('aria-label','Quantidade opcional');
    const rm=document.createElement('button');rm.type='button';rm.className='remove';rm.textContent='×';rm.setAttribute('aria-label','Remover estado');rm.addEventListener('click',()=>{wrap.remove();if(!$('groups').children.length)groupRow('','100,00');refreshRemove();clear('Parâmetros alterados. Gere novamente.');});
    p.addEventListener('blur',()=>{try{if(p.value.trim())p.value=formatBR(parseBR(p.value,'Percentual'));}catch{}});
    wrap.append(state,p,n,rm);$('groups').append(wrap);refreshRemove();
  }
  function refreshRemove(){const list=[...$('groups').children];list.forEach(r=>r.lastChild.disabled=list.length===1);}
  const now=new Date(),year=now.getFullYear(),month=now.getMonth()+1;
  $('start').value=year+'-'+String(month).padStart(2,'0')+'-01';
  $('end').value=year+'-'+String(month).padStart(2,'0')+'-'+new Date(year,month,0).getDate();
  groupRow('','100,00');
  $('add').addEventListener('click',()=>{if($('groups').children.length>=27)return;groupRow();clear('Informe os percentuais de cada estado.');});
  $('form').addEventListener('input',()=>{if(result)clear('Parâmetros alterados. Gere novamente.');});
  for(const id of ['total','min','max','price'])$(id).addEventListener('blur',()=>{try{if($(id).value.trim())$(id).value=formatBR(parseBR($(id).value));}catch{}});
  function getGroups(){return [...$('groups').children].map(r=>{
    const [state,p,n]=r.children;let count=null;
    if(n.value.trim()){if(!/^\d+$/.test(n.value.trim()))throw new Error('Use uma quantidade inteira ou deixe em branco.');count=Number(n.value);}
    return {uf:state.value,pct:parseBR(p.value,'Percentual'),count};
  });}
  const visible=()=>result?result.rows.filter(r=>!$('filter').value||r.uf===$('filter').value):[];
  function render(){
    const rows=visible(),total=sum(rows,r=>r.amount),selected=$('filter').value;
    const expected=selected?result.allocations.find(g=>g.uf===selected).total:sum(result.allocations,g=>g.total);
    $('sum').textContent=brl(total);$('n').textContent=formatBR(rows.length,0);$('liters').textContent=formatBR(sum(rows,r=>r.liters),3);$('check').textContent=total===expected?'Total exato':'Divergência';
    const frag=document.createDocumentFragment();for(const r of rows){const tr=document.createElement('tr');rowText(r).forEach((value,i)=>{const td=document.createElement('td');td.textContent=value;if(i===6)td.className='row-tag';tr.append(td);});frag.append(tr);}$('body').replaceChildren(frag);
    resultMessage(rows.length+' registros de simulação disponíveis.');$('empty').hidden=true;$('output').hidden=false;
  }
  $('form').addEventListener('submit',e=>{e.preventDefault();clear();try{
    const params={total:parseBR($('total').value,'Valor total'),price:parseBR($('price').value,'Preço'),min:parseBR($('min').value,'Mínimo'),max:parseBR($('max').value,'Máximo'),start:$('start').value,end:$('end').value,groups:getGroups(),unique:$('unique').checked};
    result=simulate(params);
    $('filter').replaceChildren(new Option('Todos os estados',''),...result.allocations.filter(g=>g.uf).map(g=>new Option(g.uf,g.uf)));
    $('distribution').replaceChildren(...result.allocations.map(g=>{const span=document.createElement('span');span.textContent=(g.uf||'Sem UF')+' · '+brl(g.total)+' · '+formatBR(result.rows.filter(r=>r.uf===g.uf).length,0)+' registros';return span;}));
    render();message('Simulação gerada. Soma conferida sem diferença de centavos.');
  }catch(err){clear();message(err.message,true);}});
  $('filter').addEventListener('change',render);$('clear').addEventListener('click',()=>clear());
  async function copy(text){
    try{if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(text);else{const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.append(ta);ta.select();let ok;try{ok=document.execCommand('copy');}finally{ta.remove();}if(!ok)throw new Error('Cópia indisponível');}resultMessage('Copiado no padrão brasileiro.');}
    catch{resultMessage('O navegador não autorizou a cópia. Selecione os dados na tabela ou exporte o arquivo.',true);}
  }
  $('copyTable').addEventListener('click',()=>copy([headers,...visible().map(rowText)].map(r=>r.join('\t')).join('\n')));
  const columns={date:[1,'Data simulada'],time:[2,'Horário simulado'],uf:[3,'UF simulada'],amount:[4,'Valor simulado (R$)'],liters:[5,'Litros estimados (simulação)']};
  document.querySelectorAll('[data-col]').forEach(btn=>btn.addEventListener('click',()=>{const [i,title]=columns[btn.dataset.col];copy([...($('copyHeader').checked?[title]:[]),...visible().map(r=>rowText(r)[i])].join('\n'));}));
  function download(data,type,ext){
    const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download='simulacao_abastecimentos'+($('filter').value?'_'+$('filter').value:'')+'.'+ext;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);resultMessage('Arquivo de simulação preparado para download.');
  }
  $('csv').addEventListener('click',()=>download(csvText(visible()),'text/csv;charset=utf-8','csv'));
  $('xlsx').addEventListener('click',()=>download(xlsxBytes(visible()),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','xlsx'));
}
function installApp(){
  const btn=document.getElementById('install'),help=document.getElementById('install-help'),instructions=document.getElementById('install-instructions');
  if(!btn||!help)return;
  let prompt=null;
  const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const showHelp=()=>{
    const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    instructions.textContent=location.protocol==='file:'?'A instalação está disponível no endereço web publicado, via HTTPS.':ios?'No Safari, toque em Compartilhar e selecione “Adicionar à Tela de Início”. Depois toque em Adicionar.':'Abra o menu do navegador e escolha “Instalar aplicativo” ou “Adicionar à tela inicial”, se disponível. No Android, recomendamos o Chrome.';
    if(typeof help.showModal==='function')help.showModal();else window.alert(instructions.textContent);
  };
  if(standalone())btn.hidden=true;
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;btn.hidden=false;});
  window.addEventListener('appinstalled',()=>{prompt=null;btn.hidden=true;});
  btn.addEventListener('click',async()=>{if(!prompt){showHelp();return;}const current=prompt;prompt=null;try{await current.prompt();const result=await current.userChoice;if(result.outcome==='accepted')btn.hidden=true;}catch{showHelp();}});
  if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
if(typeof document!=='undefined'){mount();installApp();}
if(typeof module!=='undefined')module.exports={parseBR,formatBR,splitTotal,makeAmounts,simulate,csvText,xlsxBytes};
