import json,sys,time,math,re,urllib.request
M,src,part,parts,limit=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5])
T=json.load(open(src));T=[(i,x if isinstance(x,str) else x['t']) for i,x in enumerate(T)][part::parts]
RULE='''你是台灣股市的新聞編輯。判斷每則新聞標題，對台股大盤和台指期接下來是利多還是利空，每則給一個代號。
代號：u＝利多，d＝利空，後面接影響力1到5。0＝中性、無關，或多空互抵。
影響力：5 足以左右大盤好幾天；4 大盤或台積電單日可能動1%以上；3 影響整個族群，或美股大跌、外資大買賣、升息預期升高這類；2 影響幾檔個股或大盤一點點；1 幾乎只是背景。大多數是1或2，3不多，4和5極少。
原則：
- 利空：美債殖利率上升、升息、通膨升溫、油價大漲、戰爭、台海緊張、出口管制加嚴、關稅、美股或費半下跌、外資賣超、記憶體跌價、駭客勒索、調降目標價、AI泡沫疑慮。
- 利多：降息、殖利率下降、油價下跌、美股或費半上漲、外資買超、產品漲價、訂單滿、產能售罄、調高目標價、擴產、營收成長、國家隊或政府基金進場。
- 競爭對手（三星、中國晶片廠）變強是利空，變弱是利多。
- 盤點、懶人包、教學、廣告、人物花絮、捐贈、活動、跟台股無關的外國公司，給0。
- 只是描述台股自己盤中或收盤漲跌，是結果不是原因，給0。
- 一句裡有好有壞，看重點落在哪；真的抵銷給0。
- 壞事變少、結束、緩和是利多；好事變少、結束、落空是利空。
例子：
美5月CPI降幅超過預期 升息壓力減輕 → u3
聯準會按兵不動 會後說法偏鷹 → d2
外資結束連7賣 → u2
外資由買轉賣 單日賣超260億 → d3
台股收盤漲188點 量縮觀望 → 0
記憶體合約價再漲一成 模組廠受惠 → u3
三星HBM良率追上 搶輝達訂單 → d2
美伊同意停火60天 油價急跌 → u2
某藥廠新藥取得許可 → 0
存股族必看 三檔高股息ETF比一比 → 0
外資下修IC設計廠目標價 → d1
散熱廠3月營收創新高 → u1
北京宣布稀土出口須逐案審批 → d3
證交所公布處置股名單 → 0
法說會時間表一次看 → 0'''
V=['0']+[s+str(i) for s in 'ud' for i in range(1,6)]
def ask(ts):
    ks=[str(i+1) for i in range(len(ts))]
    body={'model':M,'stream':False,'think':False,'logprobs':True,'top_logprobs':8,'options':{'temperature':0,'num_ctx':4096},'format':{'type':'object','properties':{k:{'type':'string','enum':V} for k in ks},'required':ks},
      'messages':[{'role':'system','content':RULE},{'role':'user','content':'\n'.join(f'{k}. {t}' for k,t in zip(ks,ts))+'\n\n用 JSON 回答，每個編號對一個代號。'}]}
    r=json.load(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:11434/api/chat',json.dumps(body).encode(),{'Content-Type':'application/json'}),timeout=900))
    o=json.loads(r['message']['content']);P={};s=''
    for e in r.get('logprobs') or []:
        m=re.search(r'"(\d+)"\s*:\s*"?$',s)
        if m and m[1] not in P and re.match(r'\s*"?[ud0]',e['token']):
            q={'u':0,'d':0,'0':0}
            for c in e.get('top_logprobs') or []:
                h=c['token'].strip().lstrip('"')[:1]
                if h in q:q[h]+=math.exp(c['logprob'])
            z=sum(q.values()) or 1;P[m[1]]=[round(q['u']/z*100),round(q['d']/z*100)]
        s+=e['token']
    return [(o.get(k,'?'),P.get(k)) for k in ks],r
t0=time.time();out=[];B=16
for i in range(0,len(T),B):
    b=T[i:i+B]
    try:
        a,r=ask([t for _,t in b]);out+=[[n,y,p] for (n,_),(y,p) in zip(b,a)]
        if i==0:print('速度 讀',round(r['prompt_eval_count']/(r['prompt_eval_duration']/1e9)),'寫',round(r['eval_count']/(r['eval_duration']/1e9),1),'token/s',r['prompt_eval_count'],r['eval_count'],'｜有機率',sum(p is not None for _,_,p in out),flush=True)
    except Exception as e:print('ERR',str(e)[:200],flush=True)
    if time.time()-t0>limit:break
print(M,src,part,'完成',len(out),'/',len(T),round(time.time()-t0),'s',flush=True)
json.dump(out,open(f'out-{part}.json','w'))
if src.endswith('test.json'):print('RES|'+M+'|'+json.dumps(out,separators=(',',':')),flush=True)
