import json,random,math,re,unicodedata
from datetime import datetime,timedelta
from zoneinfo import ZoneInfo
random.seed(2026)
d=json.load(open('seed.json'));base=d['meta']['base']
T={b['t']:b for b in base}
teams=[b['t'] for b in base]+['WITHDRAWN']
slots=teams+['BYE']  # 16
n=len(slots)
def slug(s):return re.sub(r'^-|-$','',re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFD',s.lower())))[:40]
avgF=sum(b['tf'] for b in base)/sum(b['sp'] for b in base)
def po(l):
    L=math.exp(-l);p=1;c=0
    while True:
        c+=1;p*=random.random()
        if p<=L:return c-1
fx=[];arr=list(range(n));start=datetime(2026,8,16,15,0,tzinfo=ZoneInfo('Europe/Berlin'))
for r in range(n-1):
    day=start+timedelta(days=7*r)
    for k in range(n//2):
        h,a=arr[k],arr[n-1-k]
        if (r+k)%2:h,a=a,h
        H,A=slots[h],slots[a]
        if 'BYE' in (H,A) or 'WITHDRAWN' in (H,A):continue
        att=lambda t:T[t]['tf']/T[t]['sp'];de=lambda t:T[t]['tg']/T[t]['sp']
        lh=att(H)*de(A)/avgF*1.12;la=att(A)*de(H)/avgF*0.92
        ko=day
        if H=='TSV Sotzweiler-Bergweiler' or A=='TSV Sotzweiler-Bergweiler':ko=day.replace(hour=14,minute=30)
        fx.append({'id':f"md{r+1}-{slug(H)}-{slug(A)}"[:100],'md':r+1,'ko':ko.astimezone(ZoneInfo('UTC')).strftime('%Y-%m-%dT%H:%M:%S.000Z'),'h':H,'a':A,'hg':po(lh),'ag':po(la),'st':'beendet','mock':True})
    arr=[arr[0]]+[arr[-1]]+arr[1:-1]
PASCAL='u_MH02tXqoFIFoizn0n9yKpA'
P={PASCAL:('Pascal',.55,'own'),'mock-kalle':('Kalle',.68,'fan:SV Hasborn 2'),'mock-jonas':('Jonas',.5,'foe:SV Victoria St. Wendel 2'),'mock-mehmet':('Mehmet',.45,'goals'),'mock-tobi':('Tobi',.45,'draw'),'mock-basti':('Basti',.42,'wall'),'mock-lukas':('Lukas',.4,'away'),'mock-dennis':('Dennis',.4,'skip'),'mock-bernd':('Trainer Bernd',.62,'home'),'mock-heinz':('Platzwart Heinz',.3,'')}
sgn=lambda x:(x>0)-(x<0)
tips={}
for pid,(name,sk,st) in P.items():
    t={}
    for m in fx:
        if st=='skip' and m['md'] in (6,11):continue
        if random.random()<.04:continue
        if random.random()<sk*.22:h,a=m['hg'],m['ag']
        else:
            h,a=random.choice([(1,0),(2,1),(2,0),(1,1),(0,0),(0,1),(1,2),(3,1),(2,2),(0,2),(3,0),(1,3)])
            if random.random()<sk*.9:
                tt=sgn(m['hg']-m['ag'])
                if sgn(h-a)!=tt:
                    if tt>0:h,a=max(h,a)+(h==a),min(h,a)
                    elif tt<0:h,a=min(h,a),max(h,a)+(h==a)
                    else:a=h
        if st=='goals' and random.random()<.7:h,a=h+random.choice([1,2]),a+random.choice([0,1,2])
        if st=='draw' and random.random()<.45:a=h
        if st=='wall' and random.random()<.7:
            if h>=a:a=0
            else:h=0
        if st=='away' and random.random()<.45 and h>=a:h,a=a,h+1 if h==a else h
        if st=='home' and random.random()<.6 and h<=a:h,a=a+1,h
        if st=='own' and 'TSV Sotzweiler-Bergweiler' in (m['h'],m['a']):
            w,l=random.choice([(2,1),(3,1),(2,0),(3,2)]);h,a=(w,l) if m['h']=='TSV Sotzweiler-Bergweiler' else (l,w)
        if st.startswith('fan:') and st[4:] in (m['h'],m['a']):
            w,l=random.choice([(2,0),(3,1),(2,1),(4,1)]);h,a=(w,l) if m['h']==st[4:] else (l,w)
        if st.startswith('foe:') and st[4:] in (m['h'],m['a']):
            w,l=random.choice([(2,0),(3,1),(2,1),(1,0)]);h,a=(l,w) if m['h']==st[4:] else (w,l)
        t[m['id']]=[h,a]
    tips[pid]=t
def pts(t,m):
    h,a=t
    if (h,a)==(m['hg'],m['ag']):return 4
    if h-a==m['hg']-m['ag']:return 3
    if sgn(h-a)==sgn(m['hg']-m['ag']):return 2
    return 0
for pid,t in tips.items():
    s=sum(pts(t[m['id']],m) for m in fx if m['id'] in t);print(P[pid][0],s,len(t))
print(len(fx),max(m['md'] for m in fx))
json.dump({'fx':fx,'tips':tips,'nick':{k:v[0] for k,v in P.items() if k.startswith('mock')}},open('mock.json','w'),ensure_ascii=False)
