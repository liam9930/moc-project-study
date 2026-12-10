import sys, re, time; sys.path.insert(0,'scripts')
import crawl_tenders as c
tot,rows=c.search('音樂','2025/01/01','2025/03/31',1)
print('rows',len(rows))
bad=0
for i,r in enumerate(rows[:40]):
    t=c.get(f'{c.BASE}/prkms/urlSelector/common/atm?pk={r["pk"]}')
    d=c.detail.__wrapped__(t) if hasattr(c.detail,'__wrapped__') else None
    ok='suppName' in t
    print(i,len(t),ok,re.findall(r'<title>([^<]*)',t)[:1], c.text(t)[2600:2700] if not ok else '')
    if not ok and bad<2:
        bad+=1; print('BADPAGE', c.text(t)[:200], '...', c.text(t)[-3000:])
