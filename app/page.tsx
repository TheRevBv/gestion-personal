'use client'
import { useState, useEffect, useCallback } from 'react'
import { supabase, type Transaction, type Task } from '@/lib/supabase'

const CATS = {
  personal: ['Alimentación','Transporte','Salud','Entretenimiento','Hogar','Ropa','Educación','Otros'],
  negocio:  ['Nómina','Marketing','Renta','Servicios','Equipo','Proveedores','Impuestos','Otros'],
}
const PALETTE = ['#1D9E75','#378ADD','#D4537E','#BA7517','#7F77DD','#D85A30','#639922','#5F5E5A']
const QUADS = [
  {key:'q1' as const,label:'Urgente e importante',  tip:'Haz ahora',icon:'🔥',bg:'#FCEBEB',fg:'#A32D2D'},
  {key:'q2' as const,label:'No urgente, importante',tip:'Planifica', icon:'📅',bg:'#E1F5EE',fg:'#085041'},
  {key:'q3' as const,label:'Urgente, no importante',tip:'Delega',    icon:'👥',bg:'#FAEEDA',fg:'#633806'},
  {key:'q4' as const,label:'Ni urgente ni import.', tip:'Elimina',   icon:'🗑',bg:'#F1EFE8',fg:'#444441'},
]
const RC: Record<string,string> = {
  inicio:'#378ADD', cds:'#1D9E75', comida:'#639922',
  personal:'#BA7517', empresa:'#D85A30', libre:'#7F77DD',
}
const ROUTINES = {
  weekday: [
    {id:'w1',time:'9:00', end:'9:15', cat:'inicio',   label:'Levantarse'},
    {id:'w2',time:'9:15', end:'9:30', cat:'cds',      label:'Teams y correo · CDS (VDI)'},
    {id:'w3',time:'9:30', end:'13:30',cat:'cds',      label:'CDS — trabajo de oficina'},
    {id:'w4',time:'13:30',end:'14:30',cat:'comida',   label:'Almuerzo (hora libre CDS)'},
    {id:'w5',time:'14:30',end:'18:00',cat:'cds',      label:'CDS — trabajo de oficina'},
    {id:'w6',time:'18:00',end:'19:30',cat:'personal', label:'Gimnasio'},
    {id:'w7',time:'19:30',end:'20:00',cat:'personal', label:'Ducha'},
    {id:'w8',time:'20:00',end:'21:00',cat:'empresa',  label:'Operaciones empresa'},
    {id:'w9',time:'21:00',end:'21:45',cat:'empresa',  label:'Gestión gastos y actividades'},
    {id:'w10',time:'21:45',end:'22:30',cat:'comida',  label:'Cena'},
  ],
  viernes: [
    {id:'v1',time:'9:00', end:'9:15', cat:'inicio',   label:'Levantarse'},
    {id:'v2',time:'9:15', end:'9:30', cat:'cds',      label:'Teams y correo · CDS (VDI)'},
    {id:'v3',time:'9:30', end:'14:00',cat:'cds',      label:'CDS — trabajo de oficina'},
    {id:'v4',time:'14:00',end:'14:30',cat:'comida',   label:'Almuerzo'},
    {id:'v5',time:'14:30',end:'16:00',cat:'personal', label:'Gimnasio'},
    {id:'v6',time:'16:00',end:'16:30',cat:'personal', label:'Ducha'},
    {id:'v7',time:'16:30',end:'18:30',cat:'empresa',  label:'Operaciones empresa'},
    {id:'v8',time:'18:30',end:'19:30',cat:'empresa',  label:'Gestión gastos y actividades'},
    {id:'v9',time:'19:30',end:'21:00',cat:'libre',    label:'Tiempo libre · descanso'},
    {id:'v10',time:'21:00',end:'22:00',cat:'comida',  label:'Cena'},
  ],
  finde: [
    {id:'f1',time:'9:00', end:'10:00',cat:'inicio',   label:'Levantarse · descanso tranquilo'},
    {id:'f2',time:'10:00',end:'11:30',cat:'personal', label:'Gimnasio'},
    {id:'f3',time:'11:30',end:'12:00',cat:'personal', label:'Ducha'},
    {id:'f4',time:'12:00',end:'13:30',cat:'comida',   label:'Comida principal'},
    {id:'f5',time:'13:30',end:'15:30',cat:'empresa',  label:'Operaciones empresa'},
    {id:'f6',time:'15:30',end:'17:00',cat:'empresa',  label:'Gestión gastos y actividades'},
    {id:'f7',time:'17:00',end:'19:00',cat:'libre',    label:'Tiempo libre'},
    {id:'f8',time:'19:00',end:'20:00',cat:'empresa',  label:'Planificación semana siguiente'},
    {id:'f9',time:'21:00',end:'22:00',cat:'comida',   label:'Cena'},
  ],
}
const DAY_LABELS = {weekday:'Lun — Jue', viernes:'Viernes', finde:'Fin de semana'}
const MODES = [
  {id:'rt',s:'rutina',  c:'',        icon:'☀️', label:'Mi Rutina', sub:'Día a día', col:'green'},
  {id:'gp',s:'gastos',  c:'personal',icon:'🪙', label:'Gastos',    sub:'Personal',  col:'teal'},
  {id:'gn',s:'gastos',  c:'negocio', icon:'🏪', label:'Gastos',    sub:'Negocio',   col:'amber'},
  {id:'tp',s:'tiempos', c:'personal',icon:'🕐', label:'Tiempos',   sub:'Personal',  col:'blue'},
  {id:'tn',s:'tiempos', c:'negocio', icon:'📅', label:'Tiempos',   sub:'Negocio',   col:'coral'},
]
const COLS: Record<string,{bg:string,fg:string,bdr:string}> = {
  green:{bg:'#EAF3DE',fg:'#27500A',bdr:'#639922'},
  teal: {bg:'#E1F5EE',fg:'#085041',bdr:'#1D9E75'},
  amber:{bg:'#FAEEDA',fg:'#633806',bdr:'#BA7517'},
  blue: {bg:'#E6F1FB',fg:'#0C447C',bdr:'#378ADD'},
  coral:{bg:'#FAECE7',fg:'#712B13',bdr:'#D85A30'},
}
const fmt = (n:number) =>
  new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN',maximumFractionDigits:0}).format(n)
