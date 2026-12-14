"""
Zawieszki do kreatora (/kreator) wycięte z prawdziwych zdjęć z miarką oraz litery alfabetu
i znaki zodiaku. Oryginałów nie zmienia.

  pip install opencv-python-headless numpy pillow
  python scripts/wytnij-zawieszki.py ["folder ze zdjęciami"]

Każda zawieszka jest obrócona tak, jak zwisa z uszka, i ma prawdziwy wymiar. Wynik: public/kreator/zawieszki/<slug>.webp,
miniatury w paleta/ i wymiary w config/kreator-zawieszki.json. Nazwy i kolejność są w config/kreator-kamienie.ts.

Nowa zawieszka: ramka na zdjęciu (Z), uszko i metal (O), w razie potrzeby poprawki maski (POP) i jasność (JAS).
Współrzędne w O, POP, KOLKO i STAW liczę na wycinku przeskalowanym tak, że dłuższy bok ma 537,6.
"""
import json
import os
import sys
import unicodedata

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = sys.argv[1] if len(sys.argv) > 1 else "E:/MOJE PRACE/GRAFIKA/Firmy/O; Basia Jakim/10_WWW/Zdjecia i miary kamieni i dodatkow"
CEL = os.path.join(ROOT, "public", "kreator", "zawieszki")

def zdjecie(nazwa):
    f=next(x for x in os.listdir(D) if unicodedata.normalize("NFC",x)==nazwa)
    return cv2.cvtColor(np.array(ImageOps.exif_transpose(Image.open(os.path.join(D,f))).convert("RGB")),cv2.COLOR_RGB2BGR)

# slug: numer zdjęcia i ramka na podglądzie (ZDJ: początek podglądu i jego skala)
Z={
 "znak-strzelec":(1,(1635,790,1830,1010)),
 "tulipan":(1,(480,160,722,535)),"kwiat":(1,(575,795,1052,1232)),"gwiazda":(1,(80,1010,320,1285)),
 "ksiezyc":(1,(1188,932,1490,1272)),"ksiezyc-cienki":(1,(1068,392,1362,716)),"serce-dlugie":(1,(40,1430,288,1612)),
 "serce-rodonit":(1,(540,1438,852,1690)),"serduszko":(1,(1200,1570,1342,1710)),"perelka":(1,(928,48,1032,284)),
 "wisienki":(2,(70,85,425,472)),"cytrynka":(2,(560,605,848,855)),"wisienki-cyrkonie":(2,(1240,635,1625,985)),
 "truskawka":(2,(975,1228,1178,1572)),"arbuz":(2,(1545,1298,1768,1608)),
 "krzyzyk":(3,(455,55,605,272)),"slonce":(3,(112,300,395,695)),"medalik":(3,(572,338,828,610)),
 "litera-b":(3,(1145,320,1390,550)),"litera-v":(3,(1270,598,1440,850)),"litera-n":(3,(1608,745,1840,1025)),
}
ZDJ={1:("zawieszki 2.JPG",466,1341,3322/1900),2:("zawieszki owoce.JPG",408,1632,3380.6/1900),3:("zawieszki, literki to caly alfabet.JPG",350,1690,3497/1900)}


_zdjecia={}
def wycinek(n):
    z,(x0,y0,x1,y1)=Z[n];f,ox,oy,s=ZDJ[z]
    if z not in _zdjecia: _zdjecia[z]=zdjecie(f)
    return _zdjecia[z][round(oy+y0*s):round(oy+y1*s),round(ox+x0*s):round(ox+x1*s)]


def auto(n, W=2):
    im=wycinek(n); im=cv2.resize(im,None,fx=W,fy=W,interpolation=cv2.INTER_CUBIC)
    lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(np.float32)
    h,w=im.shape[:2]
    # tlo: mediana najjasniejszych, malo nasyconych
    r=np.concatenate([lab[:12].reshape(-1,3),lab[-12:].reshape(-1,3),lab[:,:12].reshape(-1,3),lab[:,-12:].reshape(-1,3)])
    bg=np.median(r,0)
    c=np.hypot(lab[...,1]-bg[1],lab[...,2]-bg[2]); L=lab[...,0]
    pew=(c>16)|(L<62); moz=(c>8)|(L<90)
    gc=np.full((h,w),cv2.GC_BGD,np.uint8)
    blisko=cv2.dilate(moz.astype(np.uint8),np.ones((7,7)))>0
    gc[blisko]=cv2.GC_PR_BGD; gc[moz]=cv2.GC_PR_FGD
    gc[cv2.erode(pew.astype(np.uint8),np.ones((3,3)))>0]=cv2.GC_FGD
    cv2.grabCut(im,gc,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK)
    m=((gc==1)|(gc==3)).astype(np.uint8)*255
    return im,m


