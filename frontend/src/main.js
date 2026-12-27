import './style.css';
const $=id=>document.getElementById(id), base='/api/matches/demo/';
let token='', seq=0, delay=500, picked=false;
try{token=localStorage.getItem('kb')||''}catch{}
if(token)$('who').textContent='You are logged in.';
async function api(url,body){
  const r=await fetch(url,body?{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify(body)}:{});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(d.error||'Request failed. Try again.');
  return d;
}
function add(list,text,cls,top,id){
  const el=$(list); if(!el.dataset.used){el.textContent='';el.dataset.used=1}
  const li=document.createElement('li'); li.textContent=text; li.className=cls||''; if(id)li.id=id;
  top?el.prepend(li):el.append(li);
  while(el.children.length>100)(top?el.lastChild:el.firstChild).remove();
}
const line=(b,t)=>`${b.over-1}.${b.ball}  ${t}`;
const balls={};
function onBall(b){
  if(b.seq<=seq)return; seq=b.seq; balls[b.seq]=b; delete balls[b.seq-100];
  const s=b.score;
  $('team').textContent=b.team+(b.inningsOver?' (innings over)':'');
  $('runs').textContent=`${s.runs}/${s.wickets}`;
  $('meta').textContent=`Overs ${s.overs}, run rate ${s.runRate}`+(b.target?`, target ${b.target}`:'');
  add('feed',line(b,b.commentary),b.wicket?'w':'',true,'b'+b.seq);
  if(!picked){$('inn').value=b.innings;$('over').value=Math.min(b.over+1,20)}
}
function connect(){
  const ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/ws?matchId=demo${seq?'&since='+seq:''}`);
  ws.onopen=()=>{$('conn').textContent='Live';$('conn').dataset.state='live';delay=500;chat();board()};
  ws.onmessage=e=>{const m=JSON.parse(e.data);
    if(m.type==='ball')onBall(m);
    else if(m.type==='commentary'){const li=$('b'+m.seq);if(li&&balls[m.seq])li.textContent=line(balls[m.seq],m.text)}
    else if(m.type==='chat')say(m);
    else if(m.type==='leaderboard')board()};
  ws.onclose=()=>{$('conn').textContent='Offline. Reconnecting…';$('conn').dataset.state='offline';setTimeout(connect,delay);delay=Math.min(delay*2,8000)};
}
const seen=new Set();
const say=m=>{if(!seen.has(m.id)){seen.add(m.id);add('chat',`${m.name}: ${m.text}`)}};
const chat=()=>api(base+'chat').then(d=>d.messages.forEach(say)).catch(e=>$('msg').textContent=e.message);
async function board(){
  try{const {leaderboard:l}=await api(base+'leaderboard');if(!l.length)return;
    $('board').textContent='';$('board').dataset.used=1;l.forEach((p,i)=>add('board',`${i+1}. ${p.name}: ${p.points} points`))}
  catch(e){$('msg').textContent=e.message}
}
function form(id,fn){$(id).onsubmit=async e=>{e.preventDefault();const b=e.submitter||e.target.querySelector('button');b.disabled=true;$('msg').textContent='';
  try{await fn(b)}catch(x){$('msg').textContent=x.message;$('msg').scrollIntoView({block:'center'})}b.disabled=false}}
form('authf',async b=>{const d=await api('/api/auth/'+(b.value||'login'),{email:$('email').value,password:$('pw').value,name:$('name').value});
  token=d.token;try{localStorage.setItem('kb',token)}catch{}$('who').textContent='Logged in as '+d.user.name});
form('predf',async()=>{await api(base+'predictions',{innings:+$('inn').value,over:+$('over').value,bucket:$('bucket').value});picked=false;$('msg').textContent='Prediction saved';$('msg').scrollIntoView({block:'center'})});
form('askf',async()=>{$('answer').textContent='Checking the scorebook…';$('answer').textContent=(await api(base+'ask',{question:$('question').value})).answer});
form('chatf',async()=>{await api(base+'chat',{text:$('text').value});$('text').value=''});
$('over').oninput=()=>picked=true;
connect();
