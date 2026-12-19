import {SITE,FURNITURE,SPAWN,GUIDE,move,follow,isAtNora} from './navigation.mjs';

const canvas=document.querySelector('canvas'), report=document.querySelector('#position'), message=document.querySelector('#message');
const demo=document.querySelector('#guide'),reset=document.querySelector('#reset');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const gl=canvas.getContext('webgl',{alpha:false,antialias:true});
let state={...SPAWN}, route=null, drag=null, last=performance.now(), eyeY=state.y+1.62;
const keys=new Set(), touch=new Set();
const reportMove=()=>{
  const level=state.y>2.15&&state.z>=SITE.top?'CEO mezzanine':state.z>SITE.bottom&&state.z<SITE.top?'Stairs':isAtNora(state)?'Nora desk':'Office floor';
  report.textContent=level+' · x '+state.x.toFixed(2)+' m · floor '+state.y.toFixed(2)+' m · z '+state.z.toFixed(2)+' m';
  canvas.dataset.location=level;
};
reportMove();
if(!gl){
  message.textContent='WebGL is unavailable on this device. No spatial scene was drawn.';
  for(const button of document.querySelectorAll('button'))button.disabled=true;
}else{
  const program=gl.createProgram();
  function shader(type,source){
    const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
  }
  shader(gl.VERTEX_SHADER,'attribute vec3 p;attribute vec3 c;uniform mat4 viewProjection;varying vec3 color;void main(){color=c;gl_Position=viewProjection*vec4(p,1.0);}');
  shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 color;void main(){gl_FragColor=vec4(color,1.0);}');
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const vertex=[];
  function box(x,y,z,w,h,d,color){
    const X=x-w/2,Z=z-d/2,P=[[X,y,Z],[X+w,y,Z],[X+w,y+h,Z],[X,y+h,Z],[X,y,Z+d],[X+w,y,Z+d],[X+w,y+h,Z+d],[X,y+h,Z+d]];
    for(const [i,j,k,l,factor] of [[0,1,2,3,.78],[4,5,6,7,.9],[0,4,7,3,.73],[1,5,6,2,.84],[3,2,6,7,1],[0,1,5,4,.55]]){
      const c=color.map(x=>x*factor);
      for(const q of [i,j,k,i,k,l])vertex.push(...P[q],...c);
    }
  }
  const stone=[.52,.60,.60],rim=[.23,.34,.36],rail=[.43,.41,.32], mint=[.3,.64,.59], brass=[.85,.66,.33];
  box(0,-.18,-1.65,12,.18,6.7,stone);
  box(0,2.18,6.85,12,.22,2.3,rim);
  box(-6,0,.15,.17,4.85,10.4,[.23,.35,.37]);
  box(6,0,.15,.17,4.85,10.4,[.23,.35,.37]);
  box(0,0,-5.07,12,.2,.18,[.23,.35,.37]);
  for(let c=-5.75;c<6;c+=1.28){
    box(c,0,-5.06,.095,4.85,.23,rim);
    box(c,2.40,-4.99,1.18,.075,.15,rim);
  }
  box(0,2.4,8.04,12,1.2,.12,rim);
  const stairW=SITE.stairRight-SITE.stairLeft,stairX=(SITE.stairRight+SITE.stairLeft)/2,run=(SITE.top-SITE.bottom)/SITE.treads;
  for(let i=0;i<SITE.treads;i++){
    const y=(i+1)*SITE.rise, z=SITE.bottom+(i+.5)*run;
    box(stairX,0,z,stairW,y,run,[.46,.52,.52]);
    box(stairX,y-.025,z-run/2+.018,stairW,.028,.035,brass);
    for(const x of [SITE.stairLeft,SITE.stairRight]){box(x,y,z,.065,.97,.065,rail);box(x,y+.9,z,.1,.065,run,rail);}
  }
  for(const [left,right] of [[SITE.xmin,SITE.stairLeft],[SITE.stairRight,SITE.xmax]]){
    box((left+right)/2,3.38,SITE.top,right-left,.075,.085,rail);
    for(let x=left+.1;x<right;x+=.55)box(x,2.4,SITE.top,.06,1,.065,rail);
  }
  for(const o of FURNITURE){box(o.x,o.y,o.z,o.w,o.h,o.d,o.color);box(o.x,o.y+o.h,o.z,o.w,.045,o.d,rail);}
  // Mark the physical goal desk only; not a marker in the real Office.
  box(1.9,.84,-1.17,.7,.18,.22,mint);
  box(1.9,.002,.25,.5,.012,.55,mint);
  for(let x=-5.9;x<6;x+=1)box(x,.001,-1.67,.012,.005,6.62,[.45,.54,.54]);
  for(let z=-4.9;z<1.7;z+=1)box(0,.001,z,11.82,.005,.012,[.45,.54,.54]);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertex),gl.STATIC_DRAW);
  const p=gl.getAttribLocation(program,'p'), c=gl.getAttribLocation(program,'c');
  gl.vertexAttribPointer(p,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(c,3,gl.FLOAT,false,24,12);gl.enableVertexAttribArray(c);
  const vp=gl.getUniformLocation(program,'viewProjection');
  const mult=(a,b)=>Float32Array.from({length:16},(_,i)=>{
    const col=i>>2,row=i%4;return a[row]*b[col*4]+a[row+4]*b[col*4+1]+a[row+8]*b[col*4+2]+a[row+12]*b[col*4+3];
  });
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  function render(dt){
    const size=Math.min(2,devicePixelRatio),w=Math.max(1,Math.round(canvas.clientWidth*size)),h=Math.max(1,Math.round(canvas.clientHeight*size));
    if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
    eyeY=reduce.matches?state.y+1.62:eyeY+(state.y+1.62-eyeY)*Math.min(1,dt*16);
    const a=state.yaw,b=state.pitch,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
    const S=[ca,0,sa],U=[-sa*sb,cb,ca*sb],F=[sa*cb,sb,-ca*cb],E=[state.x,eyeY,state.z];
    const view=[S[0],U[0],-F[0],0,S[1],U[1],-F[1],0,S[2],U[2],-F[2],0,-dot(S,E),-dot(U,E),dot(F,E),1];
    const near=.075,far=36,f=1/Math.tan(Math.PI/5.6);
    const proj=[f/(w/h),0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0];
    gl.enable(gl.DEPTH_TEST);gl.clearColor(.095,.17,.20,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(vp,false,mult(proj,view));gl.drawArrays(gl.TRIANGLES,0,vertex.length/6);
    canvas.dataset.rendering='webgl';
  }
  const physicallyAtStart=()=>Math.hypot(state.x-SPAWN.x,state.z-SPAWN.z)<.15&&state.y===SPAWN.y;
  const resetScene=()=>{state={...SPAWN};route=null;eyeY=state.y+1.62;keys.clear();touch.clear();message.textContent='At the CEO mezzanine. The staircase is on the left.';reportMove();};
  function dismissGuide(){if(route!==null){route=null;message.textContent='Guided route stopped. Manual controls are active.';}}
  reset.onclick=resetScene;
  demo.onclick=()=>{
    if(route!==null){dismissGuide();return;}
    if(!physicallyAtStart()){message.textContent='Use Reset to return to the CEO mezzanine before starting the guided walk.';return;}
    route=0;message.textContent='Walking to Nora via the stairs.';
  };
  const action={ArrowUp:'forward',w:'forward',ArrowDown:'back',s:'back',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',q:'turn-left',e:'turn-right'};
  window.addEventListener('keydown',e=>{
    const dir=action[e.key.length===1?e.key.toLowerCase():e.key];
    if(!dir||e.ctrlKey||e.altKey||e.metaKey||document.activeElement!==canvas)return;
    e.preventDefault();dismissGuide();keys.add(dir);
  });
  window.addEventListener('keyup',e=>keys.delete(action[e.key.length===1?e.key.toLowerCase():e.key]));
  window.addEventListener('blur',()=>{keys.clear();touch.clear();drag=null;});
  canvas.addEventListener('pointerdown',e=>{canvas.focus();drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(e.clientX===drag.x&&e.clientY===drag.y)return;
    dismissGuide();
    state.yaw+=(e.clientX-drag.x)*.006;
    state.pitch=Math.max(-.88,Math.min(.56,state.pitch+(drag.y-e.clientY)*.006));
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,()=>{drag=null;});
  for(const button of document.querySelectorAll('[data-move]')){
    const dir=button.dataset.move;
    button.addEventListener('pointerdown',e=>{dismissGuide();touch.add(dir);button.setPointerCapture(e.pointerId);});
    for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,()=>touch.delete(dir));
    // Keyboard/screen-reader button activation moves one step without a pointer.
    button.addEventListener('click',e=>{
      if(e.detail!==0)return;
      dismissGuide();touch.add(dir);setTimeout(()=>touch.delete(dir),150);
    });
  }
  const has=d=>keys.has(d)||touch.has(d);
  const loop=(now)=>{
    const dt=Math.min(.055,Math.max(0,(now-last)/1000));last=now;
    if(route!==null){
      const advanced=follow(state,route,dt);state=advanced.state;route=advanced.index;
      if(advanced.finished){route=null;message.textContent='Arrived at Nora’s desk. The prototype stops here.';}
      else if(advanced.blocked||route>=GUIDE.length){route=null;message.textContent='The guided walk stopped before arrival.';}
    }else{
      state.yaw+=(Number(has('turn-right'))-Number(has('turn-left')))*dt*1.7;
      const forward=Number(has('forward'))-Number(has('back')),right=Number(has('right'))-Number(has('left'));
      const speed=dt*1.8/(Math.hypot(forward,right)||1),a=state.yaw;
      state=move(state,(Math.sin(a)*forward+Math.cos(a)*right)*speed,(-Math.cos(a)*forward+Math.sin(a)*right)*speed);
    }
    demo.textContent=route===null?'Walk to Nora':'Stop guided walk';
    reportMove();render(dt);requestAnimationFrame(loop);
  };
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();message.textContent='The graphics context stopped. Reload the local page to retry.';delete canvas.dataset.rendering;}, {once:true});
  requestAnimationFrame(loop);
}
