'use client'
import { useState } from 'react'
import { categorias, dur, minutos, type Evento } from '@/lib/domain/paradasEstaleiro'
import { type DiaSoldas, HORAS_TURNO } from '@/lib/domain/soldasPorHora'
import { BaixarImagemSerra } from './BaixarImagemSerra'

const unicos=(a:string[])=>Array.from(new Set(a.filter(Boolean))).sort()
const br=(s:string)=>s.split('-').reverse().join('/')
export function Paradas({eventos,ano,mes,dias}:{eventos:Evento[],ano:number,mes:number,dias:DiaSoldas[]}){
 const [periodo,setPeriodo]=useState(mes?String(mes).padStart(2,'0'):'')
 const [dia,setDia]=useState('')
 const [hora,setHora]=useState('')
 const [eq,setEq]=useState('')
 const [classe,setClasse]=useState('')
 const [motivo,setMotivo]=useState('')
 const [por,setPor]=useState('Motivo')
 const periodoOk=(data:string)=>(!periodo||data.slice(5,7)===periodo)&&(!dia||data===dia)
 const base=eventos.filter(e=>periodoOk(e.data)&&minutos(e,hora)>0)
 const lista=base.filter(e=>(!eq||eq===e.equipamento)&&(!classe||classe===e.classe)&&(!motivo||motivo===e.motivo))
 const soma=(a:Evento[])=>a.reduce((s,e)=>s+minutos(e,hora),0)
 const total=soma(lista)
 const grupos=new Map<string,number>()
 for(const e of lista){
  for(const [h,n] of Object.entries(e.horas)){
   if(hora&&hora!==h)continue
   const k=por==='Mês'?e.data.slice(0,7):por==='Dia'?e.data:por==='Hora'?h:por==='Equipamento'?e.equipamento||'Sem equipamento':e.motivo
   grupos.set(k,(grupos.get(k)||0)+n)
  }
 }
 const ranking=['Motivo','Equipamento'].includes(por)
 const linhas=Array.from(grupos).sort(([a,x],[b,y])=>ranking?y-x:a.localeCompare(b))
 const max=Math.max(1,...grupos.values())
 const soldas=dias.filter(d=>periodoOk(d.data)).reduce((s,d)=>s+(hora?d.horas?.[Number(hora.slice(0,2))]??0:d.soldas),0)
 const filtro=(nome:string,op:string[],valor:string,mudar:(s:string)=>void)=><label className="text-xs">{nome}
 <select className="input block max-w-full" value={valor} onChange={e=>mudar(e.target.value)}>
 <option value="">Todos</option>{op.map(x=><option key={x} value={x}>{nome==='Dia'?br(x):x}</option>)}</select></label>
 async function baixar(){
  const {Workbook}=await import('exceljs')
  const wb=new Workbook()
  const s=wb.addWorksheet('Paradas')
  s.addRow(['Data','Início','Fim','Minutos no filtro','Minutos integrais','Motivo','Categoria','Equipamento','Descrição','Motivo original','Fonte','Ref.','ID','Hora filtrada'])
  for(const e of lista)s.addRow([br(e.data),e.inicio,e.fim,minutos(e,hora),minutos(e),e.motivo,e.classe,e.equipamento,e.descricao,e.original,e.fonte,e.ref,e.id,hora||'Todas'])
  s.columns.forEach((c,i)=>{c.width=[5,8,9].includes(i)?48:21})
  s.getRow(1).font={bold:true}
  s.views=[{state:'frozen',ySplit:1}]
  s.autoFilter='A1:N1'
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()]))
  a.download='paradas-'+ano+'.xlsx'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 let acum=0
 const titulo=[dia?br(dia):periodo?periodo+'/'+ano:ano,hora,eq,classe,motivo].filter(Boolean).join(' · ')
 return <section className="space-y-3">
 <div className="flex flex-wrap items-center gap-3"><h2 className="card-title !mb-0">Paradas do estaleiro</h2>
 {!!total&&<><button className="btn btn-secondary" onClick={baixar}>Excel</button><BaixarImagemSerra svgId="paradas-grafico" nomeArquivo={'paradas-'+ano+'.png'}/></>}</div>
 <div className="card flex flex-wrap gap-3">
 {filtro('Mês',Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0')),periodo,v=>{setPeriodo(v);setDia('')})}
 {filtro('Dia',unicos(eventos.map(e=>e.data)).filter(d=>!periodo||d.slice(5,7)===periodo),dia,setDia)}
 {filtro('Hora',HORAS_TURNO.map(h=>String(h).padStart(2,'0')+':00'),hora,setHora)}
 {filtro('Categoria',categorias,classe,setClasse)}
 {filtro('Equipamento',unicos(eventos.map(e=>e.equipamento)),eq,setEq)}
 {filtro('Motivo',unicos(eventos.map(e=>e.motivo)),motivo,setMotivo)}
 </div>
 <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
 {['Tempo parado',...categorias].map((c,i)=><div key={c} className="card text-sm">{c}<strong className="block text-xl">{dur(i?soma(lista.filter(e=>e.classe===c)):total)}</strong></div>)}</div>
 <p className="text-sm">{lista.length} registros · {soldas} soldas no período e horário selecionados. Inclui paradas em dias sem solda. Almoço descontado.</p>
 <div className="flex flex-wrap gap-2">{['Motivo','Equipamento','Mês','Dia','Hora'].map(p=><button key={p} onClick={()=>setPor(p)} className={'btn '+(p===por?'btn-primary':'btn-secondary')}>{p}</button>)}</div>
 {!total?<p className="card">Sem paradas registradas nesse filtro.</p>:<>
 <div className="card overflow-auto !p-0" style={{maxHeight:620,background:'white'}}>
 <svg id="paradas-grafico" viewBox={'0 0 1040 '+(110+36*linhas.length)} width="1040" height={110+36*linhas.length} style={{width:'100%',minWidth:850,height:'auto'}} fontFamily="Arial" fill="#132237">
 <rect width="100%" height="100%" fill="white"/>
 <text x="24" y="35" fontSize="23" fontWeight="bold">Tempo parado por {por.toLowerCase()} · {dur(total)}</text>
 <text x="24" y="62" fontSize="14">{titulo}</text><text x="1008" y="80" textAnchor="end" fontSize="13">Acumulado</text>
 {linhas.map(([k,n],i)=>{
 acum+=n
 return <g key={k} transform={'translate(24 '+(102+i*36)+')'}><title>{k}</title>
 <text fontSize="15">{ranking?k.length>43?k.slice(0,41)+'…':k:br(k)}</text>
 <rect x="356" y="-15" width={460*n/max} height="19" fill="#1260c5" rx="4"/>
 <text x="892" textAnchor="end" fontWeight="bold">{dur(n)}</text>
 <text x="984" textAnchor="end">{(100*acum/total).toFixed(1).replace('.',',')}%</text></g>
 })}
 </svg></div>
 <details className="card"><summary className="cursor-pointer">Conferir as {lista.length} ocorrências</summary>
 <div className="overflow-auto max-h-96"><table className="w-full text-sm text-left"><thead><tr>{['Data','Início','Fim','No filtro','Motivo','Equipamento','Descrição original','Fonte'].map(t=><th key={t} className="p-2">{t}</th>)}</tr></thead>
 <tbody>{lista.map(e=><tr key={e.id} className="border-t"><td>{br(e.data)}</td><td>{e.inicio||'—'}</td><td>{e.fim||'—'}</td><td>{dur(minutos(e,hora))}</td><td className="p-2">{e.motivo}<small className="block">{e.classe}</small></td><td>{e.equipamento}</td><td className="p-2">{e.descricao}</td><td>{e.fonte} {e.ref}</td></tr>)}</tbody></table></div></details></>}
 </section>
}
