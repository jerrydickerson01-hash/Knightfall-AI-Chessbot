const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','Knightfall_Strategist.html'),'utf8');
const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const w=vm.createContext({performance,self:{},postMessage(){},console});
vm.runInContext(scripts[3],w);vm.runInContext(scripts[2],w);
const W=JSON.parse(scripts[4].match(/let W=(\[[^\n]*?\])/)[1]);
w.model=W;
const run=code=>vm.runInContext(code,w);
run(`const state={w:model,mine:model,enemy:model,bias:[0,0,0,0,0,0],operations:[],forms:[],zones:[],spatial:[],effect:1,previous:[]};
function trial(fen,depth,opts={},p={},limit=2000){
 const g=new exports.Chess(fen),s={...state,bot:g.turn(),...opts};
 const start=g.fen(),result=think(g,depth,s,p,[],1,limit);
 if(g.fen()!==start)throw Error('Search changed the board');
 const move=g.move(result.move);
 return {san:move.san,from:move.from,to:move.to,captured:move.captured??null,done:result.done,materialFirst:s.materialFirst,checkmate:g.isCheckmate()};
}`);
const trial=(fen,depth,opts={},p={},limit=2000)=>JSON.parse(run(`JSON.stringify(trial(${JSON.stringify(fen)},${depth},${JSON.stringify(opts)},${JSON.stringify(p)},${limit}))`));
const cases=[
 ['free queen','6k1/4q3/8/8/8/8/8/4R1K1 w - - 0 1','q'],
 ['free rook','7k/5r2/8/8/2B5/8/8/6K1 w - - 0 1','r'],
 ['free pawn','6k1/pp3ppp/8/3p4/4P3/2N5/PP3PPP/6K1 w - - 0 1','p'],
 ['recapture loose knight','6k1/pp3ppp/8/3n4/4P3/2N5/PP3PPP/6K1 w - - 0 1','n'],
 ['black captures free rook','6k1/8/2b5/8/8/5R2/8/7K b - - 0 1','r']
];
for(const [name,fen,captured] of cases)for(const depth of [1,2,4]){
 const got=trial(fen,depth);
 console.log(name,'depth',depth,got);
 assert.equal(got.materialFirst,true,name);
 assert.equal(got.captured,captured,name+' '+JSON.stringify(got));
}
for(const depth of [1,2,4]){
 const trap=trial('3rk3/8/8/3p4/8/8/8/3QK3 w - - 0 1',depth);
 assert.notEqual(trap.san,'Qxd5',JSON.stringify(trap));
 console.log('poisoned pawn',depth,trap);
 const mate=trial('rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2',depth);
 assert(mate.checkmate,JSON.stringify(mate));
}
const original='6k1/4q3/8/8/8/8/8/4R1K1 w - - 0 1';
for(const [opts,p] of [
 [{operations:[['toward','ok','center']]},{}],
 [{operations:[['offer','or']]},{}],
 [{operations:[['outcome','loss']]},{}],
 [{forms:[{layouts:[],count:2}]},{}],
 [{zones:['e4']},{}],
 [{spatial:[{kind:'kingcenter'}]},{}],
 [{strategy:{slots:[]}},{}],
 [{explicitStyle:true},{}],
 [{},{capture:-1}]
]){
 const got=trial(original,1,opts,p);
 assert.equal(got.materialFirst,false,JSON.stringify([opts,p,got]));
}
assert.equal(trial(original,1,{}, {allowedOpening:['e1e7']}).materialFirst,true);
const pressure=run(`(()=>{
 const g=new exports.Chess('6k1/pp3ppp/8/3p4/4P3/2N5/PP3PPP/6K1 w - - 0 1');
 const s={...state,bot:'w',materialFirst:true};
 const before=evaluate(g,s),beforeOld=evaluate(g,{...s,materialFirst:false});
 g.move('exd5');
 return [-evaluate(g,s)-before,-evaluate(g,{...s,materialFirst:false})-beforeOld];
})()`);
assert(pressure[0]>pressure[1],JSON.stringify(pressure));
console.log('capture improvement (new, original)',pressure);
console.log('PASS material, recaptures, poison, mate, explicit instruction isolation');
