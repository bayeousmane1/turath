/* Original vector scene and line icons. No remote images, network fonts or tracking. */
const TurathArt = (() => {
  const paths = {
    home:'M3 11 12 3l9 8v10h-6v-7H9v7H3z',
    qibla:'M12 3l8 3.5v10L12 20.500 4 16.500v-10zM4 6.500l8 3.500 8-3.500M4 10l8 3.500 8-3.500M12 10v10.500',
    kamil:'M12 1.500l3 3.500h4v4l3.500 3-3.500 3v4h-4l-3 3.500-3-3.500H5v-4L1.500 12 5 9V5h4zM8.200 12.200l2.700 2.700 5-5.500',
    seance:'M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 13h5M8 16.500h8',
    quran:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14M5 9h3m8 0h3',
    library:'M4 4h3v16H4zm6 0h3v16h-3zm6 1 3-1 3 15-3 1zM4 8h3m3 8h3',
    live:'M2 10v4m4-8v12m4-15v18m4-14v10m4-12v14m4-9v4',
    casque:'M4.5 14.5v-2.5a7.5 7.5 0 0 1 15 0v2.5M4.5 14.5a2 2 0 0 1 2-2h1v7h-1a2 2 0 0 1-2-2zM19.5 14.5a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2z',
    douas:'M6 3.5h10.5a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H6zM9 3.5v17M18 10h2.5v4H18M12 9h3.5M12 12.5h3.5',
    mosquee:'M3 20.5h18M5 20.5V8.5l1.5-3 1.5 3v12M16 20.5v-12l1.5-3 1.5 3v12M8 20.5v-6.8c0-2.4 1.8-3.5 4-5.7 2.2 2.2 4 3.3 4 5.7v6.8M10.5 20.5v-3a1.5 1.5 0 0 1 3 0v3',
    calendrier:'M7 3v3M17 3v3M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 9h16M14.8 15.4a2.9 2.9 0 0 1-3.5-3.5 2.9 2.9 0 1 0 3.5 3.5z',
    qasaid:'M12 2.200l2.900 2.900H19v4.100L21.800 12 19 14.900V19h-4.100L12 21.800 9.100 19H5v-4.100L2.200 12 5 9.100V5h4.100zM9 10.600v2.800M12 8.300v7.400M15 10v4',
    audio:'M3 16v-4a9 9 0 0 1 18 0v4M3 13h4v7H5a2 2 0 0 1-2-2zm18 0h-4v7h2a2 2 0 0 0 2-2z',
    circle:'M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM6 20v-1a6 6 0 0 1 12 0v1zM5 6a3 3 0 0 0 0 6m14-6a3 3 0 0 1 0 6M2 19v-2q0-2 3-3m17 5v-2q0-2-3-3',
    moon:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Zm-3-11v6m-3-3h6',
    more:'M3 5h18M3 12h13M3 19h18',
    close:'M5 5l14 14m0-14L5 19',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    star:'M12 1l3 4h4v4l4 3-4 3v4h-4l-3 4-3-4H5v-4l-4-3 4-3V5h4zm0 6 5 5-5 5-5-5z',
    arrow:'M4 12h16m-6-6 6 6-6 6',
    back:'M20 12H4m6-6-6 6 6 6',
    practice:'M19 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM12 4v1m0 12v4m-7-10h1m12 0h1m-2-5-1 1M7 6l1 1m8 8 1 1m-9-1-1 1m4 6h2',
    notes:'M4 20h4L21 7l-4-4L4 16zM14 6l4 4M12 20h9',
    archive:'M3 4h18v4H3zm2 4v12h14V8m-9 4h4',
    saved:'M6 3h12v18l-6-4-6 4z',
    loop:'M3 10V8c0-2 1-3 3-3h14m-4-3 4 3-4 3M21 14v2c0 2-1 3-3 3H4m4 3-4-3 4-3',
    pdf:'M6 2h8l5 5v15H6zM14 2v6h5M9 12h7m-7 4h5',
    compass:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM8 16l2-6 6-2-2 6z',
    external:'M14 4h6v6M20 4 9 15M9 5H4v15h15v-5',
    play:'M8 5v14l11-7z',
    pause:'M8 5v14M16 5v14',
    arche:'M4 21V12c0-4 4-6 8-10 4 4 8 6 8 10v9M8.500 21v-7c0-2 1.500-3 3.500-5 2 2 3.500 3 3.500 5v7M2 21h20',
    page:'M6 3h12v18H6zM9.500 7.500h5m-5 4.500h5m-5 4.500h3',
    apprendre:'M12 4 1.500 9 12 14l10.500-5zM6 11.500V17c3 3 9 3 12 0v-5.500M22.500 9v6.500',
    oreille:'M7 9a5 5 0 0 1 10 0c0 4-4 4.500-4 8a3 3 0 0 1-5.500 1.500M10 9a2 2 0 0 1 4 0c0 2-2 2-2 4',
    loupe:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6M10 7v6M7 10h6',
    famille:'M9.500 7.500a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm11 1.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0ZM1 20v-1a5.500 5.500 0 0 1 11 0v1zm13.500 0H23v-1.500a4.300 4.300 0 0 0-8-2.200',
    reglages:'M3 7h9.500m5 0H21M3 17h3.500m5 0H21M17.500 7a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0Zm-6 10a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0Z',
    garder:'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4',
    ouvrir:'M12 15V3M7 8l5-5 5 5M4 17v4h16v-4',
    coche:'M5 13l5 5L19 7',
    plus:'M12 5v14M5 12h14',
    moins:'M5 12h14',
    copier:'M9 9h11v11H9zM5 15H4V4h11v1',
    partager:'M18 8a3 3 0 1 0-3-3 3 3 0 0 0 3 3ZM6 15a3 3 0 1 0-3-3 3 3 0 0 0 3 3Zm12 7a3 3 0 1 0-3-3 3 3 0 0 0 3 3ZM8.600 13.500l6.800 4M15.400 6.500l-6.800 4',
    corbeille:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6',
    recul:'M4 12a8 8 0 1 0 3-6.200M7 2v4h4',
    photo:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    coller:'M9 3h6v4H9zM9 5H5v16h14V5h-4M9 12h6m-6 4h4',
    texte:'M2 19 8 5l6 14M4 14.500h8M16 19l3-8 3 8m-5-2.700h4',
    micro:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4m-4 0h8',
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v6M12 7v.500',
    avant:'M18 5v14L8 12zM6 5v14',
    apres:'M6 5v14l10-7zM18 5v14',
    carte:'M9 4 3 6.500v14L9 18l6 2.500 6-2.500V4l-6 2.500zM9 4v14m6-11.500v14'
  };
  const icon = (name,size=22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.star}"/></svg>`;
  const repeat = (n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const seal = `<svg viewBox="-25 -25 50 50" width="43" height="43" fill="none" stroke="currentColor" aria-hidden="true">${repeat(8,i=>`<path transform="rotate(${45*i})" d="M0-23 7-10 0 1-7-10Z M0-18 3-10 0-5-3-10Z"/>`)}<circle r="4" fill="currentColor"/></svg>`;
  // A skyline inspired by the minarets of Touba, not an architectural survey.
  function skyline(id) {
    const grad=name=>`url(#${id}-${name})`;
    const windows = (n,x,y,w,h,step,color)=>repeat(n,i=>`<path transform="translate(${x+i*step} ${y}) scale(${w/10} ${h/20})" d="M0 20V6Q0 3 5 0Q10 3 10 6V20Z" fill="${color}"/>`);
    function tower(x,y,k){
      return `<g transform="translate(${x} ${y}) scale(${k})">
        <path d="M0 0V30" stroke="#f8d793" stroke-width="1.6"/><circle cy="17" r="3" fill="#f3c175"/>
        <path d="M-9 42Q-12 33 0 22Q12 33 9 42Z" fill="${grad('tile')}"/>
        <path d="M-9 42H9V84H-9ZM-14 85H14L18 186H-18ZM-20 186H20L25 345H-25Z" fill="${grad('stone')}"/>
        ${windows(3,-7,50,3,20,5,'#155552')}
        ${windows(4,-11,110,4,43,6,'#11514d')}
        ${windows(4,-16,212,5,64,9,'#17413f')}
        ${[42,74,85,96,164,177,186,197,288].map((h,i)=>{const a=i<1?11:i<4?17:24;return `<path d="M-${a} ${h}h${2*a}l-4 5h-${a*2-8}Z" fill="${i%2?'#f5d399':'#825d3e'}"/>`}).join('')}
        <path d="M-17 72H17V79H-17ZM-24 166H24V175H-24Z" fill="none" stroke="#e9c28f" stroke-width="2"/>
        ${repeat(11,i=>`<path d="M${i*3-15} 72v7M${i*4.4-22} 166v9" stroke="#efbc7b" stroke-width="1.5"/>`)}
      </g>`;
    }
    function dome(x,y,k) {
      return `<g transform="translate(${x} ${y}) scale(${k})">
        <path d="M0-102V-74" stroke="#996634" stroke-width="2"/><circle cy="-89" r="4" fill="#df9c50"/>
        <path d="M-60-8C-59-52-30-62 0-80C30-62 59-52 60-8Z" fill="${grad('tile')}"/>
        ${repeat(11,i=>`<path d="M0-80Q${(i-5)*10}-55 ${(i-5)*11}-8" stroke="#f6d990" stroke-width="1.1" opacity=".52" fill="none"/>`)}
        <path d="M-61-10H61V55H-61Z" fill="${grad('stone')}"/><path d="M-64-10H64M-64-3H64M-64 29H64" stroke="#ffd99d" stroke-width="3"/>
        ${windows(10,-56,2,7,21,11.8,'#285858')}</g>`;
    }
    const palm=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})" fill="#0b3436">
      <path d="M-6 130Q5 50 0 0Q14 61 5 130Z"/>${repeat(9,i=>`<g transform="rotate(${i*34-135})"><path d="M0 3Q4-52 69-45Q19-36 0 3"/>${repeat(13,j=>`<path d="M${j*4+10} ${-19-j*2}l${2+j/3} 12 -1-15Z"/>`)}</g>`)}
    </g>`;
    return `<svg class="t-landscape" viewBox="0 0 760 398" preserveAspectRatio="xMaxYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="${id}-sky" x2="0" y2="1"><stop stop-color="#104c50"/><stop offset=".36" stop-color="#659586"/><stop offset=".69" stop-color="#f8c580"/><stop offset="1" stop-color="#915f41"/></linearGradient>
        <linearGradient id="${id}-stone"><stop stop-color="#fff5c9"/><stop offset=".4" stop-color="#f0c687"/><stop offset=".42" stop-color="#b8814e"/><stop offset=".78" stop-color="#c9945d"/><stop offset=".8" stop-color="#705c45"/><stop offset="1" stop-color="#855c42"/></linearGradient>
        <linearGradient id="${id}-tile"><stop stop-color="#f9d597"/><stop offset=".26" stop-color="#65a38d"/><stop offset=".57" stop-color="#207267"/><stop offset="1" stop-color="#083f42"/></linearGradient>
        <radialGradient id="${id}-glow"><stop stop-color="#fff7b6" stop-opacity=".85"/><stop offset="1" stop-color="#ffbf6a" stop-opacity="0"/></radialGradient>
        <linearGradient id="${id}-shade"><stop stop-color="#092f2e"/><stop offset=".28" stop-color="#092f2e" stop-opacity=".82"/><stop offset=".62" stop-color="#083333" stop-opacity="0"/></linearGradient>
        <linearGradient id="${id}-ground" x2="0" y2="1"><stop stop-color="#bb895d"/><stop offset="1" stop-color="#104342"/></linearGradient>
        <pattern id="${id}-stars" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M32 0 55 9 64 32 55 55 32 64 9 55 0 32 9 9ZM9 9H55V55H9ZM32 0 64 32 32 64 0 32Z" fill="none" stroke="#fff4be" stroke-width=".7"/></pattern>
      </defs>
      <path fill="${grad('sky')}" d="M0 0H760V398H0z"/>
      <circle cx="466" cy="210" r="229" fill="${grad('glow')}"/>
      ${repeat(38,i=>`<circle cx="${(i*231.5)%752}" cy="${(i*83.3)%127}" r="${i%4*.3+.4}" fill="#f5e4ad" opacity=".6"/>`)}
      <g fill="#fff1bc"><circle cx="463" cy="200" r="57"/><circle cx="463" cy="200" r="64" fill="none" stroke="#fff1bc" opacity=".55"/>
        <path opacity=".36" d="M243 198Q310 186 350 188Q364 176 414 195L548 201ZM510 146L720 143Q637 123 587 138ZM440 242Q581 216 612 236L747 240Z"/>
      </g>
      ${repeat(5,i=>`<path d="M${345+(i*69)%132} ${80+i*11}q7-2 11 4q6-7 14-7" transform="rotate(-4 420 140)" stroke="#123f3d" stroke-width="2" fill="none" opacity="${1-i*.1}"/>`)}
      <path fill="#767e65" d="M0 290H244l67-42 38 15 34-17 36 7 25 18 94-24 50 2 74-23 98 9V345H0Z"/>
      ${tower(364,166,.55)}${tower(682,116,.69)}${tower(465,135,.62)}${tower(565,18,1)}
      ${dome(391,295,.57)}${dome(478,283,.81)}${dome(654,291,.76)}
      <path d="M280 282H760V365H280Z" fill="#d8ae73"/>${windows(23,285,302,15,51,21,'#385451')}
      <path d="M280 279H760M280 290H760M280 354H760" stroke="#ffdda5" stroke-width="5"/>
      ${dome(569,289,1.08)}
      <path d="M501 284H637V366H501Z" fill="${grad('stone')}"/>${windows(3,513,294,32,63,40,'#174541')}
      <path d="M494 283H644M497 288H641" stroke="#f7cf8e" stroke-width="4"/>
      ${tower(425,96,.82)}${tower(717,70,.9)}
      <path d="M0 354H760V398H0Z" fill="${grad('ground')}"/>
      ${repeat(19,i=>`<path d="M${i*40} 354l${(i-14)*36} 45" stroke="#ffdfae" opacity=".35"/>`)}
      <path d="M200 358H760M200 366H760M200 377H760M200 393H760" stroke="#ffdfae" opacity=".4"/>
      ${palm(325,256,.91)}${palm(766,243,1.32)}
      <path d="M0 0H760V398H0z" fill="${grad('shade')}"/>
      <path d="M0 0H320V398H0z" fill="${grad('stars')}" opacity=".085"/>
    </svg>`;
  }
  return {icon,seal,skyline};
})();