# wspolrzedne poprawek: kafelek o dluzszym boku 537.6
E_=lambda cx,cy,rx,ry=None,kat=0:("e",cx,cy,rx,ry or rx,kat)
P=lambda *p:("p",p)
def gladki(*p):
    """Zamknięta gładka krzywa przez podane punkty (Catmulla-Roma)."""
    p=np.array(p,float);o=[]
    for i in range(len(p)):
        a,b,c,d=(p[(i+q)%len(p)] for q in(-1,0,1,2))
        for u in np.arange(0,1,.1): o.append(tuple(.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u**3)))
    return ("p",tuple(o))
KULE=[E_(143,133,119,117),E_(389,148,121,119)]   # wisienki z cyrkoniami: same kule
LISCIE=[P((55,280),(100,266),(150,285),(190,320),(232,350),(225,368),(170,352),(120,335),(75,305)),P((325,340),(350,305),(420,303),(480,301),(508,312),(505,330),(460,348),(400,355),(340,352))]
POP={
 "znak-strzelec":dict(ksztalt=[E_(242,308,196,194)],znak=[P((105,420),(105,380),(150,290),(235,222),(300,225),(352,260),(352,370),(320,370),(250,425),(120,425))],plus=[P((232,50),(250,33),(266,42),(272,110),(262,130),(240,125))]),
 "tulipan":dict(zdejmij=14),
 "kwiat":dict(zdejmij=12,minus=[E_(495,51,19)]),
 "gwiazda":dict(gladko=3,zdejmij=16),
 "ksiezyc":dict(gladko=4.5,zdejmij=12,minus=[E_(315,51,18)]),
 "ksiezyc-cienki":dict(gladko=4,zdejmij=12,minus=[E_(306,50,18)]),
 "serce-dlugie":dict(gladko=4,zdejmij=6),
 "serce-rodonit":dict(wypelnij=True,plus=[P((26,215),(52,160),(92,102),(152,56),(210,34),(250,100),(150,250)),P((300,60),(350,48),(378,66),(397,92),(407,122),(408,150),(401,185),(388,210),(330,200))],minus=[P((345,20),(420,20),(414,100),(404,98),(394,78),(376,58),(350,42)),E_(421,232,17,15)]),
 "serduszko":dict(zdejmij=5,minus=[E_(414,135,34,36)]),
 "perelka":dict(gladko=2,recznie=True,zdejmij=0,drut=[P((110,396),(172,396),(200,430),(205,480),(180,525),(140,520),(85,480),(90,430))],
   plus=[gladki((112,110),(84,122),(50,158),(32,205),(30,250),(44,298),(68,342),(96,376),(120,402),(130,412),(147,412),(160,402),(177,370),(195,325),(206,272),(208,218),(196,168),(170,128),(142,112))]),
 "wisienki":dict(zdejmij=6),
 "cytrynka":dict(zdejmij=0),
 "wisienki-cyrkonie":dict(gladko=3,recznie=True,zdejmij=0,plus=[*KULE,
   P((38,282),(48,270),(75,254),(110,252),(145,262),(170,282),(190,305),(212,335),(236,355),(238,372),(215,370),(190,365),(170,380),(140,389),(120,385),(95,362),(70,330),(50,305)),
   P((315,352),(322,325),(340,305),(365,285),(400,275),(430,278),(470,290),(505,302),(520,315),(518,335),(500,360),(470,385),(445,390),(410,380),(380,368),(345,368),(320,362)),
   P((196,214),(222,204),(240,250),(248,290),(252,330),(262,352),(258,380),(238,380),(240,350),(238,310),(225,275),(208,250)),
   P((318,245),(335,245),(332,275),(325,300),(305,335),(290,355),(278,352),(290,325),(300,300),(312,275)),
   P((190,312),(205,300),(222,290),(236,295),(240,325),(228,345),(205,325)),P((322,285),(340,275),(356,290),(345,305),(322,308)),
   P((238,345),(262,340),(285,345),(320,345),(322,370),(300,378),(285,385),(240,385)),E_(252,415,52,51)],minus=[E_(252,414,27,29)]),
 "truskawka":dict(zdejmij=4),
 "arbuz":dict(zdejmij=0,plus=[("c",(204,187,166,163),300)],minus=[E_(122,470,24,24),P((322,290),(345,290),(310,345),(255,365),(285,335)),P((0,0),(60,20),(100,28),(37,140),(30,240),(0,250))]),
 "krzyzyk":dict(zdejmij=14,minus=[E_(71,72,25,27)]),
 "slonce":dict(zdejmij=0,minus=[]),
 "medalik":dict(prog=84,zdejmij=0),
 "litera-b":dict(zdejmij=0,minus=[P((243,276),(245,300),(260,312),(290,311),(318,298),(338,277),(348,250),(347,222),(334,206),(318,203),(303,211)),P((135,400),(139,415),(158,424),(185,422),(215,408),(240,384),(252,355),(250,328),(238,312),(218,309),(200,316),(186,330))]),"litera-v":dict(zdejmij=14),"litera-n":dict(zdejmij=16),
}
def rysuj(m,ks,k,w):
    for e in ks or []:
        if e[0]=="e": cv2.ellipse(m,(round(e[1]*k),round(e[2]*k)),(round(e[3]*k),round(e[4]*k)),e[5],0,360,w,-1)
        if e[0]=="p": cv2.fillPoly(m,[np.array([[round(x*k),round(y*k)] for x,y in e[1]],np.int32)],w)
        if e[0]=="c":
            t=np.zeros_like(m);x,y,a,b=e[1];cv2.ellipse(t,(round(x*k),round(y*k)),(round(a*k),round(b*k)),0,0,360,255,-1);t[round(e[2]*k):]=0;m[t>0]=w
        if e[0]=="o":
            x,y,a,b,kt=e[1];cv2.ellipse(m,(round(x*k),round(y*k)),(round(a*k),round(b*k)),kt,0,360,w,round(e[2]*k))
