import pdfplumber, glob, os, re, csv, collections
files=sorted(glob.glob('zip/eval_unique/*.pdf'))
cl=lambda c: re.sub(r'\s+','',(c or ''))
AMT=re.compile(r'^\$?(\d{1,3}(,\d{3})+|\d{4,})(元)?$')
def classify(cells):
    d=dict(no='',unit='',point='',plan='',target='',approve='',use='',benefit='',spent='')
    rest=[]
    nums=[c for c in cells if AMT.match(c)]
    if not nums: return None
    d['approve']=nums[0]; d['spent']=nums[-1] if len(nums)>1 else ''
    for c in cells:
        if not c or AMT.match(c): continue
        if re.fullmatch(r'\d{1,3}',c) and not d['no']: d['no']=c; continue
        if re.search(r'產業組$|發展司$|^文化部',c) and len(c)<20 and not d['unit']: d['unit']=c; continue
        if re.search(r'(要點|規定|辦法)$',c) and len(c)<45 and not d['point']: d['point']=c; continue
        if (re.search(r'^補助(執行|所產生|專輯|申請|辦理所需)|所產生之|費用為限|之費用。?$|業務費用',c) or (re.search(r'(費用|用途|業務費|經費)',c) and len(c)<120)) and not re.search(r'^完成|已於|人次|觀看',c) and not d['use']: d['use']=c; continue
        rest.append(c)
    # benefit: longest cell with outcome words; plan: cell with 年/補助案/期款/《; target: remaining shortest
    ben=[c for c in rest if re.search(r'完成|本案|已於|上架|刻正|鼓勵|促進|提升|培植|協助|辦理|場|人次',c)]
    if ben:
        b=max(ben,key=len); d['benefit']=b; rest.remove(b)
    pl=[c for c in rest if re.search(r'\d{2,3}年|補助案|期款|計畫|企劃|專輯|《|「',c)]
    if pl:
        p=max(pl,key=len); d['plan']=p; rest.remove(p)
    if rest:
        t=min(rest,key=len); d['target']=t; rest.remove(t)
    d['extra']='｜'.join(rest)
    return d
out=[]; stats={}
for f in files:
    name=os.path.basename(f)
    n=0
    with pdfplumber.open(f) as pdf:
        for p in pdf.pages:
            for t in p.extract_tables():
                for r in t:
                    cells=[cl(c) for c in r]
                    if any(re.search(r'核定金額|核銷金額|單位名稱',c) for c in cells): continue
                    d=classify(cells)
                    if d: d['file']=name; out.append(d); n+=1
    stats[name]=n
print('rows',len(out),'files with 0',[k for k,v in stats.items() if v==0])
c=collections.Counter()
for d in out:
    for k in ['plan','target','benefit','spent']:
        if not d[k]: c[k]+=1
print('empty',c)
with open('eval_rows.csv','w',newline='',encoding='utf-8-sig') as fh:
    w=csv.DictWriter(fh,fieldnames=['file','no','unit','point','plan','target','approve','use','benefit','spent','extra']); w.writeheader(); w.writerows(out)
