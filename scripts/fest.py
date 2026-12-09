import csv,json,re,collections
r=list(csv.DictReader(open('awards.csv')))
# (pattern, county, status)  status: 查證=搜尋確認, 已知=常識, 推定
rules=[
 (r'吾夜',            '基隆市','查證'),
 (r'秋OUT',           '臺北市','查證'),
 (r'南北貳路',         '臺中市','查證'),
 (r'光球',            '臺北市','查證'),
 (r'火球祭',           '桃園市','查證'),
 (r'阿米斯',           '臺東縣','查證'),
 (r'愛之日常',         '臺中市','查證'),
 (r'南方爵士',         '臺南市+高雄市','查證'),
 (r'爛泥發芽',         '臺北市','推定'),
 (r'河岸二十|小河23',   '臺北市','已知'),
 (r'龍虎門',           '臺北市','查證'),
 (r'霓虹綠洲',         '新北市','查證'),
 (r'黑熊部落',         '南投縣','查證'),
 (r'Park Park',       '臺北市','查證'),
 (r'浮現祭|城市巨响|EMERGE', '臺中市','已知'),
 (r'浪人祭',           '臺南市','已知'),
 (r'LUCfest|貴人散步',  '臺南市','已知'),
 (r'千人展|大嘻地',     '臺北市','已知'),
 (r'樂團祭$|^樂團祭',   '未確認','未確認'),
 (r'信徒文化季',        '未確認','未確認'),
 (r'海湧祭|遊牧怪奇|逼費斯特佛|Transcode|無限自由|大團誕生|後謠|WAH SUB', '未確認','未確認'),
]
out=[]
for x in r:
  y=int(x['publishDate'][:3])
  if y<109: continue
  c=x['caseName']
  if re.search(r'赴|海外|日本|泰國|SXSW|巡迴|巡演|Wonderfruit|國際活動',c+x['pointName']) and not re.search('愛之日常|LUCfest|貴人散步',c): continue
  for p,county,st in rules:
    if re.search(p,c):
      out.append(dict(year=y,org=x['applicant'],event=re.sub(r'^109年流行音樂產業行銷推廣補助案第二類「|」$','',c),amount=int(x['amount']),county=county,status=st)); break
# dedupe repeated site rows
seen=set();ded=[]
for o in out:
  k=(o['year'],o['org'],o['event'],o['amount'])
  if k in seen: continue
  seen.add(k);ded.append(o)
agg=collections.defaultdict(lambda:{'amt':0,'events':[]})
for o in ded:
  cs=o['county'].split('+')
  for c in cs:
    agg[c]['amt']+=o['amount']/len(cs); agg[c]['events'].append(f"{o['year']} {o['event'][:24]}")
tot=sum(o['amount'] for o in ded)
for c,v in sorted(agg.items(),key=lambda kv:-kv[1]['amt']):
  print(c, round(v['amt']/1e4), f"{v['amt']/tot:.1%}", len(v['events']))
print('total萬',tot/1e4,len(ded))
json.dump({'rows':ded,'agg':{k:{'amt':round(v['amt']/1e4),'events':v['events']} for k,v in agg.items()}},open('fest.json','w'),ensure_ascii=False)
with open('festival_grants.csv','w',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(ded[0]));w.writeheader();w.writerows(ded)
