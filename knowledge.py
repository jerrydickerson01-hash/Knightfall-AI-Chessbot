"""Local retrieval: lexical baseline, optional MiniLM reranking; no external text service."""
import json,re,math
from pathlib import Path
from functools import lru_cache
BASE=Path(__file__).parent
@lru_cache(maxsize=1)
def corpus():
    data=json.loads((BASE/'opening_knowledge.json').read_text(encoding='utf-8'))
    docs=[(x['name'], ' | '.join(str(x[k]) for k in ('aliases','moves','strategy','topics') if k in x)) for x in data['openings']]
    docs += [('Original strategy notes',x) for x in (BASE/'strategy_notes.txt').read_text().split('\n\n') if x.strip()]
    for p in sorted((BASE/'textbooks').glob('*.txt')):
        words=p.read_text(encoding='utf-8',errors='replace').split()
        docs += [(p.name,' '.join(words[i:i+180])) for i in range(0,len(words),150)]
    return docs

def tokens(s):return set(re.findall(r'[a-z0-9]+',s.lower()))-{'the','a','your','my','to','and','of','in','as','you','is','with','for'}
def retrieve(query,api=None,model=None):
    q=tokens(query); docs=corpus()
    normalized=' '.join(re.findall(r'[a-z0-9]+',query.lower()))
    openings=json.loads((BASE/'opening_knowledge.json').read_text(encoding='utf-8'))['openings']
    exact=set()
    for x in openings:
        if 'aliases' not in x: continue
        for alias in [x['name'],*x['aliases']]:
            phrase=' '.join(re.findall(r'[a-z0-9]+',alias.lower()))
            if phrase and ' '+phrase+' ' in ' '+normalized+' ':
                exact.add(x['name']); break
    ranked=sorted(docs,key=lambda d:len(q&tokens(' '.join(d)))/math.sqrt(max(1,len(tokens(' '.join(d))))),reverse=True)[:12]
    ranked=[d for d in ranked if q&tokens(' '.join(d))]
    if model and api and ranked:
        try:
            from semantic_embeddings import _embed
            v,*vs=_embed(api,model,[query]+[' '.join(d) for d in ranked]); ranked=[d for _,d in sorted(zip([sum(a*b for a,b in zip(v,w)) for w in vs],ranked),key=lambda p:p[0],reverse=True)]
        except Exception:pass
    ranked=[d for d in docs if d[0] in exact]+[d for d in ranked if d[0] not in exact]
    return '\n'.join(f'[{name}] {body[:900]}' for name,body in ranked[:4])
