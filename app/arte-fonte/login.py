# fundo do login: cena isométrica original (servidores, telas, teclado) em cinza com neon verde
import random, math
random.seed(8)
c30,s30=math.cos(math.pi/6),.5
U=52; OX,OY=800,400
def P(x,y,z): return (OX+(x-y)*c30*U, OY+(x+y)*s30*U-z*U)
def pol(ps,fill,st='#3f3f45',w=1.1,extra=''): return f'<path d="M'+'L'.join(f'{a:.0f} {b:.0f}' for a,b in ps)+f'Z" fill="{fill}" stroke="{st}" stroke-width="{w}" {extra}/>'
def seg(a,b,st='#4c4c53',w=1.1,extra=''): return f'<path d="M{a[0]:.0f} {a[1]:.0f}L{b[0]:.0f} {b[1]:.0f}" fill="none" stroke="{st}" stroke-width="{w}" {extra}/>'
N='#b8f34a'
def caixa(x,y,z,a,b,h,t='#3a3a40',l='#222226',r='#161619',st='#5c5c65'):
    return (pol([P(x,y+b,z),P(x+a,y+b,z),P(x+a,y+b,z+h),P(x,y+b,z+h)],l,st)+pol([P(x+a,y,z),P(x+a,y+b,z),P(x+a,y+b,z+h),P(x+a,y,z+h)],r,st)
      +pol([P(x,y,z+h),P(x+a,y,z+h),P(x+a,y+b,z+h),P(x,y+b,z+h)],t,st))
# faces: E = frente esquerda (y=b), D = frente direita (x=a)
def fE(x,y,z,u,v): return P(x+u,y,z+v)
def fD(x,y,z,u,v): return P(x,y-u,z+v)
def rack(x,y,h,neon=False):
    o=caixa(x,y,0,2,2,h)
    n=int(h/.5)
    for i in range(n):
        z=.18+i*.5
        o+=pol([fE(x,y+2,z,.18,0),fE(x,y+2,z,1.82,0),fE(x,y+2,z,1.82,.32),fE(x,y+2,z,.18,.32)],'#0c0c0e','#3a3a40',.9)
        o+=seg(fE(x,y+2,z,.3,.16),fE(x,y+2,z,random.uniform(.8,1.2),.16),'#55555c',1.6)
        if random.random()<.55: o+=seg(fE(x,y+2,z,1.5,.16),fE(x,y+2,z,1.68,.16),N,3)
        o+=seg(fD(x+2,y+2,z,.2,.1),fD(x+2,y+2,z,1.8,.1),'#2c2c31')
    if neon: o+=pol([P(x,y,h+.02),P(x+2,y,h+.02),P(x+2,y+2,h+.02),P(x,y+2,h+.02)],N,N,1,'fill-opacity=".85"')
    return o
def tela(x,y,w,h,z=0,neon=False):
    o=caixa(x+w*.35,y-.3,z,w*.3,.9,.08)+caixa(x+w*.45,y,z,w*.1,.12,.7)
    z+=.6; o+=caixa(x,y,z,w,.18,h,'#39393e','#17171a')
    F=lambda u,v:fE(x,y+.18,z,u,v)
    o+=pol([F(.12,.12),F(w-.12,.12),F(w-.12,h-.12),F(.12,h-.12)],N if neon else '#08080a',N if neon else '#3a3a40',1)
    yv=h-.4
    while yv>.3:
        u=.3+random.choice((0,.25,.5)); e=min(w-.3,u+random.uniform(.5,w*.7))
        o+=seg(F(u,yv),F(e,yv),'#16200a' if neon else ('#b8f34a' if random.random()<.25 else '#6a6a72'),3.2,'stroke-linecap="round"'); yv-=.27
    return o
def teclado(x,y,w=4.4,b=1.7):
    o=caixa(x,y,0,w,b,.22)
    for j in range(5):
        for i in range(13):
            a,c=x+.14+i*(w-.28)/13,y+.12+j*(b-.24)/5; k=(w-.28)/13-.05; q=(b-.24)/5-.05
            nz=(i,j) in((3,2),(2,3),(3,3),(4,3)) 
            o+=pol([P(a,c,.3),P(a+k,c,.3),P(a+k,c+q,.3),P(a,c+q,.3)],N if nz else '#38383d','#55555c' if not nz else N,.8)
    return o
