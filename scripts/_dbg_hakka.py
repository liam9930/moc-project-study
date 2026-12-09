import re,sys
sys.argv=['x']
src=open('scripts/crawl_hakka.py').read().replace("if __name__ == '__main__':","if False:")
exec(src)
first = get(BASE + '/chhakka/app/data/list?id=326')
csrf = re.search(r'name="_csrf"\s+value="([^"]+)"', first)
h = get(LIST, data=urllib.parse.urlencode({'page':0,'pageSize':50,'_csrf':csrf.group(1)}).encode())
idx=[m.start() for m in re.finditer('class="subject"', h)]
for k in (9,10,11):
    i=idx[k]; print('=====',k); print(re.sub(r'\s+',' ',h[i-1500:i+80]))
