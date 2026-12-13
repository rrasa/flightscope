from pathlib import Path
import os,time,json,math,psycopg,requests
from fastapi import FastAPI, HTTPException,Query
from fastapi.staticfiles import StaticFiles
from radar import parse
base=Path(__file__).parent
root=base/'web'
def data(k):return json.loads((root/(k+'.json')).read_text())
network=data('network')
ops=data('ops')
model=data('model')
app=FastAPI(title='FlightScope')
dsn=os.getenv('DATABASE_URL')
@app.get('/api/routes')
def routes(origin:str='',destination:str='',limit:int=Query(100,ge=1,le=1000)):
    a,b=origin.upper(),destination.upper()
    if dsn:
        with psycopg.connect(dsn) as conn:
            return [[x,y,*z] for x,y,z in conn.execute("SELECT origin,destination,carriers FROM flightscope.route WHERE (%s='' OR origin=%s) AND (%s='' OR destination=%s) ORDER BY origin,destination LIMIT %s",(a,a,b,b,limit))]
    return [r for r in network['routes'] if (not a or r[0]==a) and (not b or r[1]==b)][:limit]
@app.get('/api/traffic/{airport}')
def traffic(airport:str):
    return {k:ops[k].get(airport.upper(),[]) for k in ['dep','arr']}
@app.get('/api/airlines')
def airlines(corridor:str='All'):
    return ops['stats'].get(corridor,[])
@app.get('/api/predict')
def predict(origin:str,destination:str,hour:int=Query(17,ge=0,le=23),load:int=Query(32,ge=1,le=60),wind:float=Query(12,ge=0,le=45),visibility:float=Query(9,ge=0,le=10),rain:float=Query(0,ge=0,le=.6),month:int=Query(7,ge=3,le=12)):
    a,b=origin.upper(),destination.upper()
    if not any(r[:2]==[a,b] for r in network['routes']):raise HTTPException(404,'Unknown route')
    la,lo,lb,ln=map(math.radians,network['ports'][a][1:3]+network['ports'][b][1:3])
    distance=round(6371*math.acos(max(-1,min(1,math.sin(la)*math.sin(lb)+math.cos(la)*math.cos(lb)*math.cos(lo-ln)))))
    f=[hour,load,wind,visibility,rain,100*model['hist'].get(a+b,.2),distance/1.60934,month]
    def val(t):
        while isinstance(t,list):t=t[2 if f[t[0]]<t[1] else 3]
        return t
    return dict(extrapolated=a+b not in model['hist'],probability=1/(1+math.exp(-sum(map(val,model['risk']['trees'])))),minutes=max(0,10+sum(map(val,model['minutes']['trees']))))
cache={}
@app.get('/api/radar')
def radar():
    if time.time()>cache.get('expiry',0):
        cache['expiry']=time.time()+180
        try:
            response=requests.get('https://opensky-network.org/api/states/all',timeout=10)
            response.raise_for_status()
            parsed=parse(response.json())
            if parsed['flights']:cache['data']=parsed
        except (requests.RequestException,ValueError):pass
    return cache.get('data') or data('radar')
app.mount('/',StaticFiles(directory=root,html=True))
if __name__=='__main__':
    from nycflights13 import flights as f
    if not dsn:raise SystemExit('Set DATABASE_URL to a PostgreSQL database with PostGIS available')
    with psycopg.connect(dsn) as conn:
        conn.execute((base/'schema.sql').read_text())
        for q in (base/'load.sql').read_text().split(';'):
            if q.strip():conn.execute(q.replace('$1','%s'),[(root/'network.json').read_text()])
        with conn.cursor() as cur:
            cur.execute('TRUNCATE flightscope.schedule')
            with cur.copy('COPY flightscope.schedule FROM STDIN') as cp:
                for row in f.itertuples():
                    nullable=lambda n:None if math.isnan(n) else int(n)
                    cp.write_row((row.origin,row.dest,row.carrier,row.month,row.day,row.hour,row.sched_arr_time//100%24,nullable(row.arr_delay),math.isnan(row.dep_time),nullable(row.air_time)))
