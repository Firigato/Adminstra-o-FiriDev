# gera os traços à mão: letras "Firigato" (contorno de grafite) e o gato Stonks
import random, math, json
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union
from shapely.affinity import affine_transform
random.seed(11)
def tapered(pts,ws):
    parts=[]
    for (a,b,wa,wb) in zip(pts,pts[1:],ws,ws[1:]):
        dx,dy=b[0]-a[0],b[1]-a[1]; L=math.hypot(dx,dy) or 1; nx,ny=-dy/L,dx/L
        parts.append(Polygon([(a[0]+nx*wa,a[1]+ny*wa),(b[0]+nx*wb,b[1]+ny*wb),(b[0]-nx*wb,b[1]-ny*wb),(a[0]-nx*wa,a[1]-ny*wa)]).buffer(.01))
    for p,w in list(zip(pts,ws))[1:-1]: parts.append(LineString([p,(p[0]+.1,p[1])]).buffer(w))
    return unary_union(parts)
# letra: lista de traços (pontos, meia-espessura em cada ponto); altura ~100, linha de base y=100
L={
'F':[([(4,8),(20,14),(18,60),(10,112)],[5,11,10,3]),([(-8,20),(20,12),(50,8),(68,-4)],[3,10,9,2]),([(16,54),(38,50),(54,42)],[9,8,2])],
'i':[([(10,40),(13,62),(10,88),(20,102)],[8,9,9,3]),([(8,14),(18,18)],[8,7])],
'r':[([(8,38),(12,60),(8,104)],[6,10,5]),([(10,60),(26,42),(44,44),(48,56)],[8,9,9,3])],
'g':[([(50,44),(26,38),(8,54),(12,76),(30,82),(46,70)],[5,9,10,10,9,7]),([(50,38),(50,72),(46,104),(24,122),(-4,114)],[7,10,10,8,2])],
'a':[([(46,46),(24,40),(8,58),(12,82),(30,86),(44,70)],[6,9,10,10,9,7]),([(48,38),(48,70),(52,90),(64,100)],[7,10,9,2])],
't':[([(22,4),(20,40),(18,78),(30,96),(46,90)],[4,10,10,10,2]),([(-6,42),(20,38),(50,28)],[3,9,2])],
'o':[([(28,40),(8,56),(12,84),(34,92),(52,72),(44,46),(28,40)],[9,10,10,10,10,10,9])],
}
ADV={'F':48,'i':27,'r':46,'g':60,'a':58,'t':44,'o':60}
def suave(c,passo=9,j=.75):
    ls=LineString(c); n=max(6,int(ls.length/passo)); P=[]
    for k in range(n):
        p=ls.interpolate(k/n,normalized=True); P.append((p.x+random.uniform(-j,j),p.y+random.uniform(-j,j)))
    # cantos vivos preservados: junta vértices agudos
    f=lambda v:f"{v:.1f}"
    d=f"M{f(P[0][0])} {f(P[0][1])}"
    for i in range(n):
        p0,p1,p2,p3=P[i-1],P[i],P[(i+1)%n],P[(i+2)%n]
        d+=f"C{f(p1[0]+(p2[0]-p0[0])/6)} {f(p1[1]+(p2[1]-p0[1])/6)} {f(p2[0]-(p3[0]-p1[0])/6)} {f(p2[1]-(p3[1]-p1[1])/6)} {f(p2[0])} {f(p2[1])}"
    return d+'Z'
x=22; out=[]; polys=[]
for k,ch in enumerate('Firigato'):
    g=unary_union([tapered(p,w) for p,w in L[ch]]).buffer(1.5,join_style=2)
    r=[-.05,.04,-.03,.05,-.02,.04,-.05,.03][k]; dy=[6,2,-3,0,-6,-4,-8,-12][k]
    g=affine_transform(g,[1,-.16,r,1,x+16,dy+34]); x+=ADV[ch]+3
    polys.append(g)
    gs=[g] if g.geom_type=='Polygon' else list(g.geoms)
    out.append(''.join(suave(q.exterior.coords)+''.join(suave(i.coords,6,.4) for i in q.interiors if Polygon(i).area>14) for q in gs))
halo=unary_union(polys).buffer(9).buffer(8).buffer(-8)
halo_d=suave(max(getattr(halo,'geoms',[halo]),key=lambda q:q.area).exterior.coords,14,1.2)
b=halo.bounds; print(b)
vb=[round(b[0]-4),round(b[1]-4),round(b[2]-b[0]+8),round(b[3]-b[1]+8)]

