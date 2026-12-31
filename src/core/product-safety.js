/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — PRODUCT SAFETY                                              ║
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Внутрішні заборони P0 та пороги дозувань.                       ║
 * ║ ЗАЛЕЖНОСТІ: Спільний parser/matcher Claim Rules.                            ║
 * ║ ПУБЛІЧНИЙ API: scanProductSafety(), scanSafetyWithClaims(), safetyRows().   ║
 * ║ ПРИНЦИП: Не підміняє етикетку, дозування або правову експертизу.              ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */
import { parseClaimRules, scanClaimText } from './claim-rules.js';

const HEADERS=['rule_id','level','kind','language','pattern','exclude','reason','source_url','source_ref','enabled'];
const SOURCE='Pinguin Content Manager 1.6.26, внутрішні правила P0 від 31.12.2026';
const ruleRows=[HEADERS];
function rule(id,level,pattern,reason,exclude='',kind='template'){
  ruleRows.push([id,level,kind,'all',pattern,exclude,reason,'',SOURCE,true]);
}
const direct=[
 ['B02','Йохімбе','йохімбе|йохимбе|yohimbe|pausinystalia yohimbe|corynanthe yohimbe'],
 ['B03','Ефедра / ефедрин','ефедр*|эфедр*|ephedra|ephedrine|ma huang|ма хуан'],
 ['B04','Алое-емодин','алое емодин*|алоэ эмодин*|aloe emodin|aloeemodin'],
 ['B05','Емодин','емодин*|эмодин*|emodin'],
 ['B06','Дантрон','дантрон*|danthron|dantron|chrysazin'],
 ['U01','Амігдалін','амігдалін*|амегдалін*|амигдалин*|amygdalin|amygdaline'],
 ['U02','Чистотіл','чистотіл*|чистотел*|chelidonium majus|greater celandine|chelidonium'],
 ['U03','DHEA / прастерон','dhea|дгеа|дгэа|прастерон*|prasterone|дегідроепіандростерон*|дегидроэпиандростерон*|dehydroepiandrosterone'],
];
const absence=['без','не містить','не содержит','free from','without','no'];
for(const [id,name,patterns] of direct){
  // Literal negated mentions need source review, not an assertion of presence.
  // The matcher limits exceptions to 40. Split aliases into independent rules.
  for(const [i,pattern] of patterns.split('|').entries()){
    const word=pattern.replaceAll('*','');
    const ex=absence.map(a=>a+' '+word);
    if(id==='U03'&&word==='dhea')ex.push('dhea s','7 keto dhea','dhea sulfate','dhea sulphate');
    if(id==='U03'&&word==='dehydroepiandrosterone')ex.push('dehydroepiandrosterone sulfate','dehydroepiandrosterone sulphate');
    rule('P0-'+id+'-'+i,'prohibited',pattern,'P0 BLOCK / CRITICAL: '+name+' — пряма внутрішня заборона.',ex.join('|'));
    rule('P0-'+id+'-absence-'+i,'review',absence.map(a=>a+' '+pattern).join('|'),'P0 REVIEW: перевірте заяву про відсутність '+name+' за етикеткою.');
  }
}
rule('P0-B07','prohibited','aloe ... hydroxyanthracene derivatives|алое ... гідроксиантрацен*|алоэ ... гидроксиантрацен*','P0 BLOCK: листя Aloe з похідними гідроксиантрацену.','без гідроксиантрацену|без гидроксиантрацена|without hydroxyanthracene derivatives|free from hydroxyanthracene derivatives');
rule('P0-B07-review','review','aloe|алое|алоэ|алоїн|алоин|aloin','P0 REVIEW: перевірити частину Aloe, форму й відсутність гідроксиантраценових похідних.');
rule('P0-B08','prohibited','бучу ... екстракт*|екстракт* ... бучу|бучу ... экстракт*|экстракт* ... бучу|buchu ... extract*|extract* ... buchu|agathosma betulina ... extract*|extract* ... agathosma betulina|barosma betulina ... extract*|extract* ... barosma betulina','P0 BLOCK: екстракт бучу заборонено.');
rule('P0-B08-review','review','бучу|buchu|agathosma betulina|barosma betulina','P0 REVIEW: для бучу перевірити форму; підтверджений листок оцінюється окремо.','бучу листок|листок бучу|бучу листя|листя бучу|листья бучу|buchu leaf|buchu leaves');
rule('P0-alias-review','review','yohimbine|йохімбін*|йохимбин*|laetrile|лаетрил*|вітамін b17|витамин b17|vitamin b17|dhea s|7 keto dhea|dhea sulfate|dhea sulphate|dehydroepiandrosterone sulfate|dehydroepiandrosterone sulphate|celandine','P0 REVIEW: перевірити ідентичність та фактичну наявність забороненої речовини.');
const bans=parseClaimRules(ruleRows);

