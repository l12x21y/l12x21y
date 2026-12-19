import {readFileSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

async function calendar() {
  if (process.argv[2]) return JSON.parse(readFileSync(process.argv[2],'utf8'));
  const query = `query($login:String!){
    user(login:$login){ contributionsCollection {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }}
  }`;
  const response = await fetch('https://api.github.com/graphql',{
    method:'POST',
    headers:{'Content-Type':'application/json', Authorization:'Bearer '+process.env.GH_TOKEN},
    body:JSON.stringify({query,variables:{login:'l12x21y'}}),
    signal:AbortSignal.timeout(30000)
  });
  if(!response.ok) throw Error('GitHub API '+response.status);
  const {data,errors}=await response.json();
  if(errors) throw Error(JSON.stringify(errors));
  return data.user.contributionsCollection.contributionCalendar.weeks.flatMap(w=>w.contributionDays);
}

// Keep exactly 365 consecutive days, irrespective of the leading partial week.
const days=(await calendar()).slice(-365);
assert.equal(days.length,365);
for(const [i,{date,contributionCount:n}] of days.entries()){
  assert(/^\d{4}-\d\d-\d\d$/.test(date) && Number.isSafeInteger(n) && n>=0);
  if(i) assert.equal(Date.parse(date)-Date.parse(days[i-1].date),86400000);
}
const total=days.reduce((v,d)=>v+d.contributionCount,0);
const peak=Math.max(...days.map(d=>d.contributionCount));
const active=days.filter(d=>d.contributionCount).length;
const start=days[0].date, end=days.at(-1).date;
const high=days.find(d=>d.contributionCount===peak);
const fmt=d=>new Date(d).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).toUpperCase();

