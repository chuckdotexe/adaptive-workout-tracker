'use client';
import {applyAppUpdate} from '../lib/app-update.mjs';
import {useEffect, useRef, useState} from 'react';
import {isCardio, cardioTarget,isBodyweight,OPTIONAL_TREADMILL_ID,treadmillMetrics,roundSpeed,formatSpeed} from '../lib/activity.mjs';
import recoveryProgram from '../data/recovery-program.json';
import initialHistory from '../data/last-sets.json';
import defaultProgramInfo from '../data/program.json';
import {setExerciseRegistry,latestHistory,lastRecordedSet,historyName,elapsedSeconds,stopWorkoutTimer,durationLabel} from '../lib/session-details.mjs';
import {empty, start, record, recordOptionalTreadmill, setIncrement, validate} from '../lib/workout.mjs';
import {GitHubStore, DEFAULT_REPOSITORY} from '../lib/github-store.mjs';
import {currentDay, makeSubmission, ordinal, targetFromPlan, validatePlan, validateQueue} from '../lib/online-workflow.mjs';

const REST_SECONDS = 90;
const repRange = ex => ex.minReps === ex.maxReps ? `${ex.minReps}` : `${ex.minReps}–${ex.maxReps}`;
const RECOVERY = 'awt-recovery-v1', AUTH = 'awt-github-token';
function Stepper({label,value,onChange,step=1,max=Infinity}) {
 return <label className="stepper">{label}<input aria-label={label} type="number" min="0" max={max} step="any" value={value} onChange={e=>onChange(e.target.value)}/><div><button type="button" aria-label={'Decrease '+label} onClick={()=>onChange(Math.max(0,Number((+(value||0)-step).toFixed(10))))}>−</button><button type="button" aria-label={'Increase '+label} onClick={()=>onChange(Math.min(max,Number((+(value||0)+step).toFixed(10))))}>+</button></div></label>;
}
export default function Home() {
  const [remote, setRemote] = useState(null), [draft, setDraft] = useState(empty);
  const [sessionPlan, setSessionPlan] = useState(null);
  const [token, setToken] = useState(''), [credential, setCredential] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('');
  const [week, setWeek] = useState(1), [day, setDay] = useState(1), [idx, setIdx] = useState(0);
  const [weight, setWeight] = useState(''), [reps, setReps] = useState(''), [rir, setRir] = useState(''), [note, setNote] = useState('');
  const [ready,setReady]=useState(false), [restEnd,setRestEnd]=useState(null), [clock,setClock]=useState(Date.now());
  const [showMissing,setShowMissing]=useState(false);
  const [online,setOnline]=useState(true), [sound,setSound]=useState(false), [minutes,setMinutes]=useState(''), [speed,setSpeed]=useState(''), [incline,setIncline]=useState('');
  const [bonusMinutes,setBonusMinutes]=useState('10'), [bonusSpeed,setBonusSpeed]=useState('2.6'), [bonusIncline,setBonusIncline]=useState('11'), [bonusNotes,setBonusNotes]=useState('');
  const audio=useRef(null), scheduled=useRef([]), sounded=useRef(null);
  const recovered=useRef(false);
  const pending = useRef(null), submitting = useRef(false);
  const session = draft.sessions.find(s => s.id === draft.activeId);
  const program = remote?.program ?? recoveryProgram;
  const programInfo = remote?.programInfo ?? defaultProgramInfo;
  const exercises = program.filter(e => e.week === (session?.week ?? week) && e.day === (session?.day ?? day));
  const ex = exercises[idx] ?? exercises[0];
  const cardio = isCardio(ex), bodyweight=isBodyweight(ex);
  const plan = sessionPlan ?? remote?.plan;
  const target = plan && targetFromPlan(plan, ex);
  const targetWeight = target ? target.weight : ex.weight;
  const targetReps = target?.targetReps ?? ex.minReps;
  const done = session?.sets.filter(s => s.exerciseId === ex.id) ?? [];
  const bonus = session?.sets.find(s => s.exerciseId === OPTIONAL_TREADMILL_ID);
  const bonusMetrics = treadmillMetrics(+bonusMinutes,+bonusSpeed);
  // Keep active prescriptions pinned, but show history from the freshly fetched plan.
  const publishedHistory=latestHistory([sessionPlan,remote?.plan].filter(Boolean).flatMap(p=>p.workouts.flatMap(w=>w.exercises)).filter(t=>historyName(program.find(e=>e.id===t.exerciseId)?.name)===historyName(ex.name)).map(t=>t.lastSet));
  const historyFallback=latestHistory([publishedHistory,initialHistory[historyName(ex.name)]]);
  const lastSet=lastRecordedSet(ex,[...(remote?.queue.sessions || []),...draft.sessions.filter(s=>s.status==='finished')],program,historyFallback);
  const nextExercise = session ? [...exercises.slice(idx+1),...exercises.slice(0,idx)].find(e=>!session.skipped?.[e.id] && session.sets.filter(s=>s.exerciseId===e.id).length<e.sets) : exercises[idx+1];
  const missing = session ? exercises.map((e,i)=>({...e,index:i,logged:session.sets.filter(s=>s.exerciseId===e.id).length})).filter(e=>e.logged<e.sets && !session.skipped?.[e.id]) : [];

  function choose(w, d, revision = remote?.plan.revision ?? '') {
    setWeek(w); setDay(d); setIdx(0);
    // Remember selection independently of the recoverable workout.
    document.cookie = `awt-day=${w}-${d}; Max-Age=31536000; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    document.cookie = `awt-plan=${encodeURIComponent(revision)}; Max-Age=31536000; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  }
  async function load(auth = token, remember = false) {
    setBusy(!recovered.current && !session); setError('');
    try {
      const snapshot = await new GitHubStore({token: auth}).snapshot();
      if (session && JSON.stringify(program) !== JSON.stringify(snapshot.program)) throw Error('Finish the active workout before switching programs.');
      setRemote(snapshot);
      if (!session && !recovered.current) {
        const next = currentDay(snapshot.plan, snapshot.queue);
        const cookie = remember && document.cookie.match(/(?:^|; )awt-day=([1-9]\d*)-([1-6])(?:;|$)/);
        const samePlan = document.cookie.split('; ').includes('awt-plan=' + encodeURIComponent(snapshot.plan.revision));
        if (cookie && samePlan && !snapshot.queue.sessions.length) choose(+cookie[1], +cookie[2], snapshot.plan.revision);
        else if (next) choose(next.week, next.day, snapshot.plan.revision);
      }
      return true;
    } catch (e) { setError('Could not load Git workouts: ' + e.message); return false; }
    finally { setBusy(false); }
  }
  useEffect(() => {
    let auth='', cached=null;
    try {
      auth=localStorage.getItem(AUTH)||''; setToken(auth);
      const raw=localStorage.getItem(RECOVERY);
      if(raw) {const saved=JSON.parse(raw); const state=validate(saved.draft); recovered.current=!!state.activeId; setDraft(state);setSessionPlan(saved.sessionPlan);setIdx(saved.idx||0);setRestEnd(saved.restEnd||null);pending.current=saved.pending||null;
        if(saved.remote){validatePlan(saved.remote.plan,saved.remote.program ?? recoveryProgram);validateQueue(saved.remote.queue,saved.remote.program ?? recoveryProgram);cached=saved.remote;if(cached.registry)setExerciseRegistry(cached.registry);setRemote(cached);
          if(!recovered.current){const next=currentDay(cached.plan,cached.queue);const cookie=document.cookie.match(/(?:^|; )awt-day=([1-9]\d*)-([1-6])(?:;|$)/);const samePlan=document.cookie.split('; ').includes('awt-plan='+encodeURIComponent(cached.plan.revision));if(cookie&&samePlan&&!cached.queue.sessions.length)choose(+cookie[1],+cookie[2],cached.plan.revision);else if(next)choose(next.week,next.day,cached.plan.revision);setIdx(saved.idx||0);}
        }
      }
    } catch(e) {setError('Device recovery unavailable: '+e.message);}
    setOnline(navigator.onLine);
    try {setSound(localStorage.getItem('awt-timer-sound')==='true');} catch {}
    setReady(true);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register((process.env.NEXT_PUBLIC_BASE_PATH || '') + '/sw.js', {updateViaCache: 'none'}).catch(() => {});
    }
  }, []);
  useEffect(()=>{
    const update=()=>setOnline(navigator.onLine);
    window.addEventListener('online',update);window.addEventListener('offline',update);
    return ()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};
  },[]);
  function stopAlarm() { for(const node of scheduled.current) {try {node.stop();} catch {}} scheduled.current=[]; }
  function scheduleAlarm(deadline) {
    stopAlarm();
    if(!sound || !audio.current || !deadline || deadline<=Date.now()) return;
    const ctx=audio.current;
    ctx.resume().catch(()=>{});
    const when=ctx.currentTime+(deadline-Date.now())/1000;
    for(let i=0;i<3;i++) {
      const oscillator=ctx.createOscillator(),gain=ctx.createGain();
      oscillator.frequency.value=880;gain.gain.value=0.12;
      oscillator.connect(gain);gain.connect(ctx.destination);
      oscillator.start(when+i*0.3);oscillator.stop(when+i*0.3+0.15);scheduled.current.push(oscillator);
    }
  }
  function startRest() {if(sound && !audio.current){try {const Audio=window.AudioContext || window.webkitAudioContext;audio.current=new Audio();audio.current.resume().catch(()=>{});} catch {}}const end=Date.now()+REST_SECONDS*1000;setClock(Date.now());setRestEnd(end);scheduleAlarm(end);}
  function toggleSound() {
    const enabled=!sound;
    try {
      if(enabled) {const Audio=window.AudioContext || window.webkitAudioContext;if(!Audio)throw Error('Sound is unavailable in this browser.');audio.current ||= new Audio();audio.current.resume().catch(()=>setError('Tap Sound to enable timer audio.'));
        const tone=audio.current.createOscillator(),gain=audio.current.createGain();gain.gain.value=0.1;tone.connect(gain);gain.connect(audio.current.destination);tone.start();tone.stop(audio.current.currentTime+0.15);
      } else stopAlarm();
      localStorage.setItem('awt-timer-sound',String(enabled));setSound(enabled);
    } catch(e) {setError(e.message);}
  }
  useEffect(()=>{scheduleAlarm(restEnd);return stopAlarm;},[restEnd,sound]);
  useEffect(()=>{if(restEnd && clock>=restEnd && sounded.current!==restEnd){sounded.current=restEnd;if(sound)navigator.vibrate?.([200,100,200]);}},[clock,restEnd,sound]);
  useEffect(() => {
    setMinutes('');setSpeed('');setIncline('');
    setWeight(targetWeight ?? ''); setReps(targetReps); setRir(ex.rirMin ?? ''); setNote('');
  }, [ex.id, targetWeight, targetReps]);
  useEffect(() => {
    const warn = event => { if (session) {event.preventDefault(); event.returnValue = '';}};
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [session]);

  useEffect(()=>{
    if(!ready) return;
    try {localStorage.setItem(RECOVERY,JSON.stringify({draft,remote,sessionPlan,idx,restEnd,pending:pending.current}));}
    catch {setError('Device storage unavailable. Keep this page open until Git confirms your save.');}
  },[ready,draft,remote,sessionPlan,idx,restEnd]);
  useEffect(()=>{if(!restEnd && !session?.timerStartedAt)return;const id=setInterval(()=>setClock(Date.now()),250);return ()=>clearInterval(id);},[restEnd,session?.timerStartedAt]);
  function updateTiming(fn){if(pending.current)return;change(state=>({...state,sessions:state.sessions.map(s=>s.id===session.id?fn(s):s)}));setClock(Date.now());}
  function navigate(index) {setIdx(index);setError('');setShowMissing(false);}
  function change(fn) {
    try { const next=validate(fn(draft)); localStorage.setItem(RECOVERY,JSON.stringify({draft:next,remote,sessionPlan,idx,restEnd,pending:pending.current}));setDraft(next); setError('');setMessage('');setShowMissing(false); return true; }
    catch (e) { setError(e.message); return false; }
  }
  function logEntry() {
    const logged=change(state=>{
      const base={id:crypto.randomUUID(),notes:note,created:new Date().toISOString()};
      if(cardio) return record(state,ex,{...base,kind:'cardio',durationMinutes:+minutes,speedMph:speed===''?null:roundSpeed(speed),inclinePercent:incline===''?null:+incline,reps:0,weight:null,rir:null});
      if(reps==='') throw Error('Reps are required');
      return record(state,ex,{...base,weight:weight===''?null:+weight,reps:+reps,rir:rir===''?null:+rir});
    });
    if(logged && !cardio) startRest();
  }
  function logBonus() {
    change(state=>recordOptionalTreadmill(state,{id:crypto.randomUUID(),durationMinutes:bonusMinutes===''?0:+bonusMinutes,
      speedMph:bonusSpeed===''?0:roundSpeed(bonusSpeed),inclinePercent:bonusIncline===''?null:+bonusIncline,
      notes:bonusNotes,created:new Date().toISOString()}));
  }
  async function refreshApp() {
    setBusy(true);setError('');
    try {
      // Persist recovery before allowing a user-requested navigation.
      localStorage.setItem(RECOVERY,JSON.stringify({draft,remote,sessionPlan,idx,restEnd,pending:pending.current}));
      const updated=await applyAppUpdate();
      if(!updated)await load();
    } catch(e){setError('Could not refresh app: '+e.message);}
    finally{setBusy(false);}
  }
  async function connect(event) {
    event.preventDefault();
    const value = credential.trim();
    if (!value) {setError('Enter your GitHub repository token.'); return;}
    if (await load(value)) {localStorage.setItem(AUTH,value);setToken(value); setCredential(''); setMessage('GitHub connection remembered on this device.');}
  }
  function begin() {
    if (!remote) {setError('Load the program before starting.'); return;}
    const now = new Date();
    const date = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    let next = start(empty(), week, day, crypto.randomUUID(), date);
    next.sessions[0]={...next.sessions[0],elapsedSeconds:0,timerStartedAt:now.toISOString()};
    for (const e of exercises) {
      const increment = targetFromPlan(remote.plan, e)?.increment;
      if (increment != null) next = setIncrement(next, e, increment);
    }
    localStorage.setItem(RECOVERY,JSON.stringify({draft:next,remote,sessionPlan:remote.plan,idx}));recovered.current=true;setDraft(next); setSessionPlan(remote.plan); pending.current = null; setMessage(''); setError('');
  }
  function cancelWorkout() {
    if (!session || busy || submitting.current || pending.current) return;
    if (!window.confirm('Cancel this workout? All sets logged in this unfinished workout will be discarded. This cannot be undone.')) return;
    const cleared = empty();
    try { localStorage.setItem(RECOVERY, JSON.stringify({draft:cleared,remote,sessionPlan:null,idx:0,restEnd:null,pending:null})); }
    catch (e) { setError('Could not clear saved workout: '+e.message); return; }
    stopAlarm(); setRestEnd(null); setIdx(0); setShowMissing(false);
    pending.current=null; recovered.current=false; setDraft(cleared); setSessionPlan(null);
    setError(''); setMessage('Workout canceled. No workout was submitted.');
  }
  async function finishWorkout() {
    if (submitting.current) return;
    setShowMissing(missing.length>0);
    submitting.current = true; setBusy(true); setError(''); setMessage('');
    try {
      if (!pending.current) pending.current = makeSubmission(session, exercises, sessionPlan);
      localStorage.setItem(RECOVERY,JSON.stringify({draft,remote,sessionPlan,idx,restEnd,pending:pending.current}));
      const auth=localStorage.getItem(AUTH)||token;
      const result = await new GitHubStore({token:auth}).submit(pending.current, program);
      localStorage.setItem(RECOVERY,JSON.stringify({draft:empty(),remote:{...result,program:result.program ?? program,programInfo,registry:remote?.registry}}));recovered.current=false;setRestEnd(null);setRemote({...result,program:result.program ?? program,programInfo,registry:remote?.registry}); setDraft(empty()); setSessionPlan(null); pending.current = null;
      const next = currentDay(result.plan, result.queue); if (next) choose(next.week, next.day, result.plan.revision);
      setMessage('Workout saved to Git. Awaiting target processing; refresh from Git to check for an updated plan.');
      try {if(!await applyAppUpdate()){const latest=await new GitHubStore({token:auth}).snapshot();setRemote(latest);}} catch(e){setMessage('Workout saved to Git. App update deferred: '+e.message);}
    } catch (e) {setError('Workout not confirmed saved: ' + e.message + ' Your workout is retained on this device.');}
    finally {setBusy(false); submitting.current = false;}
  }

  return <main className={session ? "active-workout" : ""}>
    <h1>{programInfo.name}</h1>
    <p className="intro">Workouts recover on this device after reload.</p>
    {error && <p role="alert">{error}</p>}
    {showMissing && missing.length > 0 && <div className="missing-sets"><strong>Missing sets</strong>{missing.map(e=><button key={e.id} className="secondary" onClick={()=>{setIdx(e.index);setError('');}}>{e.name} · {e.logged}/{e.sets}</button>)}</div>}
    {message && <p role="status">{message}</p>}
    <details className={session ? "card connection compact-connection" : "card connection"} open={!token}>
      <summary>{token ? 'GitHub connected' : 'Connect GitHub'}</summary>
      {!token ? <form onSubmit={connect}>
        <label>GitHub repository token<input aria-label="GitHub repository token" type="password" autoComplete="off" value={credential} onChange={e => setCredential(e.target.value)}/></label>
        <small>Use a fine-grained token for {DEFAULT_REPOSITORY} with Contents read/write. It is remembered in this browser on this device and sent only to GitHub. Disconnect removes it.</small>
        <button disabled={!ready || busy || !credential}>Connect GitHub</button>
      </form> : <p>{online ? (token ? 'Token saved · sync on Finish' : 'Connect to sync') : 'Offline · logging on device'}. <button className="secondary" disabled={busy} onClick={() => {localStorage.removeItem(AUTH);setToken(''); setMessage('GitHub disconnected.');}}>Disconnect</button></p>}
      <button className="secondary" disabled={!ready || busy} onClick={refreshApp}>{busy ? 'Refreshing…' : 'Refresh Git'}</button>
      <small>Sets save on this device immediately. Internet is required to submit to GitHub.</small>
    </details>
    {!remote ? <p>{busy ? 'Loading workouts from Git…' : 'Connect or refresh to load the workout files.'}</p> : <>
      {!session && <section className="card">
        <div className="row">
          <label>Week<select aria-label="Week" value={week} disabled={busy} onChange={e => choose(+e.target.value, day)}>{Array.from({length:Math.max(...program.map(e=>e.week))},(_,i)=><option key={i}>{i+1}</option>)}</select></label>
          <label>Day<select aria-label="Day" value={day} disabled={busy} onChange={e => choose(week,+e.target.value)}>{Array.from({length:6},(_,i)=><option key={i}>{i+1}</option>)}</select></label>
        </div>
        <p>Program day {ordinal({week,day})} · {ex.dayLabel}</p>
        {!target && <p>This day is outside the saved upcoming plan. Original program targets will be used.</p>}
        {!currentDay(remote.plan, remote.queue) && <p>Program complete. Select a day to repeat it.</p>}
        <button disabled={busy} onClick={begin}>Start workout</button>
      </section>}
      {session && <p>{programInfo.name} · Workout {session.date} · Week {session.week}, day {session.day} · {pending.current ? 'Submission pending; retry to confirm save' : 'Saved on device'}</p>}
      {session && <section className="card">
        <label className="exercise-picker">Exercise<select aria-label="Exercise" value={Math.min(idx,exercises.length-1)} onChange={e=>navigate(+e.target.value)}>{exercises.map((e,i)=><option key={e.id} value={i}>{e.name}{session ? (session.skipped?.[e.id] ? ' · skipped' : ` · ${session.sets.filter(s=>s.exerciseId===e.id).length}/${e.sets}`) : ''}</option>)}</select></label>
        <h2>{ex.name}</h2>
        <p className="last-history" data-testid="last-set">{lastSet ? <>Last recorded set ({lastSet.date}): {lastSet.kind==='cardio' ? `${lastSet.durationMinutes} min · ${formatSpeed(lastSet.speedMph)} mph · ${lastSet.inclinePercent ?? '?'}%` : <>{lastSet.bodyweight ? 'Bodyweight' : `${lastSet.weight ?? 'Unknown'} ${lastSet.unit || 'lb'}${lastSet.loadSemantics?.includes('per hand') ? ' per hand' : ''}`} × {lastSet.reps} · RIR {lastSet.rir ?? 'unknown'}</>}</> : 'Last recorded set: no previous record available'}</p>
        <p className="workout-target" data-testid="target">{cardio ? `Cardio: ${cardioTarget(ex)} · conversational pace` : <>Target: {ex.sets} × {repRange(ex)} reps · {bodyweight ? 'Bodyweight' : `${targetWeight ?? 'Unspecified'} lb${ex.weightText.includes('per hand') ? ' per hand' : ''}`} · <span className="target-effort">RIR {ex.rirMin ?? 'unspecified'}{ex.rirMax !== ex.rirMin ? '–'+ex.rirMax : ''}</span></>}</p>
        <p className="extra">Program range: {ex.minReps}–{ex.maxReps} reps · Original load: {ex.weightText || 'Unspecified'} · Rest {REST_SECONDS} seconds</p>
        {lastSet?.userComment && <p className="last-history" data-testid="user-machine-note"><strong>Exercise notes ({lastSet.userComment.date}):</strong> {lastSet.userComment.text}</p>}
        {session && <fieldset disabled={busy || !!pending.current}>
          {cardio ? <div className="controls cardio-controls"><Stepper label="Minutes" value={minutes} onChange={setMinutes}/><Stepper label="Speed (mph)" value={speed} onChange={setSpeed} step={0.1}/><Stepper label="Incline (%)" value={incline} onChange={setIncline} max={100}/></div> : <div className="controls">
            {bodyweight ? <div className="bodyweight-label">Bodyweight</div> : <Stepper label="Load" value={weight} onChange={setWeight} step={session.increments?.[ex.id]||5}/> }
            <Stepper label="Reps" value={reps} onChange={setReps}/>
            <Stepper label="Actual RIR" value={rir} onChange={setRir} max={10}/>
          </div>}

          {cardio && <p>Minutes required · speed and incline optional</p>}
          <button className="wide" disabled={done.length >= ex.sets || !!session.skipped?.[ex.id]} onClick={logEntry}>{cardio ? 'Complete cardio' : 'Complete set'}</button>
          <details><summary>Notes & equipment</summary>{session.skipped?.[ex.id] && <button onClick={()=>change(st=>({...st,sessions:st.sessions.map(x=>{if(x.id!==session.id)return x;const skipped={...x.skipped};delete skipped[ex.id];return {...x,skipped};})}))}>Require remaining sets</button>}<label>Exercise notes<input value={note} onChange={e=>setNote(e.target.value)}/></label>
          {!bodyweight && <label>Equipment increment (lb, optional)<input aria-label="Equipment increment" type="number" min="0" step="any" value={session.increments?.[ex.id] ?? ''} onChange={e=>change(s=>setIncrement(s,ex,+e.target.value))}/></label>}</details>
        </fieldset>}
        {session && !cardio && <div className="timer" role="timer">{restEnd && clock>=restEnd ? 'Rest complete · ' : 'Rest '}{Math.floor(Math.max(0,Math.ceil(((restEnd||clock)-clock)/1000))/60)}:{String(Math.max(0,Math.ceil(((restEnd||clock)-clock)/1000))%60).padStart(2,'0')} <button className="secondary" onClick={startRest}>Restart</button><button className="secondary" onClick={()=>{setRestEnd(null);stopAlarm();}}>Clear</button><button className="secondary" aria-pressed={sound} onClick={toggleSound}>Sound {sound ? 'on' : 'off'}</button></div>}
        <p className="sets-count">{session?.skipped?.[ex.id] && <strong>Skipped: machine unavailable · </strong>}<span>{done.length}/{ex.sets} sets logged</span>{session && done.length < ex.sets && !session.skipped?.[ex.id] ? ` · ${ex.sets-done.length} sets remaining` : ''}</p><div className="logged-sets">
        {done.map((s,i)=><p key={s.id}>{s.kind==='cardio' ? `${s.durationMinutes} min · ${formatSpeed(s.speedMph)} mph · ${s.inclinePercent ?? '?'}% incline` : <>Set {i+1}: {s.bodyweight ? 'Bodyweight' : `${s.weight ?? 'Unspecified'} lb`} × {s.reps} · RIR {s.rir ?? 'unknown'}</>} {s.notes}
          <button className="secondary" disabled={busy || !!pending.current} onClick={()=>change(st=>({...st,sessions:st.sessions.map(x=>x.id===session.id ? {...x,sets:x.sets.filter(row=>row.id!==s.id)} : x)}))}>Remove set {i+1}</button>
        </p>)}
        </div>
        {target && <details className="target-rationale" key={ex.id} data-testid="exercise-target-reason"><summary>Why this target?</summary><p>{target.reason}</p></details>}
        <details className="extra"><summary>Original program notes</summary><p>{ex.notes}</p></details>
      </section>}
      {session && <div className="next-up">Next up: {nextExercise?.name || 'Finish workout'}</div>}
      {session && <details className="workout-timing"><summary>Workout time {durationLabel(elapsedSeconds(session,clock))}</summary><fieldset disabled={busy || !!pending.current}><div className="row"><button className="secondary" onClick={()=>updateTiming(s=>s.timerStartedAt ? stopWorkoutTimer(s) : {...s,elapsedSeconds:s.elapsedSeconds||0,timerStartedAt:new Date().toISOString()})}>{session.timerStartedAt ? 'Stop workout timer' : 'Resume workout timer'}</button><label>Total minutes<input aria-label="Workout total minutes" type="number" min="0" step="0.1" value={Math.round(elapsedSeconds(session,clock)/60*10)/10} onChange={e=>{if(e.target.value!=='')updateTiming(s=>({...s,elapsedSeconds:+e.target.value*60,timerStartedAt:null}));}}/></label></div><small>Editing total minutes stops the timer. Resume to continue timing.</small></fieldset></details>}
      {session && <details className="optional-treadmill" data-testid="optional-treadmill">
        <summary>Optional treadmill {bonus ? '· logged' : '· add if time allows'}</summary>
        {bonus ? <div className="optional-treadmill-record"><p>{bonus.durationMinutes} min · {formatSpeed(bonus.speedMph)} mph · {bonus.inclinePercent}% incline</p>
          <p>About {treadmillMetrics(bonus.durationMinutes,bonus.speedMph)?.distanceMiles.toFixed(2)} mi · {treadmillMetrics(bonus.durationMinutes,bonus.speedMph)?.stepsLow.toLocaleString()}–{treadmillMetrics(bonus.durationMinutes,bonus.speedMph)?.stepsHigh.toLocaleString()} estimated steps</p>
          {bonus.notes && <p>{bonus.notes}</p>}
          <button className="secondary" disabled={busy || !!pending.current} onClick={()=>change(st=>({...st,sessions:st.sessions.map(s=>s.id===session.id?{...s,sets:s.sets.filter(x=>x.id!==bonus.id)}:s)}))}>Remove optional treadmill</button></div>
          : <fieldset disabled={busy || !!pending.current}>
            <div className="controls"><Stepper label="Treadmill minutes" value={bonusMinutes} onChange={setBonusMinutes}/><Stepper label="Treadmill speed (mph)" value={bonusSpeed} onChange={setBonusSpeed} step={0.1}/><Stepper label="Treadmill incline (%)" value={bonusIncline} onChange={setBonusIncline} max={100}/></div>
            <label>Treadmill notes (optional)<input value={bonusNotes} onChange={e=>setBonusNotes(e.target.value)}/></label>
            <p>{bonusMetrics ? <>About {bonusMetrics.distanceMiles.toFixed(2)} mi · {bonusMetrics.stepsLow.toLocaleString()}–{bonusMetrics.stepsHigh.toLocaleString()} estimated steps</> : 'Enter minutes and speed to estimate distance and steps'}</p>
            <small>Steps estimated using 0.65–0.75 m per step. No daily step-count data is used. Skipping this does not affect workout completion.</small>
            <button className="wide" onClick={logBonus}>Log optional treadmill</button>
          </fieldset>}
      </details>}
      {session && <div className="row"><button disabled={idx>=exercises.length-1} onClick={()=>navigate(idx+1)}>Next exercise</button></div>}
      {session && <button className="wide" disabled={busy} onClick={()=>finishWorkout()}>{busy ? 'Saving to Git…' : 'Finish workout'}</button>}
       {session && <button className="secondary wide" disabled={busy || !!pending.current} onClick={cancelWorkout}>Cancel workout</button>}
       {session && pending.current && <small>Cancellation is unavailable after a submission attempt until GitHub confirms whether it was saved.</small>}
      <details className="card overview">
        <summary>Awaiting processing ({remote.queue.sessions.length})</summary>
        <p>Completed sessions stay queued until the scheduled processor verifies Sheets and publishes upcoming targets. The combined Outlook/workout task checks every two hours while the computer and app are running.</p>
        {remote.queue.sessions.map(s=><details key={s.id}><summary>{s.date} · W{s.week} D{s.day} · {s.sets.length} sets</summary>
          {s.sets.map(set=><p key={set.id}>{set.exerciseId===OPTIONAL_TREADMILL_ID ? 'Optional Treadmill Walk' : program.find(e=>e.id===set.exerciseId)?.name} · {set.kind==='cardio' ? `${set.durationMinutes} min · ${formatSpeed(set.speedMph)} mph · ${set.inclinePercent ?? '?'}% incline` : `${set.bodyweight ? 'Bodyweight' : `${set.weight ?? 'unknown'} lb`} × ${set.reps} · RIR ${set.rir ?? 'unknown'}`}</p>)}
        </details>)}
      </details>
      <section className="card overview"><h2>Next six workouts</h2><p>Plan updated {new Date(remote.plan.updatedAt).toLocaleString()}</p>
        {remote.plan.workouts.map(w=><details key={`${w.week}-${w.day}`}><summary>Week {w.week}, day {w.day} · {w.dayLabel}</summary>
          {w.exercises.map(t=>{const exercise=program.find(e=>e.id===t.exerciseId);return <p key={t.exerciseId}>{exercise.name}: {isCardio(exercise) ? cardioTarget(exercise) : <>{isBodyweight(exercise) ? 'Bodyweight' : `${t.weight ?? 'Unspecified'} lb`} × {repRange(exercise)} reps</>} · {t.reason}</p>;})}
        </details>)}
      </section>
    </>}
  </main>;
}
