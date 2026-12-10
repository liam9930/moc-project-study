import urllib.request, urllib.parse, re, time, http.cookiejar, html
UA='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'
op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def get(u):
    time.sleep(1.5)
    try:
        r=op.open(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=90)
        return r.status, r.read().decode('utf-8','replace')
    except Exception as e:
        return 'ERR', str(e)
txt=lambda s: re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',re.sub(r'<script[\s\S]*?</script>','',s)))).strip()
B='https://web.pcc.gov.tw/prkms/tender/common/agent/readTenderAgent'
def search(name,start,end,size=100,page=1):
    p=dict(pageSize=size,firstSearch='true',searchType='basic',searchMode='common',isBinding='N',isLogIn='N',tenderName=name,tenderStatus='TENDER_STATUS_1',tenderWay='TENDER_WAY_ALL_DECLARATION',awardAnnounceStartDate=start,awardAnnounceEndDate=end)
    if page>1: p['d-16396-p']=page
    return get(B+'?'+urllib.parse.urlencode(p))
s,t=search('演唱會','2025/01/01','2025/12/31')

print('LEN',len(t))
i=t.find('共有'); print('TOTCTX',txt(t[i-200:i+300]))
tb=re.search(r'<tbody[\s\S]*?</tbody>',t)
rows=re.findall(r'<tr[\s\S]*?</tr>',tb.group(0) if tb else t)
print('RAWROW',re.sub(r'\s+',' ',rows[1])[:3000])
links=re.findall(r'href="([^"]*atm\?pk=[^"]*)"',t)
u='https://web.pcc.gov.tw'+html.unescape(links[0]); s,d=get(u); D=txt(d)
for k in ['標案名稱','得標廠商','決標金額','總決標金額','決標日期','機關名稱','底價','預算金額','採購金額']:
    for m in list(re.finditer(k,D))[:2]: print('DET',k,'|',D[m.start():m.start()+160])
j=d.find('得標廠商'); print('RAWDET',re.sub(r'\s+',' ',d[j-300:j+1500]))
s,t2=search('演唱會','2025/01/01','2025/12/31',100,2); print('PAGE2',len(t2),txt(re.search(r'<tbody[\s\S]*?</tbody>',t2).group(0))[:300] if '<tbody' in t2 else 'none')
