'use client';

import { useState } from 'react';
import { BaixarImagemSerra } from './BaixarImagemSerra';
import { HORAS_TURNO, MESES, type Agrupamento } from '@/lib/domain/soldasPorHora';
import { produtividadeEstaleiro, type DiaJornada, type Indicadores, type ResultadoProdutividade } from '@/lib/domain/produtividadeEstaleiro';
import { dur, type Evento } from '@/lib/domain/paradasEstaleiro';

const num=(v:number,casas=0)=>v.toLocaleString('pt-BR',{minimumFractionDigits:casas,maximumFractionDigits:casas});
const media=(v:number|null,casas=2)=>v===null?'—':num(v,casas);
const hh=(h:number)=>String(h).padStart(2,'0')+'h';
const VER_POR:[Agrupamento,string][]=[['mes','Mês'],['dia','Dia'],['hora','Hora']];
const CORES:Record<string,string>={'Programada':'#64748b','Operacional':'#d68b24','Não programada':'#c64141','Não classificada':'#a16abc'};
const azul='#1260c5',verde='#16835c',tinta='#132238',cinza='#536174';

export function SoldasPorHora({dias,eventos,ano,mesInicial}:{dias:DiaJornada[];eventos:Evento[];ano:number;mesInicial:number}){
 const [mes,setMes]=useState(mesInicial);
 const [por,setPor]=useState<Agrupamento>(mesInicial?'dia':'mes');
 const [horas,setHoras]=useState<number[]>(HORAS_TURNO);
 const [selecionado,setSelecionado]=useState('');
 const meses=MESES.map((nome,i)=>({nome,n:i+1})).filter(({n})=>dias.some(d=>d.soldas>0&&Number(d.data.slice(5,7))===n)||eventos.some(e=>Number(e.data.slice(5,7))===n));
 const ultimoMes=meses.at(-1)?.n??1;
 const r=produtividadeEstaleiro(dias,eventos,{mes,por,horas});
 const detalhe=r.barras.find(b=>b.chave===selecionado);
 const recorte=detalhe??r;
 const periodo=mes?MESES[mes-1]+'/'+ano:String(ano);
 const detalheNome=detalhe?.rotulo??periodo;
 const escolherPor=(p:Agrupamento)=>{setSelecionado('');setPor(p);if(p==='dia'&&mes===0)setMes(ultimoMes);if(p==='mes')setMes(0)};
 const escolherMes=(m:number)=>{setSelecionado('');setMes(m);if(m===0&&por==='dia')setPor('mes');if(m!==0&&por==='mes')setPor('dia')};
 const alternarHora=(h:number)=>{const novas=horas.includes(h)?horas.filter(x=>x!==h):[...horas,h].sort((a,b)=>a-b);if(novas.length){setHoras(novas);setSelecionado('')}};
 const avisos=[
  r.soldasTesteExcluidas?num(r.soldasTesteExcluidas)+' soldas de teste excluídas da produtividade.':'',
  r.semRegistroParadas?num(r.semRegistroParadas)+' dias produtivos sem registro de parada. O tempo produtivo calculado pode estar superestimado.':'',
  r.semHora?r.semHora+' dias sem soldas discriminadas por hora foram excluídos deste filtro.':'',
  r.usaHoraAHora&&r.divergenciasHora?r.divergenciasHora+' dias têm divergência entre a soma por hora e o total oficial. Neste filtro vale o registro por hora.':'',
  r.minutosForaJornada?'Tempos excedentes às faixas de jornada foram limitados no cálculo.':''
 ].filter(Boolean);
 return <section className="space-y-3" aria-label="Produtividade do estaleiro">
 <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="card-title !mb-0">Produtividade do estaleiro</h2><a href="#paradas-estaleiro-detalhadas" className="btn btn-secondary">Consultar todas as paradas</a>
 {(r.dias>0||r.semSoldaDias>0)&&<BaixarImagemSerra svgId="grafico-soldas-hora" nomeArquivo={'produtividade-estaleiro-'+ano+'.png'}/>}</div>
 <div className="card space-y-3">
 <div className="flex flex-wrap items-center gap-4">
 <label className="flex items-center gap-2 text-sm">Período<select className="input w-auto" value={mes} onChange={e=>escolherMes(Number(e.target.value))}><option value={0}>Ano todo</option>{meses.map(m=><option key={m.n} value={m.n}>{m.nome}</option>)}</select></label>
 <div className="flex items-center gap-2 text-sm" role="group" aria-label="Ver por">Ver por {VER_POR.map(([v,n])=><button key={v} type="button" aria-pressed={por===v} onClick={()=>escolherPor(v)} className={'btn '+(por===v?'btn-primary':'btn-secondary')}>{n}</button>)}</div></div>
 <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Horas">Horas {HORAS_TURNO.map(h=><button key={h} type="button" aria-pressed={horas.includes(h)} onClick={()=>alternarHora(h)} className={'btn '+(horas.includes(h)?'btn-primary':'btn-secondary')}>{hh(h)}</button>)}<button className="btn btn-secondary" type="button" onClick={()=>{setHoras(HORAS_TURNO);setSelecionado('')}}>Todas</button></div>
 </div>
 {r.dias||r.semSoldaDias?<><div className="card overflow-x-auto p-0" style={{background:'#fff'}}>
 <div style={{minWidth:780}}><SoldasPorHoraSvg r={r} recorte={recorte} periodo={periodo} detalheNome={detalheNome} horas={horas} selecionado={selecionado} selecionar={k=>setSelecionado(k===selecionado?'':k)} avisos={avisos}/></div></div>
 <div className="card space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Motivos de parada · {detalheNome}</h3>
 <label className="flex items-center gap-2 text-sm">Detalhar<select className="input w-auto" value={selecionado} onChange={e=>setSelecionado(e.target.value)}><option value="">Todo o período</option>{r.barras.map(b=><option key={b.chave} value={b.chave}>{b.rotulo}</option>)}</select></label></div>
 {recorte.motivos.length?<div className="space-y-2">
 {recorte.motivos.slice(0,8).map(m=><div key={m.motivo} className="text-sm"><div className="flex justify-between gap-3"><span>{m.motivo}</span><strong className="shrink-0">{dur(m.minutos)}</strong></div><div className="h-2 rounded bg-slate-500/20 overflow-hidden"><div className="h-full rounded" style={{width:100*m.minutos/recorte.motivos[0].minutos+'%',background:verde}}/></div></div>)}
 {recorte.motivos.length>8&&<details><summary className="cursor-pointer text-sm">Ver os outros {recorte.motivos.length-8} motivos</summary><div className="space-y-1 mt-2">{recorte.motivos.slice(8).map(m=><div key={m.motivo} className="flex justify-between gap-3 text-sm"><span>{m.motivo}</span><strong className="shrink-0">{dur(m.minutos)}</strong></div>)}</div></details>}
 </div>:<p className="text-sm text-ink-dim">Sem paradas registradas nos dias produtivos deste recorte.</p>}
 {recorte.semSoldaDias>0&&<details className="border-t pt-3"><summary className="cursor-pointer font-medium text-sm">{recorte.semSoldaDias} dias sem solda com paradas registradas · {dur(recorte.semSoldaMinutos)} (fora da média)</summary><div className="space-y-2 mt-3">{recorte.semSoldaMotivos.map(m=><div key={m.motivo} className="flex justify-between text-sm gap-3"><span>{m.motivo}</span><strong>{dur(m.minutos)}</strong></div>)}</div></details>}
 </div></>:<div className="card">Sem soldas ou paradas registradas nesse recorte.</div>}
 {avisos.length>0&&<div className="card text-sm space-y-1">{avisos.map(a=><p key={a}>{a}</p>)}</div>}
 </section>;
}

