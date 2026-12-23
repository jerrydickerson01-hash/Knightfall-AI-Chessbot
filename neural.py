"""Shared local sentence encoder and learned contrastive projection."""
from pathlib import Path
import json,re,functools
import numpy as np
from tokenizers import Tokenizer
import onnxruntime as ort
ort.disable_telemetry_events()
DIR=Path(__file__).parent/'encoder'
def unit(x):
    return x/np.maximum(np.linalg.norm(x,axis=-1,keepdims=True),1e-8)
def clauses(text):
    return [p.strip() for p in re.split(r'\s*(?:; also | and also | as well as this: | while simultaneously working on this goal: |[,;]?\s+(?:and|then|while|but)\s+(?=(?:keep|bring|place|avoid|protect|target|put|use|try|control|attack|defend|move|push|give|pull|make|align|spread|cluster|advance|retreat|do not|occupy|play|set)\b))',text,flags=re.I) if p.strip()][:8]
def neutral(text):
    # Keep verbs, negation and geometry. Reduce spurious correlations with piece identities.
    text=re.sub(r"\b(?:your|my|their|our)\s+(?:non[- ]?pawn pieces?|pawns?|knights?|bishops?|rooks?|queens?|kings?|pieces?)\b","the piece",text,flags=re.I)
    return re.sub(r'\b[a-h][1-8]\b','the square',text,flags=re.I)
class Encoder:
    def __init__(self,path=DIR,load=True):
        self.path=Path(path)
        opts=ort.SessionOptions();opts.intra_op_num_threads=2;opts.inter_op_num_threads=1
        self.session=ort.InferenceSession(str(self.path/'model_quint8_avx2.onnx'),opts,providers=['CPUExecutionProvider'])
        self.tok=Tokenizer.from_file(str(self.path/'tokenizer.json'))
        self.tok.enable_truncation(max_length=128);self.tok.enable_padding(pad_id=0,pad_token='[PAD]')
        if load:
            with np.load(self.path/'projection.npz',allow_pickle=False) as w:
                self.W=w['W'];self.bias=w['bias'];self.centers=w['centers'];self.labels=w['labels'].tolist();self.floor=float(w['floor'])
    def vectors(self,texts):
        out=[]
        for i in range(0,len(texts),24):
            batch=self.tok.encode_batch([neutral(t) for t in texts[i:i+24]])
            ids=np.array([b.ids for b in batch],dtype=np.int64)
            mask=np.array([b.attention_mask for b in batch],dtype=np.int64)
            h=self.session.run(None,dict(input_ids=ids,attention_mask=mask,token_type_ids=np.zeros_like(ids)))[0]
            out.append((h*mask[:,:,None]).sum(1)/mask.sum(1,keepdims=True))
        return unit(np.concatenate(out).astype('float32'))
    def scores(self,x):
        return unit(np.tanh(x@self.W.T+self.bias))@self.centers.T
    def hints(self,texts):
        parts=[clauses(t) for t in texts]
        chunks=list(dict.fromkeys(s for p in parts for s in p))
        if not chunks:return [[] for p in parts]
        lut={}
        for s,row in zip(chunks,self.scores(self.vectors(chunks))):
            a,b=np.argsort(-row)[:2]
            lut[s]=[self.labels[a]] if row[a]>=self.floor and row[a]-row[b]>=.06 else []
        return [[lut[s] for s in p] for p in parts]
    @functools.lru_cache(maxsize=256)
    def hint(self,text):
        return self.hints([text])[0]
def augment(prompt,hints):
    if not any(hints):return prompt
    return prompt.replace('\nReturn the complete plan as JSON.','\nTentative clause intents: '+json.dumps(hints,separators=(',',':'))+'\nReturn the complete plan as JSON.')
