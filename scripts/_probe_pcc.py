import csv, collections
rows=list(csv.DictReader(open('data/tenders/tenders.csv',encoding='utf-8')))
print('N',len(rows),'sum',sum(int(r['amount']) for r in rows))
print('nowinner',sum(not r['winners'] for r in rows))
print(collections.Counter(r['proctrg'] for r in rows).most_common(15))
for r in sorted(rows,key=lambda r:-int(r['amount']))[:40]: print('TOP',r['amount'],r['org'],'|',r['tenderName'],'|',r['winners'],'|',r['proctrg'])
import random; random.seed(1)
for r in random.sample(rows,min(60,len(rows))): print('RND',r['amount'],r['org'],'|',r['tenderName'],'|',r['winners'],'|',r['proctrg'],'|',r['keyword'])
