export const REV='interactive-v1.0.0';
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
export function fraction(n,d){if(!integer(d,2,12)||!integer(n,0,d))throw Error('Fracción inválida');let a=n,b=d;while(b){[a,b]=[b,a%b]}return {n,d,reduced:[n/a,d/a],percent:Math.round(n/d*10000)/100}}
export function compare(a,b){fraction(a.n,a.d);fraction(b.n,b.d);return Math.sign(a.n*b.d-b.n*a.d)}
export function placeValue(n){if(!integer(n,0,999))throw Error('Número inválido');return {hundreds:Math.floor(n/100),tens:Math.floor(n/10)%10,ones:n%10}}
export function shuffle(values,rng=Math.random){const a=[...values];for(let i=a.length-1;i>0;i--){const x=rng();if(!Number.isFinite(x)||x<0||x>=1)throw Error('Azar inválido');const j=Math.floor(x*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function codes(text){if(typeof text!=='string'||text.length>1000)throw Error('Lista inválida');const a=text.split(/[\s,]+/).filter(Boolean);if(!a.length||a.length>60||new Set(a).size!==a.length||a.some(x=>!/^QA-[A-Za-z0-9_-]{1,12}$/.test(x)))throw Error('Usa códigos QA únicos');return a}
export function pairs(cards,rng=Math.random){if(!Array.isArray(cards)||cards.length<2||cards.length>12||new Set(cards.map(c=>c.id)).size!==cards.length)throw Error('Tarjetas inválidas');return shuffle(cards.flatMap(c=>[{id:c.id+'-q',pair:c.id,text:c.front},{id:c.id+'-a',pair:c.id,text:c.back}]),rng)}
export function bingo(rng=Math.random){return shuffle(Array.from({length:25},(_,i)=>i+1),rng).slice(0,9)}
export function hasLine(board,called){if(!Array.isArray(board)||board.length!==9||new Set(board).size!==9||board.some(x=>!integer(x,1,25))||!Array.isArray(called)||called.some(x=>!integer(x,1,25)))throw Error('Bingo inválido');return [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]].some(line=>line.every(i=>called.includes(board[i])))}
export function secondsLeft(deadline,now){if(!Number.isFinite(deadline)||!Number.isFinite(now))throw Error('Tiempo inválido');return Math.max(0,Math.ceil((deadline-now)/1000))}
