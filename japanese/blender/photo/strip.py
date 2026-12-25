import sys
from PIL import Image
o,n,c=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);im=[Image.open(f'{o}_{i}.png').convert('RGB') for i in range(n)];w,h=im[0].size;s=Image.new('RGB',(w*c,h*((n+c-1)//c)))
for i,x in enumerate(im): s.paste(x,(i%c*w,i//c*h))
s.save(o+'.png')