def cyrkonie(im,k):
    """Szare odbicia w cyrkoniach wyglądały na małej zawieszce jak dziury, więc cała kula dostaje odcienie czerwieni."""
    f=im.astype(np.float32)/255;j=f@np.array([.11,.59,.3],np.float32)*1.25+f[...,2]*.35
    for ks,pal in ((KULE,([.03,.10,.16,.24,.45,.75],[.01,.03,.06,.16,.40,.72],[.16,.45,.72,.93,1,1])),(LISCIE,([.08,.20,.30,.42,.62],[.12,.33,.50,.64,.82],[.02,.06,.14,.30,.58]))):
        m=np.zeros(im.shape[:2],np.uint8);rysuj(m,ks,k,255);m=(cv2.GaussianBlur(m,(0,0),2.5)/255.)[...,None]
        x=np.linspace(.05,1.15,len(pal[0]));f=f*(1-m)+np.stack([np.interp(j,x,v) for v in pal],-1)*m
    h,w=im.shape[:2];yy,xx=np.mgrid[:h,:w]/k
    for _,cx,cy,rx,ry,_k in KULE:                    # kula: jaśniej od strony światła (zdjęcie jest do góry nogami), ciemniej przy brzegu
        u,v=(xx-cx)/rx,(yy-cy)/ry;d=u*u+v*v;f*=np.where(d<1.02,1.06+.16*(u*.5+v*.6)-.34*np.clip(d,0,1)**2,1)[...,None]
    return (f.clip(0,1)*255).astype(np.uint8)
def zrob(n):
    p=POP[n];im,m=auto(n);h,w=m.shape;k=max(h,w)/537.6
    lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(np.float32);L=lab[...,0];c=np.hypot(lab[...,1]-128,lab[...,2]-128)
    if "prog" in p: m=((L<p["prog"])*255).astype(np.uint8)
    if "ksztalt" in p:
        kol=m.copy();m=np.zeros_like(m);rysuj(m,p["ksztalt"],k,255)
        ob=np.zeros_like(m);rysuj(ob,p["znak"],k,255)
        dz=(ob>0)&((c<22)|(L<118))
        dz=cv2.morphologyEx(dz.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5)))
        kk,ll,st,_=cv2.connectedComponentsWithStats(dz)
        for i in range(1,kk):
            if st[i,4]>150: m[ll==i]=0
    if p.get("recznie"):                             # obrys narysowany ręcznie, z wykrywania zostaje najwyżej drucik
        t=np.zeros_like(m);rysuj(t,p.get("drut"),k,255);m&=t
    z=p.get("zdejmij",0)
    if z:
        cien=(c<13)&(L>58)&(L<215)&(cv2.blur(np.abs(L-cv2.blur(L,(9,9))),(7,7))<7)
        for _ in range(z):
            br=(m>0)&(cv2.erode(m,np.ones((3,3)))==0)
            m[br&cien]=0
    if p.get("wypelnij"):
        kon,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);cv2.drawContours(m,kon,-1,255,-1)
    rysuj(m,p.get("plus"),k,255);rysuj(m,p.get("minus"),k,0)
    # gladki brzeg i 1 px do srodka, zeby nie zostala obwodka z tla
    m=(cv2.GaussianBlur(m,(0,0),p.get('gladko',2.2))>134).astype(np.uint8)*255
    kk,ll,st,_=cv2.connectedComponentsWithStats(m);naj=max(range(1,kk),key=lambda i:st[i,4])
    o=np.zeros_like(m)
    for i in range(1,kk):
        if st[i,4]>250 and (i==naj or n in("perelka","litera-v","litera-b")): o[ll==i]=255
    for_=cv2.bitwise_not(o);kk,ll,st,_=cv2.connectedComponentsWithStats(for_)
    for i in range(1,kk):
        if st[i,4]<(90 if n in("medalik","krzyzyk") else 420): o[ll==i]=255
    o=cv2.erode(o,np.ones((3,3)))
    a=cv2.GaussianBlur(o,(0,0),1.1)
    # kolor brzegu ze srodka, bez domieszki tla
    wn=cv2.erode(o,np.ones((3,3)));dz=((wn==0)&(a>0)).astype(np.uint8)
    kol=cv2.inpaint(im,dz,3,cv2.INPAINT_TELEA)
    if n=="wisienki-cyrkonie": kol=cyrkonie(kol,k)
    return np.dstack([kol,a])


