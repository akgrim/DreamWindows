const $=s=>document.querySelector(s),body=document.body,canvas=$('canvas'),c=canvas.getContext('2d'),sin=Math.sin
let scene=0,w,h,timeout,end=0,video=false,ac,gain,filter,lock
function idle(){body.classList.add('idle')}
function reset(){clearTimeout(timeout);timeout=setTimeout(idle,5000)}
for(let e of ['pointermove','pointerdown','keydown','input','wheel','scroll'])addEventListener(e,reset,true)
reset()
hide.onclick=closeMenu.onclick=idle
function show(){body.className='';reset();audio()}
document.onclick=e=>{if(!e.target.closest('aside'))show()}
onkeydown=e=>{if(e.key==='Escape')idle();if(e.key==='Enter'&&body.className)show()}
async function awake(){
 try{if(!lock||lock.released)lock=await navigator.wakeLock?.request('screen')}catch(err){console.warn(err)}
}
full.onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else{await document.documentElement.requestFullscreen();idle();awake()}}
 catch(err){msg.textContent='Use browser full screen or install the app.'}
}
document.onfullscreenchange=()=>full.textContent=document.fullscreenElement?'Exit full screen':'⛶ Full screen'
document.onvisibilitychange=()=>{if(!document.hidden&&document.fullscreenElement)awake()}
timer.onclick=()=>{end=end?0:Date.now()+Math.max(1,+minutes.value||30)*60000;tick()}
function tick(){
 let n=Math.ceil((end-Date.now())/1000)
 if(end&&n<=0){end=0;body.className='sleep';ac?.suspend();lock?.release()}
 timer.textContent=end?'Cancel timer':'Start timer'
 count.textContent=end?Math.floor(n/60)+':'+String(n%60).padStart(2,'0'):''
}
setInterval(tick,500)
'Scenes Window Atmosphere Audio'.split(' ').forEach((title,i)=>{
 let b=document.createElement('button');b.textContent=title;$('nav').append(b)
 b.onclick=()=>{document.querySelectorAll('section').forEach((el,j)=>el.hidden=i!==j);for(let a of $('nav').children)a.classList.toggle('on',a===b)}
 if(!i)b.click()
})
function options(el,list){list.split('|').forEach(s=>el.add(new Option(s)))}
const styleFrame=$('#frame')
options(styleFrame,'Picture|French|Sash|Cottage|Studio|Shoji|Transom|Prairie|Cathedral|Fanlight|Porthole|Diamond|Triptych|Loft|Round arch')
styleFrame.selectedIndex=1
options(drape,'None|Ivory voile|Midnight velvet|Rose silk|Sea glass|Golden linen')
options(pet,'None|Cat|Rabbit|Bird')
options(fx,'Clear|Rain on glass|Fog on glass|Fireflies|Underwater bubbles|Neon bloom')
options(sound,'Off|Follow scene|Surf|Forest|City|Rain|Wind|Underwater')
function photo(el,i,W,H){
 let cols=i<9?3:2,k=i<9?i:i-9,r=i<9?1.78:2.25
 let x=Math.max(W,H*r)*1.04,y=x/r
 el.style.backgroundImage='url('+(i<9?'a':'b')+'.png)'
 el.style.backgroundSize=x*cols+'px '+y*3+'px'
 el.style.backgroundPosition=((W-x)/2-x*(k%cols))+'px '+((H-y)/2-y*Math.floor(k/cols))+'px'
}
function choose(i){
 movie.replaceChildren();video=false;scene=i;msg.textContent=''
 Array.from(tiles.children).forEach((b,j)=>b.classList.toggle('on',j===i))
 photo(view,i,w,h);audio()
}
'Moon tide|First light|Manhattan|Neon Tokyo|Snowfall|Blue reef|Alpine lake|Aurora|Sakura|Wild falls|Lavender|Lanterns|Island dusk|Stardust|Amber trail'.split('|').forEach((s,i)=>{
 let b=document.createElement('button');b.className='tile';b.innerHTML='<span>'+s+'</span>';tiles.append(b)
 b.onclick=()=>choose(i)
 new ResizeObserver(()=>{if(b.clientWidth)photo(b,i,b.clientWidth,b.clientHeight)}).observe(b)
})
onresize=()=>{w=canvas.width=innerWidth;h=canvas.height=innerHeight;photo(view,scene,w,h)}
onresize();choose(0)
function youtube(input){
 let id=input.value.match(/^(?:https?:\/\/)?(?:(?:www|m|music)\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})(?:[?&#/]|$)/)?.[1]
 msg.textContent=id?'':'Paste a YouTube video link.'
 return id
}
listen.onclick=()=>{let id=youtube(music);if(id)open('https://www.youtube.com/watch?v='+id,'_blank','noopener')}
play.onclick=()=>{
 let id=youtube(outside);if(!id)return
 let player=document.createElement('iframe');player.allow='autoplay';player.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&mute=1&loop=1&playlist='+id
 movie.replaceChildren(player);video=true;audio();idle()
}
function audio(){
 let mode=sound.selectedIndex
 if(!mode&&!ac)return
 if(!ac){
 ac=new AudioContext()
 let buf=ac.createBuffer(1,ac.sampleRate*12,ac.sampleRate),samples=buf.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
 let src=ac.createBufferSource();src.buffer=buf;src.loop=true
 filter=ac.createBiquadFilter();gain=ac.createGain();gain.gain.value=0
 src.connect(filter).connect(gain).connect(ac.destination);src.start()
 }
 ac.resume()
}
sound.onchange=volume.oninput=audio
setInterval(()=>{
 if(!ac)return
 let m=sound.selectedIndex,t=ac.currentTime
 if(m===1)m=fx.selectedIndex===1?5:video?6:[2,3,4,5,6,7,2,6,3,5,3,5,2,6,3][scene]
 let swell=sin(t*[0,0,.76,1.5,.38,4,.52,.94][m])
 filter.type=m===3?'bandpass':'lowpass'
 filter.frequency.setTargetAtTime(([100,100,950,1700,190,5100,410,260][m])*(1+.26*swell+.12*Math.random()),t,.2)
 gain.gain.setTargetAtTime(volume.value*.01*[0,0,.43,.15,.55,.14,.48,.45][m]*(1+.31*swell+.15*sin(t*2.3)),t,.18)
},160)
heat.oninput=()=>warm.style.background='rgba(255,125,16,'+heat.value*.006+')'
warm.style.mixBlendMode='multiply'
light.oninput=()=>$('main').style.filter='brightness('+light.value+'%)'

