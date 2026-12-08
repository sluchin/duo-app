# アプリのアイコンの元の画像 (src-tauri/app-icon.png) を作る. 使い方: python3 scripts/make-icon.py (Pillow が要る).
# そのあと, npx tauri icon src-tauri/app-icon.png で, 各 OS のアイコンを作る.
from PIL import Image, ImageDraw
S=4096; N=1024
img=Image.new("RGBA",(S,S),(0,0,0,0))
# 背景: 縦のグラデーションの角丸の正方形
bg=Image.new("RGBA",(S,S))
px=bg.load()
top=(37,99,235); bot=(29,38,113)
for y in range(S):
    t=y/(S-1); c=tuple(int(top[i]*(1-t)+bot[i]*t) for i in range(3))+(255,)
    for x in range(S): px[x,y]=c
m=Image.new("L",(S,S),0); ImageDraw.Draw(m).rounded_rectangle((0,0,S-1,S-1),radius=int(S*0.225),fill=255)
img.paste(bg,(0,0))
fg=Image.new("RGBA",(S,S),(0,0,0,0))
d=ImageDraw.Draw(fg)
def bubble(box,tail,fill):
    d.rounded_rectangle(box,radius=int(S*0.09),fill=fill)
    d.polygon(tail,fill=fill)
u=S/100
# 後ろの吹き出し (左上, 水色)
bubble((14*u,16*u,66*u,58*u),[(22*u,56*u),(22*u,72*u),(38*u,56*u)],(147,197,253,255))
# 前の吹き出し (右下, 白)
bubble((34*u,36*u,86*u,78*u),[(78*u,76*u),(78*u,92*u),(62*u,76*u)],(255,255,255,255))
# 前の吹き出しの中: 音の波形 (5 本の棒)
bars=[8,18,28,18,8]; cx=60*u; cy=57*u; w=4.6*u; gap=3.4*u
for i,h in enumerate(bars):
    x=cx+(i-2)*(w+gap)
    d.rounded_rectangle((x-w/2,cy-h*u/2,x+w/2,cy+h*u/2),radius=w/2,fill=(37,99,235,255))
k=int(S*0.8); f2=fg.resize((k,k),Image.LANCZOS); img.alpha_composite(f2,((S-k)//2,(S-k)//2))
img.resize((N,N),Image.LANCZOS).save("src-tauri/app-icon.png")