PXMM={1:24.1,2:33.5,3:30.0}   # piksele zdjecia na mm z miarki na zdjeciu
K=40; WYJ=24                  # robocze i wyjsciowe px/mm
# uszko (kafelek), metal, obrot: None = srodek ciezkosci pod uszkiem
O={
 "znak-strzelec":((275,152),"zloto"),
 "tulipan":((303,38),"zloto"),"kwiat":((495,51),"zloto"),"gwiazda":((375,66),"zloto"),
 "ksiezyc":((315,51),"zloto"),"ksiezyc-cienki":((306,50),"zloto"),"serce-dlugie":((78,181),"zloto"),
 "serce-rodonit":((466,50),"zloto"),"serduszko":((414,135),"zloto"),"perelka":((142,465),"zloto"),
 "wisienki":((72,366),"zloto"),"cytrynka":((82,105),"zloto"),"wisienki-cyrkonie":((252,418),"zloto"),
 "truskawka":((176,476),"zloto"),"arbuz":((122,470),"zloto"),
 "krzyzyk":((71,72),"zloto"),"slonce":((268,30),"zloto"),"medalik":((290,60),"zloto"),
 "litera-b":((357,153),"zloto"),"litera-v":((166,187),"zloto"),"litera-n":((290,169),"zloto"),
}
# stare kolko laczace: co zetrzec poza blaszka i co zamalowac na niej
KOLKO={
 "znak-strzelec":dict(tarcza=(242,308,195,193),zamaluj=(258,150,52,50),dziura=14),
 "litera-b":dict(zetrzyj=[(382,150),(386,185),(420,185),(537,40),(537,0),(325,0),(325,112),(345,124),(372,134)],zamaluj=(362,155,30,30),dziura=12),
 "litera-v":dict(zetrzyj=[(128,172),(138,160),(152,152),(176,152),(198,168),(206,200),(330,200),(330,0),(120,0),(120,160)],zamaluj=(160,176,30,18),dziura=14),
 "litera-n":dict(zetrzyj=[(262,140),(275,142),(292,141),(308,152),(313,172),(309,192),(292,206),(330,230),(380,200),(380,0),(240,0),(240,130)],zamaluj=(306,185,16,22),dziura=12),
}
def wczytaj(n):
    im=zrob(n);h,w=im.shape[:2];k=max(h,w)/537.6
    ux,uy=O[n][0][0]*k,O[n][0][1]*k
    p=KOLKO.get(n)
    if p:
        a=im[...,3].copy();b=im[...,:3].copy()
        x,y,rx,ry=[v*k for v in p["zamaluj"]]
        if "tarcza" in p:
            t=np.zeros_like(a);cx,cy,a1,b1=[v*k for v in p["tarcza"]];cv2.ellipse(t,(round(cx),round(cy)),(round(a1),round(b1)),0,0,360,255,-1)
            z=np.zeros_like(a);cv2.ellipse(z,(round(x),round(y)),(round(rx),round(ry)),0,0,360,255,-1)
            a=np.where(z>0,t,np.minimum(a,t))
        else:
            z=np.zeros_like(a);cv2.ellipse(z,(round(x),round(y)),(round(rx),round(ry)),0,0,360,255,-1)
            cv2.fillPoly(a,[np.array([[round(q*k) for q in pp] for pp in p["zetrzyj"]],np.int32)],0)
        # latka: sasiedni kolor blaszki plus jej faktura
        zr=b.copy();maska=((z>0)|(a==0)).astype(np.uint8)*255
        sr=cv2.erode((maska==0).astype(np.uint8),np.ones((9,9)))
        wag=cv2.GaussianBlur(sr.astype(np.float32),(0,0),22*k/1.0/1.5)+1e-4
        gl=cv2.GaussianBlur(b.astype(np.float32)*sr[...,None],(0,0),22*k/1.5)/wag[...,None]
        rng=np.random.default_rng(3);sz=cv2.GaussianBlur(rng.normal(0,1,a.shape).astype(np.float32),(0,0),2)*14
        mz=cv2.GaussianBlur(z.astype(np.float32)/255,(0,0),3)[...,None]
        b=np.clip(b*(1-mz)+(gl+sz[...,None])*mz,0,255).astype(np.uint8)
        if "tarcza" not in p:
            cv2.circle(a,(round(ux),round(uy)),round((p["dziura"]+9)*k),255,-1)
        cv2.circle(a,(round(ux),round(uy)),round(p["dziura"]*k),0,-1)
        for r,g in ((1,-60),(3,55)): cv2.circle(b,(round(ux),round(uy)),round((p["dziura"]+r)*k),tuple(int(np.clip(v+g,0,255)) for v in gl[round(uy),round(ux)]),max(1,round(1.6*k)),cv2.LINE_AA)
        im=np.dstack([b,cv2.GaussianBlur(a,(0,0),.9)])
    return im,(ux,uy),2*PXMM[Z[n][0]]
