// Diario de viaje, intro y vecinos. Los dibujitos son trazos simples, como hechos con lapicera.
const DOODLE={
pino:'<path d="M30 74V60M30 8 18 28h7L12 46h9L8 62h44L39 46h9L35 28h7Z"/>',
sierra:'<path d="M4 60 30 22l14 20 12-15 34 33M30 22l-5 14 7-3 5 5M10 68h72"/>',
sol:'<circle cx="30" cy="30" r="12"/><path d="M30 6v7M30 47v7M6 30h7M47 30h7M13 13l5 5M42 42l5 5M47 13l-5 5M18 42l-5 5"/>',
camara:'<path d="M6 22h16l5-9h22l5 9h16v36H6Z"/><circle cx="38" cy="39" r="12"/><circle cx="38" cy="39" r="6"/><path d="M58 29h6"/>',
estrella:'<path d="m20 4 4 12 12 4-12 4-4 12-4-12-12-4 12-4ZM52 30l2 7 7 2-7 2-2 7-2-7-7-2 7-2Z"/>',
bici:'<circle cx="18" cy="44" r="14"/><circle cx="68" cy="44" r="14"/><path d="m18 44 14-24h26l10 24M32 20l12 24h-26M44 44l14-24M28 14h9M56 14h9l-7 6"/>',
puente:'<path d="M4 26h84M4 34h84M20 34v20M42 34v20M66 34v20M4 60q10-6 20 0t20 0 20 0 24 0"/>',
arco:'<path d="M4 50Q46 4 88 50M4 40Q46-8 88 40M22 25v13M46 16v13M70 25v13"/>',
cruz:'<path d="M30 6v22M21 14h18M12 40l18-13 18 13v28H12ZM25 68V54q5-7 10 0v14"/>',
domo:'<path d="M6 56a38 36 0 0 1 76 0ZM6 56l19-16 19 16 19-16 19 16M25 40l19-18 19 18H25M44 22V56"/>',
antena:'<path d="M16 72 28 8l12 64M20 52h16M22 38h12M25 24h6M20 52l14-14M36 52 22 38M16 72l20-20M40 72 20 52M20 6q8-7 16 0"/>',
pajaros:'<path d="M6 20q8-10 14 0 6-10 14 0M44 34q6-8 11 0 5-8 11 0M50 10q5-7 9 0 4-7 9 0"/>',
caballo:'<path d="M12 60 16 36q14-8 30-4l14-20 6 4 10 14-6 5-9-5-6 14 3 16M24 60l2-14M44 60l2-13M16 36Q6 42 8 54"/>'};
const dib=(n,s='')=>`<svg class="dd" viewBox="-2 -2 94 80" aria-hidden="true" style="${s}">${DOODLE[n]}</svg>`;
const ADORNO={iglesia:['cruz','pajaros'],puente:['puente','sol'],pasarela:['arco','estrella'],cordoba:['bici','sol'],domo:['caballo','domo'],camino:['antena','sierra']};
const NOTA=['Si encontraste esta cámara, ya sos parte de la historia.','El rollo quedó a medio usar y la humedad se llevó casi todo. Son seis lugares de este pueblo que quiero mucho.','¿Te animás a volver a sacarlas? No hay apuro. Caminá, preguntá y esperá la luz.'];
const FIRMA='Un fotógrafo del pueblo';
const VECINOS=[
{id:'anselmo',n:'Anselmo',ll:[-64.63565,-30.78155],off:[0,12],ropa:'#4f6f8f',pelo:'#d8d4c8',sombrero:'#8a6238',piel:'#dba57d',dice:['¡Buenas! Hace años que tomo mate acá, al lado del río. ¿Y esa cámara?','Por esta zona hay tres fotos lindas. Una es el puente nuevo: todos lo miran de arriba, pero desde el agua es otra cosa.','La pasarela guardala para la noche. Se llena de estrellas.','Y si la cruzás y seguís la costa, antes de la primera curva vas a ver una casa redonda. Siempre hay caballos.'],pistas:{puente:'Miralo desde el agua, no de arriba.',pasarela:'Mejor de noche, con estrellas.',domo:'Cruzá y seguí la costa hasta antes de la curva.'}},
{id:'elvira',n:'Elvira',ll:[-64.63598,-30.78312],off:[62,-14],ropa:'#a8506a',pelo:'#e9e5dc',sombrero:null,piel:'#e7b590',dice:['¡Ay, qué cámara más linda! Mi hermano tenía una igual.','A la tardecita, cuando baja el sol, pasa siempre un nene en bici por la calle Córdoba.','Es acá nomás, en la primera cuadra. Buscá el árbol grande y mirá para donde se pone el sol.'],pistas:{cordoba:'Primera cuadra, el árbol grande, mirando al sol.'}},
{id:'lucho',n:'Lucho',ll:[-64.6324,-30.78985],off:[0,0],ropa:'#e0b32f',pelo:'#3a2a20',sombrero:'casco',piel:'#c98d63',dice:['¡Uf, qué subida! Salí a entrenar por el camino a Capilla del Monte.','Si seguís las curvas, hay una donde el pueblo entero te entra en una mano.','Frená ahí cuando cae el sol. Yo siempre paro, y no es solo por cansancio.'],pistas:{camino:'Seguí las curvas y frená cuando el pueblo entre en una mano.'}}];
// Vecino dibujado de frente; c ya está ubicado en los pies.
function vecino(c,v,cara=false){
 const b=(x,y,a,d,f)=>{c.beginPath();c.ellipse(x,y,a,d,0,0,7);c.fillStyle=f;c.fill()},r=(x,y,w,h,q,f)=>{c.beginPath();c.roundRect(x,y,w,h,q);c.fillStyle=f;c.fill()};
 if(!cara){b(6,0,24,7,'rgba(40,32,20,.35)');if(v.id==='lucho'){c.lineWidth=4;c.strokeStyle='#26312f';for(const x of [-34,30]){c.beginPath();c.arc(x,-14,14,0,7);c.stroke()}c.strokeStyle='#ea6f2b';c.beginPath();c.moveTo(-34,-14);c.lineTo(-12,-34);c.lineTo(20,-34);c.lineTo(30,-14);c.moveTo(-12,-34);c.lineTo(0,-14);c.lineTo(20,-34);c.stroke()}r(-9,-22,8,22,3,'#3b4650');r(2,-22,8,22,3,'#3b4650')}
 r(-16,-50,32,32,11,v.ropa);r(5,-50,11,32,[2,11,11,2],'rgba(0,0,0,.16)');
 if(v.id==='anselmo'){r(-20,-38,10,11,4,'#7a4a2c');c.strokeStyle='#c9ced0';c.lineWidth=2.5;c.beginPath();c.moveTo(-15,-38);c.lineTo(-9,-50);c.stroke()}
 if(v.id==='elvira'){b(0,-80,9,8,v.pelo);b(0,-66,20,18,v.pelo)}
 b(0,-64,17,16,v.piel);if(v.id!=='elvira'){b(-14,-68,5,9,v.pelo);b(14,-68,5,9,v.pelo)}else{c.beginPath();c.ellipse(0,-69,18,13,0,Math.PI,0);c.fillStyle=v.pelo;c.fill()}
 b(-6,-63,2,2.6,'#2c211c');b(6,-63,2,2.6,'#2c211c');b(-10,-58,3.2,2,'rgba(214,96,72,.5)');b(10,-58,3.2,2,'rgba(214,96,72,.5)');
 if(v.id==='anselmo')r(-8,-58,16,5,3,v.pelo);else{c.strokeStyle='#8a4030';c.lineWidth=2;c.beginPath();c.arc(0,-58,4,.3,2.8);c.stroke()}
 if(v.id==='elvira'){c.strokeStyle='#5a4a42';c.lineWidth=1.6;for(const x of [-6,6]){c.beginPath();c.arc(x,-63,5,0,7);c.stroke()}}
 if(v.sombrero==='casco'){c.beginPath();c.ellipse(0,-70,19,15,0,Math.PI,0);c.fillStyle='#d5432f';c.fill();r(-9,-82,5,12,2,'#fff6de');r(3,-82,5,12,2,'#fff6de')}else if(v.sombrero){c.beginPath();c.ellipse(0,-72,15,15,0,Math.PI,0);c.fillStyle=v.sombrero;c.fill();r(-25,-75,50,6,3,v.sombrero)}
}
// Plaza con niebla para la intro, dibujada en SVG.
const BANCO=`<svg style="overflow:visible" viewBox="0 0 900 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs><linearGradient id="gi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9c4b4"/><stop offset=".55" stop-color="#ece0bf"/><stop offset="1" stop-color="#f3dfae"/></linearGradient><linearGradient id="gn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6eed9" stop-opacity="0"/><stop offset=".5" stop-color="#f6eed9" stop-opacity=".85"/><stop offset="1" stop-color="#f6eed9" stop-opacity="0"/></linearGradient></defs>
<rect y="-300" width="900" height="900" fill="url(#gi)"/><rect y="560" width="900" height="500" fill="#73883f"/><circle cx="230" cy="190" r="70" fill="#fff4cf"/>
<g fill="#aebda0"><path d="M0 330q120-110 250-60t250-40 400 60v200H0z"/></g>
<g fill="#93a886"><path d="M560 250h120v110H560zM585 215h70v40h-70zM605 190l15-14 15 14v28h-30z"/><path d="M618 152h4v26h-4zM610 159h20v4h-20z"/></g>
<rect y="340" width="900" height="90" fill="url(#gn)"/>
<g><path d="M0 420q240-40 480-10t420-10v200H0z" fill="#8ea052"/><path d="M0 500q300-50 900-20v120H0z" fill="#73883f"/></g>
<g fill="#5b4030"><path d="M96 470q14-120-6-210h44q-8 100 12 210z"/><path d="M792 480q12-130-8-230h44q-6 110 14 230z"/></g>
<g fill="#4d6b3a"><ellipse cx="110" cy="190" rx="150" ry="110"/><ellipse cx="815" cy="170" rx="160" ry="120"/></g><g fill="#7f9a48"><ellipse cx="70" cy="150" rx="75" ry="50"/><ellipse cx="770" cy="125" rx="80" ry="52"/></g>
<g fill="#5f7f40">${[20,52,86,126,166,206,238].map((x,i)=>`<path d="M${x} 230q8 ${60+i%3*22} -4 ${100+i%3*26}q22 -30 20 -${100+i%3*20}z"/>`).join('')}${[676,712,752,800,842,880].map((x,i)=>`<path d="M${x} 220q8 ${66+i%3*22} -4 ${108+i%3*26}q22 -30 20 -${108+i%3*20}z"/>`).join('')}</g>
<ellipse cx="455" cy="512" rx="245" ry="20" fill="#3c4a28" opacity=".4"/>
<g><path d="M262 420h18v92h-18zM620 420h18v92h-18z" fill="#39423c"/><path d="M262 330h16v92h-16zM622 330h16v92h-16z" fill="#39423c"/>
<rect x="238" y="334" width="424" height="20" rx="6" fill="#b9713c"/><rect x="238" y="362" width="424" height="20" rx="6" fill="#a86433"/><rect x="238" y="390" width="424" height="18" rx="6" fill="#965629"/><rect x="226" y="418" width="448" height="17" rx="6" fill="#c98348"/><rect x="220" y="436" width="460" height="17" rx="6" fill="#ad6936"/></g>
<g transform="translate(395 366)"><ellipse cx="54" cy="66" rx="62" ry="7" fill="#5e3617" opacity=".5"/><path d="M6 20Q-34 50-10 72" stroke="#5b3825" stroke-width="6" fill="none"/><rect y="12" width="104" height="52" rx="9" fill="#26312f"/><rect y="12" width="104" height="17" rx="8" fill="#cfd2cb"/><path d="M34 12l7-13h24l7 13z" fill="#cfd2cb"/><circle cx="53" cy="40" r="21" fill="#cfd2cb"/><circle cx="53" cy="40" r="16" fill="#1b2527"/><circle cx="53" cy="40" r="8" fill="#5c8794"/><circle cx="49" cy="36" r="3" fill="#fff"/><rect x="82" y="4" width="13" height="9" rx="3" fill="#ea6f2b"/></g>
<g transform="translate(526 402) rotate(-7)"><path d="M0 0h66v40H0z" fill="#fff8e4"/><path d="M8 10h48M8 18h44M8 26h30" stroke="#8a7a5c" stroke-width="2.5"/><path d="M66 40l-14 0 14-13z" fill="#dfcfa5"/></g>
<rect y="455" width="900" height="110" fill="url(#gn)" opacity=".7"/></svg>`;
