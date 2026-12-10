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
for m in re.finditer(r'[^<>]{0,40}共[^<>]{0,40}',t): print('TOT',m.group(0).strip())
tb=re.search(r'<table[^>]*id="tpam"[\s\S]*?</table>',t) or re.search(r'<tbody[\s\S]*?</tbody>',t)
rows=re.findall(r'<tr[\s\S]*?</tr>',tb.group(0) if tb else t)
print('ROWS',len(rows))
for r in rows[:6]: print('ROW',txt(r)[:400]); print('  LINKS',re.findall(r'href="([^"]*pk[^"]*)"',r)[:3])
links=re.findall(r'href="([^"]*(?:pk|Pk)=[^"]*)"',t)
print('ALL pk links sample',links[:5])
if links:
    u=html.unescape(links[0]); u=u if u.startswith('http') else 'https://web.pcc.gov.tw'+u
    s,d=get(u); print('DETAIL',u,s,len(d)); print(txt(d)[:5000])
# range limits
for st,en in [('2020/01/01','2025/12/31'),('2017/01/01','2017/12/31')]:
    s,t=search('音樂',st,en,10); print('RANGE',st,en,len(t),[m.group(0).strip() for m in re.finditer(r'[^<>]{0,30}共[^<>]{0,30}',t)][:4], re.findall(r'(?:錯誤|不得|超過|alert)[^<>]{0,80}',t)[:3])