# krawatka na osobnym kolku: wisi pionowo, a pod nia pionowo reszta (tu zdjecie lezace na stole jest zlamane w stawie)
STAW={"serce-rodonit":((421,234),[(398,20),(537,20),(537,120),(480,190),(455,204),(440,215),(424,222),(412,226),(396,234),(390,222),(397,190),(406,130),(408,60)]),
 "slonce":((318,176),[(205,0),(340,0),(345,150),(326,165),(318,181),(301,177),(281,162),(225,90),(200,45)])}
def zegnij(im,n):
    """Dwie czesci obrocone wokol stawu; wynik ma krawatke dokladnie nad nim i srodek ciezkosci dokladnie pod nim."""
    (jx,jy),wiel=STAW[n];h,w=im.shape[:2];k=max(h,w)/537.6;jx*=k;jy*=k
    m=np.zeros((h,w),np.uint8);cv2.fillPoly(m,[np.array([[round(x*k),round(y*k)] for x,y in wiel],np.int32)],255)
    f=im.astype(np.float32)/255;f[...,:3]*=f[...,3:];R=3*max(h,w)
    def czesc(maska,gora):
        # po przecieciu zostaja okruchy drugiej czesci: licze sie tylko z najwiekszym kawalkiem
        kk,ll,st,_=cv2.connectedComponentsWithStats(((maska>0)&(im[...,3]>90)).astype(np.uint8));naj=1+int(np.argmax(st[1:,4]))
        maska=cv2.dilate((ll==naj).astype(np.uint8)*255,np.ones((3,3)))&maska
        c=f*(cv2.GaussianBlur(maska,(0,0),1)/255.)[...,None].astype(np.float32);a=c[...,3];ys,xs=np.mgrid[:h,:w]
        x,y=(xs*a).sum()/a.sum(),(ys*a).sum()/a.sum()
        kat=np.degrees(np.arctan2(jx-x,jy-y) if gora else np.arctan2(x-jx,y-jy))
        M=cv2.getRotationMatrix2D((jx,jy),-kat,1);M[0,2]+=R/2-jx;M[1,2]+=R/2-jy
        return cv2.warpAffine(c,M,(R,R),flags=cv2.INTER_LINEAR)
    dol,gor=czesc(cv2.bitwise_not(m),False),czesc(m,True)
    o=gor+dol*(1-gor[...,3:]);ys,xs=np.where(gor[...,3]>.5);u=(float(xs.mean()),float(ys.min()+9*k))
    ys,xs=np.where(o[...,3]>.04);x0,y0=xs.min(),ys.min();o=o[y0:ys.max()+1,x0:xs.max()+1]
    o[...,:3]=np.where(o[...,3:]>.004,o[...,:3]/np.maximum(o[...,3:],.004),0)
    return (o.clip(0,1)*255).astype(np.uint8),(u[0]-x0,u[1]-y0)
def obroc(im,u,pxmm,kat=None,mnoz=1):
    h,w=im.shape[:2];a=im[...,3].astype(np.float32)
    ys,xs=np.mgrid[:h,:w];cx,cy=(xs*a).sum()/a.sum(),(ys*a).sum()/a.sum()
    if kat is None: kat=np.degrees(np.arctan2(cx-u[0],cy-u[1]))*mnoz   # o tyle w prawo odchylony jest srodek
    s=WYJ/pxmm;M=cv2.getRotationMatrix2D(u,-kat,s);R=2600;M[0,2]+=R/2-u[0];M[1,2]+=R/2-u[1]
    f=im.astype(np.float32)/255;f[...,:3]*=f[...,3:]
    f=cv2.GaussianBlur(f,(0,0),max(.01,.45/s-.2))
    o=cv2.warpAffine(f,M,(R,R),flags=cv2.INTER_CUBIC);o=np.clip(o,0,1)
    yy,xx=np.where(o[...,3]>.04);x0,x1,y0,y1=xx.min(),xx.max()+1,yy.min(),yy.max()+1
    o=o[y0:y1,x0:x1];o[...,:3]=np.where(o[...,3:]>.004,o[...,:3]/np.maximum(o[...,3:],.004),0)
    return np.clip(o,0,1),((R/2-x0)/(x1-x0),(R/2-y0)/(y1-y0))
