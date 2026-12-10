import urllib.request, re, json
UA='Mozilla/5.0 (X11; Linux x86_64) Chrome/120'
def get(u):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=60); return r.status, r.read()
    except Exception as e: return 'ERR', str(e).encode()
for ds in ['6810','6809','6155','6573','6410','25195','159121','163972']:
    s,b=get(f'https://data.gov.tw/api/v2/rest/dataset/{ds}')
    try:
        j=json.loads(b); r=j.get('result',j)
        print('DS',ds,r.get('title'),'|',r.get('updateFrequency') or r.get('updateFreq'),'|',[ (d.get('resourceDescription') or d.get('description'), d.get('resourceDownloadUrl') or d.get('downloadURL'), d.get('format') or d.get('resourceFormat')) for d in (r.get('distribution') or [])][:4])
        print('   FIELDS', r.get('fields') or r.get('columnDescription'))
    except Exception as e: print('DS',ds,s,b[:200])
s,b=get('https://web.pcc.gov.tw/prkms/tender/common/opendata/indexOpenData'); print('PCCOD',s,len(b),re.sub(r'\s+',' ',re.sub(r'<[^>]+>',' ',b.decode('utf8','replace')))[-3000:])
