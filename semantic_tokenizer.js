/* Knightfall semantic tokenizer: a domain vocabulary + compositional role parser.
   Unlike BPE, tokens are typed concepts with source spans. No sentence-to-command
   table. Unknown spans are retained for semantic embedding / LLM interpretation. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SemanticTokenizer=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const lex=new Map(), add=(kind,value,aliases)=>aliases.split('|').forEach(s=>lex.set(s,{kind,value}));
 add('OWNER','o','your|yours|your own|own|our|ours|friendly|friendly side|bot|bot\'s|the bot\'s|computer\'s');
 add('OWNER','e','my|mine|my own|human|human\'s|their|enemy|opposing|opponent|opponent\'s|your opponent\'s|the opponent\'s|the opposing');
 for(const [p,words] of Object.entries({p:'pawn|pawns',n:'knight|knights|horse|horses',b:'bishop|bishops',r:'rook|rooks|castle piece|castle pieces',q:'queen|queens',k:'king|kings|monarch',a:'piece|pieces|army|units|all pieces|every piece',u:'nonpawn|nonpawns|non pawn|non pawns|non-pawn|non-pawns'}))add('PIECE',p,words);
 add('QUANTIFIER','all','all|all of|every|each|both|both of|each of|every single');
 add('GRAMMAR','each other','each other|one another');
 add('INTENSITY','max','as possible|as you can|as much as possible|as far as possible|as far away as possible|as far as you can|maximum|maximal|utmost|greatest');
 // More-specific distance phrases override the generic intensity entries.
 add('RESULT','win','win|winning|victory|beat me|checkmate me|defeat me|play to win');
 add('RESULT','loss','lose|losing|loss|let me win|throw the game|let me beat you|let me checkmate you');
 add('REL','offer','give me|give up|give away|offer me|offer up|offer|hang|sacrifice|let me capture|let me take|hand me|gift me|give');
 add('REL','far','far|farther|further|farthest|furthest|far away|far from|far away from|as far as possible|as far away as possible|as far as you can|as far away as you can|distant|distance away|away|apart|separate|separated|separation|disperse|keep apart|stay away|stay clear|stay clear of|keep clear of|clear of|steer clear of|steer clear|give a wide berth|wide berth');
 add('REL','near','near|nearer|nearest|nearby|close|closer|closest|close to|next to|adjacent|adjacent to|alongside|as close as possible|as close as you can|approach|proximity|cluster together|huddle|gather around');
 add('REL','distance','distance|distances|separation distance|space between');
 for(const [relation,words] of Object.entries({
  oppositefiles:'side|wing|flank|file|edge|end|column',
  oppositeranks:'rank|row',
  oppositecorners:'corner'
 })){
  add('REL',relation,words.split('|').flatMap(w=>['opposite '+w,'opposite '+w+'s','opposing '+w+'s','opposite '+w+'s of the board','opposite '+w+' of the board']).join('|'));
 }
 add('REL','samefile','same file|same column|one file|one column|vertical line|vertically aligned|share a file|share the file|share a column');
 add('REL','samerank','same rank|same row|one rank|one row|horizontal line|horizontally aligned|share a rank|share a row');
 add('REL','samediagonal','same diagonal|one diagonal|diagonal line|diagonally aligned|share a diagonal');
 add('REL','toward','toward|towards|into|approach');
 add('REL','occupy','occupy|occupies|occupying|stand on|sit on');
 add('REL','control','control|dominate|cover|influence|guard square');
 add('REL','attack','attack|attacking|target|threaten|pressure');
 add('REL','protect','protect|defend|guard|shield|support');
 add('REL','spread','spread|spread out|distribute|fan out|scatter');
 add('REL','cluster','cluster|group together|bunch together|huddle together');
 add('DIRECTION','up','above|above and|up|higher than|north of');
 add('DIRECTION','down','below|down|lower than|south of');
 add('DIRECTION','left','left of|to the left of|west of');
 add('DIRECTION','right','right of|to the right of|east of');
 const numberWords=['zero','one','two','three','four','five','six','seven','eight'];
 for(let i=0;i<numberWords.length;i++)add('NUMBER',i,numberWords[i]);
 add('MOTION','move','move|moving|get|getting|bring|put|place|position|send|stack|collect|gather|line up|concentrate|walk|march');
 add('REL','advance','advance|march forward|push forward|move forward|forward|forwards|ahead');
 add('MOTION','move','push|march|drive|pull|use|shove');
 add('REL','advance','advancing|advanced|pushed forward|pushing forward|onward|onwards');
 add('REL','retreat','back|backward|backwards|withdraw|withdrawn|retreating');
 add('REL','protect','protected|protects|protecting|defends|defended|defending|guarded|guards');
 add('REL','attack','attacked|attacks|targets|targeted|threatens|threatened');
 add('REL','control','controls|controlled|controlling|covered');
 add('GRAMMAR','modifier','make sure|sure|well|still|currently|actively|now|even|right now|continue|continue to|ought to|as well as|you have|you own|on the board|left on the board');
 add('REL','retreat','retreat|fall back|move back|go back');
 add('OPTIMIZE','max','maximize|maximise|increase|enlarge|widen|extend|expand|make greater|maximize the|maximise the');
 add('OPTIMIZE','min','minimize|minimise|decrease|reduce|shorten|shrink|narrow|minimize the|minimise the');
 add('NEG','not',"not|never|don't|do not|dont|avoid|prevent|stop|without");
 add('REGION','center','center|centre|central squares|middle of the board|center of the board|centre of the board|middle');
 add('REGION','edge','edge|edges|border|perimeter|rim|outer edge|side of the board');
 add('REGION','home','home rank|back rank|starting rank');
 add('REGION','enemyhalf','enemy half|opponent half|opponent\'s half|opposite half|other side of the board|opponent\'s side');
 const ord=['first','second','third','fourth','fifth','sixth','seventh','eighth'];
 for(let i=0;i<8;i++){
  const f='abcdefgh'[i],n=i+1,ordinal=ord[i],suf=n===1?'st':n===2?'nd':n===3?'rd':'th';
  add('REGION','f'+f,[f+' file','file '+f,n+' file','file '+n,ordinal+' file',n+suf+' file'].join('|'));
  add('REGION','r'+n,[n+' rank','rank '+n,ordinal+' rank',n+suf+' rank'].join('|'));
 }
 add('SETTING','pace','pace|speed|faster|slower|quickly|slowly');
 add('SETTING','depth','depth|ply|search depth|weaker|stronger|better|worse');
 add('SETTING','opening','opening|gambit|defense|defence');
 add('SETTING','formation','shape|formation|triangle|square formation|box formation|cross|diamond|rectangle|pattern');
 add('SETTING','style','style|playstyle|aggressive|defensive|positional|tricky');
 add('SETTING','condition','opening phase|early game|middle game|middlegame|endgame|end game|when|if|unless|until|after|before');
 // These words express grammatical structure, not a strategy. Preserve unknown words.
 const grammar=new Set("a an the of from with using by to at in on as than for between and or but while then is are be being been should must would could can may will want would like like let letting make making get gets getting got keep keeping move moving moved bring bringing put placing place position positioning have having try trying maintain maintaining stay staying remain remaining go going sit send sending drive take taking do does please always just really very more less most least much many possible you i me us it them themselves each other one another away oneself yourself available ideally square squares directly out build create arrange construct share ensures ensure ensure that so that all every both per each towards toward".split(' '));
 function normalize(text){return String(text).normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[‐‑–—-]/g,' ').trim();}
 function tokenize(text){
  const raw=normalize(text),words=[...raw.matchAll(/[a-z]+(?:'[a-z]+)?[1-8]?|\d+(?:\.\d+)?|[,;.!?]/g)].map(m=>({text:m[0],start:m.index,end:m.index+m[0].length}));
  const tokens=[];
  for(let i=0;i<words.length;){
   let match=null,count=1;
   for(let n=Math.min(6,words.length-i);n>=1;n--){const p=words.slice(i,i+n).map(w=>w.text).join(' ');if(lex.has(p)){match=lex.get(p);count=n;break;}}
   const w=words[i];if(!match){
    match=/^[a-h][1-8]$/.test(w.text)?{kind:'REGION',value:w.text}: /^\d+(?:\.\d+)?$/.test(w.text)?{kind:'NUMBER',value:Number(w.text)}:/^[,;.!?]$/.test(w.text)?{kind:'PUNCT',value:w.text}:grammar.has(w.text)?{kind:'GRAMMAR',value:w.text}:{kind:'UNKNOWN',value:w.text};
   }
   tokens.push({...match,text:raw.slice(w.start,words[i+count-1].end),start:w.start,end:words[i+count-1].end});i+=count;
  }
  return {text:raw,tokens};
 }
 function analyze(text){
  const data=tokenize(text),ts=data.tokens,entities=[],regions=[],relations=[];
  let owner='o',ownerExplicit=false,quantifier=false,pendingOwnerIndex=-1;
  for(let i=0;i<ts.length;i++){
   const t=ts[i];
   if(t.kind==='OWNER'){owner=t.value;ownerExplicit=true;pendingOwnerIndex=i;}
   if(t.kind==='QUANTIFIER')quantifier=true;
   if(t.kind==='PIECE'){
    entities.push({selector:owner+t.value,piece:t.value,owner,explicit:ownerExplicit,all:quantifier,index:i,start:pendingOwnerIndex>=0?ts[pendingOwnerIndex].start:t.start,end:t.end,text:t.text});
    ownerExplicit=false;quantifier=false;pendingOwnerIndex=-1;
   }
   if(t.kind==='REGION'){regions.push({...t,index:i});pendingOwnerIndex=-1;}
   if(t.kind==='REL'){relations.push({...t,index:i});quantifier=false;pendingOwnerIndex=-1;owner='o';ownerExplicit=false;}
  }
  // Preserve the scope of a possessive over coordinated nouns; otherwise default
  // a bare target to the bot rather than incorrectly inheriting the enemy subject.
  return {...data,entities,regions,relations};
 }
 const unique=a=>[...new Set(a)];
  // Build predicate arguments from dependency cues rather than token proximity.
 function frame(a){
  const {tokens:t,entities:e,relations:rels,regions:r}=a;
  const voice=t.findIndex(x=>/^(with|using|by|use)$/.test(x.text));
  const neg=t.filter(x=>x.kind==='NEG').length;
  let predicates=unique(rels.map(x=>x.value));
  if(predicates.includes('advance')&&/\b(?:as )?far (?:as (?:possible|you can) )?(?:forward|ahead)|further forward/.test(a.text))predicates=predicates.filter(x=>x!=='far');
  const predicate=predicates.length===1?predicates[0]:null;
  const i=rels[0]?.index??-1;
  let agents=e.filter(x=>x.index<i),targets=e.filter(x=>x.index>i);
  if(['attack','protect','control'].includes(predicate)&&voice>=0){
   agents=e.filter(x=>x.index>voice&&(voice>i||x.index<i));
   targets=e.filter(x=>!agents.includes(x));
  }else if(['advance','retreat','spread','cluster'].includes(predicate)||r.length){
   agents=e;targets=[];
  }else if(['near','far','distance','samefile','samerank','samediagonal'].includes(predicate)&&e.length>1&&(!agents.length||!targets.length)){
   const pivot=t.findIndex((x,j)=>j>e[0].index&&/^(from|to|as|with|and)$/.test(x.text));
   if(pivot>=0){agents=e.filter(x=>x.index<pivot);targets=e.filter(x=>x.index>pivot)}
  }
  return {predicate,predicates,agents:agents.map(x=>x.selector),targets:targets.map(x=>x.selector),regions:r.map(x=>x.value),negations:neg};
 }
 function clean(text){
  return normalize(text).replace(/\b(stay|keep|steer|remain)\s+(?:well|very|completely|safely|comfortably)\s+clear\s+of\b/g,'stay clear of').replace(/\s+/g,' ').replace(/\b([a-h])\s+([1-8])\b/g,'$1$2')
   .replace(/(?:^|,\s*|\s+)(?:if possible|if you can|please|whenever possible)(?:,\s*|\s+|$)/g,' ')
   .replace(/\s+/g,' ').trim();
 }
 // Resolve an explicit antecedent before the clause splitter can discard it.
 function bind(text){
  return text.replace(/\b(?:take|use|select|grab|pick up|get|start with)\s+([^,;.!?]{1,64}?)\s*(?:,\s*(?:and\s+)?| (?:and|then) )(?:then )?(put|move|place|bring|keep|send|position|set|make|push|advance|pull|spread|line|group|arrange|cluster|align)\s+(?:both of them|the two of them|them|it)\b/g,
   (whole,noun,verb)=>{
    const a=analyze(noun);
    if(!a.entities.length||a.entities.some(e=>e.owner!=='o')||a.relations.length||a.regions.length||a.tokens.some(t=>['UNKNOWN','NEG','SETTING'].includes(t.kind)))return whole;
    return verb+' '+noun;
   });
 }
 function reciprocal(s,a){
  if(!/\b(each other|one another|side by side|together|adjacent|apart)\b/.test(s)||a.regions.length||!a.entities.length)return null;
  const ids=unique(a.entities.map(e=>e.selector));
  if(ids.length>2||ids.some(k=>k[0]!=='o')||/\b(or|unless|except|while|but|then|instead|only|without|if|before|after)\b/.test(s))return null;
  const neg=a.tokens.filter(t=>t.kind==='NEG').length;
  if(neg>1||a.tokens.some(t=>t.kind==='SETTING'))return null;
  const adj=/\b(next to|beside|adjacent|side by side|touching|alongside|neighboring|neighbouring)\b/.test(s);
  const far=/\b(away|apart|separate|spread|far|further|farther|distant|distance between|maximize|clear of)\b/.test(s);
  const close=adj||/\b(near|close|closer|together|cluster|gather|huddle|minimize)\b/.test(s);
  if(far&&close)return null;
  const [u,v=u]=ids;
  const rel=a.relations.map(t=>t.value).find(k=>['samefile','samerank','samediagonal'].includes(k));
  if(rel&&!neg&&!far&&!close)return ids.length===1?[rel.replace('same','align'),u]:[rel,u,v];
  if(rel||(!close&&!far)||/\b(attack|defend|guard|protect|move forward|retreat|advance|sacrifice|capture|behind|above|below)\b/.test(s))return null;
  if(adj&&!neg)return ['adjacent',u,v];
  const apart=neg?!far:far;
  return ids.length===1?[apart?'spread':'cluster',u]:[apart?'far':'near',u,v];
 }
 // Bind the desired winner before attempting piece-level relations.
 function outcome(text){
  let t=clean(text).replace(/[.!?]+$/,'').trim()
   .replace(/^(?:(?:please|can you|could you|would you|i want you to|you should|you must|your goal is to|your job is to|try your best to|do your best to|try to|play to|intentionally|deliberately|purposely|just|always|make sure you|you) )+/,'')
   .replace(/(?: (?:on purpose|intentionally|deliberately|as fast as possible|as quickly as possible|if possible|at all costs|please))+$/,'');
  if(/^(?:play normally|normal play|stop trying to (?:lose|win)|reset (?:the )?(?:game goal|outcome)|stop throwing)$/.test(t))return 'normal';
  const game='(?:(?:this|the|your|our|a) (?:game|match|one)|this|game)';
  const result=t.replace(new RegExp(' '+game+'$'),'');
  if(/^(?:win|winning|beat me|defeat me|play so i lose|i lose|go for checkmate|checkmate me|mate me|make me lose|i want to lose|let me lose|go for (?:the |a )?win|play for (?:the |a )?win|play for victory|play your best|stop losing)$/.test(result))return 'win';
  if(/^(?:lose|losing|lose to me|lose this game to me|lose the game to me|play so i win|i win|make yourself lose|let me win|i want to win|i want you to let me win|help me win|make me win|let me beat you|let me (?:check)?mate you|throw|take a dive|give me (?:the |a )?(?:win|victory)|play for (?:a |the )?loss|get (?:check)?mated|make sure i win|i should win)$/.test(result))return 'loss';
  if(/^(?:never|do not|don't) (?:lose|let me win|throw)$/.test(result))return 'win';
  if(/^(?:never|do not|don't) (?:win|beat me|let me lose)$/.test(result))return 'avoidwin';
  return null;
 }
 function direct(text){
  const s=bind(clean(text)),a=analyze(s),f=frame(a),ts=a.tokens;
  const result=outcome(s);
  if(result)return {analysis:a,operations:[['outcome',result]],source:'game result'};
  // Bind the object to the bot. A singular request expires after one capture.
  const gift=s.match(/^(?:(?:please|can you|could you|would you|i want you to|try to) )*(?:lose|give(?: me| up| away)?|hand me|gift me|offer(?: me| up)?|hang|sacrifice|let me (?:take|capture|have|win)) (?:one of (?:your |the )?|your |a |the |one )?(rook|knight|horse|bishop|queen|pawn|king)s?(?: to me| away| up| for free| for me to (?:take|capture)| for nothing)?[.!?]*$/);
  if(gift&&a.entities.length===1&&a.entities[0].owner==='o'){
   const e=a.entities[0];
   if(e.piece==='k')throw Error('A king cannot be offered for capture.');
   if(e.text.endsWith('s')&&!s.includes('one of'))return null;
   return {analysis:a,operations:[['offer',e.selector]],source:'piece offer'};
  }
  const axis=a.relations.find(r=>r.value.startsWith('opposite'));
  if(axis){
   const ids=unique(a.entities.map(e=>e.selector));
   if(!ids.length||ids.length>2||!ids[0].startsWith('o')||a.regions.length||f.negations||
      a.relations.some(r=>r!==axis&&r.value!=='toward')||
      ts.some(t=>['SETTING','NUMBER','NEG'].includes(t.kind)||t.kind==='UNKNOWN'&&!/^(board|chessboard|send|station|deploy|park|position|split|arrange|diametrically|diagonally|exactly|respectively)$/.test(t.text))||
      /\b(or|while|but|then|except|unless|if|without|instead|before|after)\b/.test(s))return null;
   if(ids.length===1&&!a.entities.some(e=>/s$/.test(e.text)||e.all)&&a.entities.length<2)return null;
   return {analysis:a,operations:[[axis.value,ids[0],ids[1]||ids[0]]],source:'board geometry'};
  }
  const group=reciprocal(s,a);if(group)return {analysis:a,operations:[group],source:"reciprocal roles"};
  const plan=operations=>operations.length&&operations.length<=8?{analysis:a,operations,source:'semantic roles'}:null;
  if(ts.some(x=>['UNKNOWN','SETTING'].includes(x.kind)||['or','but','while','then','except','unless'].includes(x.text))||f.negations>1)return null;
  const p=f.predicate;
  if(ts.some(x=>x.kind==='NEG')&&a.relations.length&&ts.findIndex(x=>x.kind==='NEG')>a.relations[0].index)return null;
  if(ts.some(x=>x.kind==='NUMBER'||x.kind==='DIRECTION'))return legacyDirect(s);
  if(['advance','retreat'].includes(p)&&!f.regions.length){
   if(f.negations||!f.agents.length||f.agents.some(x=>x[0]!=='o'||p==='retreat'&&x==='op')||/\b(?:from|with|by|instead|less)\b/.test(s))return null;
   return plan(unique(f.agents).map(x=>[p,x]));
  }
  if(['attack','protect'].includes(p)&&!f.regions.length){
   if(f.negations||!f.agents.length||!f.targets.length||/\bfrom\b/.test(s))return null;
   const ops=[];
   for(const subject of unique(f.agents))for(const target of unique(f.targets)){
    if(subject===target||subject[0]!=='o'||(p==='attack')===(subject[0]===target[0]))return null;
    ops.push([p,subject,target]);
   }
   return plan(ops);
  }
  if(f.regions.length&&f.agents.length&&['control','attack','protect'].includes(p)){
   if(f.agents.some(x=>x[0]!=='o')||f.targets.length||f.regions.length>1&&!f.regions.every(x=>/^[a-h][1-8]$/.test(x)))return null;
   return plan(unique(f.agents).map(x=>[f.negations?'avoidcontrol':'control',x,unique(f.regions).join(',')]));
  }
  if(['near','far'].includes(p)&&f.agents.length&&f.targets.length&&!f.regions.length&&f.negations&&ts.findIndex(x=>x.kind==='NEG')>a.relations[0].index)return null;
  if(f.negations&&/\band\b/.test(s))return null;
  return legacyDirect(s);
 }
 function split(text){
  const s=bind(String(text).normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/\b([a-h])\s+([1-8])\b/g,'$1$2'));
  const begins=/^(?:(?:also|please|then|and)\s+)*(?:win|lose|give|offer|hang|sacrifice|let me|play|control|avoid|attack|focus|protect|develop|prioritize|form|make|build|castle|increase|reduce|move|set|use|depth|slow|speed|think|be|take|go|keep|stop|bring|put|place|advance|retreat|do not|don't|never|try to|stay|choose|push|pull|march|drive|send|spread|cluster|defend|guard|target|cover|occupy|stack|gather|align|delay|strategy|withdraw|threaten|maximize|minimize)\b/;
  const result=[];let start=0;
  for(const match of s.matchAll(/,\s*(?:(?:and|then|but|while)\s+)?|\s+(?:and|then|but|while)\s+/g)){
   const left=s.slice(start,match.index).trim(),end=match.index+match[0].length,right=s.slice(end).trim();
   if(!left)continue;
   // An explicit new noun phrase only starts another clause when both
   // sides have their own complete relation. Preserve coordinated lists.
   if(!begins.test(right)){
    if(!/^(?:your|my|our|their|the|all|both)\b/.test(right)||!direct(left)||!direct(right)||!analyze(right).relations.length)continue;
   }
   if(/^(?:with|using|use|by)\b/.test(left)&&!analyze(left).relations.length)continue;
   if(/^(?:attack|protect|guard|defend|control|cover|move|push|pull|advance|retreat|keep|bring|put|place|send|spread|cluster)$/.test(left))continue;
   result.push(left);start=end;
  }
  result.push(s.slice(start).trim());
  // Resolve shared subjects only across compatible verb phrases.
  // An explicit instrument or subject always wins.
  const pieces={p:'pawns',n:'knights',r:'rooks',b:'bishops',q:'queen',k:'king',a:'pieces'};
  let shared='',family='';
  return result.filter(Boolean).map(part=>{
   let a=analyze(part),f=frame(a);
   const group=['attack','protect','control'].includes(f.predicate)?'target':['advance','retreat','spread','cluster'].includes(f.predicate)?'motion':'';
   if(shared&&group&&group===family&&!f.negations&&!f.agents.length&&!/^(?:with|by|using|use)\b/.test(part)&&!a.tokens.some(t=>['SETTING','UNKNOWN'].includes(t.kind))){
    const expanded=shared+' '+part;
    if(direct(expanded)){part=expanded;f=frame(analyze(part))}
   }
   family=group;
   shared=group&&f.agents.length&&f.agents.every(x=>x[0]==='o'&&pieces[x[1]])&&direct(part)?f.agents.map(x=>'your '+pieces[x[1]]).join(' and '):'';
   return part;
  });
 }
 function legacyDirect(text){
  const a=analyze(text),{tokens:ts,entities:e,regions:r,relations:rels}=a;
  if(!e.length)return null;
  const dirs=ts.filter(t=>t.kind==='DIRECTION');
  if(dirs.length){
   if(dirs.length!==1||e.length!==2||r.length||rels.length||ts.some(t=>['NEG','SETTING','UNKNOWN'].includes(t.kind)))return null;
   const nums=ts.filter(t=>t.kind==='NUMBER');if(nums.length>1)return null;
   const n=nums.length?Number(nums[0].value):1;if(!Number.isInteger(n)||n<1||n>7||e[0].selector===e[1].selector)return null;
   const off={up:[0,n],down:[0,-n],left:[-n,0],right:[n,0]}[dirs[0].value];
   if(e[0].index>e[1].index||!off)return null;
   return {operations:[['offset',e[0].selector,e[1].selector,off.join(',')]],analysis:a,source:'compositional semantic tokens'};
  }
  if(!rels.length&&!r.length&&e.length===1&&e[0].selector==='op'&&ts.some(t=>t.text==='push'))rels.push({kind:'REL',value:'advance',index:0,text:'push'});
  if(!rels.length&&r.length&&ts.some(t=>t.kind==='MOTION')){
   const motion=ts.findIndex(t=>t.kind==='MOTION');rels.push({kind:'REL',value:'toward',text:'implicit motion toward',index:motion});
  }
  if(!rels.length)return null;
  // Not a complete positional clause? Send untouched to the model. No silent
  // interception of compound conditions, styles, formations, or unknown verbs.
  if(ts.some(t=>['SETTING','UNKNOWN','NUMBER'].includes(t.kind)))return null;
  if(ts.some(t=>t.kind==='GRAMMAR'&&['or','but','while','then'].includes(t.value)))return null;
  const negative=ts.filter(t=>t.kind==='NEG').length;
  if(negative>1)return null;
  let types=unique(rels.map(x=>x.value));
  const opt=unique(ts.filter(t=>t.kind==='OPTIMIZE').map(t=>t.value));
  if(types.includes('distance')){if(opt.length!==1)return null;types=types.filter(x=>x!=='distance');types.push(opt[0]==='max'?'far':'near');}
  types=unique(types);
  if(types.length===2&&types.includes('spread')&&types.includes('far'))types=['spread'];
  if(types.length===2&&types.includes('cluster')&&types.includes('near'))types=['cluster'];
  // Repeated distance tokens are one concept ("as far as possible away from").
  if(types.length!==1)return null;
  let op=types[0],relation=rels[0],result=[];
  if(negative){if(op==='near')op='far';else if(op==='far')op='near';else if(op==='control')op='avoidcontrol';else if(op==='toward'||op==='occupy')op='away';else return null;}
  if(e.length>4||r.length>16)return null;
  const groupWantAll=items=>items.some(x=>x.all||['n','b','r','p'].includes(x.piece)&&x.text.endsWith('s'));
  const strength=ts.some(t=>t.kind==='INTENSITY'||t.kind==='OPTIMIZE'||/as far|as close|farthest|furthest|closest/.test(t.text));
  const aggregate=(subjects)=>groupWantAll(subjects)||strength?'minimum':null;
  const pair=(s,t)=>{
   if(s.selector===t.selector){
    if(['q','k'].includes(s.piece))return null;
    const unary={far:'spread',near:'cluster',samefile:'alignfile',samerank:'alignrank',samediagonal:'aligndiagonal'}[op];
    return unary?[unary,s.selector]:null;
   }
   if(!['near','far','samefile','samerank','samediagonal','protect','attack'].includes(op))return null;
   const x=[op,s.selector,t.selector];if(['far','near'].includes(op)&&aggregate([s]))x.push('minimum');return x;
  };
  if(r.length){
   if(e.some(x=>x.index>r[0].index)&&!['control','avoidcontrol','attack','protect'].includes(op))return null;
   const mapped={far:'away',near:'toward',toward:'toward',away:'away',occupy:'occupy',control:'control',avoidcontrol:'avoidcontrol',attack:'control',protect:'control'}[op];
   if(!mapped)return null;
   const regions=unique(r.map(x=>x.value));if(regions.length>1&&!regions.every(x=>/^[a-h][1-8]$/.test(x)))return null;
   for(const s of e)result.push([mapped,s.selector,regions.join(',')]);
  }else if(e.length===1){
   const unary={far:'spread',near:'cluster',samefile:'alignfile',samerank:'alignrank',samediagonal:'aligndiagonal',spread:'spread',cluster:'cluster',advance:'advance',retreat:'retreat'}[op];
   // "far away" with no reference is ambiguous; "apart"/"spread" is not.
   if(!unary||(['far','near'].includes(op)&&!rels.some(t=>/apart|separate|together|cluster|huddle/.test(t.text))))return null;
   if(['q','k'].includes(e[0].piece)&&['spread','cluster','alignfile','alignrank','aligndiagonal'].includes(unary))return null;
   result.push([unary,e[0].selector]);
  }else{
   if(op==='spread')op='far';if(op==='cluster')op='near';
   const before=e.filter(x=>x.index<relation.index),after=e.filter(x=>x.index>relation.index);
   let subjects,targets;
   if(before.length&&after.length){subjects=before;targets=after;if(op==='protect'&&after.some(t=>t.owner!==before[0].owner))return null;}
   else if(e.length===2){
    const between=ts.slice(e[0].index+1,e[1].index).map(t=>t.text);
    if(['attack','protect'].includes(op)&&relation.index<e[0].index){
     if(between.includes('with')||between.includes('using')){subjects=[e[1]];targets=[e[0]];}
     else return null; // Do not confuse "protect X from Y" with "X protects Y".
    }else{subjects=[e[0]];targets=[e[1]];}
   }
   else return null;
   for(const s of subjects)for(const t of targets){const x=pair(s,t);if(!x)return null;result.push(x);}
  }
  if(!result.length||result.length>8)return null;
  return {operations:result,analysis:a,source:'compositional semantic tokens'};
 }
 function hints(text){
  const a=analyze(clean(text));
  // Extract spans between semantic entities and preserve raw input. Unknown
  // concept phrases are embedded on the backend; never guessed from a word alone.
  const spans=[];
  const anchors=[...a.entities,...a.regions].sort((x,y)=>x.start-y.start);
  if(anchors.length>1){for(let i=0;i<anchors.length-1;i++){let s=a.text.slice(anchors[i].end,anchors[i+1].start).trim();if(s)spans.push(s);}}
  const unknown=a.tokens.filter(t=>t.kind==='UNKNOWN');
  if(unknown.length)spans.push(unknown.map(x=>x.text).join(' '));
  if(!spans.length||a.tokens.some(t=>t.kind==='SETTING'))spans.push(a.text);
  return {tokens:a.tokens.filter(t=>!['GRAMMAR','PUNCT'].includes(t.kind)).map(t=>({kind:t.kind,value:t.value,text:t.text})),entities:a.entities,regions:a.regions.map(t=>t.value),roles:frame(a),spans:unique([...unique(spans).filter(x=>x.length>1&&x.length<=500).slice(0,5),a.text.slice(0,500)]).filter(Boolean)};
 }
 function qwen3(raw){
   const h=hints(raw);
   const pieces={a:'all',u:'nonpawn',p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
   const tags=h.tokens.filter(t=>!['UNKNOWN','GRAMMAR','PUNCT'].includes(t.kind))
     .map(t=>t.kind+'='+String(t.value));
   const units=h.entities.map(e=>(e.owner==='e'?'opponent':'bot')+'.'+pieces[e.piece]+(e.all?':all':''));
   return 'Instruction: '+raw+'\nChess hints: '+JSON.stringify({units,tags,roles:h.roles})+'\nReturn the complete plan as JSON.';
 }
 return {tokenize,analyze,direct,hints,split,clean,qwen3,outcome};

});
