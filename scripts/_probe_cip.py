import re, urllib.request, html, time
UA='Mozilla/5.0 (compatible; moc-project-study public grant data)'
def get(u):
    time.sleep(1.5)
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=60).read()
u='https://www.cip.gov.tw/zh-tw/news/data-list/1DBF9228B388688D/index.html?cumid=1DBF9228B388688D'
h=get(u).decode('utf-8','replace')
print(len(h))
for m in re.finditer(r'<a[^>]+href="([^"]+)"[^>]*>([\s\S]{0,300}?)</a>',h):
    t=re.sub(r'<[^>]+>|\s+',' ',m.group(2)).strip()
    if re.search(r'補助|季|捐',t) or 'page' in m.group(1).lower(): print('A',t[:80],'|',html.unescape(m.group(1))[:160])
first=None
for m in re.finditer(r'href="([^"]+)"[^>]*>([^<]*季[^<]*)<',h):
    first=html.unescape(m.group(1)); break
if first:
    d=get(urllib.request.urljoin(u,first)).decode('utf-8','replace')
    print('DETAIL',first)
    for m in re.finditer(r'href="([^"]+)"[^>]*>([\s\S]{0,200}?)</a>',d):
        t=re.sub(r'<[^>]+>|\s+',' ',m.group(2)).strip()
        if re.search(r'\.(pdf|ods|odt|xlsx?|csv|docx?)|download|file|附件',m.group(1)+t,re.I): print('F',t[:80],'|',html.unescape(m.group(1))[:200])