JAS={"medalik":(1.9,.30),"litera-b":(1.75,.2),"litera-v":(1.55,.2),"litera-n":(1.25,.1),"tulipan":(1.45,.2),"gwiazda":(1.45,.22),"kwiat":(1.5,.14),
 "ksiezyc":(1.45,.14),"ksiezyc-cienki":(1.45,.14),"serce-dlugie":(1.45,.16),"serduszko":(1.5,.16),"znak-strzelec":(1.02,.12),
 "serce-rodonit":(1.45,0),"slonce":(1.35,.12),"krzyzyk":(1.25,.12),"perelka":(1.42,0),"wisienki":(1.35,0),"cytrynka":(1.15,0),"wisienki-cyrkonie":(1.4,0),"truskawka":(1.45,0),"arbuz":(1.4,0)}
def swiatlo(o,n):
    g,cz=JAS.get(n,(1,0));c=o[...,:3][...,::-1].copy()   # RGB
    metal=O.get(n,(0,""))[1]=="zloto" and cz>0
    c*=g
    if metal:
        j=(c*[.3,.59,.11]).sum(-1,keepdims=True)
        c=j+(c-j)*1.05;c*=[1.07,.985,.86]
        ciemne=np.clip(1-j/.55,0,1)**1.4            # czarne odbicia otoczenia ida w gleboki braz zlota
        c=c+ciemne*np.array([1.0,.66,.24])*cz*1.5
    else: c*=[1.03,1.0,.955]
    c=np.where(c>.78,.78+(1-np.exp(-(c-.78)/.2))*.2,c)
    if n=="perelka":                                 # na zdjęciu zielonkawa, w rzeczywistości kremowa
        j=(c*[.3,.59,.11]).sum(-1,keepdims=True);c=((j+(c-j)*.35).clip(0,1)**.72)*[1.0,.975,.93]
    if n in("medalik","litera-b"):                  # plaska blaszka odbijala ciemny pokoj: szeroki, miekki polysk
        h,w=c.shape[:2];yy,xx=np.mgrid[:h,:w]/float(h);c*=(.92+.42*np.exp(-((xx*.8+yy*.6-.42)/.16)**2)+.3*np.exp(-((xx*.8+yy*.6-1.05)/.1)**2))[...,None]
    if n=="medalik":                                 # sama jasność ze zdjęcia, kolor złota jak w pozostałych
        j=(c*[.3,.59,.11]).sum(-1);j=np.clip((j-j[o[...,3]>.9].mean())*1.25+.56,0,1)
        c=np.stack([np.interp(j,[0,.25,.45,.65,.85,1],v) for v in ([.24,.42,.64,.83,.97,1],[.14,.29,.49,.68,.88,.96],[.05,.07,.16,.28,.55,.8])],-1)
    if n=="znak-strzelec": c=c*[1.0,.925,.86]   # prześwietlone złoto wychodziło zielonkawe
    o=o.copy();o[...,:3]=np.clip(c,0,1)[...,::-1];return o