def mao(pts,j=.8,fecha=False):
    # linha de lápis: cada segmento levemente curvo, pontas passando um tiquinho
    f=lambda v:f"{v:.1f}"
    d=f"M{f(pts[0][0])} {f(pts[0][1])}"
    for a,b in zip(pts,pts[1:]):
        mx,my=(a[0]+b[0])/2,(a[1]+b[1])/2; dx,dy=b[0]-a[0],b[1]-a[1]; s=random.uniform(-.035,.035)
        d+=f"Q{f(mx-dy*s)} {f(my+dx*s)} {f(b[0]+random.uniform(-j,j))} {f(b[1]+random.uniform(-j,j))}"
    return d+('Z' if fecha else '')
C=112
esp=lambda ps:[(2*C-x,y) for x,y in ps]
# cabeça: mesmas proporções do gato do site (orelhas altas, bigodes em ponta, olhos em losango)
cabeca=[(52,132),(56,112),(51,84),(58,94),(50,30),(90,62),(C,58),(134,62),(174,30),(166,94),(173,84),(168,112),(172,132)]
rosto_e=[(52,132),(42,128),(64,142),(38,146),(70,154),(94,176),(C,181)]
corpo=[(90,176),(74,190),(34,206),(16,232),(8,290),(216,290),(208,232),(190,206),(150,190),(134,176)]
S={
 'corpo':mao(corpo,.6),
 'cabecaFundo':mao(cabeca+[(182,128),(160,142),(186,146),(154,154),(130,176),(C,181),(94,176),(70,154),(38,146),(64,142),(42,128)],0,True),
 'cabeca':mao(cabeca,.5),'rostoE':mao(rosto_e,.5),'rostoD':mao(esp(rosto_e),.5),
 'orelhas':mao([(62,48),(74,60),(82,72)])+mao(esp([(62,48),(74,60),(82,72)])),
 'olhos':mao([(72,112),(88,118),(98,130),(82,126)],.3,True)+mao(esp([(72,112),(88,118),(98,130),(82,126)]),.3,True),
 'focinho':mao([(106,152),(C,157),(118,152)])+mao([(104,166),(C,168),(126,161)]),
 'terno':mao([(82,186),(74,214),(92,216),(86,226),(110,276),(111,290)])+mao(esp([(82,186),(74,214),(92,216),(86,226),(110,276)]))
   +mao([(94,180),(100,198),(C,190),(124,198),(130,180)])+mao([(106,194),(103,204),(C,212),(121,204),(118,194)])+mao([(105,206),(98,250),(C,266),(126,250),(119,206)])
   +mao([(104,232),(121,222)])+mao([(101,248),(124,236)])+mao([(44,232),(48,262),(44,290)])+mao([(180,232),(176,262),(180,290)])+mao([(146,236),(166,232),(165,240),(148,243)],.4,True),
}
# seta subindo (contorno), passando atrás do gato
eixo=[(-34,250),(22,196),(48,222),(196,118),(214,142),(276,58)]
faixa=LineString(eixo).buffer(8,cap_style=2,join_style=2)
ang=math.atan2(58-142,276-214); ux,uy=math.cos(ang),math.sin(ang); nx,ny=-uy,ux; bx,by=270,66
ponta=Polygon([(bx+nx*24,by+ny*24),(bx+ux*44,by+uy*44),(bx-nx*24,by-ny*24)])
seta=unary_union([faixa,ponta]).simplify(.5)
S['seta']=mao(list(seta.exterior.coords)[:-1],.8,True)
S['grade']=mao([(-40,20),(-40,296),(250,296)])+''.join(mao([(-45,y),(-35,y)]) for y in (70,120,170))
json.dump({'letras':out,'halo':halo_d,'vb':vb,'S':S},open('/tmp/figurinhas.json','w'))
ts="// Figurinhas da FiriDev: traço branco à mão, desenho nosso. Caminhos gerados (contorno com tremidinha de lápis).\n"
ts+=f"export const FIRIGATO_VB = '{' '.join(map(str,vb))}'\nexport const FIRIGATO_HALO = '{halo_d}'\nexport const FIRIGATO_LETRAS = [\n"+''.join(f"  '{o}',\n" for o in out)+"]\n"
ts+="export const STONKS = {\n"+''.join(f"  {k}: '{v}',\n" for k,v in S.items())+"}\n"
open('./src/figurinhas-tracos.ts','w').write(ts)
