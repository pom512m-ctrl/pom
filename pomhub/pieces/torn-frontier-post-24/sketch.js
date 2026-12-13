const W=1080, H=1350;
const cvs=document.getElementById('c');
const ctx=cvs.getContext('2d');
const PAPER=PAL.paper, INK=PAL.ink, HOT=PAL.hot, OCHRE=PAL.ochre, SAGE=PAL.sage;

function hexA(hex,a){
  const n=parseInt(hex.slice(1),16);
  return 'rgba('+((n>>16)&255)+','+((n>>8)&255)+','+(n&255)+','+a+')';
}

function render(){
  ctx.fillStyle=PAPER; ctx.fillRect(0,0,W,H);

  const step=30, barW=17, topY=H*0.06;
  const cols=Math.floor((W-40)/step);
  const phase=Math.random()*6.283;
  const drift=0.014+Math.random()*0.012;

  let v=H*0.42;
  const give=[];
  for(let i=0;i<cols;i++){
    const base=H*(0.40+0.10*Math.sin(i*drift+phase));
    v += (base-v)*0.22 + (Math.random()-0.5)*70;
    give.push(v);
  }

  const isAnchor=new Array(cols).fill(false);
  const anchors=[Math.floor(Math.random()*cols), Math.floor(Math.random()*cols)];
  anchors.forEach(a=>{
    const w=1+Math.floor(Math.random()*3);
    for(let k=-w;k<=w;k++){
      const i=(a+k+cols)%cols;
      const pull=1-Math.abs(k)/(w+1.2);
      give[i]-=H*0.30*pull*(0.7+Math.random()*0.5);
      if(k===0) isAnchor[i]=true;
    }
  });

  for(let i=0;i<cols;i++){
    const x=20+i*step;
    const stop=Math.max(H*0.10, Math.min(H*0.62, give[i]));

    ctx.fillStyle=INK;
    ctx.fillRect(x, topY, barW, stop-topY);

    const teeth=3+Math.floor(Math.random()*4);
    for(let t=0;t<teeth;t++){
      const ty=stop-8-t*13-Math.random()*6;
      const tw=barW*(0.25+Math.random()*0.5);
      const tx=x+Math.random()*(barW-tw);
      ctx.fillStyle=PAPER;
      ctx.fillRect(tx, ty, tw, 7+Math.random()*6);
    }

    ctx.fillStyle=isAnchor[i]?HOT:OCHRE;
    ctx.fillRect(x, stop, barW, isAnchor[i]?9:6);

    if(stop < H*0.30){
      ctx.fillStyle=hexA(SAGE,0.42);
      ctx.fillRect(x+barW/2-1.5, stop+10, 3, H*0.94-stop);
    }
  }
}
render();
