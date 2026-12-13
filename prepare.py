import pandas as pd, numpy as np, csv,json,pathlib,math
from nycflights13 import flights,weather,airlines
from sklearn.metrics import roc_auc_score,mean_absolute_error
from xgboost import XGBClassifier,XGBRegressor
def src(x):
 p=pathlib.Path('/tmp/'+x+'.dat')
 if not p.exists():
  import requests
  r=requests.get('https://raw.githubusercontent.com/jpatokal/openflights/master/data/'+p.name,timeout=60);r.raise_for_status();p.write_bytes(r.content)
 return list(csv.reader(p.open()))
def save(n,d):json.dump(d,open('web/'+n+'.json','w'),separators=(',',':'),allow_nan=False)
a={r[4]:[r[2] or r[1],round(float(r[6]),4),round(float(r[7]),4),r[11].split('/')[0],r[11],r[3]] for r in src('airports') if len(r[4])==3}
c={r[0]:r[1] for r in src('airlines')}
routes={};names={}
for r in src('routes'):
 k,m,o,_,d=r[:5]
 if len(k)!=2 or o not in a or d not in a or o==d or r[7]!='0':continue
 names[k]=c.get(m,names.get(k,k))
 routes.setdefault(o+d,[]).append(k)
preferred='CGKHND SINLHR HKGLAX SYDSIN DXBCGK ICNLAX KULBKK JFKLAX LHRJFK CDGDXB AKLLAX SFOHND'.split()
keys=list(dict.fromkeys([k for k in preferred if k in routes]+sorted(routes)))
used=set(j[:3] for j in keys)|set(j[3:] for j in keys)
air={k:a[k] for k in a if k in used}
save('network',dict(ports=air,lines=names,routes=[[k[:3],k[3:],*sorted(set(routes[k]))] for k in keys]))
print(len(keys),len(air))
f=flights.copy()
f['load']=f.groupby(['origin','time_hour']).flight.transform('size')
f['corridor']=f.origin+f.dest
f['late']=f.arr_delay.ge(15)
f['cancel']=f.dep_time.isna()
f['minutes']=f.arr_delay.clip(lower=0)
def stats(x):
 return [[k,len(v),round(100*v.arr_delay.lt(15).sum()/max(1,v.arr_delay.count()),1),round(v.minutes.mean(),1) if v.minutes.count() else 0,round(v.cancel.mean()*100,1),round(v.air_time.mean()) if v.air_time.count() else 0] for k,v in x.groupby('carrier') if v.arr_delay.count()>=10]
corr={k:stats(v) for k,v in f.groupby('corridor') if len(v)>200}
dep={k:v.hour.value_counts().reindex(range(24),fill_value=0).tolist() for k,v in f.groupby('origin')}
arr={k:(v.sched_arr_time//100%24).value_counts().reindex(range(24),fill_value=0).tolist() for k,v in f.groupby('dest')}
save('ops',dict(dep=dep,arr=arr,stats={'All':stats(f),**corr},airlines=dict(zip(airlines.carrier,airlines.name))))
f=f.dropna(subset=['arr_delay']).merge(weather[['origin','time_hour','wind_speed','visib','precip']],on=['origin','time_hour']).dropna(subset=['wind_speed','visib','precip'])
hist=f[f.month<=2].groupby('corridor').late.mean().to_dict()
f['prior']=f.corridor.map(hist).fillna(.2)*100
f=f[(f.month>=3)&(f.wind_speed<100)]
features=['hour','load','wind_speed','visib','precip','prior','distance','month']
train=f.day<=23
X=f[features].values
def tree(d):
 if 'leaf' in d:return round(d['leaf'],7)
 return [int(d['split'][1:]),d['split_condition'],*map(tree,d['children'])]
out=dict(hist=hist,train=int(train.sum()),test=int((~train).sum()))
for key,model,target,base in [('risk',XGBClassifier,'late',.5),('minutes',XGBRegressor,'minutes',10)]:
 y=f[target].values
 m=model(n_estimators=80,max_depth=4,learning_rate=.1,n_jobs=3,base_score=base)
 m.fit(X[train],y[train])
 score=roc_auc_score(y[~train],m.predict_proba(X[~train])[:,1]) if key=='risk' else mean_absolute_error(y[~train],m.predict(X[~train]))
 print(key,score)
 out[key]=dict(trees=[tree(json.loads(t)) for t in m.get_booster().get_dump(dump_format='json')],score=round(score,3))
save('model',out)
