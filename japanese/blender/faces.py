def B2(n,w): return [('eyes/l-eye-'+n,w),('eyes/r-eye-'+n,w)]
def C2(n,w): return [('cheek/l-cheek-'+n,w),('cheek/r-cheek-'+n,w)]
N,M,H,CH,FO,NK='nose/nose-','mouth/mouth-','head/head-','chin/chin-','forehead/forehead-','neck/neck-'
slim=[(N+'width1-decr',.5),(N+'width2-decr',.5),(N+'width3-decr',.6),(N+'nostrils-width-decr',.5),(N+'point-width-decr',.4)]
wom=slim[:3]+[(H+'oval',.35),(CH+'width-decr',.35),(CH+'prominent-incr',.2),(M+'upperlip-volume-incr',.3),(M+'lowerlip-volume-incr',.35),(M+'scale-horiz-incr',.12),(N+'greek-incr',.15),('eyebrows/eyebrows-trans-down',.45),(FO+'scale-vert-decr',.35)]+C2('bones-incr',.45)+C2('volume-decr',.25)+B2('height2-decr',.12)+B2('scale-incr',.12)+B2('corner2-up',.25)
FACE={
'samurai':slim[:3]+[(H+'rectangular',.35),(CH+'bones-incr',.45),(CH+'prominent-incr',.3),(N+'greek-incr',.25),('eyebrows/eyebrows-trans-down',.35)]+C2('bones-incr',.45)+C2('volume-decr',.45)+B2('height2-decr',.1),
'master':[(H+'age-incr',.6),(H+'fat-decr',.5),(N+'hump-incr',.45),(N+'scale-vert-incr',.3),(M+'laugh-lines-in',.6),(CH+'prominent-incr',.4)]+C2('volume-decr',.6)+B2('bag-incr',.5)+C2('bones-incr',.5),
'man_1':[(H+'round',.5),(H+'fat-incr',.35),(N+'scale-horiz-incr',.25),(M+'scale-horiz-incr',.25)]+B2('scale-decr',.1),
'man_2':[(H+'triangular',.4),(CH+'height-incr',.5),(N+'hump-incr',.35),(N+'width1-decr',.4),(FO+'scale-vert-incr',.3)]+C2('volume-decr',.5),
'lady_1':wom+[(H+'oval',.3),(M+'cupidsbow-incr',.4)],
'lady_2':wom+[(H+'round',.45),(N+'point-up',.35),(M+'scale-horiz-decr',.2)],
'citym':slim+[(H+'square',.35),(CH+'width-incr',.2),(M+'upperlip-volume-incr',.2)]+C2('volume-decr',.3),
'neon':wom+[(H+'diamond',.3),(M+'angles-down',.15),('eyebrows/eyebrows-angle-up',.3)]+B2('corner2-up',.4),
'neon_pink':wom+[(CH+'prominent-incr',.25),(M+'upperlip-volume-incr',.3),(M+'lowerlip-volume-incr',.3),('eyebrows/eyebrows-angle-up',.5)]+B2('corner2-up',.6)+C2('bones-incr',.3),
'neon_wine':wom+[(H+'invertedtriangular',.25),(N+'greek-incr',.2),(M+'lowerlip-volume-incr',.4),(N+'point-up',.2)]+B2('epicanthus-out',.5)+B2('scale-incr',.2)}
