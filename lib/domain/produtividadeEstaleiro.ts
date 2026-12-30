import { HORAS_TURNO, MESES, type DiaSoldas, type Agrupamento } from './soldasPorHora';
import { categorias, type Evento } from './paradasEstaleiro';

export interface OpcoesProdutividade { mes:number; por:Agrupamento; horas:number[] }
export interface DiaJornada extends DiaSoldas { fimJornada?:number; somenteTestes?:boolean }
export interface MotivoResumo { motivo:string; minutos:number }
export interface Indicadores {
 soldas:number; dias:number; jornada:number; paradas:number; produtivos:number;
 porHora:number|null; porHoraProdutiva:number|null;
 categorias:Record<string,number>; motivos:MotivoResumo[];
 semSoldaDias:number; semSoldaMinutos:number; semSoldaMotivos:MotivoResumo[];
 semRegistroParadas:number; semHora:number; divergenciasHora:number; minutosForaJornada:number; soldasTesteExcluidas:number;
}
export interface BarraProdutividade extends Indicadores { chave:string; rotulo:string }
export interface ResultadoProdutividade extends Indicadores { barras:BarraProdutividade[]; usaHoraAHora:boolean }

const diaDaSemana=(iso:string)=>new Date(iso+'T00:00:00Z').getUTCDay();
const horaKey=(h:number)=>String(h).padStart(2,'0')+':00';
const motivosOrdenados=(m:Map<string,number>)=>Array.from(m,([motivo,minutos])=>({motivo,minutos})).sort((a,b)=>b.minutos-a.minutos||a.motivo.localeCompare(b.motivo));
const adicionar=(m:Map<string,number>,k:string,n:number)=>m.set(k,(m.get(k)||0)+n);

export function minutosJornada(d:DiaJornada,h:number){
 if(!HORAS_TURNO.includes(h)||diaDaSemana(d.data)===0||diaDaSemana(d.data)===6)return 0;
 const normal=diaDaSemana(d.data)===5?960:1020;
 const fim=Math.min(normal,d.fimJornada??normal);
 return Math.max(0,Math.min(60,fim-h*60));
}

/** A jornada e as paradas usam sempre os mesmos dias e as mesmas faixas. Dias sem solda ficam em outro total. */
export function produtividadeEstaleiro(dias:DiaJornada[],eventos:Evento[],op:OpcoesProdutividade):ResultadoProdutividade{
 const horas=HORAS_TURNO.filter(h=>op.horas.includes(h));
 const usaHoraAHora=op.por==='hora'||horas.length!==HORAS_TURNO.length;
 const noMes=(data:string)=>op.mes===0||Number(data.slice(5,7))===op.mes;
 const uteis=dias.filter(d=>noMes(d.data)&&diaDaSemana(d.data)>=1&&diaDaSemana(d.data)<=5).sort((a,b)=>a.data.localeCompare(b.data));
 const porData=new Map<string,Evento[]>();
 for(const e of eventos){
  if(!noMes(e.data))continue;
  const l=porData.get(e.data)??[];l.push(e);porData.set(e.data,l);
 }

 function medir(lista:DiaJornada[],hs:number[]):Indicadores{
  const cat:Record<string,number>=Object.fromEntries(categorias.map(c=>[c,0]));
  const mot=new Map<string,number>(),semMot=new Map<string,number>();
  let soldas=0,dias=0,jornada=0,paradas=0,semSoldaDias=0,semSoldaMinutos=0,semRegistroParadas=0,semHora=0,divergenciasHora=0,minutosForaJornada=0,soldasTesteExcluidas=0;
  for(const d of lista){
   const faixas=hs.map(h=>({h,cap:minutosJornada(d,h)})).filter(f=>f.cap>0);
   if(!faixas.length)continue;
   const es=porData.get(d.data)??[];
   const temSoldaValida=d.soldas>0&&!d.somenteTestes;
   if(d.somenteTestes)soldasTesteExcluidas+=usaHoraAHora?faixas.reduce((s,f)=>s+(d.horas?.[f.h]??0),0):d.soldas;
   if(temSoldaValida){
    if(usaHoraAHora&&!d.horas){semHora++;continue}
    dias++;
    if(!es.length)semRegistroParadas++;
    jornada+=faixas.reduce((s,f)=>s+f.cap,0);
    soldas+=usaHoraAHora?faixas.reduce((s,f)=>s+(d.horas?.[f.h]??0),0):d.soldas;
    if(d.horas&&HORAS_TURNO.reduce((s,h)=>s+(d.horas?.[h]??0),0)!==d.soldas)divergenciasHora++;
   }
   let paradoDia=0;
   for(const {h,cap} of faixas){
    let restante=cap;
    for(const e of es){
     const registrado=e.horas[horaKey(h)]||0;
     const n=Math.min(restante,Math.max(0,registrado));
     minutosForaJornada+=Math.max(0,registrado-n);
     if(!n)continue;
     restante-=n;
     paradoDia+=n;
     if(temSoldaValida){
      const c=categorias.includes(e.classe)?e.classe:'Não classificada';
      cat[c]=(cat[c]||0)+n;
      adicionar(mot,e.motivo,n);
     }else adicionar(semMot,e.motivo,n);
    }
   }
   if(temSoldaValida)paradas+=paradoDia;
   else if(paradoDia>0){semSoldaDias++;semSoldaMinutos+=paradoDia}
  }
  const produtivos=jornada-paradas;
  return {soldas,dias,jornada,paradas,produtivos,porHora:jornada?soldas*60/jornada:null,porHoraProdutiva:produtivos?soldas*60/produtivos:null,categorias:cat,motivos:motivosOrdenados(mot),semSoldaDias,semSoldaMinutos,semSoldaMotivos:motivosOrdenados(semMot),semRegistroParadas,semHora,divergenciasHora,minutosForaJornada,soldasTesteExcluidas};
 }

 const barras:BarraProdutividade[]=[];
 if(op.por==='hora'){
  for(const h of horas){const r=medir(uteis,[h]);if(r.dias||r.semSoldaDias)barras.push({chave:String(h),rotulo:String(h).padStart(2,'0')+'h',...r})}
 }else{
  const chave=(d:DiaJornada)=>op.por==='mes'?d.data.slice(0,7):d.data;
  for(const k of new Set(uteis.map(chave))){
   const r=medir(uteis.filter(d=>chave(d)===k),horas);
   if(r.dias||r.semSoldaDias)barras.push({chave:k,rotulo:op.por==='mes'?MESES[Number(k.slice(5,7))-1]:k.slice(8,10)+'/'+k.slice(5,7),...r});
  }
 }
 return {...medir(uteis,horas),barras,usaHoraAHora};
}
