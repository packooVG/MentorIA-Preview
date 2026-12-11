export const W=800,H=1000,REV='omr-v1.0.0';
export const markers=[[40,40],[760,40],[40,960],[760,960]];
export const rows=[540,660,780],cols=[250,350,450,550];
export const bitX=i=>100+i*25;
export function layout(token,kind){if(typeof token!=='string'||!/^[a-f0-9]{6}$/.test(token)||!['answers','ratings'].includes(kind))throw Error('Plantilla inválida');return {token,kind,choices:kind==='answers'?['A','B','C','D']:['0','1','2'],bits:[...token].flatMap(c=>[3,2,1,0].map(b=>(parseInt(c,16)>>b)&1))}}
export function inspect(image,template){
 const {width,height,data}=image??{},l=layout(template.token,template.kind);
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<400||height<500||width>2400||height>3000||Math.abs(width/height-W/H)>.008||!data||data.length!==width*height*4)throw Error('Imagen completa y alineada requerida');
 const sx=width/W,sy=height/H;
 function density(cx,cy,r){let count=0,dark=0;for(let y=Math.ceil((cy-r)*sy);y<=Math.floor((cy+r)*sy);y++)for(let x=Math.ceil((cx-r)*sx);x<=Math.floor((cx+r)*sx);x++){if(((x/sx-cx)**2+(y/sy-cy)**2)>r*r)continue;const j=(y*width+x)*4;if(data[j+3]<250)throw Error('Imagen transparente');if((data[j]*.299+data[j+1]*.587+data[j+2]*.114)<125)dark++;count++}return dark/count}
 for(const [x,y] of markers)if(density(x,y,8)<.9||density(x+(x<400?23:-23),y,5)>.1)throw Error('Marcadores no alineados; ajusta recorte');
 for(let i=0;i<24;i++){const d=density(bitX(i),110,5);if(l.bits[i]?d<.9:d>.1)throw Error('Versión u orientación incorrecta')}
 return rows.map((y,i)=>{const densities=l.choices.map((_,j)=>Math.round(density(cols[j],y,11)*1000)/1000);const strong=densities.map((v,j)=>v>=.65?j:-1).filter(j=>j>=0),weak=densities.some(v=>v>=.15&&v<.65);return {row:i+1,densities,status:strong.length>1?'multiple':weak?'ambiguous':strong.length===1?'single':'blank',choice:strong.length===1&&!weak?l.choices[strong[0]]:null}});
}
