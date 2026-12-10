import urllib.request, urllib.parse, json, time, re
UA='Mozilla/5.0 (compatible; moc-project-study public procurement data)'
def get(u):
    time.sleep(1.5)
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=60)
        return r.status, r.read()
    except Exception as e:
        return 'ERR', str(e).encode()
q=urllib.parse.quote('演唱會')
s,b=get('https://pcc.g0v.ronny.tw/api/'); t=b.decode('utf-8','replace')
print('G0V DOC', re.sub(r'\s+',' ',re.sub(r'<[^>]+>',' ',t))[:1500])
for u in [f'https://pcc.g0v.ronny.tw/api/searchbytitle?query={q}', f'https://pcc.g0v.ronny.tw/api/searchbytitle?query={q}&page=1&format=json']:
    s,b=get(u); print('==',u,s,b[:300])
for tt in ['TENDER_DECLARATION','TENDER_AWARD']:
    u=f'https://web.pcc.gov.tw/prkms/tender/common/basic/readTenderBasic?pageSize=10&firstSearch=true&searchType=basic&isBinding=N&isLogIn=N&level_1=on&tenderName={q}&tenderType={tt}&tenderWay=TENDER_WAY_ALL_DECLARATION&dateType=isDate&tenderStartDate=2025/01/01&tenderEndDate=2026/12/10'
    s,b=get(u); t=b.decode('utf-8','replace')
    i=t.find('演唱會'); print('== PCC',tt,s,len(t),'hits',t.count('演唱會'))
    print(re.sub(r'\s+',' ',re.sub(r'<script[\s\S]*?</script>','',t[i-1500:i+1500]))[:2500])