function draw(dark) {
  const [paper,ink,sub,road,paving,green,leaf,shade,roof,wall,side,accent,redside] = dark
    ? ['#191c1d','#f5efe3','#b7b7ae','#272e31','#3a4142','#344741','#92a688','#577461','#fff2d7','#d0c7ae','#767e80','#ff704e','#cd3b21']
    : ['#f8f6ef','#201f1a','#595951','#dddcd3','#f6f3e9','#dce2ce','#859975','#4e6756','#fffdf8','#eee9dc','#a09f97','#e44422','#a72a17'];
  const num=n=>+n.toFixed(2);
  const point=(x,y,z=0)=>[num(640+(x-y)*26),num(146+(x+y)*11.5-z)];
  const parts=[];
  function poly(fill,pts,extra=''){
    parts.push(`<polygon points="${pts.map(p=>point(...p)).join(' ')}" fill="${fill}" ${extra}/>`);
  }
  function square(x,y,w,h,z,fill,extra=''){
    poly(fill,[[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]],extra);
  }
  function box(x,y,w,h,z,base,top,left,right,stroke=''){
    poly(left,[[x,y+h,base],[x+w,y+h,base],[x+w,y+h,z],[x,y+h,z]],stroke);
    poly(right,[[x+w,y,base],[x+w,y+h,base],[x+w,y+h,z],[x+w,y,z]],stroke);
    square(x,y,w,h,z,top,stroke);
  }
  function text(x,y,value,size,color=ink,attr=''){
    parts.push(`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${attr}>${value}</text>`);
  }
  function tree(x,y,s) {
    const [u,v]=point(x,y);
    parts.push(`<use xlink:href="#tree" transform="translate(${u} ${v}) scale(${s})"/>`);
  }
  function tower(x,y,n) {
    const hot=n===peak, z=12+110*n/Math.max(peak,14), w=.74;
    const line='stroke="#30332e" stroke-width=".85" stroke-linejoin="round"';
    const glass=hot?'#802411':'#475050';
    box(x,y,w,w,z,0,hot?'#ff9873':roof,hot?accent:wall,hot?redside:side,line);
    for(let h=4;h<z-4;h+=6) {
      for(const k of [.1,.32,.54]){
        poly(glass,[[x+k,y+w,h],[x+k+.1,y+w,h],[x+k+.1,y+w,h+3],[x+k,y+w,h+3]]);
        poly(glass,[[x+w,y+k,h],[x+w,y+k+.1,h],[x+w,y+k+.1,h+3],[x+w,y+k,h+3]]);
      }
    }
    if(n>=3) box(x+.16,y+.25,.28,.28,z+4,z,hot?accent:roof,hot?redside:side,glass,line);
    if(hot) {
      const [a,b]=point(x+.3,y+.39,z+4);
      parts.push(`<path d="M${a} ${b}v-18" stroke="${accent}" stroke-width="2"/><circle cx="${a}" cy="${b-18}" r="3.5" fill="${accent}"/>`);
    }
  }
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="690" viewBox="0 0 1200 690" font-family="Arial, sans-serif">
  <title>${total} contributions over ${active} active days, ${start} to ${end}</title>
  <defs><g id="tree"><ellipse cx="4" cy="0" rx="8" ry="2.5" fill="#273321" opacity=".15"/><path d="M0 0v-10" stroke="${sub}" stroke-width="1.6"/><ellipse cy="-12" rx="6" ry="8" fill="${shade}"/><ellipse cx="-1.6" cy="-13.3" rx="4.3" ry="6.5" fill="${leaf}"/></g></defs>
  <rect width="1200" height="690" fill="${paper}"/>`);
  text(40,91,total,82,ink,'font-family="Georgia,serif"');
  text(43,124,'CONTRIBUTIONS',17,sub,'letter-spacing="2"');
  text(1156,59,fmt(start)+'  —  '+fmt(end),18,sub,'text-anchor="end" letter-spacing="1"');
  text(1156,94,active+' active days',26,ink,'text-anchor="end"');
  // Three districts of up to 18 weeks, each with seven rows of plots.
  const X=20.16,Y=22.6;
  box(0,0,X,Y,0,-9,road,dark?'#444a4b':'#c8c4b9',dark?'#111415':'#aaa99e');
  const blocks=[];
  for(let i=0;i<days.length;i++){
    const col=Math.floor(i/7)%18, row=Math.floor(i/126);
    const x=col+Math.floor(col/5)*.72, y=i%7+row*7.8;
    blocks.push({...days[i],x,y,i});
  }
  // Plazas at the end of the calendar fill the unused edge of the last district.
  square(18.18,15.63,1.95,6.94,0,paving);
  square(18.5,16.03,1.3,5.98,0,dark?'#58737a':'#b7d0cd');
  for(const x of [5,10.72,16.44]){
    for(let y=0;y<Y-.45;y+=.76) square(x+.33,y,.055,.4,0,paper);
    for(const y of [7,14.8]){
      for(let i=0;i<5;i++) {
        square(x+.08+i*.12,y-.32,.066,.24,0,paper);
        square(x-.32,y+.12+i*.12,.24,.06,0,paper);
      }
    }
  }
  for(const y of [7,14.8]) for(let x=0;x<X-.45;x+=.76) square(x,y+.375,.4,.05,0,paper);
  const sorted=blocks.sort((a,b)=>(a.x+a.y)-(b.x+b.y));
  for(const {x,y,i,contributionCount:n} of sorted) {
    const park=!n && (i*17%23<12 || (x<5 && y<7));
    square(x+.035,y+.035,.93,.93,0,park?green:paving);
    if(n) square(x+.22,y+.15,1.15,.7,0,'#282a2626');
  }
  for(const {x,y,i,date,contributionCount:n} of sorted){
    parts.push(`<g><title>${date} · ${n}</title>`);
    if(n) tower(x+.13,y+.13,n);
    else if(i*17%23<12 || (x<5 && y<7)){
      tree(x+.4,y+.44,num(.52+i*13%10*.05));
      if(i%3===0) tree(x+.77,y+.57,.53);
    } else if(i%4===1) {
      square(x+.15,y+.29,.62,.075,0,road);
      square(x+.15,y+.52,.62,.075,0,road);
    }
    parts.push('</g>');
  }
  if(peak) {
    parts.push(`<circle cx="50" cy="591" r="7" fill="${accent}"/>`);
    text(69,597,'PEAK DAY',17,sub,'letter-spacing="2"');
    text(42,640,fmt(high.date)+'  /  '+peak,24,ink);
  }
  text(1156,637,'365 daily plots',25,sub,'text-anchor="end" font-style="italic" font-family="Georgia,serif"');
  parts.push('</svg>');
  return parts.join('\n');
}
for(const mode of ['','-dark']) writeFileSync(new URL('../assets/city'+mode+'.svg',import.meta.url),draw(Boolean(mode)));
console.log({start,end,total,active,peak});
