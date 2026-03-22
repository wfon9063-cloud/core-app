'use client'
import { useState, useEffect } from "react";

const SK = "core-v6";
const uid = () => Math.random().toString(36).slice(2, 9);
const todayStr = () => new Date().toISOString().slice(0, 10);
const fmtDate = (s) => { const p=s.split("-"); return `${parseInt(p[1])}/${parseInt(p[2])}`; };
const daysLeft = (ds) => { if(!ds)return null; return Math.ceil((new Date(ds)-new Date())/86400000); };

const CATS = [
  { id:"health", label:"健康",   color:"#e05252", icon:"♥" },
  { id:"work",   label:"仕事",   color:"#d4763b", icon:"◈" },
  { id:"skill",  label:"スキル", color:"#4a9eda", icon:"◇" },
  { id:"other",  label:"その他", color:"#7a7a8a", icon:"○" },
];
const getCat = (id) => CATS.find(c=>c.id===id) || CATS[3];

const DAYS = ["日","月","火","水","木","金","土"];

function isDue(task) {
  if (task.type === "onetime") return task.logs.length === 0;
  const r = task.repeat || "daily";
  if (r === "daily") return true;
  if (r === "weekly") return (task.days||[]).includes(new Date().getDay());
  if (r === "interval") {
    const n = task.interval || 1;
    const diff = Math.floor((new Date() - new Date(task.createdAt)) / 86400000);
    return diff % n === 0;
  }
  return true;
}

function repeatLabel(task) {
  const r = task.repeat || "daily";
  if (r === "daily") return "毎日";
  if (r === "weekly") return (task.days||[]).map(d=>DAYS[d]).join("・") + "曜";
  if (r === "interval") return `${task.interval||1}日ごと`;
  return "毎日";
}

function calcStreak(task) {
  let s = 0;
  const d = new Date();
  while (true) {
    const key = d.toISOString().slice(0,10);
    if (!task.logs.some(l=>l.date===key)) break;
    s++;
    d.setDate(d.getDate()-1);
  }
  return s;
}

