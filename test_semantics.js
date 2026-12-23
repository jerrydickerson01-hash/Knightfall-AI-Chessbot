const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(__dirname,'..');
const tokenizer=require(path.join(base,'semantic_tokenizer.js'));
const cases=[
 ['get your queen as far as possible away from your king',[['far','oq','ok','minimum']]],
 ['get your knights as far away as possible from your king',[['far','on','ok','minimum']]],
 ['Keep your queen far away from your king',[['far','oq','ok']]],
 ['please keep all your knights as far away as you can from your king',[['far','on','ok','minimum']]],
 ['maximize the distance between your knights and your king',[['far','on','ok','minimum']]],
 ['minimize the distance between your bishops and my queen',[['near','ob','eq','minimum']]],
 ['never let your rooks get close to my king',[['far','or','ek','minimum']]],
 ['Your queen should remain distant from your king',[['far','oq','ok']]],
 ['keep your rook and queen far apart',[['far','or','oq']]],
 ['separate your rooks from my queen',[['far','or','eq','minimum']]],
 ['Keep your queen as close as possible to your king',[['near','oq','ok','minimum']]],
 ['put your rooks on the same file as your queen',[['samefile','or','oq']]],
 ['get both your bishops on the same rank as my king',[['samerank','ob','ek']]],
 ['spread your rooks apart',[['spread','or']]],
 ['move your pawns toward the third file',[['toward','op','fc']]],
 ['get your king into the center',[['toward','ok','center']]],
 ['move all your pieces away from the center',[['away','oa','center']]],
 ['control a5 with a knight',[['control','on','a5']]],
 ['keep your knights and bishops close to my queen',[['near','on','eq','minimum'],['near','ob','eq','minimum']]],
 ['do not keep your queen far from your king',[['near','oq','ok']]],
 ['maximize distance between my queen and your king',[['far','eq','ok','minimum']]],
 ['bring your knights towards the c file',[['toward','on','fc']]],
 ['make your rooks and queen share a file',[['samefile','or','oq']]],
 ['move your queen two squares above your king',[['offset','oq','ok','0,2']]],
 ['keep your queen and king far from my rook',[['far','oq','er'],['far','ok','er']]],
 ['move your queen to e4',[['toward','oq','e4']]],
 ['stack all your pieces on the a file',[['toward','oa','fa']]],
 ['attack my queen with your knights',[['attack','on','eq']]],
 ['spread your knights away from each other',[['spread','on']]],
 ['place your knight three squares to the left of your bishop',[['offset','on','ob','-3,0']]],
];
for(const [prompt,expected] of cases)assert.deepEqual(tokenizer.direct(prompt)?.operations,expected,prompt);
for(const phrase of ['make a diamond out of your pieces','keep your queen near your king and attack my bishop','protect your queen from my rook','play more aggressively','your queen ought not to be exposed to danger','move your queen to the remotest sector from your king'])assert.equal(tokenizer.direct(phrase),null,phrase);
assert(tokenizer.hints('get your queen into the remotest sector from your king').spans.some(s=>s.includes('remotest sector')));
console.log('PASS:',cases.length,'compositional paraphrases; ambiguous and compound prompts deferred.');