function LinhaResumo({r,y,rotulo}:{r:Indicadores;y:number;rotulo:string}){
 const itens=[['Dias produtivos',num(r.dias)],['Soldas',num(r.soldas)],['Jornada',dur(r.jornada)],['Paradas',dur(r.paradas)],['Horas produtivas',dur(r.produtivos)],['Soldas/h de jornada',media(r.porHora)],['Soldas/h produtiva',media(r.porHoraProdutiva)]];
 return <g><text x="40" y={y} fontSize="16" fontWeight="700" fill={cinza}>{rotulo}</text>{itens.map(([label,valor],i)=><g key={label} transform={'translate('+(40+i*160)+' '+(y+22)+')'}><rect width="150" height="65" rx="6" fill="#f3f6fa"/><text x="10" y="20" fontSize="13" fill={cinza}>{label}</text><text x="10" y="49" fontSize="24" fontWeight="700" fill={i===6?verde:i===5?azul:tinta}>{valor}</text></g>)}</g>
}

export function SoldasPorHoraSvg({r,recorte,periodo,detalheNome,horas,selecionado,selecionar,avisos}:{r:ResultadoProdutividade;recorte:Indicadores;periodo:string;detalheNome:string;horas:number[];selecionado:string;selecionar:(k:string)=>void;avisos:string[]}){
 const max=Math.max(1,...r.barras.flatMap(b=>[b.porHora??0,b.porHoraProdutiva??0]),r.porHora??0,r.porHoraProdutiva??0);
 const n=Math.max(1,r.barras.length),passo=1100/n,largura=Math.min(35,passo*.32);
 const base=444,altura=210;
 const distribuicao=[['Horas produtivas',recorte.produtivos,verde] as const,...Object.entries(recorte.categorias).map(([c,v])=>[c,v,CORES[c]??'#999'] as const)];
 let dx=40;
 const motivos=recorte.motivos.slice(0,6),mmax=motivos[0]?.minutos??1;
 const outros=recorte.motivos.slice(6).reduce((s,m)=>s+m.minutos,0);
 const finalY=motivos.length?830+(motivos.length-1)*27:832;
 const h=finalY+105+avisos.length*19;
 return <svg id="grafico-soldas-hora" viewBox={'0 0 1200 '+h} width="1200" height={h} style={{width:'100%',height:'auto'}} fontFamily="Arial, sans-serif" role="group" aria-label={'Produtividade do estaleiro em '+periodo}>
 <rect width="1200" height={h} fill="#fff"/>
 <text x="40" y="42" fontSize="30" fontWeight="700" fill={tinta}>Produtividade do estaleiro · {periodo}</text>
 <text x="40" y="66" fontSize="14" fill={cinza}>Horas {horas.length===HORAS_TURNO.length?'do turno inteiro':horas.map(hh).join(', ')} · somente dias úteis com soldas nas médias</text>
 <LinhaResumo r={r} y={92} rotulo="Resumo do período selecionado"/>
 <rect x="40" y="196" width="15" height="15" rx="2" fill={azul}/><text x="63" y="208" fontSize="15" fill={tinta}>Média de soldas por hora de jornada</text>
 <rect x="402" y="196" width="15" height="15" rx="2" fill={verde}/><text x="425" y="208" fontSize="15" fill={tinta}>Média de soldas por hora produtiva</text>
 <text x="1160" y="208" textAnchor="end" fontSize="13" fill={cinza}>Selecione uma coluna</text>
 {[0,.25,.5,.75,1].map(t=><g key={t}><line x1="40" x2="1160" y1={base-t*altura} y2={base-t*altura} stroke={t?'#e5e8ed':'#b7c1cc'}/><text x="34" y={base-t*altura+4} fontSize="11" textAnchor="end" fill={cinza}>{num(max*t,1)}</text></g>)}
 {r.barras.map((b,i)=>{
  const x=50+passo*i+passo/2, a=(b.porHora??0)/max*altura,c=(b.porHoraProdutiva??0)/max*altura;
  return <g key={b.chave} onClick={()=>selecionar(b.chave)} tabIndex={0} role="button" aria-pressed={selecionado===b.chave} aria-label={b.rotulo+' — '+media(b.porHora)+' por hora de jornada e '+media(b.porHoraProdutiva)+' por hora produtiva'} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selecionar(b.chave)}}} style={{cursor:'pointer'}} textAnchor="middle">
  <title>{b.rotulo} · {b.soldas} soldas · {dur(b.paradas)} paradas · {dur(b.produtivos)} produtivas · {b.semSoldaDias} dias sem solda</title>
  <rect x={x-passo*.48} y={220} width={passo*.96} height="266" rx="4" fill={selecionado===b.chave?'#e7f2fc':'transparent'} stroke={selecionado===b.chave?'#8fb8e4':'none'}/>
  <rect x={x-largura-1} y={base-a} width={largura} height={a} rx="2" fill={azul}/>
  <rect x={x+1} y={base-c} width={largura} height={c} rx="2" fill={verde}/>
  {b.porHora!==null&&<text x={x-largura/2-1} y={base-a-5} fontSize={n>18?10:13} fontWeight="700" fill={azul}>{media(b.porHora,1)}</text>}
  {b.porHoraProdutiva!==null&&<text x={x+largura/2+1} y={base-c-5} fontSize={n>18?10:13} fontWeight="700" fill={verde}>{media(b.porHoraProdutiva,1)}</text>}
  {!b.dias&&<text x={x} y={base-10} fontSize="11" fill={cinza}>Sem solda</text>}
  <text x={x} y={base+22} fontSize={n>22?11:14} fontWeight="700" fill={tinta}>{b.rotulo}</text>
  <text x={x} y={base+38} fontSize="11" fill={cinza}>{b.dias}d</text>
  </g>})}
 <LinhaResumo r={recorte} y={505} rotulo={'Detalhamento · '+detalheNome}/>
 <text x="40" y="619" fontSize="17" fontWeight="700" fill={tinta}>Distribuição da jornada dos dias produtivos</text>
 <text x="1160" y="619" textAnchor="end" fontSize="16" fontWeight="700" fill={verde}>{recorte.jornada?num(100*recorte.produtivos/recorte.jornada,1)+'% de tempo produtivo':'—'}</text>
 <rect x="40" y="633" width="1120" height="23" rx="4" fill="#e7ebf0"/>
 {distribuicao.map(([c,v,cor])=>{const x=dx,w=recorte.jornada?1120*v/recorte.jornada:0;dx+=w;return <rect key={c} x={x} y="633" width={w} height="23" fill={cor}/>})}
 {distribuicao.map(([c,v,cor],i)=><g key={c} transform={'translate('+(40+i*224)+' 681)'}><rect width="13" height="13" fill={cor} rx="2"/><text x="20" y="12" fontSize="13" fill={cinza}>{c}</text><text x="20" y="32" fontSize="19" fontWeight="700" fill={tinta}>{dur(v)}</text></g>)}
 <text x="40" y="752" fontSize="17" fontWeight="700" fill={tinta}>Principais motivos nos dias produtivos</text>
 <text x="40" y="777" fontSize="14" fill={cinza}>{recorte.semSoldaDias} dias sem solda com paradas registradas · {dur(recorte.semSoldaMinutos)} separados das médias</text>
 {motivos.map((m,i)=><g key={m.motivo} transform={'translate(40 '+(830+i*27)+')'}><text fontSize="15" fill={tinta}>{m.motivo.length>46?m.motivo.slice(0,44)+'…':m.motivo}</text><rect x="375" y="-14" width={670*m.minutos/mmax} height="17" rx="3" fill={verde}/><text x="1120" textAnchor="end" fontSize="15" fontWeight="700" fill={tinta}>{dur(m.minutos)}</text></g>)}
 {motivos.length===0&&<text x="40" y="830" fontSize="15" fill={cinza}>Sem paradas registradas neste recorte.</text>}
 {outros>0&&<text x="40" y={finalY+30} fill={cinza} fontSize="14">Demais motivos: {dur(outros)}</text>}
 <text x="40" y={finalY+57} fontSize="14" fill={cinza}>Horas produtivas = jornada prevista − paradas registradas. Almoço e saídas antecipadas conhecidas excluídos.</text>
 <text x="40" y={finalY+77} fontSize="14" fill={cinza}>Tempo sem parada registrada não comprova soldagem contínua. Dias sem solda não integram as médias.</text>
 {avisos.map((a,i)=><text key={a} x="40" y={finalY+97+i*19} fontSize="13" fill="#92511b">{a}</text>)}
 </svg>;
}
