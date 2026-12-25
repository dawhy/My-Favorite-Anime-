from fontTools.ttLib import TTFont
from fontTools.merge import Merger
import glob,os,numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
def font(fam,txt,size):   # the family is split in many small files: pick the piece that holds each letter
    fs=sorted(glob.glob(f'f/{fam}/package/files/*-400-normal.woff2')); r={}
    for f in fs:
        o=f'f/{os.path.basename(f)[:-6]}.ttf'
        if not os.path.exists(o): t=TTFont(f); t.flavor=None; t.save(o)
        cm=TTFont(o,lazy=True).getBestCmap()
        for c in txt:
            if ord(c) in cm and c not in r: r[c]=ImageFont.truetype(o,size)
    return r
def board(out,txt,ink,wood,W=560,H=1300,fam='yuji-boku',ring=True,round_=60,seed=0,raised=1,fill=.98):
    r=np.random.default_rng(seed); w=Image.open(f'tx/{"weathered_planks" if wood[3] else "wood_planks_grey"}_diff.jpg').convert('RGB').rotate(90 if wood[3] else 0,expand=True); k=int(r.integers(0,300)); w=w.crop((k,k,k+W,k+H)); a=np.asarray(w).astype(float); a=a/a.mean((0,1))*np.array(wood[:3]); q=int(min(W*fill,(H-90)/len(txt)*1.06)); fo=font(fam,txt,q); M=Image.new('L',(W,H)); d=ImageDraw.Draw(M)
    for i,c in enumerate(txt):
        y=45+(H-90)/len(txt)*(i+.5); 
        if c in fo:
            for dx in range(-3,4,3): 
                for dy in(-3,0,3): d.text((W/2+dx+r.integers(-8,8)*0,y+dy),c,font=fo[c],fill=255,anchor='mm')
        else: print('no letter',c)
    m=np.asarray(M.filter(ImageFilter.GaussianBlur(1.2))).astype(float)/255; wear=np.asarray(Image.fromarray((r.random((H//5,W//9))*255).astype(np.uint8)).resize((W,H),3)).astype(float)/255; m2=np.clip(m*(.62+.75*wear),0,1)[...,None]
    sh=np.asarray(M.filter(ImageFilter.GaussianBlur(9))).astype(float)/255; a=a*(1-.28*np.roll(sh,(7,5),(0,1))[...,None]); a=a*(1-m2)+np.array(ink)*m2
    e=np.minimum.reduce([np.arange(W)[None].repeat(H,0),W-1-np.arange(W)[None].repeat(H,0),np.arange(H)[:,None].repeat(W,1),H-1-np.arange(H)[:,None].repeat(W,1)]); a*=np.where(e<26,.5,1)[...,None]; a*=(.6+.4*np.clip(e/120,0,1))[...,None]
    Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save(out); Image.fromarray((np.clip((m if raised>0 else 1-m)*.8+.2*np.asarray(w.convert('L')).astype(float)/255,0,1)*255).astype(np.uint8)).save(out[:-4]+'_h.png')
os.makedirs('sg',exist_ok=True)
S=[('酒蔵',(238,230,212),(128,84,48,1)),('和民',(34,24,16),(120,96,70,1)),('けんぶつ屋',(236,226,204),(96,46,26,1)),('どんどほーて',(26,18,10),(196,150,34,1)),('楠富',(30,46,30),(196,186,142,0)),('酒',(30,22,14),(134,106,74,1)),('宝實',(28,20,12),(222,200,140,0))]
for i,(t,c,w) in enumerate(S): board(f'sg/{i}.png',t.replace('ー','｜') if 0 else t,c,w,seed=i+3)
def flag(out,txt,c1,c2,c3,seed):
    W,H=420,2240; y=np.linspace(0,1,H)[:,None,None]; x=np.linspace(0,1,W)[None,:,None]; t=np.clip(y*1.35+x*.35-.35,0,1); a=np.array(c1)*(1-t)+np.array(c2)*t; t2=np.clip((x-.62)*6+(y-.35)*4,0,1)*(y>.3); a=a*(1-t2)+np.array(c3)*t2; im=Image.fromarray(a.astype(np.uint8)); d=ImageDraw.Draw(im); 
    for R,c in((150,(250,248,240)),(112,tuple(c1)),(60,(250,248,240)),(26,tuple(c1))): d.ellipse((W/2-R,230-R,W/2+R,230+R),fill=c)
    f=font('yuji-boku',txt,360)
    for i,c in enumerate(txt):
        if c in f:
            for dx in(-4,0,4): d.text((W/2+dx,600+i*365),c,font=f[c],fill=(18,20,30),anchor='mm')
    im.save(out)
flag('sg/f0.png','歌舞伎座',(20,150,210),(40,120,215),(20,60,150),1); flag('sg/f1.png','名代興行',(236,220,20),(230,214,30),(84,50,170),2); flag('sg/f2.png','千客万来',(200,40,40),(240,232,216),(200,40,40),3); flag('sg/f3.png','祭',(20,150,210),(236,220,20),(20,150,210),4)
o=Image.new('RGB',(560*7,1300)); [o.paste(Image.open(f'sg/{i}.png'),(560*i,0)) for i in range(7)]; o.resize((1400,464)).save('sg.png')