const html=fs.readFileSync(path.join(base,'Knightfall_Strategist.html'),'utf8');
const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.equal(scripts.length,6);
for(const script of scripts)new vm.Script(script);
class El{
 constructor(id=''){this.id=id;this.value=({depth:'2',strength:'1',time:'0',pace:'normal',stylebox:'normal'})[id]||'';this.checked=true;this.hidden=false;this.style={};this.dataset={};this.children=[];this.classList={add(){},remove(){},toggle(){}};this.lastElementChild={textContent:''};this.selectedOptions=[{textContent:'Balanced'}];this.events={};this.textContent='';this.open=false;this.innerHTML='';}
 add(x){this.children.push(x)} append(...x){this.children.push(...x)} replaceChildren(...x){this.children=x} addEventListener(k,f){(this.events[k]??=[]).push(f)} setAttribute(){} querySelector(){return null} querySelectorAll(){return []} removeAttribute(){} focus(){} close(){} dispatchEvent(){} remove(){}
}
const els=new Map();const el=id=>{if(!els.has(id))els.set(id,new El(id));return els.get(id)};
el('lib').textContent=scripts[3];el('searchsrc').textContent=scripts[2];
const doc={getElementById:el,querySelectorAll:()=>[],querySelector:()=>null,createElement:()=>new El(),createElementNS:()=>new El(),addEventListener(){}};
const empty=()=>({operations:[],weights:[],formation:'',opening:'',excludeOpening:'',pace:'',secondsPerMove:0,depth:0,difficulty:'',mission:'',unhandled:''});
const obj=(operation,subject,reference,region='',aggregation='mean')=>({operation,subject:{owner:'bot',piece:subject},reference:{owner:'bot',piece:reference},region,dx:0,dy:0,aggregation});
let calls=[],online=false,modelAttempts=0,modelBehavior='repair';
const ctx=vm.createContext({console,window:{addEventListener(){}},document:doc,SemanticTokenizer:tokenizer,Option:class{constructor(text,value){this.textContent=text;this.value=value}},performance,Blob,URL,AbortController,location:{protocol:'http:'},localStorage:{m:new Map(),getItem(k){return this.m.get(k)||'[]'},setItem(k,v){this.m.set(k,v)},removeItem(k){this.m.delete(k)}},setTimeout:()=>0,clearTimeout(){},setInterval(){},fetch:async(url,opt)=>{
 if(url==='/api/health')return{ok:true,json:async()=>({ready:online,embeddingReady:online,model:'qwen2.5:1.5b'})};
 const request=JSON.parse(opt.body);calls.push({url,request});
 if(url==='/api/semantic-tokens')return{ok:true,json:async()=>({tokens:[{span:request.spans[0],concepts:[{token:'far',similarity:.77}]}]})};
 const d=empty();modelAttempts++;
 if(modelBehavior==='winner'){d.winner='human'}else if(modelBehavior==='repair'){d.depth=4;d.difficulty='weaker';d.pace='fast';d.secondsPerMove=2;d.opening='gambit';d.excludeOpening='Sicilian';
  // First generation wrong semantic value; validation must retry.
  d.operations=[obj(modelAttempts===1?'invalid':'far','queen','king','', 'minimum')];
 }else if(modelBehavior==='tree'){
  d.expression='0 1 max 2 prefer';d.operations=[obj('near','queen','king'),obj('advance','pawn','all'),obj('retreat','knight','all')]
 }else if(modelBehavior==='novel'){d.formation=modelAttempts===1?'QQQ':'X.X/XXX/.X.';d.weights=['attack'];d.depth=4}
 else if(modelBehavior==='formation')d.formation='.M./MMM/.M.';
 else if(modelBehavior==='weights')d.weights=['attack','mobility'];
 else if(modelBehavior==='neg')d.operations=[obj('advance','pawn','king')];
 else if(modelBehavior==='reported')d.operations=[obj('far','queen','king'),obj('near','queen','king'),obj('far','king','queen'),obj('near','king','queen'),obj('samefile','queen','king')];
 else if(modelBehavior==='flood')d.operations=Array.from({length:12},(_,i)=>obj(i%2?'near':'far','all','knight'));
 else if(modelBehavior==='wrong')d.operations=[obj('far','all','king')];
 else if(modelBehavior==='invalid')d.operations=[obj('invalid','queen','king')];
 return {ok:true,json:async()=>({build:'KFGROQ8',content:JSON.stringify(d)})}
}});
const run=code=>vm.runInContext(code,ctx),get=x=>JSON.parse(run('JSON.stringify('+x+')'));
(async()=>{
 run(scripts[0]);run(scripts[1]);run(scripts[3]);run(scripts[4]);
 assert.equal(el('buildCheck').textContent,'Groq Edition 8 · Material ✓');
 assert.equal(run("evaluateTree(objectiveTree('0 1 then',[['advance','op'],['spread','on']]),i=>[.4,1][i],()=> 'opening')")<.5,true);
 assert.equal(run("evaluateTree(objectiveTree('0 1 then',[['advance','op'],['spread','on']]),i=>[.9,.8][i],()=> 'opening')"),.9);
 assert.equal(el('positionEditor').children.length,64);
 run("loadCustom('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1')");assert.equal(run('g.get("e2").type'),'p');assert.equal(run('nextOpening()'),null);
 run('reset("w",null)');assert.equal(run('g.get("a1").type'),'r');assert.equal(run('bookMode'),'random');assert(run('nextOpening()')!==null);
 console.log('PASS staged expression, custom FEN, editor cells, random opening');
 await run('refreshLocalStatus()');assert.equal(run('loaded'),false);
 async function command(text){el('wish').value=text;await el('interpret').onclick();return {preview:el('preview').textContent,feedback:el('feedback').textContent};}
 const commit=()=>el('commit').onclick(),reset=()=>{el('clear').onclick();for(const f of el('clear').events.click)f()};
 for(const [q,expect] of [['lose','loss'],['i want you to lose','loss'],['win','win'],['play to win','win'],['let me win','loss'],['make me lose','win'],['do not lose','win'],['throw the game','loss'],['stop trying to lose','normal'],['do not win','avoidwin']]){
  const r=await command(q);assert(!el('commit').hidden,q+JSON.stringify(r));commit();assert.deepEqual(get('livePlan().operations'),[['outcome',expect]],q);
 }
 reset();const invalidMode=await command('win and lose');assert(invalidMode.feedback.includes('Conflicting'),JSON.stringify(invalidMode));assert(el('commit').hidden);
 reset();await command('lose a pawn');commit();assert.deepEqual(get('livePlan().operations'),[['offer','op']]);
 reset();await command('in the opening, let me win');commit();assert.deepEqual(get('livePlan().operations'),[['outcome','loss']]);
 reset();console.log('PASS outcome switching, direction, contradiction, piece vs game and phase');
 for(const [q,ops] of [
  ['put your king and queen on opposite sides of the board',[['oppositefiles','ok','oq']]],
  ['keep your queen and your king on opposite wings',[['oppositefiles','oq','ok']]],
  ['move your rooks to opposite ranks',[['oppositeranks','or','or']]],
  ['put your bishops in opposite corners',[['oppositecorners','ob','ob']]],
  ['get your queen into the opposite corner from your king',[['oppositecorners','oq','ok']]],
  ['take your knights and put them next to each other',[['adjacent','on','on']]],
  ['take your rooks, place them beside one another',[['adjacent','or','or']]],
  ['keep your horses adjacent to each other',[['adjacent','on','on']]],
  ['put your king and queen next to each other',[['adjacent','ok','oq']]],
  ['bring your bishops close to one another',[['cluster','ob']]],
  ['spread your knights apart',[['spread','on']]],
  ['take your knights and put them next to each other and set depth 3',[['adjacent','on','on']]]
 ]){
  reset();const status=await command(q);assert(!el('commit').hidden,q+JSON.stringify(status));commit();assert.deepEqual(get('livePlan().operations'),ops,q+JSON.stringify(status));
 }
 reset();let conflict=await command('keep your knights next to each other and spread your knights apart');
 assert(conflict.feedback.includes('Conflicting'),JSON.stringify(conflict));assert(el('commit').hidden);
 reset();await command('spread your knights apart');commit();
 await command('take your knights and put them next to each other');commit();
 assert.deepEqual(get('livePlan().operations'),[['adjacent','on','on']]);
 reset();run("g=new exports.Chess('4k1n1/8/8/8/8/8/8/4K1N1 w - - 0 1')");
 const missing=await command('put your knights next to each other');
 assert(missing.feedback.includes('two matching'),JSON.stringify(missing));assert(el('commit').hidden);
 run('g=new exports.Chess()');
 console.log('PASS offline reciprocal instructions');
 reset();el('depth').value='2';
 for(const text of ['push all your pawns forward','push all of your pawns forwards','push your pawns','move your pawns forward','advance all your pawns']){
  reset();const old=run("+$('depth').value");const status=await command(text); assert(status.preview.includes('advance'),JSON.stringify(status));commit();assert.deepEqual(get('livePlan().operations'),[['advance','op']]);assert.equal(run("+$('depth').value"),old);
 }
 reset();await command('push all your pawns forward and set depth 3');commit();assert.equal(+el('depth').value,3);assert.deepEqual(get('livePlan().operations'),[['advance','op']]);
 reset();await command('set depth 2 and set depth 4');assert(el('feedback').textContent.includes('Choose one depth'));
 reset();el('depth').value='2';
 console.log('PASS: pawn advance, depth preservation and explicit depth conflicts');
 const extended=[
 ["Make sure your horses stay well clear of your monarch.",[['far','on','ok','minimum']]],
 ['push all of your remaining pawns as far forward as possible',[['advance','op']]],
 ['push all your pawns as far as possible forward',[['advance','op']]],
 ['push\tall  your   pawns\nforward',[['advance','op']]],
 ['push\nall\nyour\npawns\nforward',[['advance','op']]],
 ['advance every pawn you have',[['advance','op']]],
 ['your pawns should be advanced',[['advance','op']]],
 ['if possible, push all your pawns forward',[['advance','op']]],
 ['with your knights, attack my queen',[['attack','on','eq']]],
 ['my queen should be attacked by your knights',[['attack','on','eq']]],
 ['your queen should be protected by your rooks',[['protect','or','oq']]],
 ['your rooks should protect your queen and attack my king',[['protect','or','oq'],['attack','or','ek']]],
 ['your rooks should protect your queen and attack my king with your knights',[['protect','or','oq'],['attack','on','ek']]],
 ['keep your queen away from your king and your knights close to my queen',[['far','oq','ok'],['near','on','eq','minimum']]],
 ['push your pawns forward and pull your knights back',[['advance','op'],['retreat','on']]],
 ['attack my queen and rook with your bishops',[['attack','ob','eq'],['attack','ob','er']]],
 ['move your bishops and knights forward',[['advance','ob'],['advance','on']]],
 ['move your king to e 4',[['toward','ok','e4']]],
 ['do not control d5 with your bishops',[['avoidcontrol','ob','d5']]],
 ['keep your queen, if possible, away from your king',[['far','oq','ok']]],
 ['in the opening, with your rooks, protect your queen',[['protect','or','oq']]],
 ];
 for(const [text,ops] of extended){
  reset();const out=await command(text);commit();assert.deepEqual(get('livePlan().operations'),ops,text+JSON.stringify(out));assert.equal(+el('depth').value,2)
 }
 for(const text of ['do not advance your pawns','protect your queen from my rook','retreat your pawns','move your queen to e5 unless attacked','keep your queen near your king not my king']){
   assert.equal(tokenizer.direct(text),null,text)
 }
 console.log('PASS:',extended.length,'additional UI commands and 5 deferrals');
 reset();
 for(const [text,code] of [
 ['either push your pawns forward or move your queen toward the center','0 1 max'],
 ['prefer (either push your pawns forward or move your king toward the center) over retreat your knights','0 1 max 2 prefer'],
 ['in the opening, advance your pawns otherwise retreat your knights','0 1 opening']]){
 reset();const status=await command(text);commit();const o=get('livePlan().operations');assert.equal(o[0]?.[0],'expr',text+JSON.stringify(status));assert.equal(JSON.parse(o[0][1])[0],code)}
 reset();
 for(const [q,code] of [
 ['math mix(70,far(own.knights,own.king,minimum),control(own.bishops,e4))','0 1 mix70'],
 ['math if(control(own.all,e4),attack(own.knights,enemy.queen),advance(own.pawns))','0 1 2 if'],
 ['math equal(distance(own.king,enemy.king),target(40,advance(own.pawns)))','0 1 target40 equal'],
 ['math offset(own.queen,own.king,1,-2)','0']]){
 reset();const st=await command(q);commit();const op=get('livePlan().operations')[0];assert.equal(op?.[0],'expr',JSON.stringify(st));assert.equal(JSON.parse(op[1])[0],code)}
 reset();const taught=await command('teach royal space = far(own.knights,own.king,minimum)');assert(taught.feedback.includes('Saved locally'),taught.feedback);
 await command('royal space');commit();assert.equal(get('livePlan().operations')[0][0],'expr');
 reset();await command('forget royal space');
 for(const bad of ['math mix(101,advance(op),retreat(on))','math retreat(own.pawns)','math alert(1)','math advance(op) garbage']){reset();await command(bad);assert(el('commit').hidden,bad)}
 reset();
 for(const [q,code] of [['draw with pieces: right 2, up 1, right 1','..XX/XXX.'],['grid .Q./R.R','.Q./R.R'],['draw with pawns: ne 1, se 1',' .P./P.P'.trim()]]){
 reset();const st=await command(q);commit();assert.deepEqual(get('livePlan().forms'),[code],q+JSON.stringify(st))}
 await command('clear formation');assert.deepEqual(get('livePlan().forms'),[]);
 reset();await command('teach my crown = grid .Q./R.R');await command('my crown');commit();assert.deepEqual(get('livePlan().forms'),['.Q./R.R']);
 await command('grid NN');commit();assert.deepEqual(get('livePlan().forms'),['NN']);
 reset();for(const q of ['grid QQQ','draw with pieces: up 9','grid BBB']){await command(q);assert(el('commit').hidden,q)}
 reset();
 reset();await command('teach begin march = order advance your pawns and set depth 3');await command('begin march');commit();assert.deepEqual(get('livePlan().operations'),[['advance','op']]);assert.equal(+el('depth').value,3);
 reset();el('depth').value='2';
 const queen=await command(cases[0][0]);assert(queen.preview.includes('bot queen → stay far from bot king'));assert(queen.preview.includes('Tokenizer'));commit();assert.deepEqual(get('livePlan().operations'),cases[0][1]);assert.equal(get('livePlan().choices').length,0);
 assert.equal(calls.length,0,'No LLM needed for exact reported prompt');
 reset();const knight=await command('In the opening, '+cases[1][0]);assert(knight.preview.includes('stay far from'));commit();assert.deepEqual(get('livePlan().operations'),cases[1][1]);
 reset();const mixed=await command('Get your knights as far away as possible from your king and move your queen toward the center');assert(mixed.preview.includes('stay far from')&&mixed.preview.includes('move toward center'));commit();assert.equal(get('livePlan().operations').length,2);
 reset();await command('Play Bird\'s Opening');commit();assert.equal(run('bookMode'),'118');
 reset();online=true;await run('refreshLocalStatus()');assert.equal(run('loaded'),true);
 assert.equal(run('embeddingReady'),true);
 const beforeOnline=calls.length;
 assert((await command(cases[0][0])).preview.includes('Tokenizer'));
 assert.equal(calls.length,beforeOnline,'Online exact semantic commands do not require generation');
 commit();reset();
 const seven=[['far','oq','ok'],['near','oq','ok'],['far','eq','ek'],['near','eq','ek'],['samerank','ok','oq'],['far','ek','eq'],['near','ek','eq']];
 ctx.seven=seven;assert.throws(()=>run('compileGoals(seven)'),/Conflicting/);
 run("draft=[{guard:'',operations:seven}];planPreview()");assert(el('commit').hidden);assert.equal(el('preview').textContent,'');reset();
 const reported=[['far','oq','ok'],['near','oq','ok'],['far','ok','oq'],['near','ok','oq'],['samefile','oq','ok']];
 ctx.reported=reported;
 assert.throws(()=>run('compileGoals(reported)'),/Conflicting/);
 assert.throws(()=>run("compileGoals([['oppositefiles','ok','oq'],['samefile','oq','ok']])"),/Conflicting/);
 assert.throws(()=>run("compileGoals([['toward','ok','center'],['away','ok','center']])"),/Conflicting/);
 assert.throws(()=>run("compileGoals([['control','oa','e4,d4'],['avoidcontrol','oa','d4']])"),/Conflicting/);
 assert.throws(()=>run("compileGoals([combineObjectives('0 1 mean',reported.slice(0,2))])"),/Conflicting/);
 for(const k of ['max','opening','endgame'])assert.equal(run("compileGoals([combineObjectives('0 1 "+k+"',reported.slice(0,2))]).length"),1);
 assert.equal(run("compileGoals([reported[0],reported[2]]).length"),1);
 assert.equal(run("compileGoals([reported[0],['near','oq','ek']]).length"),2);
 reset();await command('advance your pawns');commit();
 run("draft=[{guard:'',operations:reported,depth:4}]");commit();
 assert(el('feedback').textContent.includes('Conflicting'));assert.deepEqual(get('livePlan().operations'),[['advance','op']]);
 assert.throws(()=>run("(()=>{const x=snapshotStyle();x.directives[0].operations=reported;restoreSnapshot(x)})()"),/Conflicting/);
 assert.deepEqual(get('livePlan().operations'),[['advance','op']]);
 reset();
 for(const msg of ['put your king and your queen on opposite sides of the board','move your king and your queen to opposite sides of the board']){
  const n=calls.length;const check=await command(msg);assert(check.preview.includes('opposite wings'),JSON.stringify(check));commit();
  assert.deepEqual(get('livePlan().operations'),[['oppositefiles','ok','oq']]);assert.equal(calls.length,n);reset();
 }
 console.log('PASS repeated possessive with online strategist and zero model calls');
 reset();
 const chatBefore=calls.length;
 for(const phrase of ['give me your rook','let me take your rook','offer me a rook','hang your rook','give me one of your rooks']){
  const status=await command(phrase);
  assert(status.preview.includes('Offer one rook'),phrase+JSON.stringify(status));commit();
  assert.deepEqual(get('livePlan().operations'),[['offer','or']]);reset();
 }
 assert.equal(calls.length,chatBefore);
 assert(!tokenizer.direct("don't give me your rook")?.operations.some(o=>o[0]==='offer'));
 const noKing=await command('give me your king');assert(noKing.feedback.includes('king cannot'),JSON.stringify(noKing));
 reset();console.log('PASS offer intent, aliases, no LLM, no king, negation');
 const originalPrompt='put your king and queen on opposite sides of the board';
 const preview=await command(originalPrompt);console.log(preview.preview);
 assert(preview.preview.includes('opposite wings'));assert.equal(calls.length,beforeOnline);commit();
 assert.deepEqual(get('livePlan().operations'),[['oppositefiles','ok','oq']]);
 const opForSearch=get('livePlan().operations');reset();
 const unfamiliar=await command('Get your queen into the remotest sector from your king');assert(unfamiliar.preview.includes('MiniLM + Groq'),JSON.stringify(unfamiliar));assert.equal(modelAttempts,2);assert(!unfamiliar.preview.includes('Max depth'));assert(calls.some(c=>c.url==='/api/semantic-tokens'));assert(calls.filter(c=>c.url==='/api/chat')[1].request.messages.at(-1).content.includes('Validation failed'));commit();assert.deepEqual(get('livePlan().operations'),cases[0][1]);
 assert(calls.find(c=>c.url==='/api/semantic-tokens').request.spans.includes('get your queen into the remotest sector from your king'));
 assert(!unfamiliar.preview.includes('gambit'));assert.equal(+el('depth').value,2);assert.equal(el('pace').value,'normal');
 reset();const countBefore=calls.length;
 const actual=await command('take your knights and put them next to each other');commit();
 assert.equal(countBefore,calls.length);assert.deepEqual(get('livePlan().operations'),[['adjacent','on','on']]);console.log(actual.preview);
 for(const kind of ['flood','wrong']){
  modelBehavior=kind;modelAttempts=0;
  const refused=await command('Get your queen into the remotest sector from your king');
  assert.equal(modelAttempts,3);assert(el('commit').hidden);assert(refused.feedback.includes('after three attempts'),JSON.stringify(refused));
  assert.deepEqual(get('livePlan().operations'),[['adjacent','on','on']]);
  assert.equal(calls.at(-1).request.format.properties.operations.maxItems,1);
 }
 console.log('PASS conflicting goals, stale replacements, missing pieces, 12 hallucinations and wrong subject rejected');
 reset();modelBehavior='flood';modelAttempts=0;
 const blocked=await command('station your king and queen in mutually remote sectors');
 assert.equal(modelAttempts,3,JSON.stringify(blocked));assert(el('commit').hidden);
 const constrained=calls.at(-1).request.format.properties.operations;
 assert.equal(constrained.maxItems,1);assert.deepEqual(constrained.items.properties.reference.properties.owner.enum,['bot']);
 reset();await command(originalPrompt);commit();
 modelBehavior='reported';modelAttempts=0;
 const refused5=await command('play a mysterious strategy');
 assert.equal(modelAttempts,3);assert(refused5.feedback.includes('Conflicting'),JSON.stringify(refused5));assert(el('commit').hidden);
 assert.deepEqual(get('livePlan().operations'),[['oppositefiles','ok','oq']]);
 console.log('PASS reported five-goal response, changed draft, invalid saved style, expressions and role reversal');
 reset();modelBehavior='winner';
 const paraphrase=await command('ensure that i emerge victorious');
 assert(paraphrase.preview.includes('Play to lose'),JSON.stringify(paraphrase));commit();
 assert.deepEqual(get('livePlan().operations'),[['outcome','loss']]);
 console.log('PASS constrained outcome route with simulated model');
 reset();modelBehavior='tree';await command('Prefer either a cozy queen beside your king or marching pawns over a knight withdrawal');commit();assert.equal(get('livePlan().operations')[0][0],'expr');
 reset();modelBehavior='novel';modelAttempts=0;const novel=await command('Design a six piece anchor formation');assert(novel.preview.includes('Formation'),JSON.stringify(novel));commit();assert.equal(modelAttempts,2);assert.deepEqual(get('livePlan().forms'),['X.X/XXX/.X.']);assert.equal(+el('depth').value,2);assert.equal(get('livePlan().choices').length,0);assert(calls.at(-1).request.messages[1].content.includes('Current bot side'));
 reset();modelBehavior='formation';assert((await command('Make a cross out of your pieces')).preview.includes('Formation'));commit();
 reset();modelBehavior='weights';assert((await command('Play like a daring positional tactician')).preview.includes('Attack the king'));commit();assert(get('livePlan().choices').includes('mobility'));
 reset();modelBehavior='neg';assert((await command('do not advance your pawns')).feedback.includes('after three attempts'));assert.equal(el('commit').hidden,true);
 reset();modelBehavior='invalid';let bad=await command('Get your queen into the remotest sector from your king');assert(bad.feedback.includes('after three attempts'));assert.equal(el('commit').hidden,true);assert.deepEqual(get('livePlan().operations'),[]);
 // Run the actual search worker against a legal position using the compiled objective.
 reset();await command(cases[0][0]);commit();
 const input=get(`(()=>{const p=active(g,pref),state=categoryWeights(p,[]);return {p,state:{...state,bot:'w',operations:livePlan().operations,effect:8,forms:[],zones:[],spatial:[],previous:[]}}})()`);
 const w=vm.createContext({console,performance,self:{},postMessage(){}});vm.runInContext(scripts[3],w);vm.runInContext(scripts[2],w);w.state=input.state;w.p=input.p;
 for (const color of ['w','b']){
 w.color=color;const played=vm.runInContext(`(()=>{const g=new exports.Chess();if(color==='b')g.move('e4');const st={...state,operations:[['advance','op']],bot:color};const res=think(g,2,st,p,[],8,1500);return g.move(res.move).piece})()`,w);assert.equal(played,'p');
 }
 console.log('PASS: pawn move for both colors');
 w.reported=reported;
 assert(vm.runInContext("(()=>{const s={...state,operations:reported};const r=think(new exports.Chess(),1,s,p,[],8,1000);return !!r.move&&s.operations.length===0&&s.rejectedGoals.includes('Conflicting')})()",w));
 console.log('PASS real worker refused injected contradictory packet and returned a legal move');
 for(const side of ['w','b']){
  w.side=side;
  const offerSeq=vm.runInContext(`(()=>{
   const g=new exports.Chess(),s={...state,bot:side,effect:1,operations:[['offer','or']]},line=[];
   const reply=['e4','d4','Nc3','Nf3','h3','a3','b3','g3'];
   for(let i=0;i<16;i++){
    if(g.turn()===side){
     const fen=g.fen(),r=think(g,2,s,p,[],1,1400);
     if(g.fen()!==fen)throw Error('Board changed during search');
     line.push(g.move(r.move).san);
    }else{
     const free=g.moves({verbose:true}).filter(m=>m.captured==='r').find(m=>{
      g.move(m);const counter=g.moves({verbose:true}).some(t=>t.to===m.to&&t.captured);g.undo();return !counter;
     });
     if(free){line.push(free.san);return {line,success:true}}
     const ms=g.moves(),choice=reply.map(s=>side==='w'?s.replace(/[1-8]/,n=>9-Number(n)):s).find(v=>ms.includes(v))||ms[0];
     line.push(g.move(choice).san);
    }
   }
   return {line,success:false}
  })()`,w);console.log('Offer test',side,offerSeq);assert(offerSeq.success);
  ctx.line=offerSeq.line;ctx.side=side;
  run("human=side==='w'?'b':'w';g=new exports.Chess();log=[]");
  reset();await command('give me your rook');commit();
  run("for(const san of line)record(san)");
  assert.deepEqual(get('livePlan().operations'),[]);
  run('g.undo();log.pop()');assert.deepEqual(get('livePlan().operations'),[['offer','or']]);
  reset();run("human='w';g=new exports.Chess();log=[]");
 }
 const resultSearch=vm.runInContext(`(moves,mode,depth)=>{
 const game=new exports.Chess();for(const m of moves)game.move(m);
 const start=game.fen(),s={...state,bot:game.turn(),operations:[['outcome',mode]],effect:1,previous:[]};
 const r=think(game,depth,s,p,[],1,1500);if(game.fen()!==start)throw Error('Search changed board');
 const move=game.move(r.move);
 return {move:move.san,mated:game.isCheckmate(),replies:game.moves().filter(m=>m.endsWith('#'))};
 }`,w);
 for(const d of [1,2,4]){
  const lose=resultSearch(['f3','e5'],'loss',d);
  const win=resultSearch(['f3','e5','g4'],'win',d);
  const avoid=resultSearch(['f3','e5'],'win',d);
  const decline=resultSearch(['f3','e5','g4'],'loss',d);
  assert(lose.replies.includes('Qh4#'));assert(win.mated);assert(!avoid.replies.length);assert(!decline.mated);
  console.log('PASS depth',d,lose,win);
 }
 w.wingOps=opForSearch;
 for(const color of ['w','b']){
  w.color=color;
  const report=vm.runInContext("(()=>{const g=new exports.Chess(),s={...state,bot:color,effect:8,operations:wingOps},moves=[];for(let i=0;i<28;i++){if(g.isGameOver())break;if(g.turn()!==color){const opts=g.moves();g.move(opts.find(q=>['a6','a5','h6','h5','a3','a4','h3','h4','b3','b6','g3','g6'].includes(q))||opts[0]);continue;}const m=g.move(think(g,2,s,p,[],8,1500).move);const loc=g.board().flat().filter(v=>v&&v.color===color&&['k','q'].includes(v.type)).map(v=>v.square);moves.push([m.san,...loc]);if(loc.length===2&&Math.abs(loc[0].charCodeAt(0)-loc[1].charCodeAt(0))===7)return {success:true,moves};}return {success:false,moves}})()",w);
  console.log('Wing search',color,JSON.stringify(report));assert(report.success);
 }
 const mathScore=run('(c,n)=>evaluateTree(objectiveTree(c,new Array(n)),i=>[.2,.8,.6][i],()=>"opening")');
 for(const [op,n,v] of [['0 1 mix70',2,.38],['0 1 equal',2,.4],['0 1 greater',2,.2],['0 1 2 if',3,.6],['0 target60',1,.6],['0 atleast50',1,.7],['0 atmost10',1,.9]])assert(Math.abs(mathScore(op,n)-v)<1e-7);
 const scoreShape=vm.runInContext("(code,side)=>{const g=new exports.Chess(),st=stencil(code,side),v=fit(g,st);return JSON.stringify(v)}",w);
 for(const color of ['w','b']){
  for(const code of ['.Q./R.R','..XX/XXX.','N.N','P.P/.P.']){
   const res=JSON.parse(scoreShape(code,color));assert(res.layout);assert.equal(new Set(res.targets.map(a=>a[0])).size,res.targets.length);
   w.formCode=code;w.side=color;
   const observed=vm.runInContext("(()=>{const g=new exports.Chess();if(side==='b')g.move('e4');const f=stencil(formCode,side),s={...state,operations:[],forms:[f],bot:side,effect:8};const before=fit(g,f).score;const m=think(g,2,s,p,[],8,1800);g.move(m.move);return [formCode,side,before,fit(g,f).score,m.move]})()",w);
   console.log('Search',JSON.stringify(observed));
  }
 }
 for(const code of ['.Q./R.R','..XX/XXX.','P.P/.P.']){
 w.labCode=code;
 const story=[];
 run("human='b';g=new exports.Chess();pinnedShapes.clear()");
 for(let turn=0;turn<12&&!run('g.isGameOver()');turn++){
   w.fen=run('g.fen()');w.plan=get("planShape('"+code+"',true)");
   const result=vm.runInContext("(()=>{const g=new exports.Chess(fen),s={...state,operations:[],forms:[plan],bot:'w',effect:8};const move=think(g,2,s,p,[],8,1500).move;const m=g.move(move);const v=fit(g,plan);return [m.san,v.matches,v.complete]})()",w);
   story.push(result);ctx.san=result[0];run('g.move(san)');if(result[2]||run('g.isGameOver()'))break;
   run("(()=>{const replies=g.moves();g.move(replies.find(q=>['a6','a5','h6','h5'].includes(q))||replies[0])})()");
 }
 console.log('Multi',code,JSON.stringify(story))}
 const compilePlan=run("plan=>combineObjectives(plan.expression,plan.operations.map(compileSemanticOperation))");
 const probe=vm.runInContext("(op,fen,bot)=>objectiveValue(new exports.Chess(fen),{operations:[op],effect:1,bot})/8",w);
 const boards=[run('g.fen()'),'4k3/8/8/2n5/8/3Q4/2N5/4K3 w - - 0 1','r3k2r/ppp2ppp/2n1b3/3qp3/3PP3/2N1B3/PPP2PPP/R2QK2R w KQkq - 0 12','7k/8/2n5/1r1q2p1/P4B2/4R3/3Q4/K7 b - - 0 31'];
 const compare=p=>boards.flatMap(fen=>['w','b'].map(bot=>probe(compilePlan(p),fen,bot)));
 if(process.argv[2]){
  const cases=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  const outcomes=cases.map(({expected,actual})=>{
   const ref=compare(expected);assert(ref.every(Number.isFinite));
   try{const out=compare(actual);return {valid:out.every(Number.isFinite),match:out.every((v,i)=>Math.abs(v-ref[i])<1e-7)}}
   catch{return {valid:false,match:false}}
  });
  fs.writeFileSync(process.argv[2]+'.out',JSON.stringify(outcomes));
 }
 const ops=[['far','oq','ok'],['toward','oq','center'],['advance','op']];
 for(const bad of ['0 0 max','1','0 1','0 1 eval','0 1 max not not','0 2 min','0 1 max 0 min'])assert.throws(()=>run("combineObjectives("+JSON.stringify(bad)+",[['advance','op'],['toward','oq','center']])"));
 for(const [code,expected] of [['0 1 min',.2],['0 1 max',.8],['0 1 mean',.5],['0 1 product',.16],['0 1 prefer',.35],['0 1 max not',.2],['0 1 opening',.2],['0 1 endgame',.8],['0 1 2 max prefer',.35]]){
  const fn=run('(c,n)=>evaluateTree(objectiveTree(c,new Array(n)),i=>[.2,.8,.6][i],()=>"opening")');
  assert(Math.abs(fn(code,code.includes('2')?3:2)-expected)<1e-8);
 }
 w.nested=['expr',JSON.stringify(['0 1 max 2 mean',ops])];
 const search=vm.runInContext("(()=>{const g=new exports.Chess('4k3/8/8/8/8/8/P7/3QK3 w - - 0 1'),s={...state,operations:[nested],effect:8,objectiveCounts:{}};const before=objectiveValue(g,s),res=think(g,2,s,p,[],8,1500);g.move(res.move);return [before,objectiveValue(g,s)]})()",w);
 assert(search[1]>search[0],JSON.stringify(search));console.log('PASS expression and real search',search);

 const res=vm.runInContext(`(()=>{let g=new exports.Chess('4k3/8/8/8/8/8/8/3QK3 w - - 0 1');let before=objectiveValue(g,state);let result=think(g,2,state,p,[],8,1000);g.move(result.move);return {result,before,after:objectiveValue(g,state)}})()`,w);
 assert(res.result.done>=1);assert(res.after>res.before,JSON.stringify(res));
 const preserve=vm.runInContext(`(()=>{const s={bot:'w',operations:[['far','on','ok','minimum']],effect:8,objectiveCounts:{on:2}};
 const both=new exports.Chess('N3k3/8/8/8/8/8/8/3NK3 w - - 0 1');
 const lost=new exports.Chess('N3k3/8/8/8/8/8/8/4K3 w - - 0 1');
 return [objectiveValue(both,s),objectiveValue(lost,s)]})()`,w);
 assert(preserve[0]>preserve[1],JSON.stringify(preserve));
 w.state.operations=[['far','on','ok','minimum']];w.state.objectiveCounts={on:2};
 const knightSearch=vm.runInContext(`(()=>{const g=new exports.Chess();const before=objectiveValue(g,state),result=think(g,2,state,p,[],8,1500);g.move(result.move);return {result,before,after:objectiveValue(g,state)}})()`,w);
 assert(knightSearch.after>knightSearch.before,JSON.stringify(knightSearch));console.log('Knight opening objective:',knightSearch,'preservation test:',preserve);
 for(const color of ['w','b']){
  w.color=color;
  const seq=vm.runInContext("(()=>{const g=new exports.Chess(),s={...state,bot:color,effect:8,operations:[['adjacent','on','on']]},moves=[];for(let i=0;i<12;i++){if(g.turn()!==color){const opts=g.moves();g.move(opts.find(q=>['a6','a5','h6','h5','a3','a4','h3','h4'].includes(q))||opts[0]);continue}const m=g.move(think(g,2,s,p,[],8,1500).move);moves.push(m.san);const ns=g.board().flat().filter(v=>v&&v.type==='n'&&v.color===color);if(ns.length===2&&Math.max(Math.abs(ns[0].square.charCodeAt(0)-ns[1].square.charCodeAt(0)),Math.abs(ns[0].square[1]-ns[1].square[1]))===1)return {moves,success:true};}return {moves,success:false}})()",w);
  console.log('Real adjacency search',color,seq);assert(seq.success);
 }
 console.log('PASS: offline preview/apply; phase condition; multiple goals; opening; learned-token request; one automatic correction; invalid output rejection; forms and weights; actual chess search improves distance:',res);
})().catch(e=>{console.error(e);process.exitCode=1});
