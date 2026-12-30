import { expect, it } from 'vitest'
import { lancamentos, minutos } from '../../lib/domain/paradasEstaleiro'

it('não duplica tempos coincidentes e preserva as descrições',()=>{
 const eventos=lancamentos('2026-01-05',[{hora:'09:00',paradas:JSON.stringify(['A','B'].map(descricao=>({inicio:'09:55',minutos:10,descricao})))}])
 expect(eventos).toHaveLength(1)
 expect(eventos[0].descricao).toBe('A / B')
 expect(minutos(eventos[0],'10:00')).toBe(5)
})
it('desconta almoço e encerra sexta às 16h',()=>{
 const eventos=lancamentos('2026-01-09',[{hora:'11:00',paradas:JSON.stringify([{inicio:'11:50',minutos:330}])}])
 expect(minutos(eventos[0])).toBe(190)
 expect(eventos[0].horas['12:00']).toBeUndefined()
})