def moedas(x,y,n):
    o=''
    for i in range(n):
        cx,cy=P(x,y,i*.17); o+=f'<ellipse cx="{cx:.0f}" cy="{cy:.0f}" rx="27" ry="15.5" fill="#232326" stroke="#5a5a61"/>'
    return o+f'<ellipse cx="{cx:.0f}" cy="{cy:.0f}" rx="19" ry="10.5" fill="none" stroke="{N}" stroke-width="2"/>'
def cabo(ps,neon=False):
    q=[P(*p) for p in ps]; d=f'M{q[0][0]:.0f} {q[0][1]:.0f}'+''.join(f'L{a:.0f} {b:.0f}' for a,b in q[1:])
    return f'<path d="{d}" fill="none" stroke="{N if neon else "#3a3a40"}" stroke-width="{3 if neon else 5}" stroke-linejoin="round"/>'
def letreiro(x,y,w,txt):
    o=caixa(x,y,.0,w,.5,1.25,'#39393e','#0b0b0d')
    F=lambda u,v:fE(x,y+.5,0,u,v)
    o+=pol([F(.12,.15),F(w-.12,.15),F(w-.12,1.1),F(.12,1.1)],'#141d06',N,1.4)
    X,Y=F(.35,.36); return o+f'<text transform="matrix({c30} .5 0 1 {X:.0f} {Y:.0f})" font-family="monospace" font-weight="700" font-size="34" fill="{N}">{txt}</text>'
itens=[]
def add(x,y,o): itens.append((x+y,o))
for a,b,h,n in[(-9,-4,5,0),(-6.5,-5,6.5,1),(-4,-7,4.5,0),(-1,-8,6,0),(2,-9,4,0),(4.6,-9.5,6.5,1),(7,-10,5,0),(-10,1,4,0),(-11.5,4,6,0),(-9,7,4,1),(-7,-1.5,3,0),(9,-7,4,0),(12,-6,6,0),(11,-3,3.5,1),(14,-3,5,0),(-6,10,3,0),(15,0,4,0)]: add(a+1,b+1,rack(a,b,h,n))
add(-3,-3,tela(-3.5,-3.6,3.4,2.3)); add(6,-5,tela(4.6,-5.2,3.2,2.1,0,True)); add(-7,4.5,tela(-8,4.2,3.2,2.2,0,True)); add(11,1,tela(9.6,.6,3.6,2.4)); pass
add(9,5,teclado(7.6,4.2)); add(-3.6,6.6,teclado(-5.4,6.4)); add(3,-4.5,teclado(1.2,-5)); add(12,5,moedas(12.6,3.6,7)); add(11.9,4.6,moedas(11.8,4.8,4)); add(-5,3,moedas(-5.4,3.4,5)); add(2,10,moedas(1.2,9.6,6)); add(-9,8,rack(-9.6,8.4,2.5,1)); add(-1,13,tela(-2.4,12.6,3.4,2.2,0,True)); add(4,12.5,teclado(2.6,12)); add(8.4,9.4,moedas(1.6,11,6)); add(12,9,rack(10.6,8.4,2.5)); add(-7.6,12.4,teclado(-8.6,12.4)); add(6,7.4,letreiro(3.6,7.6,5.6,'&lt;firidev&gt;&gt;'))
o='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="v" cx=".36" cy=".5" r=".55"><stop offset="0" stop-color="#000" stop-opacity=".88"/><stop offset=".5" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><rect width="1600" height="1000" fill="#050506"/>'
for i in range(-24,26): o+=seg(P(i,-24,0),P(i,26,0),'#18181b',1)+seg(P(-24,i,0),P(26,i,0),'#18181b',1)
o+=cabo([(-7,0,0),(-2,0,0),(-2,3,0),(6,3,0),(6,8,0)])+cabo([(8,-6,0),(8,-1,0),(3,-1,0),(3,6,0),(-3,6,0)],1)+cabo([(13,2,0),(9,2,0),(9,9,0)],1)
for _,k in sorted(itens,key=lambda t:t[0]): o+=k
o+='<rect width="1600" height="1000" fill="url(#v)"/></svg>'
open('./src/arte/login.svg','w').write(o)
