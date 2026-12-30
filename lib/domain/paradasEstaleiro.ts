export interface Evento {
 id:string; data:string; inicio:string|null; fim:string|null; motivo:string; original:string
 classe:string; ref:string; descricao:string; equipamento:string; fonte:string; horas:Record<string,number>
}
export const categorias=['Programada','Operacional','Não programada','Não classificada']
export function minutos(e:Evento,h=''){
 return h ? e.horas[h] || 0 : Object.values(e.horas).reduce((a,b)=>a+b,0)
}
export function dur(n:number){return Math.floor(n/60)+'h'+String(n%60).padStart(2,'0')}
export function hora(n:number){return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
const regras:[RegExp,number,string][]=[
 [/dds|reunião/i,0,'Reunião (DDS)'],[/semanal/i,0,'Manutenção semanal'],[/troca d[ae] escova\b|limpeza da schlatter|manutenção diária/i,0,'Manutenção diária'],
 [/treinamento/i,0,'Treinamento'],[/troca da? fita|troca de fita/i,0,'Troca de fita do mês'],
 [/manutenção preventiva/i,0,'Manutenção preventiva'],[/corrente baixa/i,2,'Corte por corrente baixa'],[/amostra/i,1,'Corte de amostra'],
 [/troca de perfil|facas/i,1,'Troca de perfil'],[/tala e acabamento/i,1,'Tala e acabamento'],[/carregamento do trilheiro/i,1,'Carregamento do trilheiro'],
 [/múltiplos erros|vários erros/i,2,'Corte com múltiplos erros'],[/aguardando trilho/i,2,'Aguardando trilho'],
 [/retirada do tls/i,2,'Aguardando a retirada do TLS'],[/aguardando acabamento/i,2,'Aguardando acabamento'],
 [/manutenção corretiva|troca da escovadora|manutenção na escovadora/i,2,'Manutenção corretiva'],
 [/corte do dia anterior/i,2,'Corte do dia anterior'],[/solda incompleta|furo no boleto|furo na alma/i,2,'Solda incompleta']
]
export function lancamentos(data:string,linhas:{hora:string;paradas:string|null}[]){
 const fim=new Date(data+'T00:00:00Z').getUTCDay()===5?960:1020
 const eventos:Evento[]=[]
 const usado=new Set<number>()
 for(const l of linhas){
  let lista
  try{lista=JSON.parse(l.paradas||'[]')}catch{continue}
  if(!Array.isArray(lista))continue
  for(const p of lista){
   if(!Number.isInteger(p?.minutos)||p.minutos<=0)continue
   const inicio=String(p.inicio||l.hora)
   if(!/^([01]?\d|2[0-3]):[0-5]\d$/.test(inicio))continue
   const [h,m]=inicio.split(':').map(Number)
   const a=h*60+m,b=Math.min(fim,a+p.minutos)
   const horas:Record<string,number>={}
   for(let i=Math.max(a,420);i<b;i++){
    if((i>=720&&i<780)||usado.has(i))continue
    usado.add(i)
    const k=hora(i-i%60)
    horas[k]=(horas[k]||0)+1
   }

   const descricao=String(p.descricao||'Sem motivo identificado').trim()
   if(!Object.keys(horas).length){
    const primeiro=eventos.find(e=>e.inicio===inicio&&e.fim===hora(b))
    if(primeiro&&primeiro.descricao!==descricao){
     primeiro.descricao+=' / '+descricao
     primeiro.original=primeiro.descricao
     primeiro.fonte='Produção • horários coincidentes'
    }
    continue
   }
   const regra=regras.find(([r])=>r.test(descricao))
   const motivo=regra?.[2]||descricao
   eventos.push({id:data+'-'+eventos.length,data,inicio:p.inicio?inicio:null,fim:p.inicio?hora(b):null,motivo,original:descricao,descricao,horas,classe:categorias[regra?.[1]??3],ref:'',equipamento:descricao.match(/Schlatter|Escovadora|Pórtico|Boleteira|\bSTA\b/i)?.[0]||'',fonte:p.inicio?'Produção':'Produção • só faixa horária'})
  }
 }
 return eventos
}