function todayType(): keyof typeof ROUTINES {
  const d=new Date().getDay(); if(d===0||d===6) return 'finde'; if(d===5) return 'viernes'; return 'weekday'
}
function durStr(start:string,end:string) {
  const p=(s:string)=>{const [h,m]=s.split(':').map(Number);return h*60+m}
  const mins=p(end)-p(start); if(mins<=0) return ''
  return mins>=60?`${Math.floor(mins/60)}h${mins%60?` ${mins%60}m`:''}`:`${mins}m`
}

function ModeCard({mode,active,onClick}:{mode:typeof MODES[number],active:boolean,onClick:()=>void}) {
  const c=COLS[mode.col]
  return (
    <button onClick={onClick} className="flex flex-col items-center justify-center gap-1 p-3 rounded-xl transition-all cursor-pointer w-full"
      style={{background:active?c.bg:'#f8f7f4',border:`${active?'2px':'1px'} solid ${active?c.bdr:'#e2e0db'}`}}>
      <span className="text-xl leading-none">{mode.icon}</span>
      <span className="text-xs font-medium leading-tight text-center" style={{color:active?c.fg:'#1a1916'}}>{mode.label}</span>
      <span className="text-[10px] leading-tight" style={{color:active?c.fg:'#888780'}}>{mode.sub}</span>
    </button>
  )
}

