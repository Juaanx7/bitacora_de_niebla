// Vista en primera persona de cada lugar. El encuadre de la foto va de 0 a 1 en u y v;
// la escena sigue pintada más allá de esos bordes para que haya algo que buscar.
const ESCENAS=(()=>{
let seed=5;const R=(a=1,b)=>{seed=(seed*16807)%2147483647;const r=seed/2147483647;return b===undefined?r*a:a+r*(b-a)},pick=a=>a[Math.floor(R(a.length))];
const VERT={w:562,h:1000,mx:1300,my:450},HOR={w:1000,h:562,mx:700,my:900},K=.72;
function lienzo(f){const cv=document.createElement('canvas');cv.width=(f.w+2*f.mx)*K;cv.height=(f.h+2*f.my)*K;const c=cv.getContext('2d');c.scale(K,K);c.translate(f.mx,f.my);c.lineCap=c.lineJoin='round';return{cv,c}}
const P=(f,u,v)=>[u*f.w,v*f.h];
const curva=(c,p)=>{c.moveTo(...p[0]);for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],d=p[i+1],e=p[i+2]||d;c.bezierCurveTo(b[0]+(d[0]-a[0])/6,b[1]+(d[1]-a[1])/6,d[0]-(e[0]-b[0])/6,d[1]-(e[1]-b[1])/6,...d)}};
const poly=(c,p,f)=>{c.beginPath();p.forEach((q,i)=>i?c.lineTo(...q):c.moveTo(...q));c.closePath();c.fillStyle=f;c.fill()};
const forma=(c,p,f)=>{c.beginPath();curva(c,p);c.closePath();c.fillStyle=f;c.fill()};
const blob=(c,x,y,a,b,f)=>{c.beginPath();c.ellipse(x,y,a,b,0,0,7);c.fillStyle=f;c.fill()};
const trazo=(c,p,w,f)=>{c.beginPath();curva(c,p);c.lineWidth=w;c.strokeStyle=f;c.stroke()};
const grad=(c,y0,y1,...s)=>{const g=c.createLinearGradient(0,y0,0,y1);s.forEach((k,i)=>g.addColorStop(i/(s.length-1),k));return g};
const luz=(c,x,y,r,a,b)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)};
const fondo=(c,f,s)=>{c.fillStyle=s;c.fillRect(-f.mx,-f.my,f.w+2*f.mx,f.h+2*f.my)};
const suelo=(c,f,v,s)=>{c.fillStyle=s;c.fillRect(-f.mx,v*f.h,f.w+2*f.mx,f.h+f.my-v*f.h)};
const nube=(c,x,y,w,h,s,giro=0)=>{c.save();c.translate(x,y);c.rotate(giro);c.beginPath();for(let i=0;i<8;i++){const t=i/7*2-1;c.ellipse(t*w*.8,Math.sin(i*2.3)*h*.25,w*.3,h*(.75-t*t*.45),0,0,7)}c.fillStyle=s;c.fill();c.restore()};
const copa=(c,x,y,r,a,b)=>{for(let i=0;i<7;i++)blob(c,x+R(-.7,.7)*r,y+R(-.45,.35)*r,r*R(.4,.62),r*R(.32,.5),a);for(let i=0;i<5;i++)blob(c,x+R(-.75,.35)*r,y+R(-.65,.05)*r,r*R(.14,.28),r*R(.1,.2),b)};
const pasto=(c,x,y,s,f)=>{for(let i=0;i<6;i++){const t=i/5-.5;c.beginPath();c.moveTo(x+t*s*.5-s*.05,y);c.quadraticCurveTo(x+t*s*.6,y-s*.6,x+t*s*1.4,y-s*R(.7,1.1));c.quadraticCurveTo(x+t*s*.8,y-s*.4,x+t*s*.5+s*.06,y);c.fillStyle=f;c.fill()}};
const rama=(c,x,y,l,f)=>{const dx=R(-14,14);trazo(c,[[x,y],[x+dx*.5,y+l*.5],[x+dx,y+l]],2.5,f);for(let k=.1;k<1;k+=.09){const a=x+dx*k,b=y+l*k;for(const s of [-1,1])trazo(c,[[a,b],[a+s*8,b+9]],3,f)}};
const auto=(c,x,y,s,f,v)=>{c.save();c.translate(x,y);c.scale(s,s);c.fillStyle=f;c.beginPath();c.roundRect(-50,-28,100,22,8);c.fill();c.beginPath();c.moveTo(-34,-26);c.quadraticCurveTo(-24,-48,-8,-49);c.lineTo(20,-48);c.quadraticCurveTo(36,-44,42,-26);c.fill();poly(c,[[-24,-28],[-13,-43],[2,-43],[2,-28]],v);poly(c,[[7,-28],[7,-43],[22,-42],[32,-28]],v);for(const q of [-29,29]){blob(c,q,-6,11,11,'#11181b');blob(c,q,-6,5,5,'#7d8a8c')}c.restore()};
const caballo=(c,x,y,s,f)=>{c.save();c.translate(x,y);c.scale(s,Math.abs(s));for(const q of [-26,-17,17,26])trazo(c,[[q,-26],[q-1,-12],[q,2]],7,f);blob(c,0,-36,37,17,f);poly(c,[[24,-48],[42,-34],[58,-6],[48,-2],[30,-24]],f);blob(c,56,-3,12,6,f);trazo(c,[[-35,-42],[-46,-28],[-44,-10]],6,f);c.restore()};

