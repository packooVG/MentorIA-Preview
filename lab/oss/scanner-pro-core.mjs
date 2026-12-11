export const W=1000,H=1400,REV='omr-pro-v1.0.0';
export const corners=[[65,65],[935,65],[935,1335],[65,1335]];
export const choices=['A','B','C','D'];
export function geometry(count){if(![10,20,30,50].includes(count))throw Error('Capacidad inválida');return Array.from({length:count},(_,i)=>({row:i+1,y:300+38*(i%25),xs:choices.map((_,j)=>(i<25?165:625)+55*j)}))}
export const bitX=i=>112+i*25;
export const bits=token=>{if(!/^[0-9a-f]{8}$/.test(token))throw Error('Versión inválida');return [...token].flatMap(c=>[3,2,1,0].map(b=>(parseInt(c,16)>>b)&1))};
export function homography(from,to){
 const a=[];for(let i=0;i<4;i++){const [x,y]=from[i],[u,v]=to[i];a.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v])}
 for(let i=0;i<8;i++){let p=i;for(let j=i+1;j<8;j++)if(Math.abs(a[j][i])>Math.abs(a[p][i]))p=j;[a[i],a[p]]=[a[p],a[i]];const k=a[i][i];if(Math.abs(k)<1e-9)throw Error('Geometría degenerada');for(let j=i;j<9;j++)a[i][j]/=k;for(let j=0;j<8;j++)if(j!==i){const q=a[j][i];for(let z=i;z<9;z++)a[j][z]-=q*a[i][z]}}
 return a.map(r=>r[8]);
}
export function project(h,x,y){const d=h[6]*x+h[7]*y+1;if(Math.abs(d)<1e-8)throw Error('Perspectiva degenerada');return [(h[0]*x+h[1]*y+h[2])/d,(h[3]*x+h[4]*y+h[5])/d]}
function grayImage({width:w,height:h,data}){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<450||h<450||w>3000||h>3000||w*h>7000000||data?.length!==w*h*4)throw Error('Dimensiones inválidas');
 const g=new Uint8Array(w*h);for(let i=0;i<g.length;i++){if(data[4*i+3]<250)throw Error('Imagen transparente');g[i]=Math.round(.299*data[4*i]+.587*data[4*i+1]+.114*data[4*i+2])}return g;
}
function detect(g,w,h){
 // Connected dark components. Four oversized fiducials; reject uncertain geometry.
 const seen=new Uint8Array(g.length),q=new Int32Array(g.length),c=[];
 const min=Math.min(w,h),low=Math.max(60,min*min*.00035),high=min*min*.025;
 for(let i=0;i<g.length;i++){if(seen[i]||g[i]>105)continue;let head=0,tail=1,sx=0,sy=0,x0=w,x1=0,y0=h,y1=0;q[0]=i;seen[i]=1;
  while(head<tail){const p=q[head++],x=p%w,y=(p/w)|0;sx+=x;sy+=y;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
   for(const n of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1])if(n>=0&&!seen[n]&&g[n]<=105){seen[n]=1;q[tail++]=n}}
  const bw=x1-x0+1,bh=y1-y0+1;if(tail>=low&&tail<=high&&bw/bh>.48&&bw/bh<2.1&&tail/(bw*bh)>.43&&x0>1&&y0>1&&x1<w-2&&y1<h-2)c.push({x:sx/tail,y:sy/tail,area:tail});
 }
 c.sort((a,b)=>b.area-a.area);if(c.length<4||c[3].area<c[0].area*.24||c[4]?.area>c[3].area*.65)throw Error('Cuatro marcadores inequívocos requeridos');
 const a=c.slice(0,4),cx=a.reduce((s,p)=>s+p.x,0)/4,cy=a.reduce((s,p)=>s+p.y,0)/4;
 const points=a.sort((a,b)=>Math.atan2(a.y-cy,a.x-cx)-Math.atan2(b.y-cy,b.x-cx)).map(p=>[p.x,p.y]);
 const area=points.reduce((s,p,i)=>s+p[0]*points[(i+1)%4][1]-p[1]*points[(i+1)%4][0],0)/2;
 if(area<w*h*.18)throw Error('Hoja demasiado pequeña o geometría inválida');
 for(let i=0;i<4;i++){const a=points[i],b=points[(i+1)%4],c=points[(i+2)%4];if((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])<=0)throw Error('Marcadores no convexos')}
 return points;
}
export function inspectPro(image,t,{preview=false}={}){
 const {width:w,height:h}=image,g=grayImage(image),points=detect(g,w,h),expected=bits(t.token),layout=geometry(t.count);
 const raw=(x,y)=>{const ix=Math.round(x),iy=Math.round(y);if(ix<0||iy<0||ix>=w||iy>=h)throw Error('Hoja recortada');return g[iy*w+ix]};
 const sample=(m,x,y)=>raw(...project(m,x,y));
 const disk=(m,x,y,r)=>{const a=[];for(let dy=-r;dy<=r;dy+=2)for(let dx=-r;dx<=r;dx+=2)if(dx*dx+dy*dy<=r*r)a.push(sample(m,x+dx,y+dy));return a};
 const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const candidates=[];
 for(let k=0;k<4;k++){try{const p=points.map((_,i)=>points[(i+k)%4]),m=homography(corners,p);
  // Ensure projected sheet perimeter is present and version contrast is adequate.
  for(const [x,y] of [[8,8],[W-8,8],[W-8,H-8],[8,H-8]])sample(m,x,y);
  let ok=true;for(let i=0;i<32;i++){const x=bitX(i),bg=avg(disk(m,x,180,4)),v=avg(disk(m,x,150,4));if(bg<100|| (expected[i]?(bg-v<55):(Math.abs(bg-v)>30))){ok=false;break}}
  if(ok)candidates.push({m,points:p,rotation:k});
 }catch{}}
 if(candidates.length!==1)throw Error('Versión, orientación o borde incorrecto');
 const {m,points:p,rotation}=candidates[0];
 const result=layout.map(({row,xs,y})=>{const densities=xs.map(x=>{const bg=avg([sample(m,x-19,y),sample(m,x+19,y),sample(m,x,y-17),sample(m,x,y+17)]);if(bg<90)throw Error('Iluminación insuficiente');const a=disk(m,x,y,8),threshold=bg-Math.max(28,bg*.24);return Math.round(a.filter(v=>v<threshold).length/a.length*1000)/1000});
 const strong=densities.map((v,i)=>v>=.65?i:-1).filter(i=>i>=0),weak=densities.some(v=>v>=.15&&v<.65);
 const status=strong.length>1?'multiple':weak?'ambiguous':strong.length===1?'single':'blank';
 const margin=Math.min(...densities.map(v=>Math.min(Math.abs(v-.15),Math.abs(v-.65))));
 return {row,densities,status,choice:status==='single'?choices[strong[0]]:null,margin:Math.round(margin*1000)/1000};
 });
 let pixels;if(preview){pixels=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let v=255;try{v=sample(m,x,y)}catch{}const i=(y*W+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=v;pixels[i+3]=255}}
 return {rows:result,points:p,rotation, ...(preview?{pixels}:{})};
}