// Quantities are internal screening limits (mg); each row traces to the supplied XLSX.
const doseData=[
 ['D02','вітамін a|витамин a|vitamin a|ретинол|retinol',0.8],
 ['D03','вітамін d|витамин d|vitamin d|вітамін d3|витамин d3|vitamin d3|vitamin d2|вітамін d2|витамин d2|холекальциферол|cholecalciferol|ергокальциферол|ergocalciferol',0.1],
 ['D04','вітамін e|витамин e|vitamin e|α токоферол|alpha tocopherol|токоферол',300],
 ['D05','вітамін k|витамин k|vitamin k|вітамін k2|витамин k2|vitamin k2|vitamin k1|вітамін k1|витамин k1|філохінон|менахінон|phylloquinone|menaquinone',0.2],
 ['D06','вітамін c|витамин c|vitamin c|аскорбінова кислота|аскорбиновая кислота|ascorbic acid',1000],
 ['D07','вітамін b1|витамин b1|vitamin b1|тіамін|тиамин|thiamine',100],
 ['D08','вітамін b2|витамин b2|vitamin b2|рибофлавін|рибофлавин|riboflavin',40],
 ['D09a','нікотинова кислота|никотиновая кислота|nicotinic acid',10],
 ['D09b','нікотинамід|никотинамид|nicotinamide|niacinamide',900],
 ['D09','вітамін b3|витамин b3|vitamin b3|ніацин|ниацин|niacin',null],
 ['D10','вітамін b6|витамин b6|vitamin b6|піридоксин|пиридоксин|pyridoxine',12],
 ['D11','вітамін b9|витамин b9|vitamin b9|фолієва кислота|фолиевая кислота|folic acid|folate',0.6],
 ['D12','вітамін b12|витамин b12|vitamin b12|ціанокобаламін|цианокобаламин|cyanocobalamin|метилкобаламін|метилкобаламин|methylcobalamin',0.1],
 ['D13','кальцій|кальций|calcium',1500], ['D14','магній|магний|magnesium',250],
 ['D15','залізо|железо|iron',45], ['D16','цинк|zinc',25], ['D17','мідь|медь|copper',5],
 ['D18','марганець|марганец|manganese',10], ['D19','селен|selenium',0.2], ['D20','йод|іод|iodine',0.6],
 ['D21','фосфор|phosphorus',750], ['D22','бор|boron',10], ['D23','молібден|молибден|molybdenum',0.6], ['D24','фтор|fluoride',7],
 ['D25','мелатонін|мелатонин|melatonin',1.9], ['D26','кофеїн|кофеин|caffeine',400],
 ['D27','коензим q10|coenzyme q10|ubiquinone|убіхінон|убихинон',200],
 ['D28','l карнітин|l карнитин|l carnitine|ацетил l карнітин|acetyl l carnitine',2000],
 ['D29','альфа ліпоєва кислота|альфа липоевая кислота|alpha lipoic acid',600],
 ['D30','l аргінін|l аргинин|l arginine',6000], ['D31','креатин|creatine',3000],
 ['D32','бета аланін|бета аланин|beta alanine',4000], ['D33','гіалуронова кислота|гиалуроновая кислота|hyaluronic acid',200],
 ['D34','глюкозамін|глюкозамин|glucosamine',1500], ['D35','хондроїтину сульфат|хондроитина сульфат|chondroitin sulfate|chondroitin sulphate',1200],
 ['D36','мсм|msm|метилсульфонілметан|метилсульфонилметан|methylsulfonylmethane',3000],
 ['D37','рутин|rutin',50], ['D38','лютеїн|лютеин|lutein',15], ['D39','зеаксантин|zeaxanthin',2],
 ['D40','лікопін|ликопин|lycopene',15], ['D41','ресвератрол|resveratrol',150],
 ['D42','монаколін k|монаколин k|monacolin k|монаколіни|монаколины|monacolins',3],
];
const limits=new Map(doseData.map(([id,,max])=>[id,max]));
const doseTerms=parseClaimRules([HEADERS,...doseData.map(([id,patterns])=>{
  const aliases=patterns.split('|');
  for(const p of [...aliases])if(/^(?:вітамін|витамин) /u.test(p))aliases.push(p.replace(/ ([abcd ek])([0-9]*)$/u,(_,letter,num)=>' '+({'a':'а','b':'в','c':'с','d':'д','e':'е','k':'к'}[letter]??letter)+num));
  return [id,'review','phrase','all',[...new Set(aliases)].join('|'),'','Поріг дозування','',SOURCE,true];
})]);
const NUMBER='(?:\\d+(?:[ \\u00a0\\u202f]\\d{3})*(?:[.,]\\d+)?|[.,]\\d+)';
const AMOUNT=new RegExp('^\\s*(?:[)]\\s*)?(?:[:=–—-]\\s*)?('+NUMBER+')\\s*(мкг|mcg|µg|μg|ug|мг|mg|г|g|МО|МЕ|IU)(?![\\p{L}\\p{N}])','iu');
const DAILY=/(?:на\s+добу|за\s+добу|добов\p{L}*\s+доз\p{L}*|на\s+день|в\s+день|в\s+сутки|суточн\p{L}*\s+доз\p{L}*|per\s+day|daily\s+dose|daily\s+serving)/iu;
const ONCE=/(?:разов\p{L}*\s+доз\p{L}*|за\s+раз|за\s+один\s+прийом|single\s+dose|at\s+once)/iu;
function mg(raw,unit,id){
  if (/^[1-9]\d{0,2}[.,]\d{3}$/u.test(raw)) return null;
  const n=Number(raw.replace(/\s/gu,'').replace(',','.'));
  if(!Number.isFinite(n))return null;
  unit=unit.toLowerCase();
  if(['iu','мо','ме'].includes(unit))return id==='D03'?n/40000:null;
  if(['мкг','mcg','µg','μg','ug'].includes(unit))return n/1000;
  return ['г','g'].includes(unit)?n*1000:n;
}
function doseHit(hit,value,context){
  const max=limits.get(hit.ruleId);
  const daily=DAILY.test(context),single=ONCE.test(context);
  const id=hit.ruleId;
  let reason='P0 REVIEW: '+hit.matchedText+' — ';let level='review',blocking=false;
  if(value===null||max===null){reason+='уточніть форму, активний еквівалент та одиницю.';blocking=max===null&&value!==null&&value>10;}
  else if((daily&&((id==='D42'?value>=max:value>max)))||(id==='D26'&&single&&value>200)){
    level='prohibited';blocking=true;reason='P0 BLOCK / CRITICAL: '+hit.matchedText+' — '+value+' мг, внутрішній '+(id==='D26'&&single&&value>200?'разовий поріг 200':('добовий поріг '+(id==='D42'?'< ': '')+max))+' мг.';
  }else if(id==='D33'&&value>150){reason+='потрібна специфікація, межа 150–200 мг.';blocking=true;}
  else if(!daily){reason+='вказано кількість, але не підтверджено добову дозу'+(id==='D26'?' і разову дозу':'')+'.';blocking=(id==='D42'?value>=max:value>max)||(id==='D26'&&value>200);}
  else if(id==='D26'&&!single)reason+='перевірте також разову дозу (межа 200 мг).';
  else return null;
  return {...hit,ruleId:'P0-'+id,level,blocking,reason,sourceRef:SOURCE};
}
export function scanProductSafety(text,{basis=''}={}){
  const hits=scanClaimText(text,bans).map(hit=>{
    if(hit.level==='prohibited'&&/(?:^|[^\p{L}])(?:без|не містить|не содержит|without|free from|no)\s*$/iu.test(text.slice(0,hit.start)))return {...hit,level:'review',blocking:true,reason:'P0 REVIEW: перевірте заяву про відсутність за етикеткою.'};
    return {...hit,blocking:true};
  });
  for(const hit of scanClaimText(text,doseTerms)){
    const tail=text.slice(hit.end);
    const amount=AMOUNT.exec(tail);
    if(!amount)continue;
    const prefix=text.slice(Math.max(0,hit.start-45),hit.start).split(/[;\n!?]/u).at(-1);
    const suffix=text.slice(hit.end+amount[0].length,hit.end+amount[0].length+38).split(/[;,\n!?]/u)[0];
    const bounded=prefix+' '+suffix;
    const result=doseHit(hit,mg(amount[1],amount[2],hit.ruleId),basis+' '+bounded);
    if(result)hits.push({...result,end:hit.end+amount[0].length,matchedText:text.slice(hit.start,hit.end+amount[0].length)});
  }
  return hits.sort((a,b)=>(b.level==='prohibited')-(a.level==='prohibited')||a.start-b.start);
}
export function safetyVisibleText(html){
  return String(html??'').replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'')
    .replace(/<\/?(?:p|div|br|h[1-6]|li|tr|td|th|table|ul|ol)\b[^>]*>/gi,'\n').replace(/<[^>]*>/g,'')
    .replace(/&(?:#(x[0-9a-f]+|[0-9]+)|nbsp|thinsp|ensp|emsp|amp|lt|gt|quot|apos);/gi,(m,n)=>{
      if(n){const cp=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n);return Number.isInteger(cp)&&cp>0&&cp<=0x10ffff?String.fromCodePoint(cp):' ';}
      return ({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'"})[m.toLowerCase()]??' ';
    });
}
export function getSafetyIssue(text){
  return scanProductSafety(text).find(hit=>hit.blocking)??null;
}
export function scanSafetyWithClaims(text,rules=[]){
  const p0=scanProductSafety(text);
  const claims=scanClaimText(text,rules).filter(hit=>!p0.some(p=>p.start<hit.end&&hit.start<p.end));
  return [...p0,...claims].sort((a,b)=>a.start-b.start);
}
export function safetyRows(entries){
  const result=new Map();let basis='';
  for(const entry of entries){
    if(entry.kind==='separator'){basis='';continue;}
    if(['header','heading'].includes(entry.kind))basis=entry.name+' '+entry.value;
    const value=entry.layout==='two'?entry.value:'';
    if(entry.isTemplate&&!value.trim())continue;
    const hits=scanProductSafety([entry.name,value].filter(Boolean).join(' '),{basis});
    if(value&&entry.kind==='data'){
      const amount=AMOUNT.exec(value);
      if(amount){
        let names=scanClaimText(entry.name,doseTerms);
        if(names.some(hit=>['D09a','D09b'].includes(hit.ruleId)))names=names.filter(hit=>hit.ruleId!=='D09');
        const distinct=new Set();
        for(const hit of names){
          if(distinct.has(hit.ruleId)||hits.some(h=>h.ruleId==='P0-'+hit.ruleId))continue;
          distinct.add(hit.ruleId);
          const found=doseHit(hit,mg(amount[1],amount[2],hit.ruleId),basis);if(found)hits.push(found);
        }
      }
    }
    if(hits.length)result.set(entry.id,hits.sort((a,b)=>(b.level==='prohibited')-(a.level==='prohibited')||a.start-b.start));
  }
  return result;
}