# znaki zodiaku wycięte w blaszce, jak w prawdziwym Strzelcu: linie w układzie, w którym blaszka ma promień 1
def A_(cx,cy,rx,ry,a,b): return [(cx+rx*np.cos(v),cy+ry*np.sin(v)) for v in np.radians(np.linspace(a,b,40))]
def lustro(p): return [(-x,y) for x,y in p]
M_=[[(-.60,-.36),(-.48,-.26),(-.48,.34)],[(-.48,-.16)]+A_(-.33,-.20,.15,.15,180,360)+[(-.18,.34)],[(-.18,-.16)]+A_(-.03,-.20,.15,.15,180,360)+[(.12,.26)]]
ZNAKI={
 "baran":[[(0,.56),(0,-.1)],A_(.25,-.16,.25,.32,180,410),lustro(A_(.25,-.16,.25,.32,180,410))],
 "byk":[A_(0,-.58,.46,.44,15,165),A_(0,.2,.31,.31,-168,-12),A_(0,.2,.31,.31,14,166)],
 "bliznieta":[A_(0,-1.1,1.0,.72,60,120),A_(0,1.16,1.0,.72,-120,-60),*[[(x,y1),(x,y2)] for x in(-.2,.2) for y1,y2 in((-.42,-.07),(.12,.48))]],
 "rak":[A_(0,.0,.50,.38,188,338),A_(0,.12,.50,.38,8,158),A_(-.34,-.02,.07,.07,0,360),A_(.34,.14,.07,.07,0,360)],
 "lew":[A_(-.30,.20,.17,.17,-50,230),[(-.19,.05),(-.27,-.12)]+A_(.02,-.24,.31,.29,165,370)+[(.20,.22),(.18,.42)]+A_(.33,.42,.15,.14,180,20)],
 "panna":[*M_,[(.33,-.18),(.44,-.16),(.50,-.04),(.46,.14),(.33,.32),(.14,.48),(-.06,.58)]],
 "waga":[[(-.52,.46),(.52,.46)],[(-.52,.2),(-.2,.2)]+A_(0,-.08,.29,.30,130,410)+[(.2,.2),(.52,.2)]],
 "skorpion":[*M_,[(.12,.26)]+A_(.28,.30,.16,.20,180,60)+[(.50,.32)],[(.33,.30),(.52,.28),(.58,.47)]],
 "koziorozec":[[(-.58,-.36),(-.46,-.28),(-.30,.22),(-.22,-.12)]+A_(-.06,-.18,.16,.17,170,360)+[(.12,.28)]+A_(-.06,.36,.18,.22,0,110),A_(.31,.22,.18,.18,150,-150)],
 "wodnik":[[(x*.2-.5,y+(.1 if x%2==0 else -.1)) for x in range(6)] for y in(-.12,.26)],
 "ryby":[A_(-.74,.06,.42,.60,-62,62),lustro(A_(-.74,.06,.42,.60,-62,62)),[(-.5,.06),(.5,.06)]],
 "strzelec":[[(-.42,.48),(.42,-.36)],[(.02,-.38),(.43,-.37),(.45,.04)],[(-.36,.06),(.04,.44)]],
}
def pusta_blaszka(o):
    """Prawdziwa blaszka Strzelca z zamalowanym znakiem i dziurką."""
    h,w=o.shape[:2];yy,xx=np.mgrid[:h,:w];d=np.hypot((xx+.5)/w*2-1,(yy+.5)/h*2-1)
    b=(o[...,:3]*255).astype(np.uint8);dz=((cv2.erode(o[...,3],np.ones((7,7)))<.98)&(d<1.2)).astype(np.uint8)
    b=cv2.inpaint(b,dz,5,cv2.INPAINT_TELEA);gl=cv2.GaussianBlur(b,(0,0),5);mz=cv2.GaussianBlur(dz.astype(np.float32),(0,0),2)[...,None]
    sz=cv2.GaussianBlur(np.random.default_rng(5).normal(0,1,(h,w)).astype(np.float32),(0,0),1.2)[...,None]*9
    b=b*(1-mz)+(gl+sz)*mz
    return b/255.,np.clip((1-d)*w/2+.5,0,1)
def blaszka(o,znak,srebro):
    b,a=pusta_blaszka(o);h,w=a.shape;S=4;g=np.zeros((h*S,w*S),np.uint8);R=w*S/2
    for linia in ZNAKI[znak]:
        pk=np.array([[R+x*R,h*S/2+(y+.07)*R] for x,y in linia],np.float32);cv2.polylines(g,[(pk*16).round().astype(np.int32)],False,255,round(.135*R),cv2.LINE_AA,4)
        for x,y in(pk[0],pk[-1]): cv2.circle(g,(round(x),round(y)),round(.0675*R),255,-1,cv2.LINE_AA)
    cv2.circle(g,(round(R),round(h*S/2-.80*R)),round(.085*R),255,-1,cv2.LINE_AA)
    g=cv2.resize(g,(w,h),interpolation=cv2.INTER_AREA).astype(np.float32)/255
    if srebro:
        j=np.clip((b@np.array([.11,.59,.3])-.12)*1.22,0,1);b=np.stack([np.interp(j,[0,.3,.6,.85,1],v) for v in([.17,.45,.75,.91,.99],[.15,.43,.73,.90,.985],[.13,.41,.71,.885,.98])],-1)
    # grubość blaszki: cień na krawędzi od strony światła, błysk po przeciwnej
    M=lambda q:np.float32([[1,0,q],[0,1,q]]);prz=lambda q:cv2.warpAffine(g,M(q),(w,h))
    b=b*(1-.5*np.clip(prz(-1.6)-g,0,1)[...,None]);b=b+(1-b)*.45*np.clip(prz(1.4)-g,0,1)[...,None]
    return np.dstack([b,a*(1-g)]).clip(0,1),(.5,.5-.80*w/h/2)