function Stat({label,value,icon,bg,fg,full}:{label:string,value:string|number,icon:string,bg:string,fg:string,full?:boolean}) {
  return (
    <div className={`rounded-lg p-3${full?' col-span-2 sm:col-span-1':''}`} style={{background:'#f8f7f4'}}>
      <div className="flex items-center gap-1.5 mb-1">
        <span className="w-5 h-5 rounded flex items-center justify-center text-xs" style={{background:bg,color:fg}}>{icon}</span>
        <span className="text-[11px] text-gray-500">{label}</span>
      </div>
      <p className="text-lg font-medium text-gray-900">{value}</p>
    </div>
  )
}

function GastosSection({context}:{context:'personal'|'negocio'}) {
  const cats=CATS[context]; const today=new Date().toISOString().slice(0,10)
  const [txs,setTxs]=useState<Transaction[]>([]); const [loading,setLoading]=useState(true)
  const [f,setF]=useState({desc:'',amount:'',cat:cats[0],type:'gasto' as 'gasto'|'ingreso',date:today})
  const load=useCallback(async()=>{
    setLoading(true)
    const {data}=await supabase.from('transactions').select('*').eq('context',context).order('created_at',{ascending:false})
    setTxs(data??[]); setLoading(false)
  },[context])
  useEffect(()=>{load()},[load])
  const add=async()=>{
    if(!f.desc||!f.amount) return
    const {data}=await supabase.from('transactions').insert({context,type:f.type,description:f.desc,amount:parseFloat(f.amount),category:f.cat,date:f.date}).select().single()
    if(data){setTxs(p=>[data,...p]);setF(p=>({...p,desc:'',amount:''}))}
  }
  const del=async(id:number)=>{await supabase.from('transactions').delete().eq('id',id);setTxs(p=>p.filter(t=>t.id!==id))}
  const ing=txs.filter(t=>t.type==='ingreso').reduce((s,t)=>s+Number(t.amount),0)
  const gas=txs.filter(t=>t.type==='gasto').reduce((s,t)=>s+Number(t.amount),0)
  const bal=ing-gas
  const byCat:{[k:string]:number}={}
  txs.filter(t=>t.type==='gasto').forEach(t=>{byCat[t.category]=(byCat[t.category]||0)+Number(t.amount)})
  const catList=Object.entries(byCat).sort((a,b)=>b[1]-a[1]); const maxV=catList[0]?.[1]||1
  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
        <Stat label="Ingresos" value={fmt(ing)} icon="📈" bg="#E1F5EE" fg="#085041"/>
        <Stat label="Gastos"   value={fmt(gas)} icon="📉" bg="#FAECE7" fg="#712B13"/>
        <Stat label="Balance"  value={fmt(bal)} icon="👛" full bg={bal>=0?'#E1F5EE':'#FAECE7'} fg={bal>=0?'#085041':'#712B13'}/>
      </div>
      <div className="bg-white border border-gray-100 rounded-xl p-4 mb-4">
        <p className="text-xs font-medium text-gray-400 mb-2">Nuevo movimiento</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
          <input placeholder="Descripción" value={f.desc} className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-gray-400" onChange={e=>setF(p=>({...p,desc:e.target.value}))} onKeyDown={e=>e.key==='Enter'&&add()}/>
          <input placeholder="Monto $" type="number" value={f.amount} className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-gray-400" onChange={e=>setF(p=>({...p,amount:e.target.value}))}/>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <select value={f.cat} className="border border-gray-200 rounded-lg px-3 py-2 text-sm" onChange={e=>setF(p=>({...p,cat:e.target.value}))}>
            {cats.map(c=><option key={c}>{c}</option>)}
          </select>
          <select value={f.type} className="border border-gray-200 rounded-lg px-3 py-2 text-sm" onChange={e=>setF(p=>({...p,type:e.target.value as 'gasto'|'ingreso'}))}>
            <option value="gasto">Gasto</option><option value="ingreso">Ingreso</option>
          </select>
          <input type="date" value={f.date} className="border border-gray-200 rounded-lg px-3 py-2 text-sm col-span-2 sm:col-span-1" onChange={e=>setF(p=>({...p,date:e.target.value}))}/>
          <button onClick={add} className="bg-gray-900 text-white rounded-lg px-4 py-2 text-sm font-medium col-span-2 sm:col-span-1 hover:bg-gray-700 transition-colors">+ Agregar</button>
        </div>
      </div>
      {loading?<p className="text-center text-sm text-gray-400 py-8">Cargando...</p>:(
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white border border-gray-100 rounded-xl p-4">
            <p className="text-xs font-medium text-gray-400 mb-3">Por categoría</p>
            {catList.length===0&&<p className="text-xs text-gray-400 text-center py-4">Sin gastos aún</p>}
            {catList.map(([c,v],i)=>(
              <div key={c} className="mb-2">
                <div className="flex justify-between text-xs mb-1"><span className="text-gray-700">{c}</span><span className="text-gray-400">{fmt(v)}</span></div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all" style={{width:`${(v/maxV)*100}%`,background:PALETTE[i%PALETTE.length]}}/>
                </div>
              </div>
            ))}
          </div>
          <div className="bg-white border border-gray-100 rounded-xl p-4">
            <p className="text-xs font-medium text-gray-400 mb-3">Movimientos recientes</p>
            {txs.length===0&&<p className="text-xs text-gray-400 text-center py-4">Sin movimientos aún</p>}
            {txs.slice(0,10).map(tx=>(
              <div key={tx.id} className="flex items-center gap-2 py-1.5 border-b border-gray-50 last:border-0">
                <div className="flex-1 min-w-0"><p className="text-xs font-medium truncate">{tx.description}</p><p className="text-[10px] text-gray-400">{tx.category} · {tx.date}</p></div>
                <span className={`text-xs font-medium whitespace-nowrap ${tx.type==='ingreso'?'text-green-600':'text-red-500'}`}>{tx.type==='ingreso'?'+':'-'}{fmt(Number(tx.amount))}</span>
                <button onClick={()=>del(tx.id)} className="text-gray-300 hover:text-red-400 text-xs px-1 transition-colors">✕</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function TiemposSection({context}:{context:'personal'|'negocio'}) {
  const [tasks,setTasks]=useState<Task[]>([]); const [loading,setLoading]=useState(true)
  const [f,setF]=useState({title:'',quad:'q1' as Task['quadrant'],hours:1})
  const load=useCallback(async()=>{
    setLoading(true)
    const {data}=await supabase.from('tasks').select('*').eq('context',context).order('created_at')
    setTasks(data??[]); setLoading(false)
  },[context])
  useEffect(()=>{load()},[load])
  const add=async()=>{
    if(!f.title) return
    const {data}=await supabase.from('tasks').insert({context,...f,done:false}).select().single()
    if(data){setTasks(p=>[...p,data]);setF(p=>({...p,title:'',hours:1}))}
  }
  const toggle=async(t:Task)=>{
    await supabase.from('tasks').update({done:!t.done}).eq('id',t.id)
    setTasks(p=>p.map(x=>x.id===t.id?{...x,done:!x.done}:x))
  }
  const del=async(id:number)=>{await supabase.from('tasks').delete().eq('id',id);setTasks(p=>p.filter(t=>t.id!==id))}
  const pending=tasks.filter(t=>!t.done).length; const done=tasks.filter(t=>t.done).length
  const hrs=tasks.filter(t=>!t.done).reduce((s,t)=>s+Number(t.hours),0)
  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
        <Stat label="Pendientes"   value={pending}              icon="📋" bg="#FAEEDA" fg="#633806"/>
        <Stat label="Horas estim." value={`${hrs.toFixed(1)}h`} icon="⏳" bg="#FAECE7" fg="#712B13"/>
        <Stat label="Completadas"  value={done}                 icon="✅" bg="#E1F5EE" fg="#085041" full/>
      </div>
      <div className="bg-white border border-gray-100 rounded-xl p-4 mb-4">
        <p className="text-xs font-medium text-gray-400 mb-2">Nueva tarea</p>
        <div className="flex flex-col gap-2">
          <input placeholder="Descripción de la tarea" value={f.title} className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-gray-400" onChange={e=>setF(p=>({...p,title:e.target.value}))} onKeyDown={e=>e.key==='Enter'&&add()}/>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <select value={f.quad} className="border border-gray-200 rounded-lg px-3 py-2 text-sm" onChange={e=>setF(p=>({...p,quad:e.target.value as Task['quadrant']}))}>
              {QUADS.map(q=><option key={q.key} value={q.key}>{q.tip}</option>)}
            </select>
            <div className="flex items-center gap-1">
              <input type="number" value={f.hours} min={0.5} step={0.5} className="border border-gray-200 rounded-lg px-3 py-2 text-sm w-full outline-none focus:border-gray-400" onChange={e=>setF(p=>({...p,hours:parseFloat(e.target.value)||1}))}/>
              <span className="text-xs text-gray-400 whitespace-nowrap">hrs</span>
            </div>
            <button onClick={add} className="bg-gray-900 text-white rounded-lg px-4 py-2 text-sm font-medium col-span-2 sm:col-span-1 hover:bg-gray-700 transition-colors">+ Agregar</button>
          </div>
        </div>
      </div>
      {loading?<p className="text-center text-sm text-gray-400 py-8">Cargando...</p>:(
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {QUADS.map(q=>{
            const qt=tasks.filter(t=>t.quadrant===q.key)
            return (
              <div key={q.key} className="bg-white border border-gray-100 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3 pb-2 border-b border-gray-50">
                  <span className="w-6 h-6 rounded flex items-center justify-center text-sm" style={{background:q.bg}}>{q.icon}</span>
                  <div className="flex-1"><p className="text-xs font-medium">{q.label}</p><p className="text-[10px] text-gray-400">{q.tip}</p></div>
                  <span className="text-xs bg-gray-100 rounded px-1.5 py-0.5 text-gray-500">{qt.filter(t=>!t.done).length}</span>
                </div>
                {qt.length===0&&<p className="text-xs text-gray-400 text-center py-2">Sin tareas</p>}
                {qt.map(t=>(
                  <div key={t.id} className="flex items-center gap-2 py-1 border-t border-gray-50">
                    <input type="checkbox" checked={t.done} onChange={()=>toggle(t)} className="accent-green-600 cursor-pointer flex-shrink-0"/>
                    <span className={`flex-1 text-xs truncate ${t.done?'line-through text-gray-400':''}`}>{t.title}</span>
                    <span className="text-[10px] text-gray-400 whitespace-nowrap">{t.hours}h</span>
                    <button onClick={()=>del(t.id)} className="text-gray-300 hover:text-red-400 text-xs transition-colors">✕</button>
                  </div>
                ))}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function RutinaSection() {
  const [dt,setDt]=useState<keyof typeof ROUTINES>(todayType())
  const todayKey=`routine_${new Date().toISOString().slice(0,10)}_${dt}`
  const [checked,setChecked]=useState<string[]>([])
  useEffect(()=>{try{const s=localStorage.getItem(todayKey);if(s)setChecked(JSON.parse(s))}catch{setChecked([])}},[todayKey])
  const toggle=(id:string)=>setChecked(p=>{const n=p.includes(id)?p.filter(x=>x!==id):[...p,id];try{localStorage.setItem(todayKey,JSON.stringify(n))}catch{};return n})
  const blocks=ROUTINES[dt]; const done=checked.length; const total=blocks.length; const pct=total>0?Math.round((done/total)*100):0
  return (
    <div>
      <div className="flex gap-1.5 mb-4 bg-gray-100 rounded-xl p-1">
        {(Object.entries(DAY_LABELS) as [keyof typeof ROUTINES,string][]).map(([k,l])=>(
          <button key={k} onClick={()=>{setChecked([]);setDt(k)}} className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-all ${dt===k?'bg-white shadow-sm text-gray-900':'text-gray-500 hover:text-gray-700'}`}>
            {k===todayType()&&<span className="w-1.5 h-1.5 rounded-full bg-green-500 flex-shrink-0"/>}{l}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2 mb-3">
        <Stat label="Hechos"     value={`${done}/${total}`} icon="✓" bg="#E1F5EE" fg="#085041"/>
        <Stat label="Progreso"   value={`${pct}%`}          icon="📊" bg="#E6F1FB" fg="#0C447C"/>
        <Stat label="Pendientes" value={total-done}          icon="⏳" bg="#FAEEDA" fg="#633806"/>
      </div>
      <div className="h-2 bg-gray-100 rounded-full mb-4 overflow-hidden">
        <div className="h-full rounded-full bg-green-500 transition-all duration-500" style={{width:`${pct}%`}}/>
      </div>
      <div className="flex flex-wrap gap-2.5 mb-4">
        {[{cat:'inicio',label:'Inicio'},{cat:'cds',label:'CDS'},{cat:'comida',label:'Comidas'},{cat:'personal',label:'Personal'},{cat:'empresa',label:'Empresa'},{cat:'libre',label:'Libre'}].map(l=>(
          <div key={l.cat} className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{background:RC[l.cat]}}/><span className="text-xs text-gray-500">{l.label}</span></div>
        ))}
      </div>
      <div className="space-y-1.5">
        {blocks.map(b=>{
          const isDone=checked.includes(b.id)
          return (
            <div key={b.id} onClick={()=>toggle(b.id)} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all hover:shadow-sm ${isDone?'bg-gray-50 border-gray-100 opacity-60':'bg-white border-gray-100'}`}>
              <span className="text-xs text-gray-400 font-mono w-10 flex-shrink-0">{b.time}</span>
              <span className="w-1 h-8 rounded-sm flex-shrink-0" style={{background:RC[b.cat]}}/>
              <span className={`flex-1 text-sm truncate ${isDone?'line-through text-gray-400':'font-medium text-gray-800'}`}>{b.label}</span>
              <span className="text-xs text-gray-400 whitespace-nowrap flex-shrink-0">{durStr(b.time,b.end)}</span>
              <input type="checkbox" checked={isDone} className="accent-green-600 cursor-pointer flex-shrink-0" onChange={e=>{e.stopPropagation();toggle(b.id)}} onClick={e=>e.stopPropagation()}/>
            </div>
          )
        })}
      </div>
      <p className="text-xs text-gray-400 text-center mt-4">Toca cualquier bloque para marcarlo · Progreso se reinicia cada día</p>
    </div>
  )
}

export default function Home() {
  const [mid,setMid]=useState('rt')
  const active=MODES.find(m=>m.id===mid)!
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto px-4 py-6">
        <div className="mb-5">
          <h1 className="text-xl font-semibold text-gray-900">Panel de Gestión</h1>
          <p className="text-sm text-gray-400">{new Date().toLocaleDateString('es-MX',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</p>
        </div>
        <div className="grid grid-cols-5 gap-2 mb-5">
          {MODES.map(m=><ModeCard key={m.id} mode={m} active={mid===m.id} onClick={()=>setMid(m.id)}/>)}
        </div>
        <div>
          {active.s==='rutina'  && <RutinaSection/>}
          {active.s==='gastos'  && <GastosSection  key={`g_${active.c}`} context={active.c as 'personal'|'negocio'}/>}
          {active.s==='tiempos' && <TiemposSection key={`t_${active.c}`} context={active.c as 'personal'|'negocio'}/>}
        </div>
      </div>
    </div>
  )
}
