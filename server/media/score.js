/* Millisecond positions in the original recording. Times stay independent of playback speed. */
const Score=(()=>{
  'use strict';
  const need=(valid,message)=>{if(!valid)throw Error(message)};
  const bound=(n,min,max)=>Math.max(min,Math.min(n,max));
  const minSpan=80;
  function clock(ms,full=false){
    const t=Math.max(0,Math.round(ms)),two=n=>String(n).padStart(2,'0');
    const before=(full||t>=3600000?two(Math.floor(t/3600000))+':':'')+two(Math.floor(t/60000)%60)+':'+two(Math.floor(t/1000)%60);
    return full?before+'.'+String(t%1000).padStart(3,'0'):before;
  }
  function time(text){
    const m=/^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)(?:[.,](\d{1,3}))?$/.exec(String(text).trim());
    need(m&&(!m[1]||+m[2]<60),'Heure attendue en minutes et secondes, par exemple 01:23.450.');
    return ((+(m[1]||0)*60+ +m[2])*60+ +m[3])*1000+Number((m[4]||'').padEnd(3,'0'));
  }
  function check(cues,n,duration){
    need(Number.isSafeInteger(duration)&&duration>=minSpan*n&&duration<=12*3600000,'Durée incompatible avec le nombre de passages.');
    need(Array.isArray(cues)&&cues.length===n,'Il faut exactement '+n+' repères pour cette version.');
    let last=0;
    return cues.map((c,i)=>{
      need(Array.isArray(c)&&c.length===3&&Number.isSafeInteger(c[0])&&Number.isSafeInteger(c[1])&&
        c[0]>=last&&c[1]-c[0]>=minSpan&&c[1]<=duration&&['estimate','silence','manual','file'].includes(c[2]),
        'Repère '+(i+1)+' hors durée, trop court ou en chevauchement.');
      last=c[1];return c.slice();
    });
  }
  function rowAt(cues,ms){
    let left=0,right=cues.length;
    while(left<right){
      const mid=(left+right)>>>1;
      if(cues[mid][0]<=ms)left=mid+1;else right=mid;
    }
    const i=left-1;
    return i>=0&&ms<cues[i][1]?i:-1;
  }
  // 40ms RMS windows. The quiet floor is relative to each recording.
  function analyse(signal,hz){
    const hop=Math.max(1,Math.round(hz*.04)),levels=[];
    for(let i=0;i<signal.length;i+=hop){
      let sum=0;const end=Math.min(signal.length,i+hop);
      for(let j=i;j<end;j++)sum+=signal[j]*signal[j];
      levels.push(Math.sqrt(sum/(end-i)));
    }
    const sorted=levels.slice().sort((a,b)=>a-b),hi=sorted[Math.floor(.92*levels.length)]||sorted.at(-1)||0;
    const floor=sorted[Math.floor(.12*levels.length)]||0;
    const peaks=Array.from({length:Math.min(720,levels.length)},(_,i,a)=>{
      const step=levels.length/Math.min(720,levels.length);
      let peak=0;for(let j=Math.floor(i*step);j<Math.floor((i+1)*step);j++)peak=Math.max(peak,levels[j]);
      return Math.round(Math.sqrt(Math.min(1,peak/(hi||1)))*100);
    });
    const pauses=[];
    if(hi>.001){
      const threshold=Math.min(hi*.22,Math.max(floor*1.6,hi*.043));
      let start=-1;
      levels.forEach((v,i)=>{
        if(v<=threshold){if(start<0)start=i;return}
        if(start>0&&i-start>=5)pauses.push(Math.round((start+i)*hop*500/hz));
        start=-1;
      });
    }
    return {pauses,peaks};
  }
  // Interpolate between manually locked anchors. Prefer quiet windows close to
  // each estimate. Reserve sufficient space for ALL remaining passages.
  function propose(rows,duration,pauses=[],anchors=[]){
    const n=rows.length;
    need(n&&n<=20000&&duration>=n*minSpan,'Enregistrement trop court pour tous les passages.');
    const fixed=new Map([[0,0],[n,duration]]);
    for(const a of anchors){
      need(Number.isInteger(a[0])&&a[0]>=0&&a[0]<n&&Number.isInteger(a[1])&&a[1]>=0,'Ancre invalide.');
      fixed.set(a[0],a[1]);
    }
    const pins=[...fixed].sort((a,b)=>a[0]-b[0]),out=[];
    const weights=rows.map(r=>Math.max(1,Math.sqrt(Math.min(400,r.text.replace(/[\s\p{M}]/gu,'').length))));
    const point=[],kinds=[];
    let cursor=0;
    for(let k=1;k<pins.length;k++){
      const [a,start]=pins[k-1],[b,end]=pins[k],span=end-start,count=b-a;
      need(span>=minSpan*count,'Les repères manuels sont trop proches ou dans le désordre.');
      point[a]=start;kinds[a]=a||start?'manual':'estimate';
      let remaining=weights.slice(a,b).reduce((s,w)=>s+w,0);
      for(let i=a+1;i<b;i++){
        const left=point[i-1]+minSpan,right=end-(b-i)*minSpan;
        const expected=Math.round(left+(right-left)*weights[i-1]/remaining);
        remaining-=weights[i-1];
        const radius=Math.min(4800,span/count*.55);
        while(cursor<pauses.length&&pauses[cursor]<Math.max(left,expected-radius))cursor++;
        let best=-1,dist=Infinity;
        for(let j=cursor;j<pauses.length&&pauses[j]<=Math.min(right,expected+radius);j++){
          if(Math.abs(pauses[j]-expected)<dist){best=j;dist=Math.abs(pauses[j]-expected)}
        }
        point[i]=best<0?expected:pauses[best];kinds[i]=best<0?'estimate':'silence';
        if(best>=0)cursor=best+1;
      }
    }
    if(anchors.some(a=>a[0]===0))kinds[0]='manual';
    point[n]=duration;
    for(let i=0;i<n;i++)out.push([point[i],point[i+1],kinds[i]]);
    return check(out,n,duration);
  }
  function trim(cues,i,start,end,duration){
    const next=cues.map(c=>c.slice()),before=next[i];
    if(i>0&&next[i-1][1]===before[0])next[i-1][1]=start;
    if(i+1<cues.length&&next[i+1][0]===before[1])next[i+1][0]=end;
    next[i]=[start,end,'manual'];return check(next,next.length,duration);
  }
  function captions(raw,count,duration){
    need(typeof raw==='string'&&raw.length<=4*1024*1024,'Sous-titres trop volumineux.');
    const lines=raw.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
    let cues=[];
    if(raw.includes('-->')){
      for(const line of lines.filter(l=>l.includes('-->'))){
        const parts=line.trim().split(/\s*-->\s*/);
        need(parts.length===2,'Horodatage ambigu.');
        cues.push([time(parts[0]),time(parts[1].split(/\s+/)[0]),'file']);
      }
    }else{
      const marks=[];
      for(const line of lines){
        if(!line.trim()||/^\[(?:ar|al|ti|by|length):/i.test(line))continue;
        const match=/^\[((?:\d{1,2}:)?\d{1,3}:\d\d(?:\.\d{1,3})?)\](?!\[)/.exec(line.trim());
        need(match,'Une seule balise LRC par ligne est attendue.');
        marks.push(time(match[1]));
      }
      cues=marks.map((ms,i)=>[ms,marks[i+1]??duration,'file']);
    }
    return check(cues,count,duration);
  }
  function subtitle(rows,cues,layer='text',format='vtt'){
    const stamp=t=>format==='srt'?clock(t,true).replace('.',','):clock(t,true);
    return (format==='srt'?'':'WEBVTT\n\n')+cues.map(([s,t],i)=>{
      const r=rows[i],value=layer==='both'?[r.text,r.translation].filter(Boolean).join('\n'):r[layer]||r.text;
      const clean=value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n\s*\n/g,'\n');
      return (i+1)+'\n'+stamp(s)+' --> '+stamp(t)+'\n'+clean+'\n';
    }).join('\n');
  }
  function region(r,count){
    need(Array.isArray(r)&&r.length===5&&Number.isInteger(r[0])&&r[0]>=0&&r[0]<count&&
      r.slice(1).every(v=>Number.isFinite(v)&&v>=0&&v<=1)&&r[3]>=.01&&r[4]>=.01&&r[1]+r[3]<=1.000001&&r[2]+r[4]<=1.000001,'Zone de page incorrecte.');
    return r.slice();
  }
  function box(i,start,end,n){
    const [x,y]=start.map((v,k)=>bound(Math.min(v,end[k]),0,1));
    return region([i,x,y,bound(Math.max(start[0],end[0]),0,1)-x,bound(Math.max(start[1],end[1]),0,1)-y],n);
  }
  function locate(regions,x,y){
    return regions.filter(([,a,b,w,h])=>x>=a&&x<=a+w&&y>=b&&y<=b+h).sort((a,b)=>a[3]*a[4]-b[3]*b[4])[0]?.[0]??-1;
  }
  function rebase(from,to,ms){
    const i=rowAt(from,ms);
    if(i<0||!to[i])return null;
    const c=from[i],d=to[i];return Math.min(d[1]-1,d[0]+Math.round((ms-c[0])*(d[1]-d[0])/(c[1]-c[0])));
  }
  return {need,bound,clock,time,check,rowAt,analyse,propose,trim,captions,subtitle,region,box,locate,rebase};
})();
if(typeof module!=='undefined')module.exports=Score;
