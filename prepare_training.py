"""Reproducible, group-disjoint synthetic SFT corpus for Knightfall.
No chess positions are invented and all output operations exist in the runtime.
Split objective groups BEFORE generating paraphrases or composing objectives.
"""
import itertools as it, json, random, re, hashlib
from pathlib import Path
from collections import Counter
BASE=Path(__file__).resolve().parent
SEED=42
SPLITS=('train','validation','test')
SYSTEM="""Translate the entire chess request into a Knightfall JSON plan. Your = bot; my = opponent. Use positional operations for spatial relations, not material weights. Use the existing operation schema: operation, subject and reference (owner bot/opponent, piece all/nonpawn/pawn/knight/bishop/rook/queen/king), region, dx, dy, aggregation (mean/minimum/maximum). Pair: near far protect attack samefile samerank samediagonal; region: toward away occupy control avoidcontrol; unary: cluster spread alignfile alignrank aligndiagonal advance retreat keep lose; offset uses dx (files toward h are positive), dy (ranks toward 8 are positive). Region codes: center edge home enemyhalf, fa..fh, r1..r8, square or comma-separated squares. Preserve direction, ownership and negative preferences. For every selected piece use minimum distance satisfaction; mean is average, maximum is best piece. Unused reference is bot/all, region empty, dx/dy zero, aggregation mean. Return every field: operations, weights, formation, opening, excludeOpening, pace, secondsPerMove, depth, difficulty, mission, unhandled. Unused strings empty, numbers 0, arrays empty. Formation is slash-separated rows of KQRBNP (pieces), M (nonpawn), X (any), . (empty). Weight keys: queen rook bishop knight pawn center mobility develop castle safety attack trades check defend space kingside queenside passed protectqueen quiet (less_ reverses a preference). Named openings use exact names. Use depth 1..4, pace fast/normal/slow. Do not invent unsupported actions."""
PAIR=('near','far','protect','attack','samefile','samerank','samediagonal')
REGION=('toward','away','occupy','control','avoidcontrol')
UNARY=('cluster','spread','alignfile','alignrank','aligndiagonal','advance','retreat','keep','lose')
OPS=PAIR+REGION+UNARY+('offset',)
PIECES=('all','nonpawn','pawn','knight','bishop','rook','queen','king')
MULTI=set(PIECES)-{'queen','king'}
SELECTORS=list(it.product(('bot','opponent'),PIECES))
DEFAULT_REF=('bot','all')
SYSTEM+=' Always include expression, a postfix string over operation indices starting at 0. Empty string for independent additive goals. Otherwise reference every operation exactly once in request order. Leaf satisfaction is 0 to 1. Binary min favors the weaker goal, max accepts either, mean balances, product multiplies, prefer gives 75 percent to the first and 25 percent to the second. Unary not inverts a score. Binary opening, middlegame, endgame select the first branch in that phase and the second otherwise. Use at most 8 operations and depth 8. Preserve parentheses. Never add unrelated settings.'
SYSTEM+=' More postfix operators: a b mix70 gives 70 percent to a, 30 to b. a target60 scores proximity to 60 percent satisfaction. atleast60 and atmost60 are soft lower and upper bounds. Suffixes are integers 0 through 100. a b equal minimizes their absolute score difference. a b greater maximizes a minus b. c a b if chooses a when c scores at least half, b otherwise. Keep expression blank for plain single goals. Reject impossible commands with unhandled. Do not confuse score percentages with a count of squares.'
def piece(t): return dict(zip(('owner','piece'),t))
def tup(p): return (p['owner'],p['piece'])
def blank(): return dict(expression="",operations=[],weights=[],formation='',opening='',excludeOpening='',pace='',secondsPerMove=0,depth=0,difficulty='',mission='',unhandled='')
def op(k,a,b=DEFAULT_REF,r='',dx=0,dy=0,agg='mean'):
    return dict(operation=k,subject=piece(a),reference=piece(b),region=r,dx=dx,dy=dy,aggregation=agg)
def names(s):
    owner,p=s; return ('your ' if owner=='bot' else 'my ')+{'all':'pieces','nonpawn':'non-pawn pieces','pawn':'pawns','knight':'knights','bishop':'bishops','rook':'rooks','queen':'queen','king':'king'}[p]