def litera(z):
    """Litera w stylu prawdziwych B, V i N: plaska zlota blaszka z szeryfami, uszko u gory."""
    S=4*WYJ;H=9.8*S;f=ImageFont.truetype("C:/Windows/Fonts/timesbd.ttf",int(H/.662))
    m=Image.new("L",(int(22*S),int(22*S)));ImageDraw.Draw(m).text((3*S,3*S),z,255,f)
    m=np.array(m);yy,xx=np.where(m>128);m=m[max(0,yy.min()-int(2.6*S)):yy.max()+int(.5*S),max(0,xx.min()-int(.5*S)):xx.max()+int(.5*S)]
    m=cv2.resize(m,None,fx=.8 if z in "MW" else .92,fy=1)
    m=((cv2.GaussianBlur(m,(0,0),.16*S)>112)*255).astype(np.uint8)
    yy,xx=np.where(m>0);cx=xx.mean();g=yy.min()
    gora=[x for x in range(m.shape[1]) if (m[g:g+int(.75*S),x]>0).any()]
    gx=np.array(gora)
    wn=[x for x in gora if (m[:,x]>0).any()]
    x=min(wn,key=lambda v:abs(v-cx)); 
    top=np.argmax(m[:,x]>0)
    ux,uy=x,top-int(.42*S)
    cv2.circle(m,(int(ux),int(uy)),int(1.02*S),255,-1)
    m=((cv2.GaussianBlur(m,(0,0),.1*S)>120)*255).astype(np.uint8);cv2.circle(m,(int(ux),int(uy)),int(.52*S),0,-1)
    h,w=m.shape;odl=cv2.distanceTransform(m,cv2.DIST_L2,5)/S
    ys,xs=np.mgrid[:h,:w]/S
    rng=np.random.default_rng(ord(z));sz=lambda s:cv2.GaussianBlur(rng.normal(0,1,(h,w)).astype(np.float32),(0,0),s)*s*3.5
    p=xs*.62+ys*.5+ord(z)*1.3                         # pasy swiatla w poprzek blaszki, jak na zdjeciu litery N
    j=.40+.17*np.sin(p*.75)+.09*np.sin(p*1.9+1)+.016*sz(.05*S)
    ob=np.exp(-((odl-.12)/.06)**2)                  # wypolerowana krawedz
    kon=cv2.GaussianBlur(m,(0,0),.1*S).astype(np.float32);gx_,gy_=cv2.Sobel(kon,cv2.CV_32F,1,0),cv2.Sobel(kon,cv2.CV_32F,0,1)
    kier=(gx_*.6+gy_*.8)/(np.hypot(gx_,gy_)+1e-3)
    j=j+ob*(.3+.28*kier)-np.clip(.06-odl,0,.06)*5
    kol=np.stack([np.interp(j,[0,.25,.45,.65,.85,1],v) for v in ([.05,.07,.16,.28,.55,.8],[.14,.29,.49,.68,.88,.96],[.24,.42,.64,.83,.97,1])],-1)
    o=np.dstack([kol*255,m.astype(np.float32)]).clip(0,255).astype(np.uint8)
    cy=ys[m>0].mean()*S
    kat=np.degrees(np.arctan2(cx-ux,cy-uy))
    return obroc(o,(float(ux),float(uy)),S,np.clip(kat,-5,5))
if __name__=="__main__":
    os.makedirs(os.path.join(CEL,"paleta"),exist_ok=True);dane={}
    def zapisz(n,o,u):
        cv2.imwrite(os.path.join(CEL,n+".webp"),(o*255+.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88])
        h,w=o.shape[:2];dane[n]=dict(mm=round(h/WYJ,1),proporcje=round(w/h,3),kolko=[round(float(u[0]),3),round(float(u[1]),3)])
    for n in O:
        im,u,px=wczytaj(n)
        if n in STAW: im,u=zegnij(im,n)
        o,u=obroc(im,u,px,0 if n in STAW else None);o=swiatlo(o,n)
        if n!="znak-strzelec": zapisz(n,o,u);continue
        for z in ZNAKI:
            if z=="strzelec": zapisz(n,o,u)          # ten jest prawdziwy
            else: zapisz("znak-"+z,*blaszka(o,z,False))
            zapisz(f"znak-{z}-srebro",*blaszka(o,z,True))
    for z in "ABCDEFGHIJKLMNOPQRSTUVWXYZ":
        if "litera-"+z.lower() not in O: zapisz("litera-"+z.lower(),*litera(z))
    # miniatury do palety, także dla zawieszek z przygotuj-zawieszki.mjs
    for f in sorted(os.listdir(CEL)):
        if f.endswith(".webp"):
            m=Image.open(os.path.join(CEL,f)).convert("RGBA");m.thumbnail((150,170),Image.LANCZOS);m.save(os.path.join(CEL,"paleta",f),quality=86,method=6)
    with open(os.path.join(ROOT,"config","kreator-zawieszki.json"),"w",encoding="utf8",newline="\n") as p:
        p.write("{\n"+",\n".join(f'  "{n}": {json.dumps(w)}' for n,w in dane.items())+"\n}\n")
    print(len(dane),"zawieszek")
