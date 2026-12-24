/* Les illustrations du Patrimoine : des lieux évoqués, jamais des visages, ni des relevés d'architecture.
   Tout est dessiné ici, en vectoriel : rien à télécharger, net à toutes les tailles.
   Chaque scène tient dans 640 × 360, le sujet au centre : elle se recadre en vignette, en arche ou en bandeau. */
const PatrimoineScenes=(()=>{
  const r2=(n,f)=>r(n,f),r=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  let serie=0;
  // ciel : du haut vers l'horizon ; pierre : clair, milieu, ombre ; toit : clair, plein, ombre ; sol : proche de l'horizon puis devant ; nuit : fenêtres
  const TEINTES={
    touba:{ciel:['#0f3b45','#3f7a78','#f1c27c','#fbe3ab'],pierre:['#fff3d3','#ecc894','#a97a52'],toit:['#a9d3a4','#2f7f5d','#0d4636'],sol:['#d9ae78','#6f5a3f'],nuit:'#23423d',loin:'#c79a68',lueur:'#fff3c2',fonce:'#0a3a2c'},
    tivaouane:{ciel:['#0d4a3a','#2f7d62','#a9cfa0','#f3e6b4'],pierre:['#fffbe9','#e9dcb4','#a89a6c'],toit:['#9fd8b1','#1f8a5e','#0b4a35'],sol:['#cfc48f','#5c6b45'],nuit:'#1d4a3b',loin:'#8fb48b',lueur:'#fffbd8',fonce:'#0a3b2b'},
    kaolack:{ciel:['#071a3c','#12316a','#2f5c9c','#7fa3c8'],pierre:['#f7f1e0','#cfc8bb','#7d8399'],toit:['#ffeaa8','#d9a441','#8a5b1c'],sol:['#5673a0','#14264b'],nuit:'#ffd988',loin:'#27497f',lueur:'#dfe9ff',fonce:'#081c40'},
    yoff:{ciel:['#8a4a1f','#c97a32','#f0b45f','#fde2a0'],pierre:['#fff0cd','#dfb179','#8d5a34'],toit:['#ffe3a0','#c98a35','#7a4716'],sol:['#e3b878','#a8743f'],nuit:'#6b3a1c',loin:'#b9763d',lueur:'#fff6cf',fonce:'#4a2411'},
    porokhane:{ciel:['#4a1230','#8f3350','#e08e7c','#fbd6ab'],pierre:['#fff4ea','#ecc7b0','#a16b67'],toit:['#f3b9a4','#a33d52','#5b1631'],sol:['#d59f80','#74404a'],nuit:'#5a2135',loin:'#b96c69',lueur:'#ffeccb',fonce:'#3a0d25'},
    nimjat:{ciel:['#1d2144','#5d4368','#d58a5c','#fbd08a'],pierre:['#ffe9c2','#dba96e','#8b5a3a'],toit:['#ffdf9f','#c18442','#6d4020'],sol:['#e0a45d','#7e4a2b'],nuit:'#ffcf7a',loin:'#a8694f',lueur:'#ffeab8',fonce:'#2b1a2e'},
    tombouctou:{ciel:['#2a5c78','#6fa3ab','#ecd09a','#fbe7b8'],pierre:['#f6d29b','#cf9455','#7f4e2a'],toit:['#f0c68a','#b4783f','#6a3f20'],sol:['#e2b777','#9a673a'],nuit:'#4d2d18',loin:'#cc9a63',lueur:'#fff4cd',fonce:'#4a2a14'},
    fes:{ciel:['#0a3d4a','#2b7a80','#9ecdb9','#f6e3b0'],pierre:['#fff4d8','#e6c592','#a27a50'],toit:['#8fe0bd','#178a6c','#084a3f'],sol:['#c8a877','#5b5a44'],nuit:'#21484a',loin:'#7aa796',lueur:'#fff7cf',fonce:'#08343a'},
    tus:{ciel:['#2d0716','#5b1228','#93283c','#c9634d'],pierre:['#f8dcae','#cf9a68','#74392f'],toit:['#ffe2a0','#cc9040','#7a4419'],sol:['#9c4a3f','#3c0d1b'],nuit:'#3f1019',loin:'#7b2436',lueur:'#ffd9a2',fonce:'#2a0613'},
    bagdad:{ciel:['#0a1f3f','#17476e','#4a93a0','#e8cf98'],pierre:['#fbe9c6','#d5ae7c','#7c5a4c'],toit:['#9fe6e4','#1d8b9c','#0b4660'],sol:['#3f7f92','#0f2f4e'],nuit:'#ffd68c',loin:'#3b7488',lueur:'#fff0bf',fonce:'#0a2340'},
    souk:{ciel:['#2a1437','#5a2a55','#b8674f','#ffd38a'],pierre:['#f3c98f','#a8653f','#4a2433'],toit:['#ffd98f','#b56b3c','#5b2a2c'],sol:['#a8683f','#35162a'],nuit:'#2a1026',loin:'#7a3f45',lueur:'#ffe7ab',fonce:'#210d25'},
    bassora:{ciel:['#071c33','#103f56','#2b7278','#9cc4a8'],pierre:['#d9b98a','#7b5a4a','#2a2233'],toit:['#ffe6a5','#d49b40','#7a4a18'],sol:['#1f6470','#08233a'],nuit:'#ffd98c',loin:'#1b5560',lueur:'#fff3c6',fonce:'#0a1a2c'}
  };

  function atelier(nom){
    const id='sc'+(++serie),T=TEINTES[nom],g=n=>`url(#${id}${n})`;
    const deg=(n,l,h=0)=>`<linearGradient id="${id}${n}" ${h?'':'x2="0" y2="1"'}>${l.map(([o,c,a])=>`<stop offset="${o}" stop-color="${c}"${a===undefined?'':` stop-opacity="${a}"`}/>`).join('')}</linearGradient>`;
    const rad=(n,l)=>`<radialGradient id="${id}${n}">${l.map(([o,c,a])=>`<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
    const [p1,p2,p3]=T.pierre,[t1,t2,t3]=T.toit;
    const defs=`<defs>${deg('c',T.ciel.map((c,i)=>[[0,.36,.74,1][i],c]))}${deg('s',[[0,T.sol[0]],[1,T.sol[1]]])}
      ${deg('p',[[0,p1],[.38,p1],[.4,p2],[.76,p2],[.78,p3],[1,p3]],1)}${deg('m',[[0,p1],[.55,p2],[1,p3]],1)}${deg('h',[[0,p1],[1,p2]])}
      ${deg('t',[[0,t1],[.34,t2],[.72,t2],[1,t3]],1)}${deg('o',[[0,'#fff2bd'],[.45,'#e2ad4c'],[1,'#94601e']],1)}
      ${deg('v',[[0,T.fonce,.0],[1,T.fonce,.62]])}${rad('l',[[0,T.lueur,.95],[.28,T.lueur,.5],[1,T.lueur,0]])}${rad('r',[[0,T.lueur,.5],[1,T.lueur,0]])}</defs>`;
    const or='#f3cf83',ombre='#0002';
    /* Une ouverture en arc brisé, base au milieu en bas. */
    const arc=(x,y,l,h,f,plus='')=>`<path d="M${x-l/2} ${y}V${y-h*.6}Q${x-l/2} ${y-h*.86} ${x} ${y-h}Q${x+l/2} ${y-h*.86} ${x+l/2} ${y-h*.6}V${y}Z" fill="${f}" ${plus}/>`;
    const fleche=(y,k=1)=>`<g transform="translate(0 ${y}) scale(${k})"><path d="M0 0V-20" stroke="${or}" stroke-width="1.6"/><circle cy="-4" r="2.6" fill="${or}"/><circle cy="-10" r="1.700" fill="${or}"/><path d="M3.400-25.500A4.300 4.300 0 1 1-1-28.600 3.400 3.400 0 1 0 3.400-25.500Z" fill="${or}"/></g>`;
    const pose=(x,y,k,d)=>`<g transform="translate(${x} ${y}) scale(${k})">${d}</g>`;
    const creneaux=(x1,x2,y,n,f)=>r(n,i=>{const w=(x2-x1)/n,x=x1+i*w;return `<path d="M${x+w*.12} ${y}V${y-w*.5}L${x+w*.5} ${y-w*.95}L${x+w*.88} ${y-w*.5}V${y}Z" fill="${f}"/>`});

    const minaret=(x,y,k)=>pose(x,y,k,`<path d="M-24 0V-118H24V0Z" fill="${g('p')}"/>${arc(0,-4,26,96,ombre)}${arc(0,-58,9,22,T.nuit)}${arc(0,-22,9,22,T.nuit)}
      ${[-34,-74,-104].map(h=>`<path d="M-24 ${h}H24" stroke="${p1}" stroke-width="1.500" opacity=".7"/>`).join('')}
      <path d="M-24-118-33-131H33L24-118Z" fill="${g('p')}"/>${r(9,i=>arc(-28+i*7,-119,4.600,10,'#0003'))}<path d="M-35-131H35V-134H-35ZM-35-142H35V-144.500H-35Z" fill="${p1}"/><path d="M-34-134H34V-142H-34Z" fill="${p3}" opacity=".55"/>${r(15,i=>`<path d="M${-33+i*4.700}-134v-8" stroke="${p1}" stroke-width="1.200"/>`)}
      <path d="M-18-144V-190H18V-144Z" fill="${g('p')}"/>${r(3,i=>arc(-10+i*10,-150,6,26,T.nuit))}<path d="M-18-182H18" stroke="${p1}" stroke-width="2"/>
      <path d="M-18-190-26-200H26L18-190Z" fill="${g('p')}"/>${r(7,i=>arc(-21+i*7,-191,4,8,'#0003'))}<path d="M-28-200H28V-203H-28ZM-28-209H28V-211H-28Z" fill="${p1}"/>${r(12,i=>`<path d="M${-26+i*4.700}-203v-6" stroke="${p1}" stroke-width="1.100"/>`)}
      <path d="M-12-211V-236H12V-211Z" fill="${g('p')}"/>${r(2,i=>arc(-5.500+i*11,-212,6.500,19,T.nuit))}<path d="M-15-236H15V-239.500H-15Z" fill="${p1}"/>
      <path d="M-12-239.500C-18-256-8-265 0-277C8-265 18-256 12-239.500Z" fill="${g('t')}"/>${r(3,i=>`<path d="M0-277Q${(i-1)*13}-256 ${(i-1)*8}-240" stroke="${t1}" stroke-width=".800" fill="none" opacity=".6"/>`)}${fleche(-276)}`);

    /* Minaret carré du Maghreb : entrelacs, bandeau de tuiles, merlons et lanternon. */
    const carre=(x,y,k)=>pose(x,y,k,`<path d="M-28 0V-172H28V0Z" fill="${g('m')}"/><path d="M12 0V-172H28V0Z" fill="${p3}" opacity=".32"/>
      <path d="M-21-88H21V-150H-21Z" fill="${t3}" opacity=".28"/>${r(5,j=>r(4,i=>`<path d="M${-21+i*10.500}-${88+j*12.400}l5.250-6.200 5.250 6.200-5.250 6.200Z" fill="none" stroke="${t2}" stroke-width="1.500"/>`))}<path d="M-21-88H21V-150H-21Z" fill="none" stroke="${p1}" stroke-width="2"/>
      ${arc(0,-38,30,44,'#0002')}${r(2,i=>arc(-7+i*14,-40,10,30,T.nuit))}<path d="M-22-28H22V-34H-22Z" fill="${t2}" opacity=".8"/>
      <path d="M-30-172H30V-162H-30Z" fill="${g('t')}"/>${r(12,i=>`<path d="M${-29+i*5}-171h2.600v8h-2.600z" fill="${t1}" opacity=".55"/>`)}${creneaux(-30,30,-172,8,g('m'))}
      <path d="M-12-172V-206H12V-172Z" fill="${g('m')}"/><path d="M5-172V-206H12V-172Z" fill="${p3}" opacity=".35"/>${arc(0,-176,10,22,T.nuit)}<path d="M-14-206H14V-201H-14Z" fill="${g('t')}"/>${creneaux(-13,13,-206,4,g('m'))}
      <path d="M-9-209C-11-220-5-225 0-230C5-225 11-220 9-209Z" fill="${g('t')}"/>${fleche(-229,.85)}`);

    /* Minaret rond d'Orient, élancé. */
    const rond=(x,y,k)=>pose(x,y,k,`<path d="M-13 0-10-150H10L13 0Z" fill="${g('m')}"/>${r(8,i=>`<path d="M${-12.500+i*.300}-${18*i+8}L${12.500-i*.300}-${18*i+17}" stroke="${t2}" stroke-width="2.200" opacity=".6"/>`)}
      <path d="M-10-150-18-160H18L10-150Z" fill="${g('m')}"/><path d="M-19-160H19V-168H-19Z" fill="${p3}" opacity=".7"/>${r(10,i=>`<path d="M${-18+i*4}-168v8" stroke="${p1}" stroke-width="1.300"/>`)}<path d="M-19-168H19" stroke="${p1}" stroke-width="2"/>
      <path d="M-8-168V-200H8V-168Z" fill="${g('m')}"/>${arc(0,-170,8,22,T.nuit)}<path d="M-11-200H11V-204H-11Z" fill="${p1}"/><path d="M-9-204C-13-218-5-224 0-234C5-224 13-218 9-204Z" fill="${g('t')}"/>${fleche(-233,.9)}`);

    const dome=(x,y,R,o={})=>pose(x,y,1,`<path d="M${-R*.94} 2V${-R*.36}H${R*.94}V2Z" fill="${g('m')}"/>${r(o.n||9,i=>arc(-R*.94+(i+.5)*R*1.88/(o.n||9),-R*.04,R*.12,R*.25,T.nuit))}<path d="M${-R} ${-R*.36}H${R}V${-R*.42}H${-R}Z" fill="${p1}"/>
      <path id="${id}d${++serie}" d="M${-R*.96} ${-R*.42}C${-R*1.180} ${-R*1.060} ${-R*.52} ${-R*1.420} 0 ${-R*1.800}C${R*.52} ${-R*1.420} ${R*1.180} ${-R*1.060} ${R*.96} ${-R*.42}Z" fill="${g(o.or?'o':'t')}"/>
      ${r(9,i=>{const u=(i-4)/4;return `<path d="M0 ${-R*1.800}C${u*R*.5} ${-R*1.400} ${u*R*1.140} ${-R*1.060} ${u*R*.94} ${-R*.42}" stroke="${o.or?'#fff0b8':t1}" stroke-width="${R*.022}" fill="none" opacity=".55"/>`})}
      ${o.motif?r(3,j=>`<path d="M${-R*(1.02-j*.12)} ${-R*(.72+j*.26)}Q0 ${-R*(.56+j*.26)} ${R*(1.02-j*.12)} ${-R*(.72+j*.26)}" stroke="${t1}" stroke-width="${R*.05}" stroke-dasharray="${R*.05} ${R*.05}" fill="none" opacity=".7"/>`):''}
      <path d="M${-R*.7} ${-R*.6}C${-R*.84} ${-R*1.050} ${-R*.44} ${-R*1.340} ${-R*.16} ${-R*1.560}C${-R*.5} ${-R*1.180} ${-R*.6} ${-R*.9} ${-R*.52} ${-R*.6}Z" fill="#fff" opacity=".28"/>${fleche(-R*1.790,Math.max(.55,R/46))}`);

    /* Un corps de bâtiment à arcades, avec ses créneaux ; et un portail en saillie. */
    const arcades=(x1,x2,y,h,n,o={})=>{const w=(x2-x1)/n;return `<path d="M${x1} ${y}V${y-h}H${x2}V${y}Z" fill="${g('h')}"/>${o.lisse?'':creneaux(x1,x2,y-h,Math.max(4,Math.round((x2-x1)/9)),p1)}
      <path d="M${x1} ${y-h+3}H${x2}" stroke="${p1}" stroke-width="2.400"/><path d="M${x1} ${y-h+6}H${x2}" stroke="${p3}" stroke-width="1.200" opacity=".5"/>
      ${r(n,i=>arc(x1+(i+.5)*w,y,w*.76,h*.78,p3,'opacity=".45"')+arc(x1+(i+.5)*w,y,w*.6,h*.7,T.nuit)+`<path d="M${x1+i*w} ${y}V${y-h*.42}" stroke="${p1}" stroke-width="${w*.12}"/><path d="M${x1+i*w-w*.1} ${y-h*.42}h${w*.2}" stroke="${p1}" stroke-width="2"/>`)}<path d="M${x1} ${y-1}H${x2}" stroke="${p3}" stroke-width="2" opacity=".6"/>`};
    const portail=(x,y,l,h)=>`<path d="M${x-l/2} ${y}V${y-h}H${x+l/2}V${y}Z" fill="${g('m')}"/><path d="M${x-l/2-2} ${y-h}H${x+l/2+2}V${y-h-4}H${x-l/2-2}Z" fill="${p1}"/>${creneaux(x-l/2,x+l/2,y-h-4,Math.round(l/8),p1)}
      <path d="M${x-l*.4} ${y}V${y-h*.9}H${x+l*.4}V${y}" fill="none" stroke="${p3}" stroke-width="1.200" opacity=".6"/>${arc(x,y,l*.68,h*.84,p3,'opacity=".5"')}${arc(x,y,l*.56,h*.76,T.nuit)}${arc(x,y,l*.34,h*.52,g('o'),'opacity=".55"')}`;

    const etoiles=(n,h=170)=>r(n,i=>{const x=((.5+i*.7548776662)%1)*640,y=((.5+i*.5698402910)%1)*h+4,k=1.9;return i%5?`<circle cx="${x}" cy="${y}" r="${.5+i%3*.35}" fill="#fff6d5" opacity="${.45+i%4*.15}"/>`:`<path transform="translate(${x} ${y}) scale(${k})" d="M0-3 .7-.7 3 0 .7.7 0 3-.7.7-3 0-.7-.7Z" fill="#fff3c4" opacity=".9"/>`});
    const soleil=(x,y,R,o={})=>`<circle cx="${x}" cy="${y}" r="${R*6}" fill="${g('l')}"/>${o.sans?'':`<g fill="${T.lueur}" opacity=".17">${r(15,i=>{const a=(-172+i*11.700)*Math.PI/180,b=a+.075;return `<path d="M${x} ${y}L${x+520*Math.cos(a)} ${y+520*Math.sin(a)}L${x+520*Math.cos(b)} ${y+520*Math.sin(b)}Z"/>`})}</g>`}<circle cx="${x}" cy="${y}" r="${R}" fill="${T.lueur}"/>`;
    const lune=(x,y,R)=>`<circle cx="${x}" cy="${y}" r="${R*5}" fill="${g('r')}"/><path d="M${x+R*.5} ${y-R*.9}A${R} ${R} 0 1 0 ${x+R*.95} ${y+R*.42} ${R*.8} ${R*.8} 0 0 1 ${x+R*.5} ${y-R*.9}Z" fill="#fff3cd"/>`;
    const nuages=(y,o=.4)=>`<g fill="${T.lueur}" opacity="${o}"><path d="M20 ${y}Q70 ${y-13} 118 ${y-9}Q142 ${y-24} 178 ${y-10}Q214 ${y-14} 246 ${y}Z"/><path d="M402 ${y+22}Q452 ${y+8} 498 ${y+13}Q526 ${y-1} 560 ${y+12}Q600 ${y+8} 632 ${y+22}Z"/><path d="M430 ${y-34}Q480 ${y-42} 540 ${y-34}Q484 ${y-30} 430 ${y-34}Z"/></g>`;
    const oiseaux=(x,y,c)=>r(5,i=>`<path d="M${x+i*19-(i%2)*6} ${y+(i*37)%23}q5-5 9 1q4-7 10-3" fill="none" stroke="${c}" stroke-width="1.600" stroke-linecap="round"/>`);
    const palmier=(x,y,k,c)=>pose(x,y,k,`<path d="M-4 0Q4-48-1-96Q4-98 6-96Q9-46 7 0Z" fill="${c}"/>${r(7,i=>`<path d="M-3-${12+i*12}h9" stroke="#0003" stroke-width="1.500"/>`)}${r(10,i=>`<g transform="translate(2 -97) rotate(${i*36-160})"><path d="M0 0Q22-22 58-8Q26-12 0 3Z" fill="${c}"/>${r(9,j=>`<path d="M${8+j*5.400}-${11-Math.abs(j-3)*1.300}l${3+j*.4} ${12-j*.6}-4.500-8Z" fill="${c}"/>`)}</g>`)}<circle cx="-2" cy="-90" r="3" fill="${T.toit[1]}" opacity=".8"/><circle cx="6" cy="-90" r="3" fill="${T.toit[1]}" opacity=".8"/>`);
    const dallage=(y,o=.35)=>`<path d="M0 ${y}H640V360H0Z" fill="${g('s')}"/><g stroke="${T.lueur}" opacity="${o}">${r(21,i=>`<path d="M${320+(i-10)*22} ${y}L${320+(i-10)*92} 360"/>`)}${[.08,.22,.42,.7].map(u=>`<path d="M0 ${y+(360-y)*u}H640"/>`).join('')}</g>`;
    const eau=(y,o={})=>`<path d="M0 ${y}H640V360H0Z" fill="${g('s')}"/>${r(o.n||26,i=>{const u=(i/(o.n||26)),yy=y+3+u*u*(354-y),x=(i*197)%600;return `<path d="M${x} ${yy.toFixed(1)}q${9+u*26}-${1+u*4} ${20+u*52} 0" fill="none" stroke="${T.lueur}" stroke-width="${(.8+u*1.8).toFixed(1)}" opacity="${(.5-u*.22).toFixed(2)}" stroke-linecap="round"/>`})}`;
    const dunes=(l)=>l.map(([d,c,o])=>`<path d="${d}" fill="${c}" opacity="${o||1}"/>`).join('');
    const lointain=(y,d,o=.5)=>`<path d="${d}" fill="${T.loin}" opacity="${o}"/>`;
    return {T,g,defs,id,arc,pose,minaret,carre,rond,dome,arcades,portail,etoiles,soleil,lune,nuages,oiseaux,palmier,dallage,eau,dunes,lointain,creneaux,fleche,ciel:`<path d="M0 0H640V360H0Z" fill="${g('c')}"/>`,voile:`<path d="M0 230H640V360H0Z" fill="${g('v')}"/>`,or};
  }

  const VUES={
    touba:A=>A.ciel+A.etoiles(22,90)+A.soleil(320,226,24)+A.nuages(122,.42)+A.oiseaux(150,86,'#173f3c')+
      A.lointain(0,'M0 300V270Q60 262 104 268T210 262T330 266T450 260T560 268T640 262V300Z',.55)+
      A.minaret(118,300,.46)+A.minaret(522,300,.46)+A.minaret(214,302,.66)+A.minaret(426,302,.66)+A.arcades(40,600,304,30,24)+
      A.dome(262,272,27)+A.dome(378,272,27)+A.minaret(320,276,.86)+A.arcades(172,468,306,42,12)+A.dome(320,272,37,{motif:1})+A.portail(320,308,66,60)+
      A.dallage(306)+A.palmier(66,322,.82,'#1c4a3a')+A.palmier(588,326,.9,'#123c31')+A.voile,
    tivaouane:A=>A.ciel+A.soleil(320,150,20,{})+A.nuages(96,.5)+A.oiseaux(430,70,'#1d5a45')+
      A.lointain(0,'M0 300V256L36 256V244H74V258H118V240H168V262H640V300Z',.4)+
      A.dome(180,268,30)+A.dome(462,268,30)+A.arcades(54,290,304,46,9)+A.arcades(352,592,304,46,9)+
      `<path d="M50 258H294L282 242H62ZM348 258H596L584 242H360Z" fill="${A.g('t')}"/>${r2(28,i=>`<path d="M${64+i*8.200} 242L${54+i*8.700} 258M${362+i*8.200} 242L${352+i*8.700} 258" stroke="${A.T.toit[0]}" stroke-width="1" opacity=".5"/>`)}`+
      A.carre(320,304,1.18)+A.portail(320,308,50,46)+A.dallage(306,.4)+A.palmier(40,330,1.05,'#0f4633')+A.palmier(606,326,.92,'#135240')+A.palmier(566,318,.6,'#1d6a4e')+A.voile,
    kaolack:A=>A.ciel+A.etoiles(60,220)+A.lune(320,66,19)+
      A.lointain(0,'M0 304V276H52V262H96V280H150V268H640V304Z',.6)+`<circle cx="320" cy="240" r="210" fill="${A.g('r')}"/>`+
      A.minaret(188,304,.88)+A.minaret(452,304,.88)+A.arcades(70,570,306,44,18)+A.dome(238,266,26,{or:1})+A.dome(402,266,26,{or:1})+A.dome(320,254,58,{or:1,motif:1,n:13})+A.arcades(236,404,308,56,7)+A.portail(320,310,62,74)+
      A.dallage(308,.22)+`<g opacity=".22" transform="matrix(1 0 0 -.45 0 446)">${A.dome(320,254,58,{or:1})}${A.minaret(188,304,.88)}${A.minaret(452,304,.88)}</g>`+A.palmier(44,330,.95,'#0a2350')+A.palmier(604,332,1.02,'#081d44')+A.voile,
    yoff:A=>A.ciel+A.soleil(232,226,30)+A.nuages(110,.5)+A.oiseaux(300,82,'#7a431d')+A.eau(232,{n:34})+
      `<g opacity=".55">${r2(11,i=>`<path d="M${232-16-i*2.400} ${240+i*8.500}h${32+i*5}" stroke="${A.T.lueur}" stroke-width="${2+i*.25}" stroke-linecap="round"/>`)}</g>`+
      `<path d="M640 250Q560 236 470 246Q372 256 300 282Q392 292 452 312Q520 336 640 340Z" fill="${A.T.sol[0]}"/><path d="M300 282Q392 292 452 312Q520 336 640 340" fill="none" stroke="#fff6df" stroke-width="5" opacity=".85" stroke-linecap="round"/><path d="M640 262Q560 250 480 256Q412 262 366 276" fill="none" stroke="#fff3" stroke-width="2"/>`+
      A.minaret(424,266,.82)+A.arcades(330,560,268,32,11)+A.dome(366,240,28)+A.dome(492,240,20)+A.portail(366,270,40,42)+A.palmier(536,280,.8,'#6b3c1a')+A.palmier(600,290,1.02,'#4f2a12')+
      `<g transform="translate(150 318)"><path d="M-84-10Q-60 18 8 18T96-18Q62 2 4 2T-84-10Z" fill="#5a2a12"/><path d="M-78-7Q-54 9 6 9T90-14" fill="none" stroke="#f6d27e" stroke-width="3"/><path d="M-72-3Q-50 13 6 13T84-9" fill="none" stroke="#1f7a5a" stroke-width="2.500" stroke-dasharray="9 6"/><path d="M-18 2V-62M-18-58Q26-44 34-6L-18-2" fill="#fff0cc" stroke="#5a2a12" stroke-width="2.500" opacity=".95"/></g>`+
      `<path d="M0 344Q60 332 120 344T240 344T360 346T480 350T640 348V360H0Z" fill="#fff4d6" opacity=".5"/>`+A.voile,
    porokhane:A=>A.ciel+A.etoiles(16,70)+A.soleil(320,232,22)+A.nuages(112,.42)+A.oiseaux(410,84,'#5a1c36')+
      A.lointain(0,'M0 304V282Q90 266 180 276T360 270T520 276T640 266V304Z',.5)+
      A.minaret(230,300,.72)+A.minaret(410,300,.72)+A.arcades(120,520,304,38,15)+A.dome(320,268,40,{motif:1})+A.dome(262,274,18)+A.dome(378,274,18)+A.portail(320,306,54,56)+A.dallage(304,.3)+
      /* Le baobab */`<g transform="translate(92 322)"><path d="M-34 2Q-24-30-27-64Q-30-86-50-98Q-66-106-84-106Q-60-98-48-88Q-66-92-78-86Q-54-84-42-70Q-36-60-36-74Q-44-112-58-130Q-36-116-24-92Q-22-122-34-150Q-14-128-8-96Q-2-130 8-158Q10-128 6-98Q20-124 42-140Q26-116 20-92Q40-112 68-114Q42-102 30-84Q50-92 72-86Q48-80 34-64Q26-30 38 2Z" fill="#3a1024"/><path d="M-20 0Q-14-34-18-70M2 0Q0-40 0-84M20 0Q14-34 18-66" stroke="#5e2338" stroke-width="2" fill="none" opacity=".7"/>${r2(34,i=>{const a=Math.PI*(1.02+.96*((i*.618034)%1)),d=.62+.38*((i*.754877)%1);return `<circle cx="${(-4+Math.cos(a)*84*d).toFixed(1)}" cy="${(-92+Math.sin(a)*70*d).toFixed(1)}" r="${(6+i%4*2.2).toFixed(1)}" fill="${['#6d3345','#5a2539','#83434f'][i%3]}"/>`})}</g>`+
      /* Le puits */`<g transform="translate(512 326)"><ellipse cy="-26" rx="40" ry="9" fill="#2c0a1c"/><path d="M-40-26V6Q0 22 40 6V-26Q0-10-40-26Z" fill="${A.g('m')}"/>${r2(3,j=>`<path d="M-40 ${-16+j*9}Q0 ${j*9} 40 ${-16+j*9}" fill="none" stroke="${A.T.pierre[2]}" stroke-width="1.200" opacity=".6"/>`)}<path d="M-40-26Q0-10 40-26" fill="none" stroke="${A.T.pierre[0]}" stroke-width="4"/><path d="M-30-24V-74M30-24V-74M-36-72H36" stroke="#4d1c30" stroke-width="5" stroke-linecap="round"/><path d="M0-72V-34" stroke="#f3d6b0" stroke-width="1.600"/><path d="M-7-36H7L5-24H-5Z" fill="#c98a35"/><circle cy="-72" r="6" fill="#7a3046"/></g>`+A.voile,
    nimjat:A=>A.ciel+A.etoiles(46,130)+A.lune(150,66,15)+A.soleil(400,252,20,{sans:1})+
      A.dunes([['M0 280Q90 238 200 262T420 246T640 262V360H0Z',A.T.loin,.75]])+A.carre(372,262,.5)+A.arcades(300,352,262,20,4)+A.dome(326,244,12)+
      A.dunes([['M0 296Q130 250 270 284T540 270T640 282V360H0Z','#c98a4c'],['M0 296Q130 250 270 284Q180 280 110 306T0 318Z','#8a5231',.55]])+
      /* L'acacia */`<g transform="translate(520 296)" fill="#33203a"><path d="M-3 0Q2-34-6-58L-28-78M-3-40 18-76M-5-58 2-80" stroke="#33203a" stroke-width="5" fill="none"/><path d="M-74-78Q-52-98-16-92Q18-104 62-84Q74-76 48-74Q8-68-30-72Q-66-68-74-78Z"/><path d="M-50-90Q-14-108 34-96Q10-90-50-90Z" fill="#4c3350"/></g>`+
      /* Les tentes */[[214,318,1.08],[352,308,.68]].map(([x,y,k])=>A.pose(x,y,k,`<ellipse cy="2" rx="120" ry="9" fill="#0003"/><path d="M-112 0Q-62-24-46-58Q-40-70-26-60Q-4-48 12-66Q22-76 34-60Q52-22 112 0Z" fill="#fff0d2"/><path d="M12-66Q22-76 34-60Q52-22 112 0H34Q26-36 12-66Z" fill="#c99a68"/><path d="M-112 0Q-62-24-46-58Q-40-70-26-60Q-44-26-62 0Z" fill="#e3c08e"/><path d="M-24 0Q-18-34 0-46Q18-34 24 0Z" fill="#7a3d1e"/><path d="M-15 0Q-10-26 0-36Q10-26 15 0Z" fill="#ffcf72"/><path d="M-104-3Q-60-14-24-6M24-6Q62-14 104-3" stroke="#8c3b3b" stroke-width="4" fill="none"/><path d="M-100-6Q-60-19-30-14M30-14Q60-19 100-6" stroke="#1d6a5a" stroke-width="2.500" fill="none" stroke-dasharray="7 5"/><path d="M-36-64V-78M24-70V-84" stroke="#5a3218" stroke-width="3"/><path d="M-112 0l-22 8M112 0l22 8" stroke="#5a3218" stroke-width="1.600"/>`)).join('')+
      A.dunes([['M0 330Q150 306 320 330T640 318V360H0Z','#9a5c34'],['M0 344Q190 326 370 346T640 336V360H0Z','#6d3d27']])+
      `<g stroke="#ffdca0" opacity=".25" fill="none">${r2(6,i=>`<path d="M${40+i*100} ${334+i%2*5}q26-6 58 0"/>`)}</g>`+A.voile,
    tombouctou:A=>{
      const T=A.T,tour=(x,y,k)=>A.pose(x,y,k,`<path d="M-46 0Q-34-92-20-164Q-12-182 0-190Q12-182 20-164Q34-92 46 0Z" fill="${A.g('m')}"/><path d="M8 0Q14-96 6-186Q14-180 20-164Q34-92 46 0Z" fill="${T.pierre[2]}" opacity=".38"/>${r2(7,j=>r2(5-Math.floor(j/3),i=>{const n=5-Math.floor(j/3),l=36-j*3.700,xx=n<2?0:-l+i*2*l/(n-1);return `<path d="M${xx} ${-24-j*20}h${xx<0?-9:9}" stroke="#5a3318" stroke-width="3.200" stroke-linecap="round"/>`}))}${r2(6,j=>`<path d="M${-40+j*4} ${-20-j*25}Q0 ${-14-j*25} ${40-j*4} ${-20-j*25}" stroke="${T.pierre[0]}" stroke-width="1.200" fill="none" opacity=".4"/>`)}<path d="M0-190V-204" stroke="#5a3318" stroke-width="2.500"/><ellipse cy="-208" rx="4" ry="5.500" fill="#fff6dd"/>`);
      const contrefort=(x,y,h,l=13)=>`<path d="M${x-l/2} ${y}Q${x-l*.42} ${y-h*.7} ${x-l*.2} ${y-h}Q${x} ${y-h-9} ${x+l*.2} ${y-h}Q${x+l*.42} ${y-h*.7} ${x+l/2} ${y}Z" fill="${A.g('m')}"/>`;
      return A.ciel+A.soleil(320,190,22)+A.nuages(92,.4)+A.oiseaux(120,74,'#5a4a34')+A.dunes([['M0 292Q110 258 240 274T470 262T640 276V360H0Z',T.loin,.7]])+
        `<path d="M120 304V262H214V304ZM448 304V256H556V304Z" fill="${A.g('h')}" opacity=".85"/>${r2(5,i=>A.arc(138+i*18,304,8,18,T.nuit))}${r2(6,i=>A.arc(462+i*17,304,8,18,T.nuit))}`+
        tour(480,300,.62)+`<path d="M176 306V246H464V306Z" fill="${A.g('h')}"/><path d="M176 252H464" stroke="${T.pierre[0]}" stroke-width="2" opacity=".6"/>`+tour(320,300,1)+
        r2(15,i=>i>5&&i<9?'':contrefort(184+i*19.400,306,72))+r2(12,i=>i>4&&i<7?'':`<path d="M${193+i*23} 270h-6M${193+i*23} 286h-6" stroke="#5a3318" stroke-width="2.600" stroke-linecap="round"/>`)+
        `<path d="M296 306V262Q296 246 320 240Q344 246 344 262V306Z" fill="${T.pierre[1]}"/>`+A.arc(320,306,26,48,T.nuit)+`<path d="M309 306V280M331 306V280M309 292H331" stroke="#a86a36" stroke-width="2"/>`+
        A.dunes([['M0 306H640V360H0Z',A.g('s')],['M0 322Q160 304 330 324T640 314V360H0Z','#b98149',.75],['M0 342Q210 326 400 346T640 338V360H0Z','#84542f',.8]])+
        A.palmier(70,326,.9,'#4c4a22')+A.palmier(104,320,.62,'#6a6230')+A.palmier(594,322,.78,'#4c4a22')+A.voile},
    fes:A=>{
      const T=A.T,maison=(x,y,l,h,i)=>`<path d="M${x} ${y}V${y-h}H${x+l}V${y}Z" fill="${i%3?T.pierre[1]:T.pierre[0]}"/><path d="M${x+l*.66} ${y}V${y-h}H${x+l}V${y}Z" fill="${T.pierre[2]}" opacity=".35"/><path d="M${x} ${y-h}H${x+l}" stroke="${T.pierre[0]}" stroke-width="2"/>${r2(1+i%2,j=>A.arc(x+l*.3+j*l*.3,y-h*.42,4.500,9,T.nuit))}`;
      const toit=(x,y,l,h)=>`<path d="M${x-l/2} ${y}L${x-l*.16} ${y-h}H${x+l*.16}L${x+l/2} ${y}Z" fill="${A.g('t')}"/>${r2(11,i=>`<path d="M${x-l*.16+i*l*.032} ${y-h}L${x-l/2+i*l*.1} ${y}" stroke="${T.toit[0]}" stroke-width="1" opacity=".6"/>`)}<path d="M${x-l/2-2} ${y}H${x+l/2+2}" stroke="${T.pierre[0]}" stroke-width="3"/>`;
      return A.ciel+A.soleil(320,176,20)+A.nuages(94,.45)+A.oiseaux(420,76,'#15555c')+
        `<path d="M0 262Q70 206 150 232T300 212T460 226T640 196V320H0Z" fill="${T.loin}" opacity=".5"/><path d="M0 276Q110 236 220 254T440 246T640 236V320H0Z" fill="${T.loin}" opacity=".8"/>`+
        r2(17,i=>maison(6+i*38,304,40,34+(i*29)%34,i))+A.carre(150,300,.56)+A.carre(520,298,.5)+
        toit(236,262,76,26)+`<path d="M200 304V262H272V304Z" fill="${A.g('h')}"/>`+r2(4,i=>A.arc(212+i*16.500,304,11,28,T.nuit))+toit(410,262,76,26)+`<path d="M374 304V262H446V304Z" fill="${A.g('h')}"/>`+r2(4,i=>A.arc(386+i*16.500,304,11,28,T.nuit))+
        A.carre(320,306,1.16)+r2(12,i=>i>3&&i<8?'':maison(-4+i*55,322,56,24+(i*17)%14,i+1))+`<path d="M0 320H640V360H0Z" fill="${A.g('s')}"/>`+
        `<path d="M0 346V322H640V346Z" fill="${T.pierre[1]}"/><path d="M0 346V336H640V346Z" fill="${T.pierre[2]}" opacity=".4"/>${A.creneaux(0,640,323,46,T.pierre[1])}`+A.portail(320,348,56,46)+`<path d="M0 346H640V360H0Z" fill="${T.sol[1]}"/>`+A.palmier(88,344,.7,'#0d4a48')+A.palmier(566,346,.8,'#0a3f40')+A.voile},
    tus:A=>A.ciel+A.etoiles(40,150)+A.lune(336,70,19)+`<circle cx="320" cy="250" r="200" fill="${A.g('r')}"/>`+
      A.lointain(0,'M0 300V262Q90 236 170 252T330 238T500 250T640 232V300Z',.5)+
      A.rond(196,292,.9)+A.rond(470,292,.9)+A.arcades(40,600,300,54,14)+A.dome(400,250,38,{motif:1})+A.portail(400,302,76,78)+A.dallage(300,.22)+
      /* Le livre ouvert, sur son pupitre */`<g transform="translate(262 322)"><ellipse cy="16" rx="118" ry="12" fill="#0005"/><path d="M-62 22 38-28M62 22-38-28" stroke="#4a1c16" stroke-width="11" stroke-linecap="round"/><path d="M-62 22 38-28M62 22-38-28" stroke="#a7652f" stroke-width="6" stroke-linecap="round"/>
        <path d="M-108-46Q-54-78 0-46Q54-78 108-46V-36Q54-66 0-36Q-54-66-108-36Z" fill="#7c2d24"/><path d="M-102-50Q-52-80 0-50V-112Q-52-142-102-112Z" fill="#fff6dc"/><path d="M102-50Q52-80 0-50V-112Q52-142 102-112Z" fill="#f3e0b6"/><path d="M0-50V-112" stroke="#b98a4e" stroke-width="2"/>
        ${r2(7,i=>`<path d="M-92 ${-62-i*7.300}Q-50 ${-88-i*7.300}-12 ${-64-i*7.300}" stroke="#7a4a2a" stroke-width="1.700" stroke-dasharray="${11+i%3*5} 3 ${6+i%2*4} 3" fill="none" opacity=".75"/><path d="M92 ${-62-i*7.300}Q50 ${-88-i*7.300} 12 ${-64-i*7.300}" stroke="#7a4a2a" stroke-width="1.700" stroke-dasharray="${8+i%2*6} 3 ${12-i%3*3} 3" fill="none" opacity=".7"/>`)}
        <path d="M-96-58Q-52-84-7-58V-106Q-52-134-96-108ZM96-58Q52-84 7-58V-106Q52-134 96-108Z" fill="none" stroke="#c99a45" stroke-width="1.800"/><path d="M14-42Q22-16 14 6L22 0 28 8Q34-18 26-44Z" fill="#b3312f"/></g>`+A.voile,
    bagdad:A=>A.ciel+A.etoiles(44,140)+A.lune(320,58,16)+`<circle cx="320" cy="222" r="220" fill="${A.g('r')}"/>`+
      A.lointain(0,'M0 268V244H40V232H74V246H120L132 226L144 246H196V236H640V268Z',.55)+
      A.rond(210,270,.92)+A.rond(430,270,.92)+A.arcades(96,544,272,38,17)+A.dome(320,236,52,{motif:1,n:13})+A.dome(246,240,20,{or:1})+A.dome(394,240,20,{or:1})+A.portail(320,274,64,62)+
      `<path d="M60 272H580V280H60Z" fill="${A.T.pierre[2]}"/>`+A.eau(280,{n:22})+`<g opacity=".3" transform="matrix(1 0 0 -.5 0 414)">${A.dome(320,236,52,{motif:1})}${A.rond(210,270,.92)}${A.rond(430,270,.92)}<path d="M96 272V234H544V272Z" fill="${A.T.pierre[1]}"/></g>`+
      `<g opacity=".7">${r2(12,i=>`<path d="M${250+(i*53)%150} ${288+i*5}h${14+i*3}" stroke="#ffdf98" stroke-width="1.600" stroke-linecap="round"/>`)}</g>`+
      `<g transform="translate(500 322)"><path d="M-46-2Q-28 14 4 14T52-10Q30 2 2 2T-46-2Z" fill="#2a1a26"/><path d="M2 0V-56M2-54Q34-40 40-8L2-4Z" fill="#fbe3b8" stroke="#2a1a26" stroke-width="2.500"/></g>`+
      A.palmier(56,288,1.02,'#0b2a44')+A.palmier(96,284,.7,'#12405c')+A.palmier(588,290,1.1,'#0a2740')+A.voile,
    souk:A=>{
      const T=A.T,n=6,arche=i=>{const u=i/(n-1),l=600-470*u,h=380-236*u,y=372-78*u;return `<path d="M${320-l/2-60} ${y+20}V-30H${320+l/2+60}V${y+20}H${320+l/2}V${y-h*.52}C${320+l/2} ${y-h*.8} ${320+l*.14} ${y-h*.88} 320 ${y-h}C${320-l*.14} ${y-h*.88} ${320-l/2} ${y-h*.8} ${320-l/2} ${y-h*.52}V${y+20}Z" fill="${['#2f1430','#4b2036','#6d3238','#8f4a3a','#b0673f','#cf8a4c'][i]}"/><path d="M${320+l/2} ${y}V${y-h*.52}C${320+l/2} ${y-h*.8} ${320+l*.14} ${y-h*.88} 320 ${y-h}C${320-l*.14} ${y-h*.88} ${320-l/2} ${y-h*.8} ${320-l/2} ${y-h*.52}V${y}" fill="none" stroke="${T.pierre[0]}" stroke-width="${3.400-u*2}" opacity="${.35+u*.45}"/>${r2(9,j=>{const a=Math.PI*(1.12+j*.095);return `<circle cx="${320+Math.cos(a)*l*.56}" cy="${y-h*.42+Math.sin(a)*h*.52}" r="${3.600-u*2.300}" fill="${T.pierre[0]}" opacity=".35"/>`})}`};
      const lampe=(x,y,k)=>A.pose(x,y,k,`<path d="M0-90V-34" stroke="#f3cf83" stroke-width="1.500"/><circle r="62" fill="${A.g('r')}"/><path d="M-6-34H6L14-22Q24-4 12 14L6 22H-6L-12 14Q-24-4-14-22Z" fill="#ffdf90" stroke="#a8662a" stroke-width="2"/><path d="M-14-22H14M-19-4H19M-12 14H12M0-34V22M-7-22Q-12-4-5 14M7-22Q12-4 5 14" stroke="#a8662a" stroke-width="1.300" fill="none"/><path d="M0 22V32" stroke="#f3cf83" stroke-width="2.500"/><circle cy="34" r="2.500" fill="#f3cf83"/>`);
      const soie=(x,y,k,cs,s)=>A.pose(x,y,k,`<g transform="scale(${s} 1)">${cs.map((c,i)=>`<path d="M${-46+i*24}-112Q${-34+i*24}-104 ${-22+i*24}-112L${-18+i*24}-6Q${-34+i*24} 6 ${-50+i*24}-6Z" fill="${c}"/><path d="M${-40+i*24}-108L${-42+i*24}-2M${-32+i*24}-107L${-32+i*24} 0M${-26+i*24}-109L${-23+i*24}-3" stroke="#fff" stroke-width="1.200" opacity=".28"/>`).join('')}<path d="M-56-114H34" stroke="#5a2a1c" stroke-width="5" stroke-linecap="round"/>${cs.map((c,i)=>`<ellipse cx="${-44+i*26}" cy="16" rx="14" ry="9" fill="${c}"/><ellipse cx="${-44+i*26}" cy="16" rx="6" ry="3.600" fill="#fff5" />`).join('')}<path d="M-64 26H42V34H-64Z" fill="#4a2218"/></g>`);
      return A.ciel+`<circle cx="320" cy="236" r="150" fill="${A.g('l')}"/>`+A.pose(320,292,.5,A.dome(0,-20,46,{or:1})+A.rond(-78,8,.8)+A.rond(78,8,.8)+A.arcades(-110,110,8,34,9))+
        r2(n,i=>arche(n-1-i))+`<path d="M0 366L254 292H386L640 366Z" fill="${A.g('s')}"/><g stroke="#ffd99a" opacity=".2">${r2(9,i=>`<path d="M${262+i*14.500} 293L${-40+i*90} 362"/>`)}${[300,311,326,346].map(y=>`<path d="M0 ${y}H640"/>`).join('')}</g>`+
        soie(206,318,.62,['#c0392f','#e0a23a','#1f7f72','#7d3a7a'],1)+soie(434,318,.62,['#2b6cb0','#d9574b','#eec25a','#2d8a63'],-1)+soie(96,352,1.1,['#8d2f56','#d9902f','#1c6a6a','#b23a34'],1)+soie(544,352,1.1,['#1c6a6a','#c9542f','#e7b64c','#6a3a86'],-1)+
        lampe(320,120,.72)+lampe(236,112,.95)+lampe(404,112,.95)+lampe(140,92,1.250)+lampe(500,92,1.250)+A.voile},
    bassora:A=>{
      const T=A.T;
      return A.ciel+A.etoiles(52,190)+`<circle cx="392" cy="92" r="130" fill="${A.g('r')}"/><circle cx="392" cy="92" r="30" fill="#fff3cd"/><circle cx="402" cy="84" r="6" fill="#ead9a4" opacity=".6"/><circle cx="384" cy="102" r="4" fill="#ead9a4" opacity=".6"/>`+
        A.lointain(0,'M0 252V240H640V252Z',.6)+[190,222,262,292,360,392,440,470].map((x,i)=>A.palmier(x,252,.42+(i*7%4)*.07,'#0e3f4b')).join('')+A.eau(250,{n:30})+`<g opacity=".7">${r2(10,i=>`<path d="M${392-10-i*2} ${258+i*8}h${20+i*4}" stroke="#fff0c0" stroke-width="2" stroke-linecap="round"/>`)}</g>`+
        `<g transform="translate(262 290) scale(.8)"><path d="M-46-2Q-28 14 4 14T52-10Q30 2 2 2T-46-2Z" fill="#0a1a2c"/><path d="M2 0V-60M2-58Q34-42 40-8L2-4Z" fill="#c9d6c4" stroke="#0a1a2c" stroke-width="2.500"/></g>`+
        /* La fenêtre et la lampe */`<path fill-rule="evenodd" d="M0 0H640V360H0ZM164 316V150C164 84 252 74 320 22C388 74 476 84 476 150V316Z" fill="#2a1a24"/><path fill-rule="evenodd" d="M0 0H640V360H0ZM164 316V150C164 84 252 74 320 22C388 74 476 84 476 150V316Z" fill="url(#${A.id}q)" opacity=".5"/>
        <path d="M164 316V150C164 84 252 74 320 22C388 74 476 84 476 150V316" fill="none" stroke="#f0c878" stroke-width="5"/><path d="M150 316V148C150 72 244 62 320 6C396 62 490 72 490 148V316" fill="none" stroke="#c9954a" stroke-width="1.800"/>
        <path d="M96 316H544V338H96Z" fill="#8a5a3a"/><path d="M96 316H544V322H96Z" fill="#d8a868"/><path d="M0 338H640V360H0Z" fill="#170f1c"/>
        <circle cx="320" cy="238" r="120" fill="${A.g('r')}"/><path d="M320 22V150" stroke="#f0c878" stroke-width="2"/>
        <g transform="translate(320 150)"><path d="M0 0-26 34M0 0 26 34M0 0V34" stroke="#f0c878" stroke-width="1.500"/><path d="M-30 34H30L24 42H-24Z" fill="${A.g('o')}"/><path d="M-24 42Q-44 72-20 92H20Q44 72 24 42Z" fill="#ffe9ad" opacity=".9"/><path d="M-24 42Q-44 72-20 92H20Q44 72 24 42M-10 42Q-20 70-8 92M10 42Q20 70 8 92M-34 66H34" fill="none" stroke="#a86a2a" stroke-width="1.800"/><path d="M0 84Q-10 72 0 54Q10 72 0 84Z" fill="#ff9e3d"/><path d="M0 82Q-5 74 0 64Q5 74 0 82Z" fill="#fff6c8"/><path d="M-20 92H20L10 104H-10Z" fill="${A.g('o')}"/><path d="M0 104V116" stroke="#f0c878" stroke-width="3"/><circle cy="119" r="3.500" fill="#f0c878"/></g>`+A.voile}
  };


  function scene(nom){
    const A=atelier(nom),corps=VUES[nom](A);
    const etoile=`<pattern id="${A.id}q" width="54" height="54" patternUnits="userSpaceOnUse"><path d="M27 0 46.100 7.900 54 27 46.100 46.100 27 54 7.900 46.100 0 27 7.900 7.900ZM7.900 7.900H46.100V46.100H7.900ZM27 0 54 27 27 54 0 27Z" fill="none" stroke="#e8c27a" stroke-width="1"/></pattern>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">${A.defs.replace('</defs>',etoile+'</defs>')}${corps}</svg>`;
  }
  /* L'ornement d'angle : une moitié, puis son reflet par rapport à la diagonale. */
  const demi=`<path d="M4 100V34C4 16 16 4 34 4" fill="none" stroke-width="2.200"/><path d="M12 100V44C12 24 24 12 44 12" fill="none" stroke-width="1"/>
    <path d="M12 84C22 82 30 74 30 62C30 52 20 48 16 54C13 60 20 64 23 60M30 62C34 48 46 44 52 50C56 55 50 62 45 58" fill="none" stroke-width="2.200" stroke-linecap="round"/>
    <path d="M12 84C6 78 6 70 12 66C16 72 16 78 12 84ZM26 74C34 74 38 80 36 88C28 88 24 82 26 74ZM30 62C24 58 24 50 30 46C35 51 35 57 30 62ZM40 47C38 40 42 34 49 34C50 41 46 46 40 47Z"/>`;
  const coin=`<g fill="currentColor" stroke="currentColor" stroke-width="0">${demi}<g transform="matrix(0 1 1 0 0 0)">${demi}</g><path d="M20 20C30 18 38 24 40 40C24 38 18 30 20 20Z"/><circle cx="17" cy="17" r="2.600"/></g>`;
  const coins=`<span class="pt-coins" aria-hidden="true">${r(4,()=>`<svg viewBox="0 0 104 104">${coin}</svg>`)}</span>`;
  /* La rosace à huit pétales, signe des rubriques du patrimoine et des œuvres. */
  const rosace=(taille=46)=>`<svg class="pt-rosace" viewBox="-50 -50 100 100" width="${taille}" height="${taille}" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round" aria-hidden="true">${r(8,i=>`<g transform="rotate(${i*45})"><path d="M0-15C11-24 12-34 0-48C-12-34-11-24 0-15Z"/><path d="M0-20C5-26 5-32 0-39C-5-32-5-26 0-20Z" fill="currentColor" stroke="none" opacity=".35"/></g>`)}${r(8,i=>`<path transform="rotate(${i*45+22.5})" d="M0-13C7-19 8-27 0-37C-8-27-7-19 0-13Z" stroke-width="1.700"/>`)}<path d="M0-13 3.700-3.700 13 0 3.700 3.700 0 13-3.700 3.700-13 0-3.700-3.700Z" fill="currentColor"/></svg>`;
  return {scene,coins,rosace,noms:Object.keys(VUES),fonce:n=>TEINTES[n].fonce};
})();
if(typeof module==='object'&&module.exports)module.exports=PatrimoineScenes;