def region_name(r):
    return {'center':'the four central squares','edge':'the board perimeter','home':'your home rank','enemyhalf':'my half of the board'}.get(r, ('the '+r[1]+'-file' if re.fullmatch('f[a-h]',r) else 'rank '+r[1] if re.fullmatch('r[1-8]',r) else 'the squares '+r.replace(',', ' and ') if ',' in r else r))
def offset_name(dx,dy):
    return ' and '.join([f'{abs(n)} {unit}{"" if abs(n)==1 else "s"} {pos if n>0 else neg}' for n,unit,pos,neg in [(dx,'file','to the right','to the left'),(dy,'rank','above','below')] if n])
# Separate wording pools are written independently for each split.
# Each operation has 3 train, 2 validation and 2 test templates.
T={
'near':(('Keep {a} close to {b}','Bring {a} nearer to {b}','Reduce the distance from {a} to {b}'),('Have {a} remain in the vicinity of {b}','Decrease separation between {a} and {b}'),('Do not let {a} stray far from {b}','Try to maintain proximity of {a} to {b}')),
'far':(('Keep {a} far from {b}','Move {a} away from {b}','Increase the distance from {a} to {b}'),('Create separation between {a} and {b}','Give {b} a wide berth with {a}'),('Do not allow {a} to get close to {b}','I want {a} to maintain a large gap from {b}')),
'attack':(('Attack {b} with {a}','Use {a} to threaten {b}','Target {b} using {a}'),('Make {a} bear down on {b}','Have {a} directly threaten {b}'),('Put {b} under threat from {a}','I want {a} aiming attacks at {b}')),
'protect':(('Protect {b} with {a}','Use {a} to defend {b}','Make {a} cover {b}'),('Give {b} support from {a}','Provide defensive cover for {b} using {a}'),('Arrange for {b} to be guarded by {a}','Ensure {a} can recapture in defense of {b}')),
'samefile':(('Put {a} on the same file as {b}','Align {a} vertically with {b}','Share a file between {a} and {b}'),('Place {a} in columns occupied by {b}','Make {a} match the file of {b}'),('I want {a} directly above or below {b} regardless of rank','Line {a} up with {b} along a vertical column')),
'samerank':(('Put {a} on the same rank as {b}','Align {a} horizontally with {b}','Share a rank between {a} and {b}'),('Match the row of {a} to that of {b}','Place {a} on ranks occupied by {b}'),('Keep {a} level horizontally with {b}','Arrange {a} alongside {b} on a common horizontal row')),
'samediagonal':(('Put {a} on the same diagonal as {b}','Align {a} diagonally with {b}','Make {a} share a diagonal with {b}'),('Set {a} along diagonals containing {b}','Make the file and rank gaps between {a} and {b} equal in magnitude'),('Arrange {a} and {b} on a slanting chessboard line','I want {a} diagonally in line with {b}')),
'toward':(('Move {a} toward {r}','Bring {a} closer to {r}','Draw {a} in the direction of {r}'),('Reduce the distance of {a} to {r}','Steer {a} into the vicinity of {r}'),('Have {a} gravitate toward {r}','Try to get {a} as close as possible to {r}')),
'away':(('Move {a} away from {r}','Keep {a} distant from {r}','Increase the gap between {a} and {r}'),('Avoid the vicinity of {r} with {a}','Push {a} farther from {r}'),('Give {r} a wide berth with {a}','Keep {a} out of the neighborhood of {r}')),
'occupy':(('Occupy {r} with {a}','Place {a} on {r}','Station {a} at {r}'),('Have {a} physically take up positions on {r}','Fill squares at {r} using {a}'),('I want actual {a} sitting on {r}, not just attacking it','Arrange for {a} to stand on {r}')),
'control':(('Control {r} with {a}','Use {a} to attack {r}','Cover {r} using {a}'),('Establish influence over {r} through {a}','Have {a} threaten squares at {r}'),('Make {r} fall within the attack range of {a}','I want {a} exerting pressure on {r}')),
'avoidcontrol':(('Avoid controlling {r} with {a}','Do not attack {r} with {a}','Reduce coverage of {r} by {a}'),('Keep {r} outside the attack range of {a}','Remove influence of {a} over {r}'),('I want {a} to leave {r} unthreatened','Make sure {a} exert as little pressure on {r} as possible')),
'cluster':(('Cluster {a} together','Group {a} closely','Keep {a} near each other'),('Concentrate {a} into a compact group','Reduce the spacing among {a}'),('Pack {a} tightly rather than scattering them','Have {a} huddle near one another')),
'spread':(('Spread {a} apart','Disperse {a} across the board','Keep {a} far from one another'),('Increase spacing among {a}','Scatter {a} rather than bunching them up'),('Avoid having {a} huddled together','Give {a} as much room between one another as possible')),
'alignfile':(('Align {a} on one file','Stack {a} vertically','Put {a} in the same column'),('Make the files of {a} coincide','Form a vertical line using {a}'),('Arrange {a} one above another regardless of which file','I want {a} in a single board column')),
'alignrank':(('Align {a} on one rank','Make a horizontal row of {a}','Put {a} in the same rank'),('Make the ranks of {a} coincide','Form a horizontal line using {a}'),('Arrange {a} side by side at the same height','I want {a} on a common row')),
'aligndiagonal':(('Align {a} diagonally','Put {a} on a common diagonal','Form a diagonal line with {a}'),('Arrange {a} along a slanting line','Have {a} share a diagonal'),('Make {a} trace a diagonal across the board','I want {a} lined up corner to corner along a diagonal')),
'advance':(('Advance {a}','Move {a} forward','Push {a} further up the board'),('Get {a} deeper into enemy territory relative to their own side','Give {a} a forward bias'),('Have {a} progress away from their own back rank','Move {a} in the direction they normally advance')),
'retreat':(('Retreat {a}','Move {a} backward','Bring {a} back toward their starting side'),('Pull {a} toward their own home rank','Give {a} a backward bias'),('Have {a} fall back rather than advance','Withdraw {a} toward their own side of the board')),
'keep':(('Preserve {a}','Keep {a} on the board','Avoid losing {a}'),('Retain as many of {a} as possible','Prevent the disappearance of {a}'),('I want the number of {a} remaining to stay high','Try to ensure {a} survive')),
'lose':(('Give up {a}','Try to lose {a}','Reduce the number of {a} remaining'),('Let {a} be sacrificed','Aim to have fewer of {a} on the board'),('I want {a} removed from play, even at a material cost','Do not try to retain {a}')),
'offset':(('Place {a} {d} from {b} on the board as viewed by White','Move {a} {d} relative to {b} in White board coordinates','Aim for {a} to sit {d} of {b}, using White\'s viewpoint'),('Set the position of {a} to be {d} compared with {b}, as seen from White','Keep {a} displaced {d} from {b} in fixed board coordinates'),('I want {a} positioned {d} relative to {b}, independent of the side you play','From White\'s perspective, arrange {a} {d} from {b}')),
}
def canonical(plan):
    x=json.loads(json.dumps(plan))
    for o in x['operations']:
        if ',' in o['region']: o['region']=','.join(sorted(set(o['region'].split(','))))
    if not x.get('expression'):x['operations']=sorted(x['operations'],key=lambda v:json.dumps(v,sort_keys=True))
    x['weights']=sorted(x['weights'])
    return json.dumps(x,sort_keys=True,separators=(',',':'))
