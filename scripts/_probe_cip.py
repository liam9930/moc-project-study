import re, urllib.request, html, time
UA='Mozilla/5.0 (compatible; moc-project-study public grant data)'
def get(u):
    time.sleep(1.5)
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=60).read()
u='https://www.cip.gov.tw/zh-tw/news/data-list/A0B9313839EF53DE/index.html?cumid=A0B9313839EF53DE'
h=get(u).decode('utf-8','replace')
print(len(h))
i=h.find('doPage'); 
for m in re.finditer(r'function doPage[\s\S]{0,600}',h): print('JS',re.sub(r'\s+',' ',m.group(0))[:600])
for m in re.finditer(r'<form[^>]*>',h): print('FORM',m.group(0))
for m in re.finditer(r'<input[^>]*type="hidden"[^>]*>',h): print('HID',m.group(0)[:200])
links=[]
for m in re.finditer(r'href="([^"]*(?:detail|content|\.pdf|\.ods|\.odt|\.xls)[^"]*)"[^>]*>([\s\S]{0,300}?)</a>',h):
    print('D',re.sub(r'<[^>]+>|\s+',' ',m.group(2)).strip()[:80],'|',html.unescape(m.group(1))[:180]); links.append(html.unescape(m.group(1)))
links=links[:1]
if False:
  links=[]
for m in re.finditer(r'<a[^>]+href="([^"]+)"[^>]*>([\s\S]{0,300}?)</a>',h):
    t=re.sub(r'<[^>]+>|\s+',' ',m.group(2)).strip()
    pass
if links:
    d=get(urllib.request.urljoin(u,links[0])).decode('utf-8','replace')
    print('DETAIL',links[0])
    for m in re.finditer(r'href="([^"]+)"[^>]*>([\s\S]{0,200}?)</a>',d):
        t=re.sub(r'<[^>]+>|\s+',' ',m.group(2)).strip()
        if re.search(r'\.(pdf|ods|odt|xlsx?|csv|docx?)|download|file|附件|Upload',m.group(1)+t,re.I): print('F',t[:80],'|',html.unescape(m.group(1))[:200])
