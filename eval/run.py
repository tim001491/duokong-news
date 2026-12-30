import json,sys,time,urllib.request
M=sys.argv[1];T=json.load(open('eval/titles.json'))
RULE='''你是台灣股市的新聞編輯。判斷每則新聞標題，對台股大盤和台指期接下來是利多還是利空，每則給一個代號。
代號：u＝利多，d＝利空，後面接影響力1到5。0＝中性、無關，或多空互抵。
影響力：5 足以左右大盤好幾天；4 大盤或台積電單日可能動1%以上；3 影響整個族群，或美股大跌、外資大買賣、升息預期升高這類；2 影響幾檔個股或大盤一點點；1 幾乎只是背景。大多數是1或2，3不多，4和5極少。
原則：
- 利空：美債殖利率上升、升息、通膨升溫、油價大漲、戰爭、台海緊張、出口管制加嚴、關稅、美股或費半下跌、外資賣超、記憶體跌價、駭客勒索、調降目標價、AI泡沫疑慮。
- 利多：降息、殖利率下降、油價下跌、美股或費半上漲、外資買超、產品漲價、訂單滿、產能售罄、調高目標價、擴產、營收成長、國家隊或政府基金進場。
- 競爭對手（三星、中國晶片廠）變強是利空，變弱是利多。
- 盤點、懶人包、教學、廣告、人物花絮、捐贈、活動、跟台股無關的外國公司，給0。
- 只是描述台股自己盤中或收盤漲跌，是結果不是原因，給0。
- 一句裡有好有壞，看重點落在哪；真的抵銷給0。'''
V=['0']+[s+str(i) for s in 'ud' for i in range(1,6)]
def ask(ts):
    ks=[str(i+1) for i in range(len(ts))]
    body={'model':M,'stream':False,'think':False,'options':{'temperature':0,'num_ctx':4096},'format':{'type':'object','properties':{k:{'type':'string','enum':V} for k in ks},'required':ks},
      'messages':[{'role':'system','content':RULE},{'role':'user','content':'\n'.join(f'{k}. {t}' for k,t in zip(ks,ts))+'\n\n用 JSON 回答，每個編號對一個代號。'}]}
    r=json.load(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:11434/api/chat',json.dumps(body).encode(),{'Content-Type':'application/json'}),timeout=900))
    o=json.loads(r['message']['content']);return [o.get(k,'?') for k in ks]
for name in ('gold','track'):
    t0=time.time();out=[]
    for i in range(0,len(T[name]),16):
        try:out+=ask(T[name][i:i+16])
        except Exception as e:out+=['?']*len(T[name][i:i+16]);print('ERR',str(e)[:200],flush=True)
        if time.time()-t0>1100:break
    print(f'RES|{M}|{name}|{round(time.time()-t0)}s|'+','.join(out),flush=True)
