from neural import Encoder,unit,DIR,clauses,neutral
from prepare_training import OPS,plan_of,prompt_of,norm
import json,torch,numpy as np
import torch.nn.functional as F
from pathlib import Path
def examples(rows):
    x=[];y=[]
    for r in rows:
        ops=plan_of(r)['operations']; parts=clauses(prompt_of(r))
        if not ops or plan_of(r).get('expression'):continue
        if len(parts)<len(ops):raise ValueError(prompt_of(r))
        for part,op in zip(parts,ops):
            x.append(part);y.append(OPS.index(op['operation']))
    return x,np.array(y)
def fit(train,val,path=DIR):
    torch.manual_seed(42)
    enc=Encoder(path,False)
    tx,ty=examples(train);vx,vy=examples(val)
    assert not ({norm(x) for x in tx}&{norm(x) for x in vx})
    # One vector per distinct training phrase per class. Validation never contributes
    # a vector to prototype construction or gradient updates.
    extras=json.loads((Path(__file__).parent/'intents.json').read_text())
    assert set(extras)==set(OPS)
    tx=list(tx);ty=list(ty)
    for k,phrases in extras.items():
        for phrase in phrases:tx.append(phrase);ty.append(OPS.index(k))
    assert not ({norm(x) for x in tx}&{norm(x) for x in vx})
    pairs=list(dict.fromkeys((neutral(t),int(i)) for t,i in zip(tx,ty)))
    tx,ty=zip(*pairs);ty=np.array(ty)
    X=torch.from_numpy(enc.vectors(list(tx))); y=torch.tensor(ty)
    V=enc.vectors(vx)
    def centers(z):
        return unit(np.stack([z[ty==i].mean(0) for i in range(len(OPS))]))
    def accuracy(scores):return float((scores.argmax(1)==vy).mean())
    raw=accuracy(V@centers(X.numpy()).T)
    layer=torch.nn.Linear(384,128)
    optimizer=torch.optim.AdamW(layer.parameters(),lr=.003,weight_decay=.02)
    best=-1;eye=torch.eye(len(y),dtype=torch.bool)
    positives=y[:,None].eq(y[None,:])&~eye
    counts=positives.sum(1)
    for epoch in range(1,61):
        z=F.normalize(torch.tanh(layer(X)),dim=1)
        logits=(z@z.T/.09).masked_fill(eye,-1e4)
        per=-(logits.log_softmax(1)*positives).sum(1)/counts.clamp(min=1)
        weights=1/torch.bincount(y)[y].float()
        loss=(per*weights).sum()/weights.sum()
        optimizer.zero_grad();loss.backward();optimizer.step()
        if epoch%3:continue
        with torch.no_grad():
            enc.W=layer.weight.numpy().copy();enc.bias=layer.bias.numpy().copy()
            enc.centers=centers(F.normalize(torch.tanh(layer(X)),dim=1).numpy())
            scores=enc.scores(V); acc=accuracy(scores)
            if acc>best:
                best=acc;best_epoch=epoch
                np.savez_compressed(Path(path)/'projection.npz',W=enc.W,bias=enc.bias,centers=enc.centers,labels=np.array(OPS),floor=.50)
    model=Encoder(path)
    score=model.scores(V)
    ranks=np.sort(score,axis=1)
    kept=(ranks[:,-1]>=model.floor)&(ranks[:,-1]-ranks[:,-2]>=.06)
    result=dict(accepted=int(kept.sum()),correct_accepted=int(((score.argmax(1)==vy)&kept).sum()),train_phrases=len(tx),validation_clauses=len(vx),frozen_top1=raw,contrastive_top1=best,best_epoch=best_epoch,classes=len(OPS))
    print(result)
    (Path(path)/'validation.json').write_text(json.dumps(result,indent=2))
    return model,result
if __name__=='__main__':
    from prepare_training import generate,audit
    data=generate();audit(data);fit(data['train'],data['validation'])
