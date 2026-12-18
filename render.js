const tau=2*Math.PI,rand=i=>Math.abs(sin(i*435.21)*321.12)%1
function box(x,y,a,b,color='#000'){c.fillStyle=color;c.fillRect(x,y,a,b)}
function oval(x,y,a,b,color='#000',angle=0){
 c.beginPath();c.ellipse(x,y,a,b,angle,0,tau);c.fillStyle=color;c.fill()
}
function glow(x,y,r,col){
 let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'transparent')
 box(x-r,y-r,r*2,r*2,g)
}
function air(kind,t){
 for(let i=1;i<=180;i++){
 let a=rand(i),b=rand(i+300),d=rand(i+770),p=t*(1+i%3)+a*tau
 let x=a*w+12*sin(p),y=((b+t/tau*(1+i%3))%1)*h,r=1+2*d
 if(kind==='sea'){
 if(b>.71)oval(x,b*h,3+r*2,.8,'rgba(255,245,211,'+(.28+.28*sin(p*3))+')')
 }else if(kind==='stars'){
 if(b<.49)oval(a*w,b*h,r*.5,r*.5,'rgba(255,255,255,'+(.38+.36*sin(p))+')')
 }else if(kind==='rain'){
 y=(b+t/tau*(4+i%7))%1*h
 oval(a*w,y,1,5*r,'#bddfff59',.08);oval(a*w,y+6,1,2,'#fff9')
 }else if(kind==='bubbles'){
 if(i>65)break
 oval(x,h-y,r*2,r*2,'#e6ffff12');c.strokeStyle='#deffff61';c.lineWidth=1;c.stroke();oval(x-r,h-y-r,1,1,'white')
 }else if(kind==='flies'){
 if(i>45)break
 c.globalAlpha=.5+.5*sin(p);glow(x+25*sin(p),b*h+23*sin(p*2),14,'#fff36f');oval(x+25*sin(p),b*h+23*sin(p*2),2,2,'#fffac0');c.globalAlpha=1
 }else if(kind==='fog'||kind==='neon'){
 if(i>12)break
 glow(a*w+sin(p)*60,b*h,h*.62,kind==='fog'?'#daebff55':i%2?'#ff18bd55':'#00eeff55')
 }else if(kind==='snow'||i<55)oval(x,y,r,kind==='snow'?r:r*2,kind==='snow'?'#fffd':scene===8?'#ffc9dfce':'#ffc465cc',p)
 }
}
function casing(H){
 let f=styleFrame.selectedIndex,u=Math.max(5,Math.min(w,h)*.016)
 function v(x){box(x*w-u/2,0,u,H);box(x*w+u/2,0,1,H,'#8694aa')}
 function horizontal(y){box(0,H*y-u/2,w,u);box(0,H*y-u/2,w,1,'#9ca6b6')}
 function line(x,y,X,Y){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=u*.65;c.strokeStyle='black';c.stroke()}
 let [cols,rows]=[[1,1],[3,2],[1,2],[4,3],[2,1],[6,5],[3,1],[1,1],[2,1],[1,1],[1,1],[1,1],[1,1],[5,2],[1,1]][f]
 for(let i=1;i<cols;i++)v(i/cols)
 for(let i=1;i<rows;i++)horizontal(i/rows)
 if(f===6)horizontal(.22)
 if(f===7||f===12){v(.18);v(.82);if(f===7){horizontal(.16);horizontal(.84)}}
 if(f===11)for(let i=-H;i<w+H;i+=H*.33){line(i,0,i+H,H);line(i,0,i-H,H)}
 if([8,9,10,14].includes(f)){
 c.beginPath();c.rect(0,0,w,H);c.moveTo(w*.025,H)
 if(f===10){c.moveTo(.98*w,H/2);c.ellipse(w/2,H/2,.48*w,H*.49,0,0,tau)}
 else if(f===8){c.lineTo(w*.025,H*.55);c.quadraticCurveTo(.04*w,.19*H,w/2,.022*H);c.quadraticCurveTo(.96*w,.19*H,.975*w,.55*H);c.lineTo(.975*w,H)}
 else{c.ellipse(w/2,.42*H,w*.475,.4*H,0,Math.PI,tau);c.lineTo(w*.975,H)}
 c.closePath();c.fillStyle='black';c.fill('evenodd')
 if(f===9){horizontal(.42);for(let i=1;i<8;i++)line(w/2,H*.42,w/2+w*.48*Math.cos(i*Math.PI/8),H*(.42-.41*sin(i*Math.PI/8)))}
 }
 box(0,0,w,u*1.65);box(0,0,u*2,H);box(w-2*u,0,u*2,H)
 box(0,H,w,h-H)
 let g=c.createLinearGradient(0,H,0,H+u)
 g.addColorStop(0,'#8d92a9');g.addColorStop(1,'#000');box(0,H,w,u,g)
}
function animal(H){
 if(!pet.selectedIndex)return
 c.save();c.translate(pos.value*w/100,H+3);let s=size.value*Math.min(w,h)/65000;c.scale(s,s)
 c.fillStyle='black'
 let path=['','M-32 0 Q-48 -26 -21 -66 L-18 -83 Q-33 -94 -25 -124 L-9 -111 Q0 -114 10 -111 L26 -125 Q32 -91 18 -83 L21 -65 Q47 -23 31 0Z','M-35 0 Q-44 -39 -14 -60 Q-33 -87 -7 -96 Q-31 -152 -13 -144 Q-4 -140 1 -98 Q9 -159 19 -142 L12 -94 Q48 -77 18 -60 Q39 -11 27 0Z','M-18 0 L-13 -13 Q-36 -24 -26 -55 Q-27 -88 3 -80 L25 -68 L5 -64 Q30 -39 38 -24 L67 -4 L24 -13 Q12 -7 1 -10 L0 0 H-5 L-6 -11 L-10 -11 L-13 0Z']
 c.fill(new Path2D(path[pet.selectedIndex]))
 if(pet.selectedIndex===1){c.lineWidth=10;c.strokeStyle='black';c.lineCap='round';c.stroke(new Path2D('M20 -12 Q48 6 79 -3 T101 8'))}
 if(pet.selectedIndex===2)oval(-35,-15,13,13)
 c.restore()
}
function cloth(t){
 let k=drape.selectedIndex;if(!k)return
 for(let side of [0,1]){
 c.save();if(side){c.translate(w,0);c.scale(-1,1)}
 for(let j=0;j<12;j++){
 let a=w*(.1+k*.017)*(1-j/12),b=a*(k%2?.54:.84),sway=w*.024*sin(t+side+j*.17)
 c.beginPath();c.moveTo(0,0);c.lineTo(a,0);c.bezierCurveTo(a+sway,h*.35,b-sway,h*.53,b,h*.66);c.quadraticCurveTo(b+sway,h*.85,a+sway,h);c.lineTo(0,h);c.closePath()
 c.fillStyle=j%2?'#07081666':['','#fffae579','#262442fb','#b2618299','#418c9588','#bd9154bd'][k];c.fill()
 }
 c.restore()
 }
}
function draw(){
 if(body.classList.contains('sleep'))return
 let t=motion.checked?performance.now()%24000/24000*tau:0,H=h*.948
 c.clearRect(0,0,w,h)
 if(!video)air('sea fog sea rain snow bubbles sea stars petals sea flies rain sea stars leaves'.split(' ')[scene],t)
 if(fx.selectedIndex)air(['','rain','fog','flies','bubbles','neon'][fx.selectedIndex],t)
 casing(H);animal(H);cloth(t)
}
draw();setInterval(draw,40)
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(console.error)