const S={
puente(){const f=VERT,{cv,c}=lienzo(f),p=(u,v)=>P(f,u,v);
 fondo(c,f,grad(c,-450,540,'#0f4263','#1f658c','#5c93b0','#dfe9e8'));
 for(let i=0;i<34;i++){const x=R(-1300,1860),y=R(-420,480),w=R(120,330);nube(c,x,y,w,R(18,52),`rgba(${pick(['196,216,226','235,241,240','22,74,106','120,163,186'])},${R(.25,.6)})`,-.25)}
 luz(c,...p(.05,.34),330,'rgba(255,255,248,1)','rgba(255,255,248,0)');nube(c,...p(.85,.48),260,16,'rgba(255,255,250,.8)');nube(c,...p(.85,.16),240,60,'rgba(236,243,244,.55)',-.6);
 for(let i=0;i<34;i++){const x=-1280+i*52+R(-15,15);if(x<470)copa(c,x,520-Math.max(0,(300-x)*.05),R(46,66),pick(['#38502c','#445c30','#2f4630']),pick(['#8d8a35','#6f8038']))}
 for(let i=0;i<30;i++){const x=600+i*44+R(-12,12);copa(c,x,512-Math.max(0,(x-600)*.1),R(48,72),pick(['#35502f','#2c452c']),'#6b7f38')}
 suelo(c,f,.548,grad(c,548,1450,'#8f9a35','#6c842c','#33501f'));
 forma(c,[p(-2,.51),p(-.5,.5),p(.1,.52),p(.34,.55),p(.3,.57),p(-2,.57)],'#76823a');forma(c,[p(.76,.56),p(.88,.525),p(1.2,.505),p(3,.49),p(3,.58),p(.8,.57)],'#76823a');
 // agua
 const agua=[p(.47,.55),p(.55,.55),p(.6,.575),p(.7,.605),p(.78,.62),p(.76,.65),p(.88,.68),p(1.1,.7),p(1.7,.73),p(3.2,.78),p(3.2,1.3),p(1.3,1.35),p(1,1.02),p(.78,.9),p(.5,.8),p(.24,.73),p(.1,.68),p(.12,.655),p(.36,.605),p(.42,.59),p(.41,.575)];
 forma(c,agua.map(([x,y])=>[x,y-6]),'#5d5a22');forma(c,agua,grad(c,550,1200,'#c3d8e2','#7a9fb4','#456a82','#27475c'));
 c.save();c.beginPath();curva(c,agua);c.closePath();c.clip();for(let i=0;i<620;i++){const y=R(556,1350),x=R(40,1800),w=(y-540)*R(.05,.14)+4;trazo(c,[[x,y],[x+w*.5,y-w*.09],[x+w,y]],Math.max(1.4,(y-540)*.011),pick(['rgba(236,244,246,.7)','rgba(50,78,96,.5)','rgba(150,184,200,.7)']))}luz(c,...p(.2,.7),150,'rgba(255,250,232,.85)','rgba(255,250,232,0)');c.restore();
 // puente
 for(const u of [.33,.4,.45,.51,.57,.67,.72]){c.fillStyle='#7c3022';c.fillRect(u*562-8,528,17,26);c.fillStyle='#ab4a35';c.fillRect(u*562-8,528,8,26)}
 c.fillStyle='#c07d22';c.fillRect(162,524,320,8);c.fillStyle='#f0b248';c.fillRect(158,516,328,10);auto(c,338,517,.42,'#1c2a33','#7fa0ae');
 for(let i=0;i<2600;i++){const y=R(575,1440),x=R(-1280,1840),t=(y-560)/880;const u=x/562,v=y/1000;if((v<.72&&u>.08+(v<.66?.3*(.66-v)/.06:0)&&u<.95)||(v>=.68&&u>.1+(v-.68)*2.6))continue;pasto(c,x,y,8+t*52,pick(['#a9a23c','#7f8f34','#5d7a2c','#c0a840','#466626']))}
 return{cv,f,ini:[210,-90],pista:'Pista: el puente al centro y el río que se abre hacia vos'}},

pasarela(){const f=VERT,{cv,c}=lienzo(f),p=(u,v)=>P(f,u,v);
 fondo(c,f,grad(c,-450,860,'#081319','#102229','#1b303a','#3a4654'));
 for(let i=0;i<900;i++){const s=R()<.05?R(2,3.4):R(.6,1.6);blob(c,R(-1300,1860),R(-450,800),s,s,pick(['#dff1ff','#ffffff','#ffe3bd','#a9d6ee']))}
 for(const [a,b,g] of [[[.14,.355],[.33,.418],2.2],[[.3,.477],[.465,.508],1.2],[[.373,.633],[.496,.665],2.6]])trazo(c,[p(...a),p(...b)],g,'rgba(226,240,246,.85)');
 luz(c,...p(.5,.88),700,'rgba(196,132,92,.28)','rgba(196,132,92,0)');
 for(let i=0;i<54;i++){const x=-1290+i*60;copa(c,x+R(-20,20),842,R(38,58),pick(['#1b2a22','#22301f','#2a3320']),pick(['#3f4327','#5a4c22']))}
 for(const [u,v,r] of [[-.12,.7,105],[.02,.72,80],[-.7,.72,120],[1.02,.76,105],[.9,.81,62],[1.3,.7,140],[2,.74,130]]){copa(c,...p(u,v),r,'#6d4517','#c67c22');copa(c,...p(u,v+.05),r*.75,'#8d5718','#e39a31')}
 for(let i=0;i<20;i++)rama(c,R(-140,90),R(640,740),R(50,110),pick(['#a5681f','#5c4419']));
 for(const [x,y] of [[60,846],[200,850],[322,846],[540,848]])luz(c,x,y,70,'rgba(255,236,196,.95)','rgba(255,214,150,0)');
 luz(c,...p(.26,.772),62,'rgba(255,92,66,.9)','rgba(255,70,50,0)');blob(c,...p(.26,.772),6,6,'#ffd9cc');
 c.fillStyle='#c98728';c.fillRect(278,845,250,5);for(const u of [.53,.61,.71])for(const d of [0,.05]){c.fillStyle='#a2502b';c.fillRect((u+d)*562,850,9,17)}
 suelo(c,f,.86,grad(c,860,1450,'#3d4a20','#22381a','#0f1b0d'));forma(c,[p(-2.3,.855),p(-.4,.845),p(.2,.86),p(.5,.862),p(.5,.88),p(-2.3,.9)],'#8a5222');forma(c,[p(.68,.876),p(1.1,.866),p(3,.862),p(3,.885),p(1.1,.888)],'#8c6a45');
 const arco=t=>[-130+822*t,868-Math.sin(t*Math.PI)*78];const a=[...Array(41)].map((_,i)=>arco(i/40));
 trazo(c,a.map(([x,y])=>[x,y-24]),2.5,'#11191b');for(let i=3;i<39;i+=4)trazo(c,[a[i],[a[i][0],a[i][1]-25]],2.5,'#2b3230');trazo(c,a.map(([x,y])=>[x,y+7]),8,'#6e5217');trazo(c,a,8,'#d3a63a');
 for(let i=0;i<1500;i++){const y=R(885,1440),t=(y-880)/560;pasto(c,R(-1290,1850),y,8+t*44,pick(['#2f4a1f','#22381a','#3e5723','#1a2c14']))}
 blob(c,...p(.25,.896),11,7,'#8d4c30');blob(c,...p(.72,.899),9,7,'#8d8271');
 return{cv,f,ini:[-200,150],pista:'Pista: casi todo cielo, con el arco abajo de todo'}},

iglesia(){const f=VERT,{cv,c}=lienzo(f),p=(u,v)=>P(f,u,v);
 fondo(c,f,grad(c,-450,680,'#7c3320','#b4552f','#d97b48','#f3b582'));
 for(let i=0;i<46;i++)nube(c,R(-1300,1860),R(-420,620),R(110,300),R(16,48),`rgba(${pick(['124,54,34','156,74,44','247,178,120','255,214,164','206,106,62'])},${R(.25,.6)})`,-.35);
 luz(c,...p(.76,.22),250,'rgba(255,248,222,1)','rgba(255,232,188,0)');luz(c,...p(.36,.33),130,'rgba(255,240,205,.8)','rgba(255,232,188,0)');
 const N='#141a19',tr=(a,b,w)=>trazo(c,[p(...a),p(...b)],w,N);
 for(const u of [-.9,-.5,.02,.2,1.7,2.3])for(let k=0;k<15;k++){const an=-1.57+(k-7)*.17,l=R(70,150);const [x,y]=p(u,.68);trazo(c,[[x,y],[x+Math.cos(an)*l*.5,y+Math.sin(an)*l*.6],[x+Math.cos(an)*l+R(-12,12),y+Math.sin(an)*l]],R(1.5,3.5),N)}
 c.fillStyle=N;const rect=(a,b,e,g)=>c.fillRect(a*562,b*1000,(e-a)*562,(g-b)*1000);rect(-2.4,.72,3.4,1.5);rect(.085,.63,.35,1);rect(.33,.592,.673,1);
 rect(.445,.56,.56,.6);poly(c,[p(.443,.565),p(.45,.553),p(.5,.532),p(.556,.553),p(.562,.565)],N);c.fillStyle='#d98556';for(const u of [.474,.53]){c.beginPath();c.roundRect(u*562,563,19,30,[10,10,0,0]);c.fill()}
 tr([.5,.533],[.5,.492],6);tr([.46,.512],[.543,.512],6);blob(c,...p(.5,.512),7,7,N);
 for(const [u,v] of [[.352,.592],[.645,.592],[.107,.63]]){const [x,y]=p(u,v);c.fillStyle=N;c.fillRect(x-7,y-10,14,12);blob(c,x,y-22,9,13,N);blob(c,x,y-37,6,4,N);poly(c,[[x-5,y-36],[x,y-50],[x+5,y-36]],N)}
 for(const [u,v,r] of [[.98,.36,120],[1.05,.5,150],[.86,.44,70],[1.3,.4,190],[1.2,.62,200]])copa(c,...p(u,v),r,N,'#1a2220');c.fillStyle=N;c.fillRect(.668*562,560,1500,900);for(let i=0;i<46;i++)rama(c,R(395,700),R(300,620),R(40,95),N);
 return{cv,f,ini:[-190,-150],pista:'Pista: la cruz al centro y mucho cielo encendido arriba'}},

cordoba(){const f=HOR,{cv,c}=lienzo(f),p=(u,v)=>P(f,u,v);
 fondo(c,f,'#120f0b');luz(c,...p(.49,.46),620,'rgba(170,98,28,.75)','rgba(70,40,14,0)');
 for(let i=0;i<260;i++){const x=R(-690,1690),y=R(-860,330),d=Math.hypot(x-490,(y-250)*1.2);blob(c,x,y,R(10,34),R(8,24),d<300?pick(['#8b5a1a','#5a3c14','#b57824','#3a2810']):pick(['#1d1a10','#151a12','#262314','#2f2a14']))}
 for(let i=0;i<60;i++)blob(c,R(-600,1600),R(-500,240),R(3,9),R(3,8),'rgba(214,220,226,.55)');
 forma(c,[p(.44,.6),p(.43,.42),p(.47,.26),p(.53,.27),p(.545,.42),p(.5,.56),p(.48,.6)],'#ffe2a2');luz(c,...p(.51,.42),170,'rgba(255,250,226,1)','rgba(255,196,96,0)');
 suelo(c,f,.63,grad(c,354,1460,'#8a571f','#3b2814','#1a130c'));
 forma(c,[p(.435,.632),p(.5,.632),p(.7,.7),p(1.15,.92),p(1.8,1.3),p(1.8,2.6),p(.2,2.6),p(.42,1.2),p(.44,.8)],grad(c,354,1200,'#d98f36','#54361c','#241911'));
 forma(c,[p(.41,.66),p(.44,.7),p(.43,.9),p(.2,1.3),p(-.2,1.7),p(-.3,1.3),p(.2,.92)],'#b06d28');forma(c,[p(.3,.8),p(.4,.8),p(.32,1.2),p(.1,1.8),p(-.2,1.6),p(.1,1.05)],'#1b130c');
 for(let i=0;i<150;i++){const y=R(385,1400),x=R(330,1500);trazo(c,[[x,y],[x+R(20,90),y+R(4,20)]],R(1,3),pick(['rgba(255,196,110,.3)','rgba(40,26,14,.4)']))}
 for(let i=0;i<30;i++){const x=R(-690,300);copa(c,x,R(270,360),R(50,90),'#17170f','#3b2f12')}for(let i=0;i<30;i++){const x=R(600,1690);copa(c,x,R(210,340),R(50,90),'#14150f','#2a2511')}
 c.fillStyle='#15100c';for(const x of [650,700,735,790,860])c.fillRect(x,120,10,270);c.fillStyle='#b8a68c';for(let x=560;x<590;x+=5)c.fillRect(x,350,2,16);
 for(let i=0;i<100;i++)rama(c,R(410,640),R(-60,170),R(60,150),pick(['#d99526','#8c5b18','#3d2a10','#f0b648']));
 // árbol
 const N='#0c0a08';forma(c,[p(.3,.82),p(.34,.6),p(.34,.45),p(.28,.3),p(.22,.1),p(.19,-.2),p(.24,-.2),p(.29,.12),p(.35,.26),p(.33,.05),p(.3,-.2),p(.35,-.2),p(.38,.08),p(.4,.24),p(.44,.16),p(.485,.18),p(.47,.3),p(.43,.42),p(.42,.55),p(.405,.7),p(.41,.83)],N);
 trazo(c,[p(.45,.2),p(.42,0),p(.55,-.12),p(.8,-.1)],34,N);trazo(c,[p(.24,.15),p(.1,-.1),p(-.1,-.35)],30,N);for(let i=0;i<26;i++)copa(c,R(-650,1650),R(-880,-230),R(90,170),'#100f0a','#221d0e');
 // bicicleta
 const [bx,by]=p(.45,.672);blob(c,bx-4,by+1,16,3,'rgba(30,18,8,.7)');trazo(c,[[bx,by],[bx,by-12]],3,'#1a100a');trazo(c,[[bx,by-10],[bx+1,by-24]],8,'#3a2a22');blob(c,bx,by-31,4.5,5,'#5c2f16');trazo(c,[[bx-6,by-19],[bx+6,by-19]],2.5,'#1a100a');
 auto(c,...p(.835,.82),1.75,'#141b22','#39454d');
 return{cv,f,ini:[-230,-70],pista:'Pista: el árbol a la izquierda y el sol al final de la calle'}},

domo(){const f=HOR,{cv,c}=lienzo(f),p=(u,v)=>P(f,u,v);
 fondo(c,f,grad(c,-900,300,'#2f3f49','#50626b','#98a4a4'));for(let i=0;i<22;i++)nube(c,R(-700,1700),R(-850,160),R(100,260),R(14,40),`rgba(${pick(['190,198,196','70,86,95'])},.4)`,-.1);
 for(let i=0;i<70;i++){const x=R(-700,1700),y=R(170,400);copa(c,x,y,R(60,105),pick(['#24391f','#2d4424','#364b25']),pick(['#5d6b2a','#7b7a2e','#48602a']))}for(let i=0;i<70;i++)rama(c,R(130,560),R(150,300),R(70,160),pick(['#6d7a30','#4a5f2a','#8a8636']));
 suelo(c,f,.8,grad(c,450,1460,'#7b7f35','#4d5e28','#22331a'));
 const [dx,dy]=p(.622,.805),r=214;c.save();c.beginPath();c.arc(dx,dy-30,r,Math.PI,0);c.lineTo(dx+r-4,dy);c.lineTo(dx-r+4,dy);c.closePath();const g=c.createLinearGradient(dx-r,0,dx+r,0);g.addColorStop(0,'#d9d6ca');g.addColorStop(.45,'#f3efe2');g.addColorStop(1,'#8f9288');c.fillStyle=g;c.fill();c.clip();
 for(let y=0;y<8;y++)for(let x=-7;x<8;x++)trazo(c,[[dx+x*42+(y%2)*21,dy-y*36],[dx+x*42+21+(y%2)*21,dy-36-y*36],[dx+x*42+42+(y%2)*21,dy-y*36]],1.4,'rgba(120,120,106,.5)');c.restore();
 c.fillStyle='#e8e4d6';c.fillRect(dx-22,dy-r-44,52,20);
 for(let y=0;y<5;y++)for(let x=0;x<5-y;x++){const w=39,a=dx-138+x*w+y*w/2,b=dy-38-y*33;poly(c,[[a+2,b],[a+w/2,b-31],[a+w-2,b]],y%2?'#33464f':'#40555f');if(x<4-y)poly(c,[[a+w/2+3,b-32],[a+w*1.5-3,b-32],[a+w,b-3]],'#4c626b')}
 c.fillStyle='#d07a45';poly(c,[p(.815,.62),p(.85,.59),p(.94,.6),p(.93,.63)],'#c56a3b');c.fillStyle='#d8d6cb';c.fillRect(830,352,90,70);
 c.fillStyle='#5b5648';c.fillRect(-700,456,2400,34);for(let i=0;i<620;i++)blob(c,R(-700,1700),R(460,488),R(5,10),R(4,7),pick(['#a59c86','#87806c','#bfb49a','#6d6757']));
 for(const x of [145,225]){c.fillStyle='#9f9580';c.fillRect(x,405,26,66)}for(let x=-680;x<1700;x+=92){c.fillStyle='#2c312a';c.fillRect(x,385,5,76)}
 for(let i=0;i<2000;i++){const y=R(492,1440),t=(y-490)/950;pasto(c,R(-690,1690),y,12+t*60,pick(['#8b8d3a','#5f7430','#46602a','#a39a40','#34502a']))}
 caballo(c,...p(.305,.885),1.05,'#2a1c17');caballo(c,...p(.578,.872),.78,'#a3562a');for(const [u,v,s] of [[.25,.955,26],[.505,.965,34],[.39,.97,18],[.1,1.2,60],[.9,1.3,70]])blob(c,...p(u,v),s,s*.5,'#a8a491');
 for(let i=0;i<34;i++)copa(c,R(560,1700),R(-880,-40),R(80,150),'#1d3019','#4d6128');for(let i=0;i<22;i++)copa(c,R(-700,80),R(-800,60),R(70,120),'#1d3019','#4d6128');for(let i=0;i<60;i++)rama(c,R(560,1000),R(-30,150),R(60,170),pick(['#2c4522','#556a2a','#1d3019']));
 return{cv,f,ini:[240,90],pista:'Pista: el domo un poco a la derecha y los dos caballos adelante'}},

camino(){const f=HOR,{cv,c}=lienzo(f),p=(u,v)=>P(f,u,v);
 fondo(c,f,grad(c,-900,228,'#4f8c94','#8fbcae','#e9dca4','#ffc873'));for(let i=0;i<34;i++)nube(c,R(-700,1700),R(-860,120),R(140,360),R(5,16),`rgba(255,243,208,${R(.35,.8)})`,-.03);luz(c,...p(-.1,.36),620,'rgba(255,238,180,.75)','rgba(255,220,140,0)');
 suelo(c,f,.405,grad(c,228,420,'#b5894a','#7d6535','#4f4526'));for(const [v,s] of [[.43,'#8f7440'],[.47,'#7a6535'],[.52,'#665729']])forma(c,[p(-.7,v),p(-.2,v-.008),p(.3,v+.006),p(.8,v-.004),p(1.7,v),p(1.7,v+.2),p(-.7,v+.2)],s);
 for(let i=0;i<620;i++){const y=R(240,420),t=(y-235)/185;blob(c,R(-690,1690),y,5+t*17,3+t*9,pick(['#5c5128','#6f5e2c','#4a4524','#8a6f35']))}
 c.fillStyle='#b8644a';c.fillRect(362,318,44,12);c.fillStyle='#e6dcc4';c.fillRect(336,332,44,7);
 forma(c,[p(-.7,.66),p(-.2,.63),p(.15,.64),p(.45,.68),p(.6,.74),p(.6,1),p(-.7,1)],'#443f20');for(let i=0;i<120;i++){const x=R(-690,560);copa(c,x,R(375,470),R(12,24),pick(['#3c3a1e','#4a4422']),'#75652c')}
 // antena
 trazo(c,[p(.09,.4),p(.09,.43)],2,'#7a5b44');for(const s of [-1,1])trazo(c,[[90+s*4,240],[90+s*10,358]],2.5,'#b0563c');for(let i=0;i<9;i++)trazo(c,[[86-i*.7,244+i*12.6],[95+i*.7,256+i*12.6]],1.8,i%2?'#e9ddc8':'#b0563c');c.fillStyle='#5a4638';c.fillRect(82,240,17,8);
 for(let i=0;i<14;i++){c.fillStyle=pick(['#e9e4d6','#cfcabd']);c.fillRect(30+R(0,130),450+R(0,24),R(12,24),R(8,14))}
 // ladera y curva
 forma(c,[p(.6,.76),p(.68,.6),p(.78,.47),p(.9,.36),p(1.02,.26),p(1.25,.1),p(1.7,-.05),p(1.7,1),p(.6,1)],'#2f2c18');for(let i=0;i<120;i++){const u=R(.68,1.68);copa(c,u*1000,(.74-(u-.62)*1.02+R(.02,.45))*562+(u>1?(u-1)*230:0),R(16,32),pick(['#332f19','#28271a','#3e371b']),pick(['#5f4e20','#4b4320']))}
 forma(c,[p(.77,.6),p(.83,.62),p(.88,.7),p(.8,.72),p(.75,.66)],'#6d5847');trazo(c,[p(.735,.57),p(.732,.5),p(.737,.46)],7,'#231d12');copa(c,...p(.73,.46),50,'#4a4020','#85692a');
 forma(c,[p(.52,.72),p(.545,.7),p(.63,.685),p(.7,.7),p(.7,.76),p(.56,.77)],'#b99166');trazo(c,[p(.545,.7),p(.56,.735),p(.6,.77)],8,'#d9b483');trazo(c,[p(.72,.76),p(.85,.775),p(1.02,.79),p(1.7,.83)],20,'#5a5040');
 forma(c,[p(.2,1.02),p(.32,.86),p(.42,.73),p(.5,.7),p(.58,.79),p(.7,.78),p(.9,.86),p(1.7,.9),p(1.7,2.7),p(-.7,2.7),p(-.7,1.05)],'#3d371a');
 for(let i=0;i<330;i++){const y=R(400,1440),x=R(-690,1690),lim=x<420?590-(x-200)*.75:x<900?430:480;if(y<lim+18)continue;copa(c,x,y,R(26,44)+(y-400)*.05,pick(['#4a4420','#5b4a1e','#3a3a1c','#6d4f1d']),pick(['#b07d2a','#8d7a2c','#c98f34','#77702a']))}
 return{cv,f,ini:[-220,110],pista:'Pista: la antena a la izquierda y la ladera a la derecha'}}
};
const listas={};return{K,get:id=>listas[id]??=S[id]()}
})();
