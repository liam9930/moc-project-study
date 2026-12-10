import sys, re; sys.path.insert(0,'scripts')
import crawl_tenders as c
tot,rows=c.search('演唱','2025/01/01','2025/12/31',1)
for r in rows[:4]:
    t=c.get(f'{c.BASE}/prkms/urlSelector/common/atm?pk={r["pk"]}')
    print('=====',r['tenderName'],len(t), c.detail.__name__)
    for m in list(re.finditer(r'suppName|得標廠商|標的分類|履約地點',t))[:14]:
        print('  CTX',m.group(0),'|',re.sub(r'\s+',' ',t[m.start()-120:m.start()+220]))