def norm(s): return ' '.join(re.findall(r'[a-z0-9]+',s.casefold()))
# Group opposite/related operations and reversed pair directions together, including
# all offsets and aggregation choices for the same pair. Region ordering is ignored.
def atomic_group(o):
    k=o['operation']; a=tup(o['subject']); b=tup(o['reference'])
    if k in PAIR or k=='offset': return ('pair',*sorted((a,b)))
    if k in REGION: return ('region',a,tuple(sorted(o['region'].split(','))))
    return ('unary',a)
def groups(plan):
    g={atomic_group(o) for o in plan['operations']}
    g|={('weight',w.removeprefix('less_')) for w in plan['weights']}
    for field in ('opening','excludeOpening'):
        if plan[field]: g.add(('opening',norm(plan[field])))
    for field in ('formation','pace','secondsPerMove','depth','difficulty','mission','unhandled'):
        if plan[field]: g.add((field,plan[field]))
    return g
def make_row(text,plan,templates):
    return {'messages':[{'role':'system','content':SYSTEM},{'role':'user','content':text},{'role':'assistant','content':json.dumps(plan,separators=(',',':'))}],'templates':list(templates)}
def plan_of(row): return json.loads(row['messages'][-1]['content'])
def prompt_of(row): return row['messages'][1]['content']
def candidates():
    out={k:[] for k in OPS}
    for k in PAIR+('offset',):
        for a,b in it.product(SELECTORS,repeat=2):
            if a==b: continue
            if k=='attack' and (a[0]!='bot' or b[0]!='opponent'): continue
            if k=='protect' and (a[0]!='bot' or b[0]!='bot'): continue
            if k in ('near','far') and a[1] in MULTI:
                for agg in ('mean','minimum','maximum'): out[k].append(op(k,a,b,agg=agg))
            elif k=='offset':
                # Prefer individual piece types rather than impossible offsets for an army.
                if a[1] in ('all','nonpawn') or b[1] in ('all','nonpawn'):continue
                for dx,dy in [(1,0),(-2,0),(0,2),(0,-1),(1,1),(-1,-2)]: out[k].append(op(k,a,b,dx=dx,dy=dy))
            else: out[k].append(op(k,a,b))
    regions=['center','edge','home','enemyhalf']+['f'+f for f in 'abcdefgh']+['r'+str(r) for r in range(1,9)]+[f+str(r) for f,r in it.product('abcdefgh',range(1,9))]+['d4,e4','d5,e5','f7,g7','b2,g2','c3,f3','a1,h8']
    for k in REGION:
        for a,r in it.product(SELECTORS,regions):
            if a[0]=='opponent' and r in ('home','enemyhalf'):continue
            if k=='occupy' and a[1] in MULTI and re.fullmatch('[a-h][1-8]',r):continue
            out[k].append(op(k,a,r=r))
    for k in UNARY:
        for a in SELECTORS:
            if k in ('cluster','spread','alignfile','alignrank','aligndiagonal') and a[1] not in MULTI:continue
            if k=='retreat' and a[1]=='pawn':continue
            if k=='lose' and a[1] in ('king','all','nonpawn'):continue
            out[k].append(op(k,a))
    return out
