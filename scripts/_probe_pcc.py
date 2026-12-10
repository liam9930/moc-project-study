import urllib.request, urllib.parse, re, time, http.cookiejar
UA='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'
op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def get(u):
    time.sleep(1.5)
    try:
        r=op.open(urllib.request.Request(u,headers={'User-Agent':UA,'Accept':'text/html,application/json'}),timeout=60)
        return r.status, r.read().decode('utf-8','replace')
    except Exception as e:
        return 'ERR', str(e)
B='https://web.pcc.gov.tw/prkms/tender/common/agent/readTenderAgent'
s,t=get(B); print('FORM',s,len(t))
for m in re.finditer(r'<(input|select)[^>]*name="([^"]+)"[^>]*>',t): print(' ',m.group(1),m.group(2),re.findall(r'value="([^"]*)"',m.group(0))[:1])
for m in re.finditer(r'<select[^>]*name="([^"]+)"[\s\S]*?</select>',t): print('SEL',m.group(1),re.findall(r'value="([^"]*)"[^>]*>([^<]*)',m.group(0))[:20])
print(re.findall(r'<form[^>]*>',t))
q=urllib.parse.quote('演唱會')
for extra in ['tenderStatus=TENDER_STATUS_1&tenderWay=TENDER_WAY_ALL_DECLARATION&dateType=isDate&tenderStartDate=2025/01/01&tenderEndDate=2025/12/31',
              'searchMode=common&searchType=basic&tenderStatus=TENDER_STATUS_1&tenderWay=TENDER_WAY_ALL_DECLARATION&awardAnnounceStartDate=2025/01/01&awardAnnounceEndDate=2025/12/31',
              'tenderStatus=TENDER_STATUS_1&awardAnnounceStartDate=2025%2F01%2F01&awardAnnounceEndDate=2025%2F12%2F31&radProctrgCate=&tenderWay=1,2,3,4,5,6,7,10,12']:
    u=f'{B}?pageSize=10&firstSearch=true&isBinding=N&isLogIn=N&tenderName={q}&'+extra
    s,t=get(u); c=t.count('演唱會'); print('== TRY',s,len(t),'hits',c,extra[:60])
    i=t.find('演唱會',t.find('演唱會')+1)
    if i>0: print(re.sub(r'\s+',' ',re.sub(r'<script[\s\S]*?</script>','',t[i-2000:i+2500]))[:3000])
    for k in ['總筆數','共','筆','tpam','pk=','tenderCaseNo']: print('  ',k,t.count(k))