// ── Main ──────────────────────────────────────────────────────
export default function App() {
  const [data, setData] = useState({ goals:[], weight:{ logs:[], target:null } });
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState("home");
  const [selGoalId, setSelGoalId] = useState(null);
  const [selTaskId, setSelTaskId] = useState(null);
  const [form, setForm] = useState({});
  const [taskForm, setTaskForm] = useState({ title:"", type:"check", unit:"", targetVal:"", repeat:"daily", days:[], interval:"" });
  const [countInput, setCountInput] = useState("");
  const [weightInput, setWeightInput] = useState("");
  const [weightTargetInput, setWeightTargetInput] = useState("");
  const [weightDeadlineInput, setWeightDeadlineInput] = useState("");
  const [weightDateInput, setWeightDateInput] = useState("");
  const [chartMode, setChartMode] = useState("daily");
  const [celebrating, setCelebrating] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = localStorage.getItem(SK); const r = raw ? { value: raw } : null;
        if (r) {
          const parsed = JSON.parse(r.value);
          if (!parsed.weight) parsed.weight = { logs:[], target:null };
          setData(parsed);
        }
      } catch {}
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (loaded) { try { localStorage.setItem(SK, JSON.stringify(data)); } catch(e){} }
  }, [data, loaded]);

  const selGoal = data.goals.find(g=>g.id===selGoalId);
  const selTask = selGoal?.tasks?.find(t=>t.id===selTaskId);
  const td = todayStr();

  // ── Goal ────────────────────────────────────────────────────
  function addGoal() {
    if (!form.title?.trim()) return;
    setData(d => ({ ...d, goals: [...d.goals, {
      id:uid(), title:form.title.trim(), category:form.category||"health",
      why:(form.why||"").trim(), deadline:form.deadline||"",
      tasks:[], createdAt:Date.now()
    }]}));
    setForm({});
    setTab("home");
  }

  function deleteGoal(id) {
    setData(d => ({ ...d, goals: d.goals.filter(g=>g.id!==id) }));
    setTab("home");
  }

  // ── Task ────────────────────────────────────────────────────
  function addTask() {
    const title = (taskForm.title||"").trim();
    if (!title) return;
    const task = {
      id:uid(), title, type:taskForm.type||"check",
      unit:(taskForm.unit||"").trim(),
      targetVal:taskForm.targetVal ? parseFloat(taskForm.targetVal) : null,
      repeat:taskForm.repeat||"daily",
      days:taskForm.repeat==="weekly" ? (taskForm.days||[]) : [],
      interval:taskForm.repeat==="interval" ? (parseInt(taskForm.interval)||1) : 1,
      logs:[], createdAt:Date.now()
    };
    setData(d => ({ ...d, goals: d.goals.map(g =>
      g.id!==selGoalId ? g : { ...g, tasks:[...(g.tasks||[]), task] }
    )}));
    setTaskForm({ title:"", type:"check", unit:"", targetVal:"", repeat:"daily", days:[], interval:"" });
    setTab("goal");
  }

  function toggleCheck(goalId, taskId) {
    setData(d => ({ ...d, goals: d.goals.map(g =>
      g.id!==goalId ? g : { ...g, tasks:(g.tasks||[]).map(t => {
        if (t.id!==taskId) return t;
        const has = t.logs.some(l=>l.date===td);
        return { ...t, logs: has ? t.logs.filter(l=>l.date!==td) : [...t.logs,{id:uid(),date:td,val:1}] };
      })}
    )}));
  }

  function recordCount(goalId, taskId, val) {
    const v = parseFloat(val);
    if (isNaN(v)) return;
    setData(d => ({ ...d, goals: d.goals.map(g =>
      g.id!==goalId ? g : { ...g, tasks:(g.tasks||[]).map(t => {
        if (t.id!==taskId) return t;
        const logs = [...t.logs.filter(l=>l.date!==td), {id:uid(),date:td,val:v}];
        return { ...t, logs };
      })}
    )}));
    setCountInput("");
  }

  function completeOnetime(goalId, taskId) {
    setData(d => ({ ...d, goals: d.goals.map(g =>
      g.id!==goalId ? g : { ...g, tasks:(g.tasks||[]).map(t =>
        t.id!==taskId ? t : { ...t, logs:[...t.logs,{id:uid(),date:td,val:1}] }
      )}
    )}));
  }

  function deleteTask(gid, tid) {
    setData(d => ({ ...d, goals: d.goals.map(g =>
      g.id!==gid ? g : { ...g, tasks:(g.tasks||[]).filter(t=>t.id!==tid) }
    )}));
    setTab("goal");
  }

  // ── Weight ──────────────────────────────────────────────────
  function addWeight() {
    const v = parseFloat(weightInput);
    if (isNaN(v) || v <= 0) return;
    const dateKey = weightDateInput || td;
    setData(d => {
      const w = d.weight || { logs:[], target:null };
      const logs = [...w.logs.filter(l=>l.date!==dateKey), {id:uid(),date:dateKey,val:v}]
        .sort((a,b)=>a.date.localeCompare(b.date));
      return { ...d, weight:{ ...w, logs } };
    });
    setWeightInput("");
    setWeightDateInput("");
  }

  function setWeightTarget() {
    const v = parseFloat(weightTargetInput);
    if (isNaN(v) || v <= 0) return;
    setData(d => ({ ...d, weight:{ ...(d.weight||{logs:[]}), target:v, deadline:weightDeadlineInput||null } }));
    setWeightTargetInput("");
    setWeightDeadlineInput("");
  }

  function deleteWeightLog(id) {
    setData(d => ({ ...d, weight:{ ...d.weight, logs:d.weight.logs.filter(l=>l.id!==id) } }));
  }

  // ── Stats ────────────────────────────────────────────────────
  const allDueTasks = data.goals.flatMap(g=>(g.tasks||[]).filter(isDue));
  const todayDone = allDueTasks.filter(t=>t.logs.some(l=>l.date===td)).length;
  const todayTotal = allDueTasks.length;

  const wLogs = data.weight?.logs || [];
  const wTarget = data.weight?.target || null;
  const wDeadline = data.weight?.deadline || null;
  const wLatest = wLogs.length > 0 ? wLogs[wLogs.length-1].val : null;
  const wToGoal = wLatest !== null && wTarget !== null ? (wLatest - wTarget).toFixed(1) : null;
  const wDaysLeft = wDeadline ? Math.ceil((new Date(wDeadline) - new Date()) / 86400000) : null;

  if (!loaded) return null;

  const goBack = () => {
    if (tab==="task") { setTab("goal"); setCountInput(""); }
    else if (tab==="new-task") setTab("goal");
    else if (tab==="new-goal") setTab("home");
    else { setTab("home"); setSelGoalId(null); }
  };

  const showBack = !["home","weight"].includes(tab);

  return (
    <div style={S.root}>
      <style>{CSS}</style>
      {celebrating && <Confetti />}

      {/* TOP BAR */}
      <div style={S.topBar}>
        {showBack
          ? <button style={S.backBtn} onClick={goBack}>‹ 戻る</button>
          : <div style={{width:64}}/>}
        <div style={S.logoWrap}><span style={S.logoC}>C</span><span style={S.logoRest}>ORE</span></div>
        {tab==="home"
          ? <button style={S.topAddBtn} onClick={()=>setTab("new-goal")}>＋ 目標</button>
          : <div style={{width:64}}/>}
      </div>

      {/* CONTENT */}
      <div style={S.content}>

        {/* ══ HOME ══ */}
        {tab==="home" && (
          <div className="fade-in">

            {/* 大リング：今日の総合進捗 */}
            <div style={S.dashHero}>
              <div style={{position:"relative"}}>
                <BigRing value={todayTotal>0?Math.round(todayDone/todayTotal*100):0} size={160}/>
                <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",pointerEvents:"none"}}>
                  <div style={{fontSize:11,color:"#bbb",letterSpacing:2,marginBottom:2}}>TODAY</div>
                  <div style={{fontSize:36,color:"#e05252",fontVariantNumeric:"tabular-nums",lineHeight:1}}>{todayDone}</div>
                  <div style={{fontSize:12,color:"#ccc"}}>/ {todayTotal} タスク</div>
                </div>
              </div>
              <div style={S.dashHeroStats}>
                <div style={S.dashMiniStat}>
                  <div style={{fontSize:20,color:"#333",fontVariantNumeric:"tabular-nums"}}>{data.goals.length}</div>
                  <div style={{fontSize:10,color:"#bbb",letterSpacing:1}}>目標</div>
                </div>
                <div style={S.dashDivider}/>
                <div style={S.dashMiniStat}>
                  <div style={{fontSize:20,color:"#e05252",fontVariantNumeric:"tabular-nums"}}>
                    {todayTotal>0?Math.round(todayDone/todayTotal*100):0}%
                  </div>
                  <div style={{fontSize:10,color:"#bbb",letterSpacing:1}}>達成率</div>
                </div>
                <div style={S.dashDivider}/>
                <div style={S.dashMiniStat}>
                  <div style={{fontSize:20,color:"#4caf7d",fontVariantNumeric:"tabular-nums"}}>
                    {data.goals.flatMap(g=>g.tasks||[]).reduce((a,t)=>{
                      let s=0,d=new Date();
                      while(t.logs.some(l=>l.date===d.toISOString().slice(0,10))){s++;d.setDate(d.getDate()-1);}
                      return a+(s>0?1:0);
                    },0)}
                  </div>
                  <div style={{fontSize:10,color:"#bbb",letterSpacing:1}}>継続中</div>
                </div>
              </div>
            </div>

            {/* 週間バー */}
            <WeekBar goals={data.goals} />

            {/* 目標カード群 */}
            {data.goals.length===0 ? (
              <div style={S.empty}>
                <div style={{fontSize:44,color:"#e8e8e8",marginBottom:12}}>◎</div>
                <div style={{fontSize:15,color:"#ccc",marginBottom:6}}>目標がまだない</div>
                <div style={{fontSize:12,color:"#ddd"}}>右上の「＋ 目標」から始めよう</div>
              </div>
            ) : (
              <div style={{display:"flex",flexDirection:"column",gap:10}}>
                {data.goals.map(g => {
                  const tasks = g.tasks||[];
                  const due = tasks.filter(isDue);
                  const done = due.filter(t=>t.logs.some(l=>l.date===td)).length;
                  const allDone = tasks.filter(t=>t.logs.length>0).length;
                  const pct = due.length>0 ? Math.round(done/due.length*100) : 0;
                  const cat = getCat(g.category);
                  const dl = daysLeft(g.deadline);
                  const streakCount = tasks.filter(t=>{
                    if(!isDue(t))return false;
                    return t.logs.some(l=>l.date===td);
                  }).length;
                  return (
                    <button key={g.id} style={S.dashGoalCard} className="card-press"
                      onClick={()=>{setSelGoalId(g.id);setTab("goal");}}>
                      <div style={{display:"flex",alignItems:"center",gap:12}}>
                        {/* ミニリング */}
                        <div style={{position:"relative",flexShrink:0}}>
                          <MiniRing value={pct} color={cat.color} size={52}/>
                          <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
                            <span style={{fontSize:10,color:cat.color,fontFamily:"Georgia,serif"}}>{pct}%</span>
                          </div>
                        </div>
                        <div style={{flex:1,minWidth:0}}>
                          <div style={{fontSize:14,color:"#222",marginBottom:4,lineHeight:1.3,textAlign:"left",
                            overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{g.title}</div>
                          <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
                            <span style={{fontSize:10,background:cat.color+"18",color:cat.color,borderRadius:10,padding:"2px 8px"}}>{cat.label}</span>
                            {dl!==null && <span style={{fontSize:10,color:dl<7?"#e05252":"#bbb"}}>あと{dl}日</span>}
                            <span style={{fontSize:10,color:"#ccc"}}>{done}/{due.length}完了</span>
                          </div>
                        </div>
                        <span style={{color:"#ddd",fontSize:16,flexShrink:0}}>›</span>
                      </div>
                      {/* タスクドット */}
                      {tasks.length>0 && (
                        <div style={{display:"flex",gap:4,marginTop:10,flexWrap:"wrap"}}>
                          {tasks.map(t=>{
                            const d = isDue(t);
                            const done = t.logs.some(l=>l.date===td);
                            return (
                              <div key={t.id} style={{
                                width:8,height:8,borderRadius:"50%",
                                background: done ? cat.color : d ? "#e8e8e8" : "#f4f4f4",
                                border: done ? "none" : `1px solid ${d?"#ddd":"#eee"}`,
                              }}/>
                            );
                          })}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* 今日のタスク一覧 */}
            {todayTotal > 0 && (
              <div style={{marginTop:14}}>
                <div style={{fontSize:10,color:"#bbb",letterSpacing:2,marginBottom:10}}>今日やること</div>
                <div style={{display:"flex",flexDirection:"column",gap:6}}>
                  {data.goals.flatMap(g => {
                    const cat = getCat(g.category);
                    return (g.tasks||[])
                      .filter(t => isDue(t) && t.type!=="onetime")
                      .map(t => {
                        const done = t.logs.some(l=>l.date===td);
                        return (
                          <button key={t.id} style={{...S.todayTaskRow,
                            background: done?"#fafafa":"#fff",
                            borderColor: done?"#f0f0f0":"#ebebeb",
                          }} onClick={()=>{
                            if(t.type==="check"){
                              toggleCheck(g.id,t.id);
                            } else {
                              setSelGoalId(g.id);
                              setSelTaskId(t.id);
                              setTab("task");
                            }
                          }}>
                            <div style={{...S.todayTaskCheck,
                              background: done?cat.color:"#fff",
                              border:`2px solid ${done?cat.color:"#ddd"}`,
                            }}>
                              {done&&<span style={{color:"#fff",fontSize:11}}>✓</span>}
                            </div>
                            <div style={{flex:1,textAlign:"left"}}>
                              <div style={{fontSize:13,color:done?"#bbb":"#222",
                                textDecoration:done?"line-through":"none",lineHeight:1.3}}>
                                {t.title}
                                {t.unit&&<span style={{color:"#ccc",fontSize:11}}> · {t.targetVal}{t.unit}</span>}
                              </div>
                              <div style={{fontSize:10,color:"#ccc",marginTop:2}}>{g.title}</div>
                            </div>
                            <div style={{width:6,height:6,borderRadius:"50%",background:cat.color,flexShrink:0}}/>
                          </button>
                        );
                      });
                  })}
                </div>
              </div>
            )}
          </div>
        )}
        {tab==="weight" && (
          <div className="fade-in">
            <div style={{display:"flex",gap:10,marginBottom:wDaysLeft!==null?10:16}}>
              <div style={S.wStat}>
                <div style={{fontSize:24,color:"#e05252",lineHeight:1,fontFamily:"Georgia,serif"}}>{wLatest??"-"}<span style={{fontSize:11,color:"#bbb",fontFamily:"inherit"}}>kg</span></div>
                <div style={{fontSize:10,color:"#bbb",letterSpacing:1,marginTop:4}}>現在</div>
              </div>
              <div style={S.wStat}>
                <div style={{fontSize:24,color:wTarget?"#333":"#ddd",lineHeight:1,fontFamily:"Georgia,serif"}}>{wTarget??"-"}<span style={{fontSize:11,color:"#bbb",fontFamily:"inherit"}}>kg</span></div>
                <div style={{fontSize:10,color:"#bbb",letterSpacing:1,marginTop:4}}>目標</div>
              </div>
              <div style={S.wStat}>
                <div style={{fontSize:24,lineHeight:1,fontFamily:"Georgia,serif",
                  color:wToGoal!==null?(parseFloat(wToGoal)<=0?"#4caf7d":"#e05252"):"#ddd"}}>
                  {wToGoal!==null
                    ? parseFloat(wToGoal)<=0
                      ? "達成"
                      : `-${wToGoal}`
                    : "-"}
                  {wToGoal!==null&&parseFloat(wToGoal)>0&&<span style={{fontSize:11,color:"#bbb",fontFamily:"inherit"}}>kg</span>}
                </div>
                <div style={{fontSize:10,color:"#bbb",letterSpacing:1,marginTop:4}}>あと</div>
              </div>
            </div>

            {/* 期限バナー */}
            {wDaysLeft!==null && (
              <div style={{...S.wCard, marginBottom:16, padding:"10px 16px",
                background: wDaysLeft<=7?"#fff5f5":"#fff",
                borderLeft:`3px solid ${wDaysLeft<=7?"#e05252":"#ddd"}`}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <span style={{fontSize:12,color:"#bbb"}}>期限：{wDeadline?.replace(/-/g,"/")}</span>
                  <span style={{fontSize:13,color:wDaysLeft<=7?"#e05252":wDaysLeft<=0?"#e05252":"#888",fontFamily:"Georgia,serif"}}>
                    {wDaysLeft>0?`あと${wDaysLeft}日`:wDaysLeft===0?"今日が期限":"期限超過"}
                  </span>
                </div>
              </div>
            )}

            {wLogs.length>1 && <WeightChart logs={wLogs} target={wTarget} mode={chartMode} onModeChange={setChartMode}/>}

            <div style={S.wCard}>
              <div style={S.wCardLabel}>体重を記録</div>
              <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:8}}>
                <input style={{...S.input,flex:1,fontSize:20,textAlign:"center",fontFamily:"Georgia,serif"}}
                  type="number" inputMode="decimal" step="0.1" placeholder="65.0"
                  value={weightInput} onChange={e=>setWeightInput(e.target.value)}/>
                <span style={{color:"#bbb",flexShrink:0}}>kg</span>
              </div>
              <div style={{display:"flex",gap:8,alignItems:"center"}}>
                <input style={{...S.input,flex:1,fontSize:13,color:weightDateInput?"#222":"#bbb"}}
                  type="date" value={weightDateInput}
                  max={td}
                  onChange={e=>setWeightDateInput(e.target.value)}
                  placeholder={td}/>
                <button type="button" style={{...S.wBtn, background:weightInput?"#e05252":"#eee", color:weightInput?"#fff":"#bbb", flexShrink:0}}
                  onClick={addWeight}>記録</button>
              </div>
              <div style={{fontSize:10,color:"#ccc",marginTop:6}}>日付を変えると過去の日に記録できます</div>
            </div>

            <div style={S.wCard}>
              <div style={S.wCardLabel}>
                目標体重を設定
                {wTarget&&<span style={{color:"#e05252",marginLeft:8}}>{wTarget}kg{wDeadline?` · ${wDeadline.replace(/-/g,"/")}まで`:""}</span>}
              </div>
              <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:8}}>
                <input style={{...S.input,flex:1,fontSize:18,textAlign:"center"}}
                  type="number" inputMode="decimal" step="0.1" placeholder="60.0"
                  value={weightTargetInput} onChange={e=>setWeightTargetInput(e.target.value)}/>
                <span style={{color:"#bbb",flexShrink:0}}>kg</span>
              </div>
              <div style={{display:"flex",gap:8,alignItems:"center"}}>
                <input style={{...S.input,flex:1,color:weightDeadlineInput?"#222":"#bbb"}}
                  type="date" value={weightDeadlineInput}
                  onChange={e=>setWeightDeadlineInput(e.target.value)}/>
                <button type="button" style={{...S.wBtn, background:weightTargetInput?"#555":"#eee", color:weightTargetInput?"#fff":"#bbb", flexShrink:0}}
                  onClick={setWeightTarget}>設定</button>
              </div>
            </div>

            {wLogs.length>0 ? (
              <div style={S.wCard}>
                <div style={S.wCardLabel}>記録履歴</div>
                <div style={{maxHeight:260,overflowY:"auto"}}>
                  {[...wLogs].reverse().map(l=>(
                    <div key={l.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:"1px solid #f5f5f5"}}>
                      <span style={{fontSize:12,color:"#bbb"}}>{fmtDate(l.date)}</span>
                      <div style={{display:"flex",alignItems:"center",gap:12}}>
                        <span style={{fontSize:16,fontFamily:"Georgia,serif",color:"#333"}}>{l.val}<span style={{fontSize:11,color:"#bbb"}}> kg</span></span>
                        {wTarget && <span style={{fontSize:11,color:l.val<=wTarget?"#4caf7d":"#e05252"}}>
                          {l.val<=wTarget?"✓ 達成":`あと${(l.val-wTarget).toFixed(1)}kg`}
                        </span>}
                        <button onClick={()=>deleteWeightLog(l.id)} style={{background:"none",border:"none",color:"#ddd",fontSize:18,cursor:"pointer",lineHeight:1}}>×</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{textAlign:"center",padding:"40px 0",color:"#ddd"}}>
                <div style={{fontSize:36,marginBottom:8}}>♥</div>
                <div style={{fontSize:13}}>まだ記録なし</div>
              </div>
            )}
          </div>
        )}

        {/* ══ GOAL DETAIL ══ */}
        {tab==="goal" && selGoal && (
          <div className="fade-in">
            {(() => {
              const cat = getCat(selGoal.category);
              const tasks = selGoal.tasks||[];
              const due = tasks.filter(isDue);
              const done = due.filter(t=>t.logs.some(l=>l.date===td)).length;
              const pct = due.length>0 ? Math.round(done/due.length*100) : 0;
              const dl = daysLeft(selGoal.deadline);
              return (
                <>
                  <div style={{...S.goalHeader, borderLeftColor:cat.color}}>
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                      <span style={{color:cat.color,fontSize:18}}>{cat.icon}</span>
                      <span style={{fontSize:17,color:"#222",lineHeight:1.4}}>{selGoal.title}</span>
                    </div>
                    {selGoal.why && <div style={{fontSize:12,color:"#bbb",fontStyle:"italic",marginBottom:4}}>「{selGoal.why}」</div>}
                    {dl!==null && <div style={{fontSize:11,color:dl<7?"#e05252":"#bbb"}}>期限: {selGoal.deadline.replace(/-/g,"/")}　あと{dl}日</div>}
                  </div>
                  {tasks.length>0 && (
                    <div style={S.todayBar}>
                      <div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:"#bbb",marginBottom:6}}>
                        <span>今日の達成</span><span style={{color:cat.color}}>{done}/{due.length}</span>
                      </div>
                      <div style={{height:5,background:"#eee",borderRadius:3,overflow:"hidden"}}>
                        <div style={{height:"100%",width:`${pct}%`,background:cat.color,borderRadius:3,transition:"width 0.5s"}}/>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}

            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
              <span style={{fontSize:11,color:"#bbb",letterSpacing:2}}>タスク</span>
              <button style={S.addTaskBtn} onClick={()=>{setTaskForm({title:"",type:"check",unit:"",targetVal:"",repeat:"daily",days:[],interval:""});setTab("new-task");}}>＋ 追加</button>
            </div>

            {(selGoal.tasks||[]).length===0 ? (
              <div style={{fontSize:13,color:"#ccc",textAlign:"center",padding:"24px 0"}}>タスクを追加して目標を分解しよう</div>
            ) : (
              <div style={{display:"flex",flexDirection:"column",gap:8}}>
                {(selGoal.tasks||[]).map(task => {
                  const cat = getCat(selGoal.category);
                  const due = isDue(task);
                  const done = task.logs.some(l=>l.date===td);
                  const isOne = task.type==="onetime";
                  const completed = isOne && task.logs.length>0;
                  const s = calcStreak(task);
                  return (
                    <div key={task.id} style={{...S.taskRow, opacity:(!due&&!isOne)||completed?0.4:1}}>
                      {task.type!=="count" && (
                        <button style={{...S.chk,
                          background:done?cat.color:!due?"#f4f4f6":"#fff",
                          border:`2px solid ${done?cat.color:!due?"#eee":"#e0e0e0"}`}}
                          onClick={()=>{ if(!due&&!isOne)return; isOne?completeOnetime(selGoal.id,task.id):toggleCheck(selGoal.id,task.id); }}
                          disabled={completed}>
                          {(done||completed)&&<span style={{color:"#fff",fontSize:12}}>✓</span>}
                        </button>
                      )}
                      {task.type==="count" && (
                        <div style={{...S.chk,background:done?"#e8f5ee":"#f4f4f6",border:`2px solid ${done?"#4caf7d":"#eee"}`,cursor:"default"}}>
                          {done&&<span style={{color:"#4caf7d",fontSize:12}}>✓</span>}
                        </div>
                      )}
                      <button style={S.taskContent} onClick={()=>{setSelTaskId(task.id);setCountInput("");setTab("task");}}>
                        <div style={{fontSize:14,color:done||completed||(!due&&!isOne)?"#bbb":"#222",
                          textDecoration:done||completed?"line-through":"none",marginBottom:2,textAlign:"left"}}>
                          {task.title}
                          {task.unit&&<span style={{color:"#ccc",fontSize:11}}> · {task.targetVal}{task.unit}</span>}
                        </div>
                        <div style={{display:"flex",gap:8,alignItems:"center"}}>
                          <span style={{fontSize:10,background:"#f4f4f6",color:"#bbb",borderRadius:8,padding:"2px 7px"}}>{repeatLabel(task)}</span>
                          {s>1&&due&&!isOne&&<span style={{fontSize:11,color:"#e05252"}}>🔥{s}日</span>}
                          {!due&&!isOne&&<span style={{fontSize:10,color:"#ddd"}}>今日はお休み</span>}
                        </div>
                      </button>
                      <span style={{color:"#ddd",fontSize:14}}>›</span>
                    </div>
                  );
                })}
              </div>
            )}

            <button style={S.deleteLink} onClick={()=>deleteGoal(selGoal.id)}>この目標を削除</button>
          </div>
        )}

        {/* ══ NEW GOAL ══ */}
        {tab==="new-goal" && (
          <div className="fade-in">
            <div style={S.pageTitle}>目標を作る</div>
            <Lbl>タイトル</Lbl>
            <input style={S.input} placeholder="例：3ヶ月で5kg痩せる" autoFocus
              value={form.title||""} onChange={e=>setForm(f=>({...f,title:e.target.value}))}/>
            <Lbl>カテゴリ</Lbl>
            <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
              {CATS.map(c=>(
                <button type="button" key={c.id} style={{border:"none",borderRadius:20,padding:"8px 16px",fontSize:12,cursor:"pointer",fontFamily:"inherit",
                  background:(form.category||"health")===c.id?c.color:"#f0f0f2",
                  color:(form.category||"health")===c.id?"#fff":"#999"}}
                  onClick={()=>setForm(f=>({...f,category:c.id}))}>
                  {c.icon} {c.label}
                </button>
              ))}
            </div>
            <Lbl>期限（任意）</Lbl>
            <input style={S.input} type="date" value={form.deadline||""} onChange={e=>setForm(f=>({...f,deadline:e.target.value}))}/>
            <Lbl>なぜこの目標？（任意）</Lbl>
            <textarea style={S.textarea} placeholder="自分がなぜこれをやりたいのか…"
              value={form.why||""} onChange={e=>setForm(f=>({...f,why:e.target.value}))}/>
            {!(form.title||"").trim() && <div style={{fontSize:11,color:"#e05252",marginTop:8}}>タイトルを入力してください</div>}
            <button type="button" style={{...S.primaryBtn, opacity:(form.title||"").trim()?1:0.4}} onClick={addGoal}>目標を作る</button>
          </div>
        )}

        {/* ══ NEW TASK ══ */}
        {tab==="new-task" && (
          <div className="fade-in">
            <div style={S.pageTitle}>タスクを追加</div>
            <Lbl>タスク名</Lbl>
            <input style={S.input} placeholder="例：腹筋10回する" autoFocus
              value={taskForm.title} onChange={e=>setTaskForm(f=>({...f,title:e.target.value}))}/>

            <Lbl>タイプ</Lbl>
            <div style={{display:"flex",flexDirection:"column",gap:8}}>
              {[
                {id:"check",  label:"チェック",    desc:"やった/やってないを記録"},
                {id:"count",  label:"数値を記録",  desc:"体重・カロリーなど数値で管理"},
                {id:"onetime",label:"一回だけ完了",desc:"達成したら終わりのタスク"},
              ].map(tp=>(
                <button type="button" key={tp.id} style={{border:"none",borderRadius:10,padding:"12px 14px",fontSize:13,cursor:"pointer",fontFamily:"inherit",textAlign:"left",transition:"all 0.15s",
                  background:taskForm.type===tp.id?"#e05252":"#f4f4f6",
                  color:taskForm.type===tp.id?"#fff":"#888"}}
                  onClick={()=>setTaskForm(f=>({...f,type:tp.id,unit:"",targetVal:""}))}>
                  <div style={{fontWeight:"500",marginBottom:2}}>{tp.label}</div>
                  <div style={{fontSize:11,opacity:0.8}}>{tp.desc}</div>
                </button>
              ))}
            </div>

            {taskForm.type==="count" && <>
              <Lbl>単位（例：kg、kcal、回）</Lbl>
              <input style={S.input} placeholder="kcal"
                value={taskForm.unit} onChange={e=>setTaskForm(f=>({...f,unit:e.target.value}))}/>
              <Lbl>目標値（任意）</Lbl>
              <input style={S.input} type="number" inputMode="decimal" placeholder="1500"
                value={taskForm.targetVal} onChange={e=>setTaskForm(f=>({...f,targetVal:e.target.value}))}/>
            </>}

            {taskForm.type!=="onetime" && <>
              <Lbl>繰り返し</Lbl>
              <div style={{display:"flex",gap:8,marginBottom:10}}>
                {[{id:"daily",label:"毎日"},{id:"weekly",label:"曜日指定"},{id:"interval",label:"N日ごと"}].map(r=>(
                  <button type="button" key={r.id} style={{flex:1,border:"none",borderRadius:8,padding:"9px 6px",fontSize:12,cursor:"pointer",fontFamily:"inherit",
                    background:taskForm.repeat===r.id?"#e05252":"#f4f4f6",
                    color:taskForm.repeat===r.id?"#fff":"#999"}}
                    onClick={()=>setTaskForm(f=>({...f,repeat:r.id,days:[],interval:""}))}>
                    {r.label}
                  </button>
                ))}
              </div>
              {taskForm.repeat==="weekly" && (
                <div style={{display:"flex",gap:6,marginBottom:10}}>
                  {DAYS.map((d,i)=>(
                    <button type="button" key={i} style={{flex:1,border:"none",borderRadius:8,padding:"10px 2px",fontSize:13,cursor:"pointer",fontFamily:"inherit",
                      background:(taskForm.days||[]).includes(i)?"#e05252":"#f4f4f6",
                      color:(taskForm.days||[]).includes(i)?"#fff":"#bbb"}}
                      onClick={()=>setTaskForm(f=>({
                        ...f, days:(f.days||[]).includes(i)?(f.days||[]).filter(x=>x!==i):[...(f.days||[]),i]
                      }))}>
                      {d}
                    </button>
                  ))}
                </div>
              )}
              {taskForm.repeat==="interval" && (
                <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:10}}>
                  <input style={{...S.input,width:70,textAlign:"center"}} type="number" inputMode="numeric" min="1" placeholder="3"
                    value={taskForm.interval||""} onChange={e=>setTaskForm(f=>({...f,interval:e.target.value}))}/>
                  <span style={{fontSize:13,color:"#bbb"}}>日ごとに実行</span>
                </div>
              )}
            </>}

            {!taskForm.title.trim() && <div style={{fontSize:11,color:"#e05252",marginTop:8}}>タスク名を入力してください</div>}
            <button type="button" style={{...S.primaryBtn,opacity:taskForm.title.trim()?1:0.4}} onClick={addTask}>追加する</button>
          </div>
        )}

        {/* ══ TASK DETAIL ══ */}
        {tab==="task" && selTask && (
          <div className="fade-in">
            <div style={S.taskHeader}>
              <div style={{fontSize:18,color:"#222",marginBottom:8,lineHeight:1.4}}>{selTask.title}</div>
              <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                <span style={S.badge}>{selTask.type==="check"?"チェック":selTask.type==="count"?`数値(${selTask.unit||""})` :"一回完了"}</span>
                <span style={{...S.badge,background:"#fff0f0",color:"#e05252"}}>{repeatLabel(selTask)}</span>
              </div>
            </div>

            <div style={{display:"flex",gap:8,marginBottom:16}}>
              <StatBox label="記録日数" val={selTask.logs.length+"日"}/>
              {selTask.type!=="onetime"&&<StatBox label="連続" val={calcStreak(selTask)+"日"} red/>}
              {selTask.targetVal&&selTask.logs.length>0&&<StatBox label="最新値" val={`${selTask.logs[selTask.logs.length-1]?.val}${selTask.unit||""}`}/>}
            </div>

            {selTask.type==="check" && (
              <button type="button" style={{...S.bigCheckBtn,
                background:selTask.logs.some(l=>l.date===td)?"#e05252":"#f4f4f6",
                color:selTask.logs.some(l=>l.date===td)?"#fff":"#aaa"}}
                onClick={()=>toggleCheck(selGoalId,selTask.id)}>
                {selTask.logs.some(l=>l.date===td)?"✓ 今日は完了！　タップで取り消し":"今日やった → タップして記録"}
              </button>
            )}
            {selTask.type==="count" && (
              <div style={{display:"flex",gap:8,marginBottom:12}}>
                <input style={{...S.input,flex:1}} type="number" inputMode="decimal"
                  placeholder={`今日の${selTask.unit||"数値"}`}
                  value={countInput} onChange={e=>setCountInput(e.target.value)}/>
                <button type="button" style={{...S.wBtn,
                  background:countInput?"#e05252":"#eee",
                  color:countInput?"#fff":"#bbb",borderRadius:10}}
                  onClick={()=>recordCount(selGoalId,selTask.id,countInput)}>記録</button>
              </div>
            )}
            {selTask.type==="onetime" && (
              <button type="button" style={{...S.bigCheckBtn,
                background:selTask.logs.length>0?"#e05252":"#f4f4f6",
                color:selTask.logs.length>0?"#fff":"#aaa",
                pointerEvents:selTask.logs.length>0?"none":"auto"}}
                onClick={()=>completeOnetime(selGoalId,selTask.id)}>
                {selTask.logs.length>0?`✓ 完了済み（${selTask.logs[0]?.date}）`:"完了にする"}
              </button>
            )}

            {selTask.type==="count" && selTask.logs.length>1 && (
              <MiniChart logs={selTask.logs} unit={selTask.unit} target={selTask.targetVal}/>
            )}

            {selTask.logs.length>0 && <>
              <div style={{fontSize:11,color:"#bbb",letterSpacing:2,marginBottom:8,marginTop:4}}>記録履歴</div>
              <div style={S.logList}>
                {[...selTask.logs].reverse().slice(0,15).map(l=>(
                  <div key={l.id} style={S.logItem}>
                    <span style={{fontSize:12,color:"#bbb"}}>{l.date}</span>
                    <span style={{fontSize:13,color:"#555"}}>{selTask.type==="check"?"✓ 完了":`${l.val}${selTask.unit||""}`}</span>
                  </div>
                ))}
              </div>
            </>}

            <button style={S.deleteLink} onClick={()=>deleteTask(selGoalId,selTask.id)}>このタスクを削除</button>
          </div>
        )}

      </div>

      {/* NAV */}
      <nav style={S.nav}>
        <button style={{...S.navBtn,color:tab==="home"?"#e05252":"#ccc"}} onClick={()=>{setTab("home");setSelGoalId(null);}}>
          <div style={{fontSize:20,marginBottom:2}}>⌂</div>
          <div style={S.navLabel}>ホーム</div>
        </button>
        <button style={{...S.navBtn,color:tab==="weight"?"#e05252":"#ccc"}} onClick={()=>setTab("weight")}>
          <div style={{fontSize:20,marginBottom:2}}>♥</div>
          <div style={S.navLabel}>体重</div>
        </button>
        <button style={{...S.navBtn,color:"#ccc"}} onClick={()=>setTab("new-goal")}>
          <div style={{fontSize:22,marginBottom:2,lineHeight:1}}>＋</div>
          <div style={S.navLabel}>目標追加</div>
        </button>
      </nav>
    </div>
  );
}

// ── BigRing ───────────────────────────────────────────────────
function BigRing({value, size}) {
  const r = size*0.42, circ = 2*Math.PI*r;
  const offset = circ - (value/100)*circ;
  const color = value===100 ? "#4caf7d" : "#e05252";
  return (
    <svg width={size} height={size} style={{transform:"rotate(-90deg)"}}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#f0f0f0" strokeWidth={10}/>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={10}
        strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
        style={{transition:"stroke-dashoffset 0.8s ease"}}/>
    </svg>
  );
}

// ── MiniRing ──────────────────────────────────────────────────
function MiniRing({value, color, size}) {
  const r = size*0.38, circ = 2*Math.PI*r;
  const offset = circ - (value/100)*circ;
  return (
    <svg width={size} height={size} style={{transform:"rotate(-90deg)"}}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#f0f0f0" strokeWidth={5}/>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={5}
        strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
        style={{transition:"stroke-dashoffset 0.6s ease"}}/>
    </svg>
  );
}

// ── WeekBar ───────────────────────────────────────────────────
function WeekBar({goals}) {
  const days = Array.from({length:7}, (_,i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6-i));
    const key = d.toISOString().slice(0,10);
    const label = ["日","月","火","水","木","金","土"][d.getDay()];
    const isToday = i===6;
    const allDue = goals.flatMap(g=>(g.tasks||[]).filter(t=>{
      if(t.type==="onetime") return false;
      const r=t.repeat||"daily";
      if(r==="daily") return true;
      if(r==="weekly") return (t.days||[]).includes(d.getDay());
      if(r==="interval"){
        const diff=Math.floor((d-new Date(t.createdAt))/86400000);
        return diff>=0 && diff%t.interval===0;
      }
      return true;
    }));
    const done = allDue.filter(t=>t.logs.some(l=>l.date===key)).length;
    const pct = allDue.length>0 ? done/allDue.length : 0;
    return {key, label, pct, done, total:allDue.length, isToday};
  });

  return (
    <div style={{background:"#fff",borderRadius:14,padding:"16px",marginBottom:14,boxShadow:"0 1px 4px rgba(0,0,0,0.06)"}}>
      <div style={{fontSize:10,color:"#bbb",letterSpacing:2,marginBottom:12}}>過去7日間</div>
      <div style={{display:"flex",gap:6,alignItems:"flex-end",height:56}}>
        {days.map(d=>(
          <div key={d.key} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
            <div style={{width:"100%",borderRadius:4,overflow:"hidden",
              height:40,display:"flex",alignItems:"flex-end",background:"#f8f8f8"}}>
              <div style={{
                width:"100%",
                height:`${Math.max(d.pct*100,d.total>0?8:0)}%`,
                background:d.isToday?"#e05252":d.pct===1?"#4caf7d":"#e0e0e0",
                borderRadius:4,
                transition:"height 0.6s ease",
              }}/>
            </div>
            <div style={{fontSize:9,color:d.isToday?"#e05252":"#bbb"}}>{d.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}


const Lbl = ({children}) => (
  <label style={{display:"block",fontSize:11,color:"#aaa",letterSpacing:1,marginBottom:6,marginTop:18}}>{children}</label>
);

function Ring({value,size}) {
  const r=size*.38, circ=2*Math.PI*r, offset=circ-(value/100)*circ;
  return (
    <div style={{position:"relative",width:size,height:size,flexShrink:0}}>
      <svg width={size} height={size} style={{transform:"rotate(-90deg)"}}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#f0f0f0" strokeWidth={7}/>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#e05252" strokeWidth={7}
          strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
          style={{transition:"stroke-dashoffset 0.6s ease"}}/>
      </svg>
      <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
        <span style={{fontSize:15,color:"#e05252",fontFamily:"Georgia,serif"}}>{value}%</span>
      </div>
    </div>
  );
}

function StatBox({label,val,red}) {
  return (
    <div style={{flex:1,background:"#fff",borderRadius:10,padding:"10px",textAlign:"center",boxShadow:"0 1px 3px rgba(0,0,0,0.06)"}}>
      <div style={{fontSize:18,color:red?"#e05252":"#333",fontFamily:"Georgia,serif"}}>{val}</div>
      <div style={{fontSize:10,color:"#bbb",letterSpacing:1}}>{label}</div>
    </div>
  );
}

function WeightChart({logs, target, mode, onModeChange}) {

  // ── 週次集計：週の平均値を計算 ────────────────────────────
  function getWeeklyData(logs) {
    const byWeek = {};
    logs.forEach(l => {
      const d = new Date(l.date);
      // その週の月曜日をキーにする
      const day = d.getDay();
      const monday = new Date(d);
      monday.setDate(d.getDate() - (day===0?6:day-1));
      const key = monday.toISOString().slice(0,10);
      if (!byWeek[key]) byWeek[key] = [];
      byWeek[key].push(l.val);
    });
    return Object.entries(byWeek)
      .sort((a,b)=>a[0].localeCompare(b[0]))
      .map(([date, vals]) => ({
        date,
        val: Math.round(vals.reduce((s,v)=>s+v,0)/vals.length*10)/10,
        count: vals.length,
      }));
  }

  const daily = logs.slice(-30);
  const weekly = getWeeklyData(logs).slice(-12);
  const show = mode==="daily" ? daily : weekly;

  if (show.length < 2) return (
    <div style={{background:"#fff",borderRadius:14,padding:"16px",marginBottom:12,boxShadow:"0 1px 4px rgba(0,0,0,0.06)"}}>
      <div style={{display:"flex",gap:4,marginBottom:12}}>
        {[{id:"daily",label:"日次"},{id:"weekly",label:"週次"}].map(m=>(
          <button key={m.id} type="button" style={{
            border:"none",borderRadius:20,padding:"4px 12px",fontSize:11,cursor:"pointer",fontFamily:"inherit",
            background:mode===m.id?"#e05252":"#f4f4f6",
            color:mode===m.id?"#fff":"#bbb",transition:"all 0.15s"
          }} onClick={()=>onModeChange(m.id)}>{m.label}</button>
        ))}
      </div>
      <div style={{textAlign:"center",color:"#ddd",fontSize:12,padding:"12px 0"}}>
        {mode==="daily"?"2日以上記録すると表示されます":"2週以上記録すると表示されます"}
      </div>
    </div>
  );

  const vals = show.map(l=>l.val);
  const allV = target ? [...vals,target] : vals;
  const mn = Math.min(...allV)-0.3, mx = Math.max(...allV)+0.3;
  const W=320, H=120;
  const px = i => 20+(i/(show.length-1))*(W-40);
  const py = v => H-18-((v-mn)/(mx-mn||1))*(H-32);
  const pts = show.map((l,i)=>`${px(i)},${py(l.val)}`).join(" ");
  const area = `M ${show.map((l,i)=>`${px(i)},${py(l.val)}`).join(" L ")} L ${px(show.length-1)},${H} L ${px(0)},${H} Z`;

  // y軸グリッド（3本）
  const gridVals = [mn, (mn+mx)/2, mx].map(v=>Math.round(v*10)/10);

  // 前後の変化
  const diff = (show[show.length-1].val - show[0].val).toFixed(1);
  const diffColor = parseFloat(diff) < 0 ? "#4caf7d" : parseFloat(diff) > 0 ? "#e05252" : "#bbb";

  return (
    <div style={{background:"#fff",borderRadius:14,padding:"16px",marginBottom:12,boxShadow:"0 1px 4px rgba(0,0,0,0.06)"}}>
      {/* ヘッダー：切り替えボタン＋変化量 */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
        <div style={{display:"flex",gap:4}}>
          {[{id:"daily",label:"日次"},{id:"weekly",label:"週次"}].map(m=>(
            <button key={m.id} type="button" style={{
              border:"none",borderRadius:20,padding:"4px 12px",fontSize:11,cursor:"pointer",fontFamily:"inherit",
              background:mode===m.id?"#e05252":"#f4f4f6",
              color:mode===m.id?"#fff":"#bbb",
              transition:"all 0.15s"
            }} onClick={()=>onModeChange(m.id)}>{m.label}</button>
          ))}
        </div>
        <span style={{fontSize:12,color:diffColor,fontFamily:"Georgia,serif"}}>
          {parseFloat(diff)>0?"+":""}{diff}kg
          <span style={{fontSize:10,color:"#ccc",fontFamily:"inherit",marginLeft:4}}>
            {mode==="daily"?"(30日)":"(12週)"}
          </span>
        </span>
      </div>

      <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{overflow:"visible",display:"block"}}>
        <defs>
          <linearGradient id="wg2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e05252" stopOpacity="0.1"/>
            <stop offset="100%" stopColor="#e05252" stopOpacity="0"/>
          </linearGradient>
        </defs>

        {/* グリッドライン */}
        {gridVals.map((v,i)=>(
          <g key={i}>
            <line x1={16} y1={py(v)} x2={W-4} y2={py(v)} stroke="#f0f0f0" strokeWidth={1}/>
            <text x={12} y={py(v)+3} fontSize={8} fill="#ccc" textAnchor="end">{v}</text>
          </g>
        ))}

        {/* 目標ライン */}
        {target && <>
          <line x1={16} y1={py(target)} x2={W-4} y2={py(target)} stroke="#4caf7d" strokeWidth={1} strokeDasharray="4,3"/>
          <text x={W-2} y={py(target)-3} fontSize={9} fill="#4caf7d" textAnchor="end">{target}kg</text>
        </>}

        <path d={area} fill="url(#wg2)"/>
        <polyline fill="none" stroke="#e05252" strokeWidth={2} points={pts} strokeLinejoin="round"/>

        {show.map((l,i)=>(
          <circle key={i} cx={px(i)} cy={py(l.val)} r={i===show.length-1?4:2.5}
            fill={i===show.length-1?"#e05252":"#fff"} stroke="#e05252" strokeWidth={1.5}/>
        ))}

        {/* 最新値ラベル */}
        <text x={px(show.length-1)} y={py(show[show.length-1].val)-8}
          fontSize={10} fill="#e05252" textAnchor="middle">
          {show[show.length-1].val}kg
        </text>
      </svg>

      {/* X軸ラベル */}
      <div style={{display:"flex",justifyContent:"space-between",fontSize:10,color:"#ccc",marginTop:4}}>
        <span>{fmtDate(show[0].date)}</span>
        {show.length>4 && <span>{fmtDate(show[Math.floor(show.length/2)].date)}</span>}
        <span>{fmtDate(show[show.length-1].date)}</span>
      </div>

      {/* 週次のみ：平均記録日数 */}
      {mode==="weekly" && (
        <div style={{fontSize:10,color:"#ccc",marginTop:6,textAlign:"right"}}>
          週平均 {Math.round(weekly.reduce((s,w)=>s+w.count,0)/weekly.length*10)/10}日記録
        </div>
      )}
    </div>
  );
}

function MiniChart({logs,unit,target}) {
  const last = logs.slice(-10);
  const vals = last.map(l=>l.val);
  const mn=Math.min(...vals), mx=Math.max(...vals);
  const W=260, H=60;
  const px = i => 12+(i/(last.length-1||1))*(W-24);
  const py = v => H-8-((v-mn)/(mx-mn||1))*(H-16);
  const pts = last.map((l,i)=>`${px(i)},${py(l.val)}`).join(" ");
  return (
    <div style={{background:"#fafafa",borderRadius:10,padding:"12px 14px",marginBottom:12}}>
      <svg width={W} height={H} style={{overflow:"visible",display:"block"}}>
        {target&&<line x1={0} y1={py(target)} x2={W} y2={py(target)} stroke="#e0525233" strokeWidth={1} strokeDasharray="4,3"/>}
        <polyline fill="none" stroke="#e05252" strokeWidth={2} points={pts}/>
        {last.map((l,i)=><circle key={i} cx={px(i)} cy={py(l.val)} r={3} fill="#e05252"/>)}
      </svg>
      <div style={{display:"flex",justifyContent:"space-between",fontSize:10,color:"#ccc",marginTop:4}}>
        <span>{last[0]?.date}</span><span>{last[last.length-1]?.date} {vals[vals.length-1]}{unit}</span>
      </div>
    </div>
  );
}

function Confetti() {
  return (
    <div style={{position:"fixed",inset:0,zIndex:999,pointerEvents:"none",display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:8}}>
      {Array.from({length:28}).map((_,i)=>(
        <div key={i} className="cp" style={{position:"absolute",top:-10,left:`${Math.random()*100}%`,
          width:Math.random()*10+4,height:Math.random()*10+4,
          background:["#e05252","#e8823c","#4caf7d","#4a9eda"][i%4],
          borderRadius:Math.random()>.5?"50%":2,animationDelay:`${Math.random()*0.6}s`}}/>
      ))}
      <div style={{fontSize:26,color:"#e05252",fontFamily:"Georgia,serif",letterSpacing:2,animation:"pop .4s ease"}}>目標達成！</div>
      <div style={{fontSize:36,animation:"pop .4s .1s ease both"}}>🔥</div>
    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────
const S = {
  root:{minHeight:"100dvh",background:"#f5f4f2",color:"#222",fontFamily:"-apple-system,'Helvetica Neue','Hiragino Sans',sans-serif",display:"flex",flexDirection:"column",maxWidth:430,margin:"0 auto"},
  topBar:{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 20px 12px",background:"#fff",borderBottom:"1px solid #eee",position:"sticky",top:0,zIndex:10},
  backBtn:{background:"none",border:"none",color:"#e05252",fontSize:15,cursor:"pointer",fontFamily:"inherit",letterSpacing:0.5,width:64,textAlign:"left"},
  logoWrap:{display:"flex",alignItems:"baseline"},
  logoC:{fontSize:22,color:"#e05252",fontFamily:"Georgia,serif"},
  logoRest:{fontSize:13,letterSpacing:5,color:"#ccc"},
  topAddBtn:{background:"#e05252",border:"none",borderRadius:16,padding:"6px 14px",color:"#fff",fontSize:12,cursor:"pointer",fontFamily:"inherit",letterSpacing:1,whiteSpace:"nowrap"},
  content:{flex:1,overflowY:"auto",padding:"16px 16px 90px"},
  summaryCard:{background:"#fff",borderRadius:14,padding:"18px 20px",marginBottom:16,display:"flex",alignItems:"center",justifyContent:"space-between",boxShadow:"0 1px 4px rgba(0,0,0,0.06)"},
  summaryLabel:{fontSize:11,color:"#bbb",letterSpacing:2,marginBottom:6},
  empty:{textAlign:"center",padding:"60px 0"},
  goalCard:{background:"#fff",borderRadius:14,padding:"16px",cursor:"pointer",width:"100%",boxShadow:"0 1px 4px rgba(0,0,0,0.06)",border:"1px solid #f0f0f0",marginBottom:10,transition:"transform 0.1s"},
  goalHeader:{borderLeft:"4px solid",background:"#fff",borderRadius:"0 12px 12px 0",padding:"16px",marginBottom:12,boxShadow:"0 1px 4px rgba(0,0,0,0.04)"},
  todayBar:{background:"#fff",borderRadius:10,padding:"12px 14px",marginBottom:12,boxShadow:"0 1px 3px rgba(0,0,0,0.04)"},
  addTaskBtn:{background:"#e05252",border:"none",borderRadius:14,padding:"5px 12px",color:"#fff",fontSize:11,cursor:"pointer",fontFamily:"inherit"},
  taskRow:{background:"#fff",borderRadius:10,padding:"12px 14px",display:"flex",alignItems:"center",gap:10,boxShadow:"0 1px 3px rgba(0,0,0,0.04)"},
  chk:{width:26,height:26,borderRadius:6,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all 0.2s"},
  taskContent:{flex:1,background:"none",border:"none",textAlign:"left",cursor:"pointer",fontFamily:"inherit",padding:0},
  taskHeader:{background:"#fff",borderRadius:12,padding:"16px",marginBottom:12,boxShadow:"0 1px 4px rgba(0,0,0,0.05)"},
  badge:{display:"inline-block",background:"#f4f4f6",color:"#aaa",fontSize:11,borderRadius:10,padding:"3px 10px"},
  bigCheckBtn:{display:"block",width:"100%",border:"none",borderRadius:10,padding:"16px",fontSize:14,cursor:"pointer",fontFamily:"inherit",letterSpacing:1,transition:"all 0.2s",marginBottom:12},
  logList:{display:"flex",flexDirection:"column",gap:6,maxHeight:180,overflowY:"auto"},
  logItem:{display:"flex",justifyContent:"space-between",background:"#fafafa",borderRadius:6,padding:"8px 12px"},
  pageTitle:{fontSize:20,color:"#222",marginBottom:24,letterSpacing:1},
  input:{width:"100%",background:"#fff",border:"1px solid #e8e8e8",borderRadius:8,padding:"12px 14px",color:"#222",fontSize:15,fontFamily:"inherit",outline:"none",boxSizing:"border-box"},
  textarea:{width:"100%",background:"#fff",border:"1px solid #e8e8e8",borderRadius:8,padding:"12px 14px",color:"#222",fontSize:13,fontFamily:"inherit",outline:"none",resize:"vertical",minHeight:80,boxSizing:"border-box",lineHeight:1.8},
  primaryBtn:{display:"block",width:"100%",background:"#e05252",border:"none",borderRadius:10,padding:"14px",color:"#fff",fontSize:14,letterSpacing:1,cursor:"pointer",fontFamily:"inherit",marginTop:14,boxShadow:"0 3px 12px rgba(224,82,82,0.25)"},
  deleteLink:{display:"block",background:"none",border:"none",color:"#ddd",fontSize:12,cursor:"pointer",fontFamily:"inherit",marginTop:28,letterSpacing:1,textAlign:"center",padding:"8px",width:"100%"},
  todayTaskRow:{display:"flex",alignItems:"center",gap:12,background:"#fff",border:"1px solid",borderRadius:10,padding:"11px 14px",cursor:"pointer",width:"100%",fontFamily:"inherit",transition:"all 0.15s"},
  todayTaskCheck:{width:24,height:24,borderRadius:6,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all 0.2s"},
  dashHero:{background:"#fff",borderRadius:16,padding:"20px",marginBottom:14,boxShadow:"0 1px 4px rgba(0,0,0,0.06)",display:"flex",alignItems:"center",gap:20,minHeight:180},
  dashHeroStats:{flex:1,display:"flex",flexDirection:"column",gap:12},
  dashMiniStat:{textAlign:"center"},
  dashDivider:{height:1,background:"#f0f0f0"},
  dashGoalCard:{background:"#fff",borderRadius:14,padding:"16px",cursor:"pointer",width:"100%",boxShadow:"0 1px 4px rgba(0,0,0,0.06)",border:"1px solid #f0f0f0",textAlign:"left",transition:"transform 0.1s"},
  wCard:{background:"#fff",borderRadius:14,padding:"16px",marginBottom:12,boxShadow:"0 1px 4px rgba(0,0,0,0.06)"},
  wCardLabel:{fontSize:11,color:"#bbb",letterSpacing:1,marginBottom:10},
  wBtn:{border:"none",borderRadius:10,padding:"11px 16px",fontSize:13,cursor:"pointer",fontFamily:"inherit",flexShrink:0,transition:"all 0.2s"},
  nav:{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:430,background:"#fff",borderTop:"1px solid #eee",display:"flex",justifyContent:"space-around",height:60,zIndex:20},
  navBtn:{background:"none",border:"none",cursor:"pointer",fontFamily:"inherit",flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",transition:"color 0.2s"},
  navLabel:{fontSize:9,letterSpacing:2},
};

const CSS = `
  *{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;}
  html,body{height:100%;background:#f5f4f2;overscroll-behavior:none;}
  .fade-in{animation:fadeIn 0.25s ease both;}
  @keyframes fadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
  @keyframes pop{from{transform:scale(0.5);opacity:0}to{transform:scale(1);opacity:1}}
  .card-press:active{transform:scale(0.98)!important;}
  .cp{animation:fall 2.5s ease-in forwards;}
  @keyframes fall{to{transform:translateY(100vh) rotate(720deg);opacity:0}}
  input:focus,textarea:focus{border-color:#e0525255!important;}
  ::-webkit-scrollbar{display:none;}
  ::placeholder{color:#ccc;}
`;
