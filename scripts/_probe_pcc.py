import urllib.request, urllib.parse, json, time
UA='Mozilla/5.0 (compatible; moc-project-study public procurement data)'
def get(u):
    time.sleep(1.5)
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=60)
        return r.status, r.read()
    except Exception as e:
        return 'ERR', str(e).encode()
q=urllib.parse.quote('演唱會')
for u in [f'https://pcc.g0v.ronny.tw/api/searchbytitle?query={q}&page=1',
          'https://pcc.g0v.ronny.tw/api/',
          f'https://web.pcc.gov.tw/prkms/tender/common/basic/readTenderBasic?pageSize=10&firstSearch=true&searchType=basic&isBinding=N&isLogIn=N&level_1=on&orgName=&orgId=&tenderName={q}&tenderType=TENDER_DECLARATION&tenderWay=TENDER_WAY_ALL_DECLARATION&dateType=isDate',
          'https://web.pcc.gov.tw/prkms/tender/common/agent/indexTenderAgent',
          'https://data.gov.tw/dataset/159849']:
    s,b=get(u); print('==',u[:90],s,len(b)); print(b[:600].decode('utf-8','replace'))
