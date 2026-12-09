import re, urllib.request, html, time
UA='Mozilla/5.0 (compatible; moc-project-study public grant data)'
def get(u):
    time.sleep(1.5)
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=60).read()
u='https://www.cip.gov.tw/zh-tw/news/data-list/A0B9313839EF53DE/index.html?cumid=A0B9313839EF53DE'
h=get(u).decode('utf-8','replace')
i=h.find('name="frm"')
seg=h[i-6000:i+4000]
print(re.sub(r'\s+',' ',re.sub(r'<script[\s\S]*?</script>','',seg))[:7000])
