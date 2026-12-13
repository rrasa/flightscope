import json,csv,re,time,requests
from pathlib import Path
directory=Path(__file__).parent/'web'
def operators():
 lines=json.loads((directory/'network.json').read_text())['lines']
 return {r[4]:r[3] for r in csv.reader(open('/tmp/airlines.dat')) if r[3] in lines and r[7]=='Y' and re.fullmatch('[A-Z]{3}',r[4])}
def parse(raw):
 ids=json.loads((directory/'operators.json').read_text())
 flights=[]
 for a in raw['states'] or []:
  code=(a[1] or '').strip()
  if not (code[:3] in ids and re.fullmatch('[A-Z]{3}[0-9][A-Z0-9]*',code) and not a[8] and a[3] and raw['time']-a[3]<120 and None not in [a[5],a[6],a[7],a[9],a[10]]):continue
  flights.append([code,round(a[6],3),round(a[5],3),round(a[7]*3.28084),round(a[9]*3.6),round(a[10]),ids[code[:3]]])
 return dict(time=raw['time'],flights=flights)
if __name__=='__main__':
 (directory/'operators.json').write_text(json.dumps(operators()))
 r=requests.get('https://opensky-network.org/api/states/all',timeout=30);r.raise_for_status()
 radar=parse(r.json());print(len(radar['flights']))
 (directory/'radar.json').write_text(json.dumps(radar,separators=(',',':')))
