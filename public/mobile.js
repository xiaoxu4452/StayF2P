const el=id=>document.getElementById(id),stage=document.querySelector('main'),surface=el('canvas'),overlay=el('touch')
const mobile=!!navigator.userAgentData?.mobile ||
  /Android|iPhone|iPad|iPod|Windows Phone|Mobile|HarmonyOS/i.test(navigator.userAgent) ||
  (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1)
overlay.hidden=!mobile
let rotated=false
function layout(){
  rotated=mobile && innerHeight>innerWidth
  const w=Math.min(rotated?innerHeight:innerWidth,(rotated?innerWidth:innerHeight)*16/9)
  Object.assign(stage.style,{width:w+'px',height:w*9/16+'px',transform:'translate(-50%,-50%) rotate('+(rotated?90:0)+'deg)'})
  for(const b of document.querySelectorAll('button')) b.style.fontSize=w*.023+'px'
}
addEventListener('resize',layout)
layout()
async function fullscreen(){
  try{
    if(!document.fullscreenElement)await document.documentElement.requestFullscreen({navigationUI:'hide'})
    await screen.orientation.lock('landscape')
  }catch{}
}
el('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():fullscreen()
function local(e,node){
  const r=node.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
  return rotated?[y,1-x]:[x,y]
}
function key(code,pressed){
  const k={Space:' ',Escape:'Escape',Enter:'Enter'}[code]||code.slice(-1).toLowerCase()
  surface.dispatchEvent(new KeyboardEvent(pressed?'keydown':'keyup',{key:k,code,bubbles:true,cancelable:true}))
}
const held=new Map()
function release(id){
  for(const k of held.get(id)||[])key(k,false)
  held.delete(id)
}
function move(e){
  const [u,v]=local(e,el('pad')),x=u-.5,y=v-.5
  const scale=100/Math.max(.42,Math.hypot(x,y))
  el('stick').style.transform='translate('+x*scale*.68+'%,'+y*scale*.68+'%)'
  const keys=[]
  if(Math.abs(x)>Math.max(.08,Math.abs(y)*.4))keys.push(x<0?'KeyA':'KeyD')
  if(Math.abs(y)>Math.max(.08,Math.abs(x)*.4))keys.push(y<0?'KeyW':'KeyS')
  const old=held.get(e.pointerId)||[]
  for(const k of old)if(!keys.includes(k))key(k,false)
  for(const k of keys)if(!old.includes(k))key(k,true)
  held.set(e.pointerId,keys)
}
for(const [id,code] of Object.entries({hit:'KeyJ',dash:'Space',pause:'Escape',pad:null})){
  const b=el(id)
  b.onpointerdown=e=>{
    e.preventDefault()
    b.setPointerCapture(e.pointerId)
    if(!code)return move(e)
    held.set(e.pointerId,[code])
    key(code,true)
  }
  b.onpointermove=e=>{if(!code&&b.hasPointerCapture(e.pointerId))move(e)}
  b.onlostpointercapture=e=>{release(e.pointerId);if(!code)el('stick').style.transform=''}
}
addEventListener('blur',()=>{for(const id of held.keys())release(id)})
function mouse(e,type){
  const [x,y]=local(e,surface),r=surface.getBoundingClientRect()
  surface.dispatchEvent(new MouseEvent(type,{clientX:r.left+x*r.width,clientY:r.top+y*r.height,button:0,buttons:type==='mousedown'?1:0,bubbles:true,cancelable:true}))
}
overlay.onpointerdown=e=>{
  if(e.target!==overlay)return
  e.preventDefault()
  surface.focus()
  mouse(e,'mousemove')
  mouse(e,'mousedown')
  mouse(e,'mouseup')
}
overlay.addEventListener('pointerup',e=>{if(e.target===overlay)fullscreen()},{once:true})
window.gameState=state=>{
  const [screen,typing,en]=state.split('|')
  if(screen==='home') el('pause').hidden=true
  else el('pause').hidden=false
  stage.dataset.screen=screen
  if(!mobile)return
  el('fight').hidden=!['ready','play','match','fight','battle','duel','playing','round'].includes(screen)
  if(el('fight').hidden)for(const id of held.keys())release(id)
  el('hit').ariaLabel=en==='true'?'Hit':'攻击'
  el('dash').ariaLabel=en==='true'?'Dash':'闪避'
  el('text').hidden=typing!=='true'
  if(el('text').hidden)el('text').value=''
}
el('text').oninput=e=>window.typedValue=e.target.value
for(const t of ['keydown','keyup'])el('text').addEventListener(t,e=>e.stopPropagation())



