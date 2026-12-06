from pathlib import Path
import hashlib
p=Path("fragment-guard-intelligent.js")
s=p.read_text(encoding="utf-8")
def rep(old,new):
 global s
 assert s.count(old)==1,old
 s=s.replace(old,new)
rep('  const m=e-s+1,n=q.length;if(Math.abs(m-n)>=2*cap)return cap;', '''  const m=e-s+1,n=q.length;
  if(cap===2){
    if(Math.abs(m-n)>1)return 2;
    let i=0;while(i<n&&i<m&&q[i]===words[s+i])i++;
    if(m===n){if(i===n)return 0;for(let j=i+1;j<n;j++)if(q[j]!==words[s+j])return 2;return 1;}
    if(m===n+1){
      let ok=true;for(let j=i;j<n;j++)if(q[j]!==words[s+j+1]){ok=false;break;}if(ok)return 1;
      if(i<n&&q[i]===words[s+i]+words[s+i+1]){for(let j=i+1;j<n;j++)if(q[j]!==words[s+j+1])return 2;return 1;}
      return 2;
    }
    let ok=true;for(let j=i;j<m;j++)if(q[j+1]!==words[s+j]){ok=false;break;}if(ok)return 1;
    if(i<m&&q[i]+q[i+1]===words[s+i]){for(let j=i+1;j<m;j++)if(q[j+1]!==words[s+j])return 2;return 1;}return 2;
  }
  if(Math.abs(m-n)>=2*cap)return cap;''')
rep('  const k=q.length,nb=2*cap-1,blocks=[],size=Math.max(1,Math.floor(k/nb));','''  const k=q.length;
  if(cap===2){
    // Identical three-block pigeonhole rule, without allocating a DP matrix for every candidate.
    // A single substitution, insertion, deletion, split or merge changes length by at most one.
    const size=Math.max(1,Math.floor(k/3)),plans=[];
    for(const V of index.variants)for(let b=0;b<3;b++){
      const off=b*size,len=b===2?k-off:size;if(len<=0||off>=k)continue;
      let r=off,bestN=Infinity;for(let j=off;j<off+len;j++){const n=(V.post.get(q[j])||[]).length;if(n<bestN){bestN=n;r=j}}
      if(bestN)plans.push({V,off,len,r,n:bestN});
    }
    plans.sort((a,b)=>a.n-b.n);
    for(const {V,off,len,r} of plans)for(const p of V.post.get(q[r])){
      const bs=p-r+off;if(bs<0)continue;let ok=true;for(let j=0;j<len;j++)if(V.words[bs+j]!==q[off+j]){ok=false;break;}if(!ok)continue;
      const anchor=bs-off;
      for(let d=-1;d<=1;d++){const s=anchor+d;if(s<0||s>=V.words.length)continue;
        for(let L=Math.max(1,k-1);L<=k+1;L++){const e=s+L-1;if(e>=V.words.length)break;
          if(V.verse[s]<=verseId&&verseId<=V.verse[e])continue;
          const cost=lev(q,V.words,s,e,2);if(cost<2)return {cost,witness:{verses:[V.verse[s],V.verse[e]],start:s,end:e,variant:V.field},exhaustive:false};
        }
      }
    }
    return {cost:2,witness:null,exhaustive:true};
  }
  const nb=2*cap-1,blocks=[],size=Math.max(1,Math.floor(k/nb));''')
rep('return {variants,corpus};','return {variants,corpus,decisionCache:new Map()};')
rep('  const o={...DEFAULTS,...options},q=K(text).slice(-o.maxWords);','  const o={...DEFAULTS,...options},q=K(text).slice(-o.maxWords);\n  return checkWords(index,q,o);\n}\nfunction checkWords(index,q,o){')
rep("    const r=check(index,q.join(' '),{...o,maxWords:L});",'''    const cache=index.decisionCache,key=o.margin+':'+o.minWords+':'+o.minLetters+':'+q.join(' ');
    let r=cache.get(key);if(!r){r=checkWords(index,q,o);if(r.status!=='no_exact'&&r.status!=='short'){if(cache.size>=16384)cache.clear();cache.set(key,r);}}
''')
Path("guard-v4-original.js").write_bytes(p.read_bytes())
p.write_text(s,encoding="utf-8")
# Cache only actual Quran matches, no raw non-Quran transcripts.
print("Optimized V4 confirmation, same margin; acoustic weights unchanged.")
