# 試做：把小型中文語言模型教會評分，看比「拆字加總」準多少
import json,sys,time,math,random,torch,torch.nn as nn,numpy as np
from transformers import AutoTokenizer,AutoModel
torch.manual_seed(1);random.seed(1);torch.set_num_threads(4)
NAME=sys.argv[1];EP=int(sys.argv[2]);LR=float(sys.argv[3]);BUD=int(sys.argv[4])
import gzip,opencc;cc=opencc.OpenCC('t2s');D=json.load(gzip.open('eval/train.json.gz','rt')) # [標題, 目標分數, 權重, 類別, 可不可以拿來訓練]
for d in D:d[0]=cc.convert(d[0].replace('臺','台'))
tr=[d for d in D if d[3] not in('gold','hold','event')and not(d[3]=='hand'and d[4]==0)];te=[d for d in D if d[3] in('gold','hold','event')or(d[3]=='hand'and d[4]==0)]
tk=AutoTokenizer.from_pretrained(NAME);enc=AutoModel.from_pretrained(NAME);H=enc.config.hidden_size
class M(nn.Module):
    def __init__(s):super().__init__();s.e=enc;s.o=nn.Linear(H*2,2);s.d=nn.Dropout(.1)
    def forward(s,i,a):
        h=s.e(input_ids=i,attention_mask=a).last_hidden_state;m=a.unsqueeze(-1).float();p=torch.cat([h[:,0],(h*m).sum(1)/m.sum(1)],1);return s.o(s.d(p))
m=M();print(NAME,'參數',sum(p.numel() for p in m.parameters())/1e6,'M 訓練',len(tr),'測驗',len(te),flush=True)
def batch(b):x=tk([d[0] for d in b],padding=True,truncation=True,max_length=64,return_tensors='pt');return x['input_ids'],x['attention_mask']
opt=torch.optim.AdamW([{'params':m.e.parameters(),'lr':LR},{'params':m.o.parameters(),'lr':LR*20}],weight_decay=.01)
B=32;S=EP*len(tr)//B;sch=torch.optim.lr_scheduler.LambdaLR(opt,lambda i:min(1,(i+1)/(S*.06))*max(.02,1-i/S))
t0=time.time();k=0
def test(tag):
    m.eval();P=[]
    with torch.no_grad():
        for i in range(0,len(te),64):P+=m(*batch(te[i:i+64]))[:,0].tolist()
    m.train();return P
m.train()
for ep in range(EP):
    random.shuffle(tr);idx=sorted(range(len(tr)),key=lambda i:len(tr[i][0])//6+random.random());bs=[idx[i:i+B] for i in range(0,len(idx),B)];random.shuffle(bs);L=0
    for b in bs:
        b=[tr[i] for i in b];y=torch.tensor([d[1] for d in b],dtype=torch.float);w=torch.tensor([d[2] for d in b],dtype=torch.float);o=m(*batch(b))
        l=(w*(nn.functional.smooth_l1_loss(o[:,0],y,reduction='none',beta=1.)+.5*nn.functional.binary_cross_entropy_with_logits(o[:,1],((y/1.2).clamp(-1,1)+1)/2,reduction='none'))).mean()
        opt.zero_grad();l.backward();nn.utils.clip_grad_norm_(m.parameters(),1.);opt.step();sch.step();L+=l.item();k+=1
        if time.time()-t0>BUD:break
    P=test(ep);y=np.array([d[1] for d in te]);P=np.array(P);c=[d[3] for d in te]
    for g in('hand','gold','hold','event'):
        q=np.array([x==g for x in c]);yy=y[q];pp=P[q];n=yy!=0;v=np.where(np.abs(pp)>=.5,np.sign(pp),0)
        from sklearn.metrics import roc_auc_score as A
        print(f'第{ep+1}輪 {g} AUC{A(yy[n]>0,pp[n]):.3f} 對{(v[n]==np.sign(yy[n])).mean():.0%} 反{(v[n]==-np.sign(yy[n])).mean():.0%} 零{(v[n]==0).mean():.0%} 中性誤{(v[~n]!=0).mean() if (~n).any() else 0:.0%} 相關{np.corrcoef(pp,yy)[0,1]:.3f}',flush=True)
    print('損失',round(L/len(bs),4),round(time.time()-t0),'秒',flush=True)
    if time.time()-t0>BUD:break
