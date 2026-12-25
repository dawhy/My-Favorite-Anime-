import urllib.request,concurrent.futures as cf,os
ix={}
for l in open('ix.txt'):
    r,a=l.strip().split('/',1)
    if 'polyhaven' in r: ix[a]=r
L=['fabric_leather_01']
os.makedirs('tx',exist_ok=True)
def g(t):
    a,m=t
    for sub in ('','1k/','textures/','1k/textures/'):
        try:
            b=urllib.request.urlopen(f'https://raw.githubusercontent.com/zuujis-cc0/{ix[a]}/main/{a}/{sub}{a}_{m}_1k.jpg',timeout=30).read(); open(f'tx/{a}_{m}.jpg','wb').write(b); return None
        except Exception as e: err=e
    return a,m,str(err)
print([x for x in cf.ThreadPoolExecutor(10).map(g,[(a,m) for a in L for m in('diff','nor_gl','rough')]) if x])