def partition(keys,rng):
    keys=sorted(keys,key=repr);rng.shuffle(keys)
    n=len(keys);v=max(1,round(n*.15));t=max(1,round(n*.15))
    return {key:split for split,chunk in zip(SPLITS,(keys[v+t:],keys[:v],keys[v:v+t])) for key in chunk}
def render(o,split,rng):
    k=o['operation'];a=names(tup(o['subject']));b=names(tup(o['reference']))
    template=rng.choice(T[k][SPLITS.index(split)])
    if split=='train' and rng.random()<.35:
        def alias(x):return x.replace('knights','horses').replace('king','monarch')
        a,b=alias(a),alias(b)
    txt=template.format(a=a,b=b,r=region_name(o['region']),d=offset_name(o['dx'],o['dy']))
    # Add explicit aggregation cues only when applicable; these are authored per split.
    if o['aggregation']!='mean':
        phrases={'minimum':('Every selected piece must satisfy this goal','Apply this to each selected piece, not just the average','Even the worst positioned member should improve'),
                 'maximum':('At least one selected piece is enough','Prioritize the best positioned member of the group','The objective is met if a single member succeeds')}
        cue=phrases[o['aggregation']][SPLITS.index(split)]
        txt+=', '+cue.lower()
        return txt,(template,cue)
    return txt,(template,)
