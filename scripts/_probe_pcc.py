import sys, re, time; sys.path.insert(0,'scripts')
import crawl_tenders as c
tot,rows=c.search('音樂','2025/01/01','2025/03/31',1)
for i,r in enumerate(rows[:8]):
    t=c.get(f'{c.BASE}/prkms/urlSelector/common/atm?pk={r["pk"]}')
    if 'suppName' not in t:
        x=c.text(t); j=x.find('其他 > 第三階選項結束'); print('BADMID', x[j:j+2500])
        for k in ['驗證','captcha','頻繁','稍後','限制','請輸入','robot','流量']: print('  KW',k,t.count(k), re.findall(r'.{0,80}'+k+r'.{0,80}',t)[:2])
        break
# after waiting 60s, try again
time.sleep(60)
t=c.get(f'{c.BASE}/prkms/urlSelector/common/atm?pk={rows[10]["pk"]}'); print('AFTER60',len(t),'suppName' in t)
