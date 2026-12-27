import {useEffect,useRef,useState} from "react";
import {Activity,ArrowUpRight,BarChart3,BrainCircuit,ChevronRight, HelpCircle, Crown, Flame, MessageCircle, Radio, Send, ShieldCheck, Sparkles, Trophy, Wifi, WifiOff, Zap} from "lucide-react";
import { SpeedInsights } from '@vercel/speed-insights/react';

const API=import.meta.env.VITE_API_URL||"";
const request=async(path,opts={})=>{
  const token=localStorage.getItem("krikbuzz_token");
  const res=await fetch(`${API}${path}`,{...opts,headers:{"Content-Type":"application/json",...(token?{Authorization:`Bearer ${token}`} :{}),...(opts.headers||{})}});
  const data=await res.json().catch(()=>({}));
  if(!res.ok) throw new Error(data.error||"Request failed");
  return data;
};
const fmt=(b)=>`${b.over_no}.${b.ball_no}`;
export default function App(){
  const [user,setUser]=useState(()=>{try{return JSON.parse(localStorage.getItem("krikbuzz_user")||"null")}catch{return null}});
  const [token,setToken]=useState(()=>localStorage.getItem("krikbuzz_token"));
  const [authMode,setAuthMode]=useState("login"),[auth,setAuth]=useState({name:"",email:"",password:""}),[authError,setAuthError]=useState("");
  const [score,setScore]=useState(null),[balls,setBalls]=useState([]),[connected,setConnected]=useState(false);
  const [leaderboard,setLeaderboard]=useState([]),[chats,setChats]=useState([]),[chatText,setChatText]=useState("");
  const [question,setQuestion]=useState("Who is the top scorer?"),[answer,setAnswer]=useState(""),[asking,setAsking]=useState(false);
  const [bucket,setBucket]=useState("6-10"),[notice,setNotice]=useState(""),[tab,setTab]=useState("live");
  const chatEnd=useRef(null),wsRef=useRef(null),seqRef=useRef(0);
  const refresh=async()=>{
    try{const s=await request("/api/matches/demo/score");setScore(s);setBalls(s.balls||[]);const latest=Math.max(seqRef.current,...(s.balls||[]).map(b=>b.seq||0));seqRef.current=latest;}
    catch(e){setNotice(e.message)}
    try{setLeaderboard((await request("/api/matches/demo/leaderboard")).leaderboard||[])}catch(e){/* Silently fail */}
    try{setChats((await request("/api/matches/demo/chat")).chats||[])}catch(e){/* Silently fail */}
  };
  useEffect(()=>{refresh();const t=setInterval(refresh,8000);return()=>clearInterval(t)},[]);
  useEffect(()=>{
    let ws;let retry;let active=true;
    const connect=()=>{
      const base=API?new URL(API,location.href):new URL(location.href);
      base.protocol=base.protocol==="https:"?"wss:":"ws:";
      base.pathname="/ws";base.search=`?matchId=demo&since=${seqRef.current}`;
      ws=new WebSocket(base);wsRef.current=ws;
      ws.onopen=()=>setConnected(true);
      ws.onclose=()=>{setConnected(false);if(active)retry=setTimeout(connect,1500)};
      ws.onerror=()=>setConnected(false);
      ws.onmessage=(event)=>{
        const msg=JSON.parse(event.data);
        if(msg.type==="ball"){seqRef.current=Math.max(seqRef.current,msg.seq);setBalls(old=>[msg,...old].slice(0,40));setScore(old=>{if(!old)return old;const legalBalls=old.legalBalls+(msg.legal?1:0);const runs=old.runs+msg.total_runs;return {...old,runs,wickets:old.wickets+msg.wicket,legalBalls,overs:`${Math.floor(legalBalls/6)}.${legalBalls%6}`,runRate:legalBalls?(runs/(legalBalls/6)).toFixed(2):"0.00",balls:[msg,...old.balls].slice(0,30)}})}
        if(msg.type==="commentary"){setBalls(old=>old.map(b=>b.seq===msg.seq?{...b,commentary:msg.commentary}:b))}
        if(msg.type==="chat"){setChats(old=>[...old,msg.chat].slice(-50))}
        if(msg.type==="over_complete"){setNotice(`Over complete · ${msg.runs} runs · actual bucket ${msg.actualBucket}`);refresh()}
      };
    };
    connect();return()=>{active=false;clearTimeout(retry);ws?.close()};
  },[token]);
  useEffect(()=>{chatEnd.current?.scrollIntoView({behavior:"smooth"})},[chats]);
  const overs=score?.overs||"0.0";
  const currentOver=score?.legalBalls!=null?Math.floor(score.legalBalls/6):0;
  const submitAuth=async(e)=>{e.preventDefault();setAuthError("");try{
    const data=await request(`/api/auth/${authMode==="signup"?"signup":"login"}`,{method:"POST",body:JSON.stringify(auth)});
    localStorage.setItem("krikbuzz_token",data.token);localStorage.setItem("krikbuzz_user",JSON.stringify(data.user));setToken(data.token);setUser(data.user);
  }catch(e){setAuthError(e.message)}};
  const logout=()=>{localStorage.removeItem("krikbuzz_token");localStorage.removeItem("krikbuzz_user");setToken(null);setUser(null)};
  const sendChat=async(e)=>{e.preventDefault();if(!chatText.trim())return;try{await request("/api/matches/demo/chat",{method:"POST",body:JSON.stringify({text:chatText})});setChatText("")}catch(e){setNotice(e.message)}};
  const predict=async()=>{if(!user){setNotice("Log in to submit a prediction.");return}try{await request("/api/matches/demo/predictions",{method:"POST",body:JSON.stringify({innings:1,over:currentOver+1,bucket})});setNotice(`Prediction locked for over ${currentOver+1}.`)}catch(e){setNotice(e.message)}};
  const ask=async(e)=>{e.preventDefault();setAsking(true);setAnswer("");try{setAnswer((await request("/api/matches/demo/ask",{method:"POST",body:JSON.stringify({question})})).answer)}catch(e){setAnswer(e.message)}finally{setAsking(false)}};
  const batters=score?.topScorer;
  const recent=balls.slice(0,12);
  if(!user)return <><div className="auth-screen"><div className="auth-card"><div className="brand"><span className="brand-mark">K</span><span>KRIK<span className="green">BUZZ</span></span></div><p className="eyebrow">THE GAME, IN REAL TIME</p><h1>{authMode==="login"?"Welcome back, fan.":"Join the fan zone."}</h1><p className="muted">Your seat for every ball, every moment.</p><form onSubmit={submitAuth} className="auth-form">{authMode==="signup"&&<input placeholder="Your name" required value={auth.name} onChange={e=>setAuth({...auth,name:e.target.value})}/>}<input type="email" placeholder="Email address" required value={auth.email} onChange={e=>setAuth({...auth,email:e.target.value})}/><input type="password" minLength="8" placeholder="Password (8+ characters)" required value={auth.password} onChange={e=>setAuth({...auth,password:e.target.value})}/>{authError&&<p className="error">{authError}</p>}<button className="primary full">{authMode==="login"?"Sign in":"Create account"} <ArrowUpRight size={16}/></button></form><p className="switch">{authMode==="login"?"New to Krikbuzz?":"Already have an account?"} <button onClick={()=>setAuthMode(authMode==="login"?"signup":"login")}>{authMode==="login"?"Create account":"Sign in"}</button></p><div className="secure"><ShieldCheck size={14}/> Secure fan account · JWT authentication</div></div><div className="auth-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="ball-art">🏏</div><div className="art-copy"><span>LIVE CRICKET.</span><strong>NO MOMENT<br/>LEFT BEHIND.</strong><small>Live scores · AI insights · Fan energy</small></div></div></div><SpeedInsights /></>;
  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><span className="brand-mark">K</span><span>KRIK<span className="green">BUZZ</span></span></div><div className="side-label">MATCH CENTRE</div><button className={`nav-item ${tab==="live"?"active":""}`} onClick={()=>setTab("live")}><Activity size={18}/> Live match <span className="live-dot"/></button><button className={`nav-item ${tab==="predictions"?"active":""}`} onClick={()=>setTab("predictions")}><Zap size={18}/> Predictions</button><button className={`nav-item ${tab==="leaderboard"?"active":""}`} onClick={()=>setTab("leaderboard")}><Trophy size={18}/> Leaderboard</button><button className={`nav-item ${tab==="chat"?"active":""}`} onClick={()=>setTab("chat")}><MessageCircle size={18}/> Fan zone</button><div className="side-bottom"><div className="side-live"><span className="live-dot"/> DEMO MATCH LIVE<div className="side-mini">India vs Australia</div></div><div className="profile"><div className="avatar">{user.name?.[0]?.toUpperCase()}</div><div className="profile-info"><b>{user.name}</b><small>{user.role==="admin"?"Administrator":"Cricket fan"}</small></div><button className="logout" onClick={logout} title="Sign out">↗</button></div></div></aside>
    <main className="main"><header className="topbar"><div><span className="eyebrow">SUNDAY, LIVE & LOUD</span><h2>Match Centre <span className="live-pill"><i/> LIVE</span></h2></div><div className="top-actions"><span className={`connection ${connected?"online":""}`}>{connected?<Wifi size={15}/>:<WifiOff size={15}/>} {connected?"LIVE SYNC":"RECONNECTING"}</span><div className="avatar small">{user.name?.[0]?.toUpperCase()}</div></div></header>
    {notice&&<button className="notice" onClick={()=>setNotice("")}>{notice} <span>×</span></button>}
    <section className="match-hero"><div className="hero-top"><span className="live-pill"><i/> 1ST INNINGS · LIVE</span><span className="venue">KRIKBUZZ ARENA · DEMO FIXTURE</span></div><div className="teams"><div className="team"><div className="flag india">IND</div><div><b>INDIA</b><small>Men in Blue</small></div></div><div className="score-block"><div className="score">{score?`${score.runs}/${score.wickets}`:"—/—"}</div><div className="overs">OVERS <b>{overs}</b> <span>•</span> CRR <b>{score?.runRate||"0.00"}</b></div></div><div className="team right"><div><b>AUSTRALIA</b><small>Baggy Greens</small></div><div className="flag aus">AUS</div></div></div><div className="hero-bottom"><span><Radio size={14}/> BALL-BY-BALL LIVE</span><span>DEMO MATCH · AUTO UPDATES EVERY 2.5 SEC</span></div></section>
    <div className="content-grid"><div className="left-column">
      {tab==="live"&&<><section className="panel"><div className="panel-head"><div><span className="eyebrow">THE ACTION</span><h3>Ball-by-ball <span className="live-text">● LIVE</span></h3></div><span className="tiny-tag">LATEST FIRST</span></div><div className="ball-list">{recent.length?recent.map((b)=><div className="ball-row" key={b.seq}><div className={`ball-number ${b.wicket?"wicket":b.total_runs===4||b.total_runs===6?"boundary":""}`}>{fmt(b)}</div><div className="ball-detail"><b>{b.wicket?"WICKET":b.total_runs===4?"FOUR":b.total_runs===6?"SIX":`${b.total_runs} RUN${b.total_runs===1?"":"S"}`}</b><p>{b.commentary||`${b.bowler} to ${b.batter} · delivery recorded`}</p></div><div className="ball-score">{b.wicket?"W":b.total_runs===0?"·":`+${b.total_runs}`}</div></div>):<div className="empty">Waiting for the first delivery…</div>}</div></section>
      <section className="panel"><div className="panel-head"><div><span className="eyebrow">YOUR CRICKET BRAIN</span><h3>Ask the match <Sparkles size={17} className="spark"/></h3></div><span className="ai-tag">AI POWERED</span></div><p className="muted small-copy">Get answers grounded in the live match data. No made-up stats.</p><form className="ask-form" onSubmit={ask}><HelpCircle size={18}/><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask about this match…" aria-label="Ask the match"/><button disabled={asking}>{asking?"…":<ArrowUpRight size={18}/>}</button></form>{answer&&<div className="answer"><BrainCircuit size={17}/><p>{answer}</p></div>}<div className="suggestions">{["Current score?","Who is the top scorer?","What's the run rate?"].map(q=><button key={q} onClick={()=>setQuestion(q)}>{q}</button>)}</div></section></>}
      {tab==="predictions"&&<section className="panel"><div className="panel-head"><div><span className="eyebrow">CALL THE OVER</span><h3>Predict the runs</h3></div><span className="ai-tag">EARN POINTS</span></div><p className="muted">Pick the total runs for over {currentOver+1}. One prediction per fan, locked when the over begins.</p><div className="bucket-grid">{["0-5","6-10","11+"].map(x=><button className={`bucket ${bucket===x?"chosen":""}`} onClick={()=>setBucket(x)} key={x}><b>{x}</b><small>{x==="0-5"?"Quiet over":x==="6-10"?"Steady scoring":"Big over"}</small></button>)}</div><button className="primary" onClick={predict}>Lock my prediction <ChevronRight size={17}/></button><p className="fine">10 points for the exact bucket · 3 points for an adjacent bucket.</p></section>}
      {tab==="leaderboard"&&<section className="panel"><div className="panel-head"><div><span className="eyebrow">FAN RANKINGS</span><h3>Leaderboard</h3></div><Trophy className="gold"/></div>{leaderboard.map((u,i)=><div className="rank-row" key={u.id}><span className="rank">{String(i+1).padStart(2,"0")}</span><div className="avatar">{u.name[0]}</div><b>{u.name}{u.id===user.id?" (you)":""}</b><span className="points">{u.points} pts</span></div>)}{!leaderboard.length&&<div className="empty">Be the first to join the leaderboard.</div>}</section>}
      {tab==="chat"&&<section className="panel chat-panel"><div className="panel-head"><div><span className="eyebrow">FAN ZONE</span><h3>Matchday chatter</h3></div><span className="live-pill"><i/> LIVE</span></div><div className="chat-feed">{chats.map(c=><div className="chat-message" key={c.id}><div className="avatar">{c.name[0]}</div><div><b>{c.name}</b><p>{c.text}</p></div></div>)}<div ref={chatEnd}/>{!chats.length&&<div className="empty">Start the conversation.</div>}</div><form className="chat-form" onSubmit={sendChat}><input value={chatText} onChange={e=>setChatText(e.target.value)} placeholder="Say something about the match…" maxLength={280}/><button><Send size={17}/></button></form><p className="fine">Be respectful · 5 messages per 10 seconds · AI moderated</p></section>}
    </div><div className="right-column"><section className="panel momentum"><div className="panel-head"><div><span className="eyebrow">MATCH SNAPSHOT</span><h3>At a glance</h3></div><BarChart3 size={18}/></div><div className="stat-grid"><div className="stat"><small>RUN RATE</small><b>{score?.runRate||"0.00"}</b><span>Runs per over</span></div><div className="stat"><small>LEGAL BALLS</small><b>{score?.legalBalls||0}</b><span>Deliveries counted</span></div></div><div className="player-card"><div className="player-icon">🏏</div><div><small>TOP SCORER</small><b>{batters?.name||"Awaiting runs"}</b><span>{batters?`${batters.runs} runs · ${batters.balls} balls`:"Match data loading"}</span></div></div><div className="player-card"><div className="player-icon">🎯</div><div><small>TOP BOWLER</small><b>{score?.topBowler?.name||"Awaiting wickets"}</b><span>{score?.topBowler?`${score.topBowler.wickets} wickets · ${score.topBowler.runs} runs`:"Match data loading"}</span></div></div></section>
      <section className="panel leaderboard-mini"><div className="panel-head"><div><span className="eyebrow">THE CROWD</span><h3>Fan leaderboard</h3></div><button className="text-button" onClick={()=>setTab("leaderboard")}>View all <ArrowUpRight size={14}/></button></div>{leaderboard.slice(0,4).map((u,i)=><div className="mini-rank" key={u.id}><span>{i===0?<Crown size={15} className="gold"/>:`0${i+1}`}</span><b>{u.name}</b><strong>{u.points} <small>pts</small></strong></div>)}{!leaderboard.length&&<p className="muted small-copy">Make predictions to climb the table.</p>}</section>
      <section className="promo"><div className="promo-icon"><Flame size={20}/></div><span className="eyebrow">THE KRiKBUZZ EDGE</span><h3>Every ball has<br/>a story.</h3><p>Follow the numbers. Feel the game. Own the moment.</p><div className="promo-foot"><span><Zap size={13}/> REAL-TIME ENGINE</span><span>01 / 01</span></div></section>
    </div></div><footer><span>© 2026 KRIKBUZZ LIVE</span><span>BUILT FOR THE LOVE OF CRICKET <span className="green">●</span></span></footer></main>
  <SpeedInsights />
  </div>;
}