# Closed-set actions are deliberately partitioned by value too. No held-out label is
# reintroduced in combinations. Some individual settings are unseen by design.
SETTINGS={
 'train':[
 ('weights',['develop'],'Develop pieces earlier'),('weights',['less_develop'],'Do not develop pieces'),('weights',['center'],'Prioritize central control'),('weights',['less_center'],'Reduce the importance of central control'),
 ('weights',['attack'],'Attack the king more aggressively'),('weights',['less_attack'],'Reduce your king attacks'),('weights',['safety'],'Prioritize king safety'),('weights',['less_safety'],'Care less about king safety'),
 ('weights',['mobility'],'Prioritize freedom of movement'),('weights',['less_mobility'],'Deprioritize mobility'),('weights',['castle'],'Castle early'),('weights',['less_castle'],'Avoid castling'),('weights',['trades'],'Seek trades'),('weights',['less_trades'],'Avoid trades'),
 ('weights',['queen'],'Prioritize capturing my queen'),('weights',['less_queen'],'Do not prioritize capturing my queen'),('weights',['protectqueen'],'Prioritize preserving your queen'),('weights',['less_protectqueen'],'Deprioritize queen preservation'),
 ('weights',['space'],'Value extra space'),('weights',['passed'],'Focus on passed pawns'),('weights',['rook'],'Prioritize capturing my rooks'),('weights',['pawn'],'Prioritize capturing my pawns'),
 ('weights',['attack','develop','mobility'],'Play an attacking style with quick development and active pieces'),
 ('opening','Alien Gambit','Play the Alien Gambit'),('opening','ICBM Gambit','Play the IBM gambit'),('opening','Bongcloud Attack','Go for the Bongcloud'),('opening','Stafford Gambit','Use the Stafford Gambit'),('opening','Sicilian Defense','Choose the Sicilian Defense'),('excludeOpening','Sicilian Defense','Do not play the Sicilian'),('opening','random','Choose a random opening'),('opening','meme','Pick a meme opening'),
 ('pace','fast','Play faster'),('pace','normal','Return to normal speed'),('depth',2,'Set depth to two'),('depth',4,'Search four plies'),('difficulty','weaker','Make yourself easier to beat'),('difficulty','stronger','Increase your strength'),
 ('secondsPerMove',1.0,'Spend one second per move'),('secondsPerMove',3.0,'Take three seconds for each move'),
 ('formation','R/R/Q',"Build Alekhine's gun"),('formation','MM/MM','Arrange four nonpawns as a 2 by 2 square'),('formation','MMM','Make a horizontal row of three non-pawns')],
 'validation':[
 ('weights',['check'],'Seek more checks'),('weights',['less_check'],'Avoid giving checks'),('weights',['defend'],'Prioritize guarding your units'),('weights',['bishop'],'Hunt my bishops'),
 ('opening','Bird\'s Opening','Start with Birds Opening'),('excludeOpening','Bird\'s Opening','Never use Bird\'s Opening'),('opening','French Defense','Choose the French Defense'),
 ('pace','slow','Take your time between moves'),('depth',3,'Set search depth at three'),('difficulty','minimum','Play at your weakest possible setting'),('secondsPerMove',2.0,'Wait two seconds per turn'),
 ('formation','.M./MMM/.M.','Arrange five non-pawn pieces as a plus sign')],
 'test':[
 ('weights',['knight'],'Prioritize taking my knights'),('weights',['less_knight'],'Do not focus on capturing my knights'),('weights',['kingside'],'Concentrate your play on the kingside'),('weights',['queenside'],'Prioritize queenside play'),('weights',['quiet'],'Favor quiet moves'),('weights',['less_quiet'],'Care less about quiet play'),
 ('opening','Halloween Gambit','Play the Halloween Gambit'),('excludeOpening','Halloween Gambit','Do not use the Halloween Gambit'),('opening','London System','Use the London System'),
 ('depth',1,'Limit the search to one ply'),('difficulty','maximum','Set yourself to maximum strength'),('secondsPerMove',5.0,'Wait five seconds between moves'),
 ('formation','M.M/.M./M.M','Place five non-pawns as an X shape')],
}
T2={
'far':('Have {a} give {b} plenty of space','See that {a} steer clear of {b}','Do not let {a} approach {b}'),
'near':('Keep {a} within reach of {b}','Do not let {a} wander away from {b}'),
'protect':('Have {b} defended by {a}','With {a}, guard {b}'),
'attack':('Use {a} to put pressure on {b}','With {a}, threaten {b}'),
'advance':('Push {a} ahead','Have {a} move further up the board'),
'retreat':('Have {a} withdraw','Pull {a} back'),
'control':('With {a}, cover {r}',),
'avoidcontrol':('Do not use {a} to control {r}',),
'spread':('Make sure {a} stay apart',),
'cluster':('Pack {a} tightly together',),
}
for k,extra in T2.items():T[k]=(T[k][0]+extra,*T[k][1:])
def generate(seed=SEED):
    rng=random.Random(seed); pool=candidates()
    pairs={atomic_group(o) for k in PAIR+('offset',) for o in pool[k]}
    regions={atomic_group(o) for k in REGION for o in pool[k]}
    unary={atomic_group(o) for k in UNARY for o in pool[k]}
    # Retry deterministic partitions only to enforce operation coverage; no model results involved.
    for attempt in range(100):
        assign={**partition(pairs,rng),**partition(regions,rng),**partition(unary,rng)}
        if all(any(assign[atomic_group(o)]==s for o in pool[k]) for k in OPS for s in SPLITS):break
    else:raise AssertionError('Could not stratify operations')
    result={s:[] for s in SPLITS}; used={s:set() for s in SPLITS}; used_prompts=set()
    def append(s,text,p,templates):
        key=canonical(p); q=norm(text)
        if key in used[s] or q in used_prompts:return False
        used[s].add(key);used_prompts.add(q);result[s].append(make_row(text,p,templates));return True
    for s in SPLITS:
        # Single goals cover each primitive. Cap each objective, not each wording family.
        atoms=[]; by_kind={}
        for k in OPS:
            choices=[o for o in pool[k] if assign[atomic_group(o)]==s]; rng.shuffle(choices)
            take={'train':45,'validation':10,'test':10}[s];count=0
            for o in choices:
                p=blank(); p['operations']=[o]; txt,t=render(o,s,rng)
                if append(s,txt,p,t):
                    item=(o,txt,t); atoms.append(item);by_kind.setdefault(k,[]).append(item);count+=1
                if count>=take:break
        for field,value,q in SETTINGS[s]:
            p=blank();p[field]=value;append(s,q,p,('manual:'+q,))
        # Build composites only from atoms belonging to this split. Each resulting
        # plan is unique and no constituent is drawn from a foreign split.
        target={'train':380,'validation':65,'test':90}[s]; added=0
        connectors={'train':(' and also ','; also '),'validation':(' as well as this: ',),'test':(' while simultaneously working on this goal: ',)}
        for _ in range(target*30):
            batch=[rng.choice(by_kind[k]) for k in rng.sample(list(OPS),3 if rng.random()<.2 else 2)]
            if len({atomic_group(o) for o,_,_ in batch})!=len(batch):continue
            # Avoid contradictory goals on same subject, unless intent is explicitly compatible.
            if len({tup(o['subject']) for o,_,_ in batch})!=len(batch):continue
            batch=[(o,*render(o,s,rng)) for o,_,_ in batch]
            glue=rng.choice(connectors[s]);txt=glue.join(t[1] for t in batch);p=blank();p['operations']=[x[0] for x in batch]
            if rng.random()<.25:
                field,value,q=rng.choice(SETTINGS[s])
                if field!='formation':p[field]=value;txt+=glue+q
            temps=[v for _,_,ts in batch for v in ts]+[glue]
            if append(s,txt,p,temps):added+=1
            if added==target:break
        assert added==target
        rng.shuffle(result[s])
    return extend(result)
