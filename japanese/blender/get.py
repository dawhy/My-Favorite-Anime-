import json,urllib.request,os,sys,concurrent.futures as cf
ix={l.strip().split('/',1)[1]:l.split('/')[0] for l in open('../as/ix.txt') if l.startswith('polyhaven')}
R='https://raw.githubusercontent.com/zuujis-cc0/'
def dl(u,f):
    if os.path.exists(f) and os.path.getsize(f): return
    os.makedirs(os.path.dirname(f),exist_ok=True); b=urllib.request.urlopen(u,timeout=90).read(); open(f,'wb').write(b)
def one(a):
    k,a=a.split(':'); 
    try:
        if k=='t':
            for m in('diff','nor_gl','rough','disp'): dl(f'{R}{ix[a]}/main/{a}/2k/{a}_{m}_2k.jpg',f'tx/{a}_{m}.jpg')
        elif k=='h': dl(f'{R}{ix[a]}/main/{a}/{a}_2k.hdr',f'hdr/{a}.hdr')
        else:
            q=k[1:] or '2k'; b=f'{R}{ix[a]}/main/{a}/{q}/'; dl(b+f'{a}_{q}.gltf',f'md/{a}/{a}.gltf'); j=json.load(open(f'md/{a}/{a}.gltf'))
            for x in j['buffers']+j.get('images',[]): dl(b+x['uri'],f'md/{a}/{x["uri"]}')
            return a,sum(j['accessors'][p['indices']]['count']//3 for m in j['meshes'] for p in m['primitives']),len(j['meshes'])
        return a,'ok'
    except Exception as e: return a,'FAIL',str(e)[:80]
for r in cf.ThreadPoolExecutor(12).map(one,sys.argv[1:]): print(*r)
