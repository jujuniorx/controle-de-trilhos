import { prisma } from '@/lib/db'
import { lancamentos, type Evento } from '@/lib/domain/paradasEstaleiro'

export async function paradasDoAno(ano:number,hoje:string){
 const de=new Date(ano+'-01-01T00:00:00Z')
 const ate=new Date([hoje,(ano+1)+'-01-01'].sort()[0]+'T00:00:00Z')
 const dias=await prisma.producaoDia.findMany({where:{data:{gte:de,lt:ate}},select:{data:true,linhas:{select:{hora:true,paradas:true},orderBy:{hora:'asc'}}}})
 const atuais=dias.flatMap(d=>lancamentos(d.data.toISOString().slice(0,10),d.linhas))
 const datas=new Set(atuais.map(e=>e.data))
 const tabela=await prisma.$queryRaw<{ok:boolean}[]>`SELECT to_regclass('public."EstaleiroParadaHistorica"') IS NOT NULL AS ok`
 const hist=tabela[0]?.ok?await prisma.$queryRaw<{evento:Evento}[]>`SELECT evento FROM "EstaleiroParadaHistorica" WHERE data >= ${de} AND data < ${ate} ORDER BY data,id`:[]
 return [...hist.map(r=>r.evento).filter(e=>!datas.has(e.data)),...atuais].sort((a,b)=>a.data.localeCompare(b.data))
}