def valid_program(p):
    code=p.get('expression','')
    if not isinstance(code,str) or len(code)>160 or len(code.split())>31:return False
    if not code:return True
    stack=[];used=set()
    for token in code.split():
        if re.fullmatch('[0-7]',token):
            if token in used or int(token)>=len(p['operations']):return False
            used.add(token);stack.append((1,'leaf'));continue
        n=3 if token=='if' else 1 if token=='not' or re.fullmatch(r'(?:target|atleast|atmost)(?:100|[1-9]?\d)',token) else 2 if re.fullmatch(r'mix(?:100|[1-9]?\d)',token) or token in ('equal','greater','max','min','mean','prefer','product','opening','middlegame','endgame') else 0
        if not n or len(stack)<n or token=='not' and stack[-1][1]=='not':return False
        depth=1+max(x[0] for x in stack[-n:])
        if depth>8:return False
        stack[-n:]=[(depth,token)]
    return len(stack)==1 and len(used)==len(p['operations'])

# Human-authored scopes. A new tree shape, not merely different nouns, is reserved for each split.
FORMS={
 'train':[
 ('0 1 max','Either ({}) or ({})'),
 ('0 1 min','Improve the weaker of these two goals: ({}) versus ({})'),
 ('0 1 mean','Give equal importance to ({}) and ({})'),
 ('0 1 product','Multiply the satisfaction scores of ({}) and ({})'),
 ('0 1 prefer','Prefer ({}) over ({})'),
 ('0 not','Reverse this goal: ({})'),
 ('0 1 opening','In the opening, ({}) otherwise ({})'),
 ('0 1 middlegame','During the middlegame, ({}) otherwise ({})'),
 ('0 1 endgame','In the endgame, ({}) otherwise ({})'),
 ('0 1 max 2 mean','Balance (either {} or {}) equally with ({})'),
 ('0 1 2 min prefer','Prefer ({}) over the weaker of ({}) and ({})'),
 ('0 1 mean 2 max','Choose either the average of ({}) and ({}) or ({})'),
 ('0 1 not mean','Balance ({}) with the reverse of ({})'),
 ('0 1 max 2 opening','In the opening choose either ({}) or ({}), otherwise ({})'),
 ('0 1 prefer 2 product','Multiply the score for preferring ({}) over ({}) by the score for ({})'),
 ('0 1 mean 2 not min','Improve the weaker of the average of ({}) and ({}) versus the opposite of ({})')],
 'validation':[
 ('0 1 min 2 max','Choose whichever is stronger: the worse of ({}) and ({}), or ({})'),
 ('0 1 2 prefer endgame','Endgame goal ({}), at other times favor ({}) over ({})'),
 ('0 1 mean not','Invert the average satisfaction of ({}) and ({})'),
 ('0 1 2 product mean','Average ({}) with the product of ({}) and ({})')],
 'test':[
 ('0 1 2 max prefer','Main priority ({}). Secondary priority whichever is better satisfied between ({}) and ({})'),
 ('0 1 min 2 endgame','In an endgame improve the lower scoring of ({}) and ({}), otherwise pursue ({})'),
 ('0 1 max not','Penalize the higher score of ({}) and ({})'),
 ('0 1 product 2 mean','Average the product of ({}) and ({}) with ({})'),
 ('0 1 2 mean middlegame','In the middlegame pursue ({}), else equally balance ({}) with ({})')]
}
FORMS['train'] += [
 ('0 1 equal','Make the scores of ({}) and ({}) equal'),
 ('0 1 greater','Maximize how much the first score exceeds the second: ({}) versus ({})'),
 ('0 1 2 if','If ({}) scores at least half then ({}), otherwise ({})'),
 ('0 1 2 if not','Reverse this choice: if ({}) reaches half satisfaction then ({}) else ({})'),
 ('0 1 2 mean 3 if','When ({}) scores at least 50 percent, equally balance ({}) and ({}), otherwise ({})'),
 ('0 1 max 2 3 if','If either ({}) or ({}) reaches half satisfaction, ({}), otherwise ({})'),
 ('0 1 mix70 2 min','Improve the lower of the 70 to 30 blend of ({}) and ({}) versus ({})'),
 ('0 1 mean target60','Aim for an average satisfaction of 60 percent on ({}) and ({})')]
