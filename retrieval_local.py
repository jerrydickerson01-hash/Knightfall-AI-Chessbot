"""Training-only exact-example retrieval; no external dependencies."""
import json,re
from pathlib import Path
ROWS=json.loads((Path(__file__).parent/'retrieval_examples.json').read_text())
def key(text):
    return ' '.join(re.findall(r"[a-z0-9']+",text.lower().replace("’","'")))

# Only provide a demonstration for an exact normalized training request.
# A high word overlap can still reverse negation or swap both owners.
INDEX={}
for text,plan in ROWS:
    k=key(text)
    if k in INDEX and INDEX[k]!=plan:
        INDEX[k]=None
    else:
        INDEX[k]=plan

def examples(query):
    plan=INDEX.get(key(query))
    return [(query,plan)] if plan else []

def augment_examples(messages,query):
    found=examples(query)
    if not found:
        return messages
    out=[dict(m) for m in messages]
    out[0]['content']+='\nMatching training reference (verify against the request): '+json.dumps(found[0][1],separators=(',',':'))
    return out
