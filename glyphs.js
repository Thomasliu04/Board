/* 外星词汇图形与科技图标，来自美术初稿。每个函数返回 SVG 内容：词汇 160x110，科技 96x96；t 是 0 到 1 的循环时间。
   Glyphs.draw 把它们画到画布上：先转成小图缓存，词汇按 12 帧循环。 */
window.Glyphs = (() => {
// 浅色线是主体，琥珀色表示“变化”或“代价”。导出静态文件时取 t=REST
const I='#a9d8f5',G='#f2b45e',H='#ff6a3a';
const gs=(x,c,s)=>Math.exp(-(((x-c)/s)**2)),S=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const pth=(p,c,w=1.6,o=1,x='')=>`<path d="M${p.map(q=>q.map(v=>v.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}" stroke-linejoin="round" stroke-linecap="round" ${x}/>`;
// 潮民：重力台的叠线
const ridge=f=>{let s='';for(let l=7;l>=0;l--){const p=[];for(let i=0;i<=60;i++){const u=i/60;p.push([10+l*2+u*124,96-l*5-f(u,l)*(1-l*.075)])}s+=pth(p,l<1?'#eaf6ff':I,l<1?2.2:1.2,1-l*.1)}return s};
const tide={
'活的':t=>ridge(u=>gs(u,.5,.13)*(18+36*(.5-.5*Math.cos(t*6.283)))),
'重物':t=>ridge(u=>gs(u,.5,.045)*50),
'痛':t=>ridge((u,l)=>{const e=gs(u,.5,.13);return e*44+e*(1-e)*4*6*Math.sin(u*150+t*88+l*2)}),
'一起':t=>{const d=.22*(1-S(.15,.7,t));return ridge(u=>(gs(u,.5-d,.09)+gs(u,.5+d,.09))*(30-4*(d<.02)))},
'等':t=>{const k=S(0,.3,t)*.5+.0;return ridge(u=>gs(u,.5,.13)*54*k)+pth([[52,42],[92,42]],G,1.6,.9,'stroke-dasharray="3 5"')},
'不要':t=>{const k=1-2*S(.2,.7,t);return'<g transform="translate(0 -20)">'+ridge(u=>gs(u,.5,.13)*(k>0?34:30)*k)+'</g>'}};
// 织群：小折线代表个体
const bit=(x,y,a,c=I,o=1)=>`<path d="M-3.4-3.2 3.6 0-3.4 3.2" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})rotate(${(a*57.3).toFixed(0)})" fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`;
const N=30,GA=2.39996;
const swarm={
'进来':t=>{let s='';const k=.55+.45*S(0,.5,t);for(let i=0;i<N;i++){const a=i/N*6.283,r=(i%2?38:48)*k;s+=bit(80+Math.cos(a)*r*1.35,55+Math.sin(a)*r*.9,a)}return s},
'不行':t=>{let s='';const k=1.8-.8*S(0,.5,t);for(let i=0;i<N;i++){const r=5.4*Math.sqrt(i+.5)*k,a=i*GA;s+=bit(80+Math.cos(a)*r*1.1,55+Math.sin(a)*r,a+3.14)}return s},
'救我':t=>{let s='';const dx=26*S(0,.8,t)-14;for(let i=0;i<25;i++){const w=Math.floor(Math.sqrt(i)),c=i-w*w-w;s+=bit(126+dx-w*17,55+c*10.5,w<1?3.14:0,w<1?G:I)}return s},
'少了':t=>{let s='';for(let r=0;r<5;r++)for(let c=0;c<7;c++){const m=(c>3&&r<3&&c+r*-1>2&&c<7&&r<2)||(c==5&&r==2)||(c==6&&r==2);s+=bit(32+c*16,21+r*17,0,m?G:I,m?.75*(1-S(.1,.6,t))+.12:1)}return s},
'跟着':t=>{let s='';for(let i=0;i<13;i++){const u=i/12;s+=bit(16+u*128,55+15*Math.sin(u*6.283-t*6.283),.62*Math.cos(u*6.283-t*6.283),i==12?G:I)}return s},
'我们':t=>{let s='';const d=34*(1-S(.05,.65,t));for(let i=0;i<14;i++){const r=Math.floor(i/2)-3,y=i%2;s+=bit(80-d+r*12-3,42+y*26,0,I)+bit(80+d+r*12+3,55+(y?26:-26)*.98,3.14,G)}return s}};
// 背光者：上面是热像，下面是温度曲线
const heat=(f,t,two)=>{let s='';const p=[];for(let i=0;i<=62;i++){const u=i/62;p.push([12+u*136,98-f(u)*34])}
 s+=pth(p,H,2.2)+pth([[12,98],[148,98]],I,1,.35);for(let i=0;i<34;i++){const v=Math.max(0,Math.min(1,f((i+.5)/34)));if(!two)s+=`<rect x="${12+i*4}" y="14" width="3.4" height="34" fill="${v>.8?'#ffd9a0':v>.45?H:'#a8243a'}" fill-opacity="${(.10+.9*v).toFixed(2)}"/>`}
 if(!two)s+=`<path d="M${(12+t*136).toFixed(1)} 10V102" stroke="${I}" stroke-opacity=".5"/>`;return s};
const blob=(x,y,r,k)=>[2.1,1.45,1,.55].map((q,i)=>`<circle cx="${x}" cy="${y}" r="${(r*q).toFixed(1)}" fill="${['#8a1c34','#c93328',H,'#ffd9a0'][i]}" fill-opacity="${([.35,.5,.85,1][i]*k).toFixed(2)}"/>`).join('');
const warm={
'在这里':t=>heat(u=>S(.12,.38,u)*(1-S(.62,.9,u)),t),
'痛':t=>heat(u=>gs(u,.26,.05)+gs(u,.44,.05)+gs(u,.62,.05),t),
'停':t=>heat(u=>u<.55?.85:.02,t),
'靠近':t=>heat(u=>.06+.92*u**1.7,t),
'孩子':t=>{const k=.75+.25*Math.sin(t*6.283);return blob(66,58,21,k)+blob(119,73,9.5,1.02-.25*Math.sin(t*6.283+1))},
'记得':t=>{const f=c=>u=>gs(u,c-.06,.045)+.65*gs(u,c+.06,.045);const a=f(.27),b=f(.72);let s=heat(u=>a(u)+b(u),t);return s+`<path d="M80 8V102" stroke="${I}" stroke-opacity=".6" stroke-dasharray="3 4"/>`}};
// 十二项科技
const p=(d,c=I,w=2.4,x='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`,c=(x,y,r,f='none',s=I,w=2.4,z='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="${w}" ${z}/>`;
const chev=(x,y,s=1,a=0,k=I)=>p(`M-8-8 9 0-8 8-3 0Z`,k,2.2,`transform="translate(${x} ${y})rotate(${a})scale(${s})"`);
const tech={
'潮汐译码':p('M8 40C22 40 26 40 32 26S42 10 48 10 58 14 64 26 74 40 88 40')+p('M8 54C24 54 30 52 36 44S44 34 48 34 56 36 60 44 72 54 88 54',I,1.8,'opacity=".7"')+p('M8 66C28 66 34 64 40 60S46 56 48 56 52 56 56 60 68 66 88 66',I,1.4,'opacity=".45"')+p('M16 82H80',G,2.4,'stroke-dasharray="2 7"'),
'热源扫描':p('M48 80 14 34A58 58 0 0 1 82 34Z')+p('M29 54A32 32 0 0 1 67 54',I,1.6,'opacity=".6"')+c(56,36,4,'#ff6a3a','none')+c(38,31,2.5,'#ff6a3a','none')+c(48,80,3.4,G,'none')+c(48,80,9,'none',G,2),
'回声定位':c(20,48,4,I,'none')+p('M31 35A18 18 0 0 1 31 61M41 26A31 31 0 0 1 41 70')+p('M80 14V82',I,2.8)+p('M70 34A20 20 0 0 0 70 62M61 28A30 30 0 0 0 61 68',I,2,'opacity=".55" stroke-dasharray="3 5"')+p('M12 86H30M36 86H54M60 86H78',I,2,'opacity=".3"')+p('M12 86H30',G,3),
'断航前的航图':p('M16 74 34 50 30 24 56 36 80 18',I,2,'stroke-dasharray="4 5"')+[[16,74],[34,50],[30,24],[56,36],[80,18]].map(q=>c(...q,4.6,'#070d14')).join('')+p('M34 50 58 64',I,2)+p('M66 69 82 78',G,2.4)+p('M60 72 68 60',G,2.4),
'顺潮':p('M6 72C24 72 30 40 50 34S80 46 74 58 58 60 60 52')+p('M6 84H60',I,1.6,'opacity=".5"')+chev(36,30,1,-34)+p('M10 40V56',G,3)+p('M17 44V54',G,2.2,'opacity=".6"'),
'折叠灯':p('M12 70 48 24 84 70')+p('M12 70H84',I,1.6,'opacity=".45" stroke-dasharray="3 6"')+c(12,70,4,I,'none')+c(84,70,4,I,'none')+c(48,24,5,'#fff3df','none')+[[-15,-4],[15,-4],[-8,-14],[8,-14],[0,14]].map(([x,y])=>c(48+x,24+y,1.9,G,'none')).join(''),
'熄灯航行':p('M62 16A34 34 0 1 0 62 80 27 27 0 0 1 62 16Z')+chev(66,48,1.15)+p('M20 88H40M45 88H65',I,2.4)+p('M70 88H86',G,2.4,'stroke-dasharray="2 5"'),
'织补':p('M14 20 82 48 14 76 28 48Z')+p('M34 30 46 66M46 35 56 60M26 26 36 71M24 60 62 41M20 70 70 46M28 34 58 57',I,1.4,'opacity=".7"')+chev(78,78,.7,38,G),
'沉眠轮值':[16,40,64].map((x,i)=>`<rect x="${x}" y="16" width="16" height="50" rx="8" fill="none" stroke="${I}" stroke-width="2.4"/>`+c(x+8,29,3.2,I,'none')+p(`M${x+8} 37V54`,I,3.2)).join('')+p('M18 82H42M54 82H78',G,3)+c(12,82,2.6,G,'none')+c(48,82,2.6,G,'none'),
'阵形语':p('M14 14H82V66H46L30 82V66H14Z')+chev(32,40,.72)+chev(50,28,.72)+chev(50,52,.72)+chev(69,40,.72,152,G),
'借名':p('M12 26H58L70 40 58 54H12Z')+p('M22 40H46',I,2.4)+p('M30 62V70H76L88 56 76 42',I,2,'opacity=".6" stroke-dasharray="4 5"')+c(22,82,0,'none','none')+p('M58 80Q70 70 82 80 70 90 58 80Z',G,2.2)+c(70,80,2.4,G,'none'),
'守夜人':c(48,42,28,'none',I,2.4,'stroke-dasharray="150 26" transform="rotate(-70 48 42)"')+c(48,42,18,'none',I,2.2,'stroke-dasharray="96 17" transform="rotate(-70 48 42)"')+p('M48 32V52',I,5)+p('M36 82H60',I,2.4)+p('M26 90 36 82M70 90 60 82',I,2)+p('M82 66 92 76M92 66 82 76',G,2.4)};
const REST={'活的':.5,'痛':.1,'一起':.42,'等':.6,'不要':.85,'进来':1,'不行':1,'救我':.7,'少了':.35,'跟着':.1,'我们':.45};
const SET={tide,swarm,warm},cache={},F=12;
const image=(k,w,h,body)=>{if(cache[k])return cache[k];const m=new Image();m.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w*2}" height="${h*2}" viewBox="0 0 ${w} ${h}">${body()}</svg>`);return cache[k]=m};
const put=(g,m,x,y,w,h,a)=>{if(!m.complete||!m.naturalWidth)return;const o=g.globalAlpha;g.globalAlpha=a;g.drawImage(m,x,y,w,h);g.globalAlpha=o};
return{SET,tech,
 word(g,set,name,x,y,w,time,a=1){const f=SET[set]?.[name];if(!f)return;const i=Math.floor(time/3*F)%F;put(g,image(set+name+i,160,110,()=>f(i/F)),x,y,w,w*110/160,a)},
 icon(g,name,x,y,w,a=1){const f=tech[name];if(f)put(g,image('t'+name,96,96,()=>typeof f=='function'?f(0):f),x,y,w,w,a)}};
})();