for pct in (20,40,60,70,80,90):
 FORMS['train'] += [
  (f'0 1 mix{pct}',f'Give {pct}% priority to ({{}}) and {100-pct}% to ({{}})'),
  (f'0 target{pct}',f'Target {pct} percent satisfaction on ({{}})'),
  (f'0 atleast{pct}',f'Keep the score for ({{}}) at least {pct}%'),
  (f'0 atmost{pct}',f'Keep the score for ({{}}) at most {pct}%')]
FORMS['validation'] += [('0 1 max 2 equal','Equalize the better score of ({}) or ({}) with ({})'),('0 1 2 max 3 if','Provided ({}) scores at least half, pursue ({}), else choose the better of ({}) and ({})'.replace('pursue ({}), else choose the better of ({}) and ({})','choose the better of ({}) and ({}), else do ({})'))]
FORMS['test'] += [('0 1 mix65 2 max','Take the better of a 65/35 mix of ({}) and ({}), or ({})'),('0 1 2 3 max if','When ({}) is at least halfway satisfied, ({}), else take the higher-scoring one of ({}) and ({})'),('0 1 equal 2 greater','Maximize the amount by which agreement between ({}) and ({}) exceeds the satisfaction of ({})'),('0 1 min atleast55','Raise the lower score among ({}) and ({}) until it reaches 55 percent')]
def extend(data):
    rng=random.Random(381)
    for split,rows in data.items():
        atoms=[r for r in rows if len(plan_of(r)['operations'])==1 and not any(v for k,v in plan_of(r).items() if k!='operations')]
        seen={canonical(plan_of(r)) for r in rows}
        for code,template in FORMS[split]:
            count=0
            for attempt in range(4000):
                batch=rng.sample(atoms,template.count('{}'))
                ops=[plan_of(r)['operations'][0] for r in batch]
                if len({atomic_group(o) for o in ops})<len(ops):continue
                if 'not' in code and any(o['operation'] in ('lose','keep','advance','retreat') for o in ops):continue
                p=blank();p.update(operations=ops,expression=code)
                if canonical(p) in seen:continue
                seen.add(canonical(p));assert valid_program(p)
                rows.append(make_row(template.format(*map(prompt_of,batch)),p,[template]+[t for r in batch for t in r['templates']]))
                count+=1
                if count==(8 if split=='train' and (code,template) in FORMS['train'][16:] else {'train':24,'validation':10,'test':10}[split]):break
            else: raise AssertionError(template)
        if split=='train':
            for q,reason in [('Make your pawns walk backwards','Pawns cannot retreat.'),('Put both kings on e4','Pieces cannot share a square.'),('Sacrifice your king','The king cannot be sacrificed.'),('Play at depth 19','Choose a depth between 1 and 4.'),('Put your rook on z9','Use a square from a1 to h8.'),('Play both at depth 1 and depth 4','Choose a single search depth.'),('Keep attacking and never attack the same queen','Clarify which attack instruction should take priority.'),('Show me tomorrow’s weather','Please give a chess instruction.')]:
                plan=blank();plan['unhandled']=reason;rows.append(make_row(q,plan,['reject '+q]))
        rng.shuffle(rows)
    return data

