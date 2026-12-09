import re, urllib.request, html, time
UA='Mozilla/5.0 (compatible; moc-project-study public grant data)'
def get(u):
    time.sleep(1.5)
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=60).read()
base='https://www.cip.gov.tw/zh-tw/news/data-list/A0B9313839EF53DE/'
for p in (1,2):
    h=get(base+f'index.html?cumid=A0B9313839EF53DE&currentPage={p}').decode('utf-8','replace')
    items=re.findall(r'<a href="([0-9A-F]{32}-info\.html)"[\s\S]*?<p>([^<]+)</p>',h)
    print('PAGE',p,len(items),[t for _,t in items])
d=get(base+'46BFBCE9E88B1909DD8F79BD55AAD5D4-info.html').decode('utf-8','replace')
for m in re.finditer(r'href="([^"]+)"[^>]*>([\s\S]{0,300}?)</a>',d):
    t=re.sub(r'<[^>]+>|\s+',' ',m.group(2)).strip()
    if re.search(r'\.(pdf|ods|odt|xlsx?|csv|docx?)|download|file|Upload|attach',m.group(1)+t,re.I): print('F',t[:80],'|',html.unescape(m.group(1))[:200])
i=d.find('114年度第3季'); print(re.sub(r'\s+',' ',re.sub(r'<script[\s\S]*?</script>','',d[i:i+3000]))[:2500])
