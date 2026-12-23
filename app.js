const $=s=>document.querySelector(s),body=document.body,canvas=$('#stage'),sin=Math.sin
let scene=0,w,h,timeout,end=0,video=false,ac,gain,filter,lock
function idle(){body.classList.add('idle')}
function reset(){clearTimeout(timeout);timeout=setTimeout(idle,8000)}
for(let e of ['pointermove','pointerdown','keydown','input','wheel','scroll'])addEventListener(e,reset,true)
reset()
hide.onclick=closeMenu.onclick=idle
function show(){body.classList.remove('idle','sleep');reset();audio()}
document.onclick=e=>{if(!e.target.closest('aside'))show()}
onkeydown=e=>{if(e.key==='Escape')idle();if(e.key==='Enter'&&body.matches('.idle,.sleep'))show()
 if(/^Arrow(Left|Right)$/.test(e.key)&&!e.target.closest('input,select'))choose((scene+(e.key==='ArrowRight'?1:SCENES.length-1))%SCENES.length)
}
async function awake(){
 try{if(!lock||lock.released)lock=await navigator.wakeLock?.request('screen')}catch(err){console.warn(err)}
}
full.onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else{await document.documentElement.requestFullscreen();idle();awake()}}
 catch(err){msg.textContent='Use browser full screen or install the app.'}
}
document.onfullscreenchange=()=>full.textContent=document.fullscreenElement?'Exit full screen':'Full screen'
document.onvisibilitychange=()=>{if(!document.hidden&&document.fullscreenElement)awake()}
timer.onclick=()=>{end=end?0:Date.now()+Math.max(1,+minutes.value||30)*60000;tick()}
function tick(){
 let n=Math.ceil((end-Date.now())/1000)
 if(end&&n<=0){end=0;body.classList.add('sleep');ac?.suspend();lock?.release()}
 timer.textContent=end?'Cancel timer':'Start timer'
 count.textContent=end?Math.floor(n/60)+':'+String(n%60).padStart(2,'0'):''
}
setInterval(tick,500)
'Scenes Window Atmosphere Audio'.split(' ').forEach((title,i)=>{
 let b=document.createElement('button');b.textContent=title;b.setAttribute('role','tab');$('nav').append(b)
 b.onclick=()=>{document.querySelectorAll('section').forEach((el,j)=>el.hidden=i!==j);for(let a of $('nav').children){a.classList.toggle('on',a===b);a.setAttribute('aria-selected',a===b)}}
 if(!i)b.click()
})
function options(el,list){list.split('|').forEach(s=>el.add(new Option(s)))}
const styleFrame=$('#frame')
options(styleFrame,'Picture|French|Sash|Cottage|Studio|Shoji|Transom|Prairie|Cathedral|Fanlight|Porthole|Diamond|Triptych|Loft|Round arch')
styleFrame.selectedIndex=1
options(drape,'None|Ivory voile|Midnight velvet|Rose silk|Sea glass|Golden linen')
options(pet,'None|Cat|Rabbit|Bird')
options(finish,'Ebony|Walnut|White')
options(fx,'Clear|Rain on glass|Misted glass|Frosted edges|Soft glow|Fireflies|Drifting light')
options(sound,'Off|Follow scene|Surf|Forest|City|Rain|Wind|Underwater')
function choose(i){
 movie.replaceChildren();video=false;scene=i;msg.textContent='';$('#now').textContent=SCENES[i].name
 Array.from(tiles.children).forEach((b,j)=>{b.classList.toggle('on',j===i);b.setAttribute('aria-pressed',j===i)})
 if(typeof setScene==='function')setScene(i)
 audio();save()
}
SCENES.forEach((s,i)=>{
 let b=document.createElement('button');b.className='tile';b.innerHTML='<canvas></canvas><span>'+s.name+'</span>';tiles.append(b)
 b.onclick=()=>choose(i)
})
// remember the room between visits
const kept='frame finish drape pet size pos fx light heat motion eco minutes sound volume'.split(' ')
function save(){
 try{localStorage.dreamwindows=JSON.stringify({scene,...Object.fromEntries(kept.map(k=>{let e=$('#'+k);return [k,e.type==='checkbox'?e.checked:e.value]}))})}catch{}
}
if(matchMedia('(prefers-reduced-motion:reduce)').matches)motion.checked=false
try{
 let s=JSON.parse(localStorage.dreamwindows||'{}')
 for(let k of kept)if(k in s){let e=$('#'+k),old=e.value;if(e.type==='checkbox')e.checked=s[k];else{e.value=s[k];if(e.tagName==='SELECT'&&e.selectedIndex<0)e.value=old}}
 if(SCENES[s.scene])scene=s.scene
}catch{}
$('aside').addEventListener('change',save)
// native resolution, up to 4K
function fit(){
 let d=Math.min(devicePixelRatio||1,Math.sqrt(8.3e6/(innerWidth*innerHeight)))
 w=canvas.width=Math.max(2,Math.round(innerWidth*d));h=canvas.height=Math.max(2,Math.round(innerHeight*d))
}
onresize=()=>{fit();if(typeof resized==='function')resized()}
fit()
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
 if(m===1)m=fx.selectedIndex===1?5:video?6:SCENES[scene].sound
 let swell=sin(t*[0,0,.76,1.5,.38,4,.52,.94][m])
 filter.type=m===3?'bandpass':'lowpass'
 filter.frequency.setTargetAtTime(([100,100,950,1700,190,5100,410,260][m])*(1+.26*swell+.12*Math.random()),t,.2)
 gain.gain.setTargetAtTime(volume.value*.01*[0,0,.43,.15,.55,.14,.48,.45][m]*(1+.31*swell+.15*sin(t*2.3)),t,.18)
},160)
heat.oninput=()=>{warm.style.display=+heat.value?'block':'none';warm.style.background='rgb(255,'+(255-heat.value*.85)+','+(255-heat.value*1.75)+')'}
light.oninput=()=>dim.style.opacity=1-light.value/100
heat.oninput();light.oninput();choose(scene)