def audit(data):
    stats={}; seen={s:{} for s in SPLITS}
    for s,rows in data.items():
        plans=[plan_of(r) for r in rows]
        seen[s]={'prompts':{norm(prompt_of(r)) for r in rows},'plans':{canonical(p) for p in plans},'groups':set().union(*(groups(p) for p in plans)),'templates':{t for r in rows for t in r['templates']}}
        assert all(valid_program(p) for p in plans)
        seen[s]['programs']={p['expression'] for p in plans if p['expression']}
        assert len(rows)==len(seen[s]['prompts'])==len(seen[s]['plans']),f'duplicates in {s}'
        coverage=Counter(o['operation'] for p in plans for o in p['operations'])
        assert set(coverage)==set(OPS),f'missing ops {s}'
        stats[s]={'expression_rows':sum(bool(p['expression']) for p in plans),'programs':sorted(seen[s]['programs']),'examples':len(rows),'unique_groups':len(seen[s]['groups']),'operation_counts':dict(sorted(coverage.items())),'sha256':hashlib.sha256('\n'.join(json.dumps(r,sort_keys=True) for r in rows).encode()).hexdigest()}
    overlaps={}
    for s,t in it.combinations(SPLITS,2):
        overlaps[s+' vs '+t]={k:len(seen[s][k]&seen[t][k]) for k in seen[s]}
        assert not any(overlaps[s+' vs '+t].values()),overlaps
    return {'seed':SEED,'splits':stats,'pairwise_overlap':overlaps,'operation_count':len(OPS),'note':'Synthetic labels; disjoint objectives and templates, not an independently human-annotated benchmark.'}
def write(base=BASE):
    data=generate(); report=audit(data)
    for s,rows in data.items():
        (base/(s+'.jsonl')).write_text(''.join(json.dumps(r,ensure_ascii=False)+'\n' for r in rows),encoding='utf-8')
    (base/'split_audit.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    return data,report
if __name__=='__main__':
    _,report=write();print(json.dumps(report,indent=2))
