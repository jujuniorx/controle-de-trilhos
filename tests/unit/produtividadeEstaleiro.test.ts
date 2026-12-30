import { describe, expect, it } from 'vitest';
import { produtividadeEstaleiro, minutosJornada, type DiaJornada } from '@/lib/domain/produtividadeEstaleiro';
import { HORAS_TURNO } from '@/lib/domain/soldasPorHora';
import type { Evento } from '@/lib/domain/paradasEstaleiro';
const dias:DiaJornada[]=[
 {data:'2026-07-27',soldas:42,horas:{7:2,8:6,9:8,10:7,11:6,13:6,14:6,15:1},fimJornada:915},
 {data:'2026-07-28',soldas:0,horas:null,fimJornada:920},
 {data:'2026-07-31',soldas:48,horas:{7:0,8:8,9:8,10:8,11:8,13:4,14:8,15:4}},
 {data:'2026-08-03',soldas:55,horas:null},
];
function e(data:string,horas:Record<string,number>,classe='Programada'):Evento{
 return {id:data+classe,data,inicio:null,fim:null,motivo:classe,original:classe,descricao:classe,classe,ref:'',equipamento:'',fonte:'Transcrito',horas}
}
const paradas=[e('2026-07-27',{'07:00':30,'08:00':20,'15:00':10,'12:00':60}),e('2026-07-28',{'07:00':60,'08:00':60,'09:00':60,'10:00':60,'11:00':60,'13:00':60,'14:00':60,'15:00':20},'Não programada'),e('2026-07-31',{'07:00':60},'Operacional')];
describe('produtividade estaleiro',()=>{
 it('desconta almoço, compensação de feriado e sexta, separando dias sem solda',()=>{
  const r=produtividadeEstaleiro(dias,paradas,{mes:7,por:'dia',horas:HORAS_TURNO});
  expect(r.dias).toBe(2);expect(r.soldas).toBe(90);
  expect(r.jornada).toBe(915-420-60+480);
  expect(r.paradas).toBe(120);expect(r.produtivos).toBe(795);
  expect(r.porHora).toBeCloseTo(90*60/915);
  expect(r.porHoraProdutiva).toBeCloseTo(90*60/795);
  expect(r.semSoldaDias).toBe(1);expect(r.semSoldaMinutos).toBe(440);
  expect(r.categorias.Programada).toBe(60);expect(r.categorias.Operacional).toBe(60);
  expect(r.barras[1].dias).toBe(0);expect(r.barras[1].porHora).toBeNull();
 });
 it('usa mesma faixa para soldas e paradas, inclusive hora sem solda de um dia produtivo',()=>{
  const r=produtividadeEstaleiro(dias,paradas,{mes:7,por:'hora',horas:[7,15,16]});
  expect(r.jornada).toBe(195);expect(r.paradas).toBe(100);expect(r.soldas).toBe(7);
  expect(r.barras.map(b=>b.rotulo)).toEqual(['07h','15h']);
  expect(r.barras[0].dias).toBe(2);expect(r.barras[0].soldas).toBe(2);
  expect(r.barras[0].porHoraProdutiva).toBe(4);
 });
 it('não divide por zero nem mistura dados diários com horas específicas',()=>{
  const r=produtividadeEstaleiro(dias,paradas,{mes:8,por:'hora',horas:[7]});
  expect(r.semHora).toBe(1);expect(r.dias).toBe(0);expect(r.porHoraProdutiva).toBeNull();
  const zero=produtividadeEstaleiro([dias[2]],[e('2026-07-31',{'07:00':60})],{mes:7,por:'hora',horas:[7]});
  expect(zero.produtivos).toBe(0);expect(zero.porHoraProdutiva).toBeNull();
 });
 it('exclui soldas de teste confirmadas, sem apagar a jornada de calibração',()=>{
  const dia={...dias[0],somenteTestes:true};
  const r=produtividadeEstaleiro([dia],[e(dia.data,{'07:00':60,'08:00':60,'09:00':60,'10:00':60,'11:00':60,'13:00':60,'14:00':60,'15:00':15})],{mes:7,por:'dia',horas:HORAS_TURNO});
  expect(r.soldas).toBe(0);expect(r.soldasTesteExcluidas).toBe(42);expect(r.dias).toBe(0);
  expect(r.semSoldaDias).toBe(1);expect(r.semSoldaMinutos).toBe(435);
 });
 it('limita paradas sobrepostas à capacidade da faixa',()=>{
  const r=produtividadeEstaleiro([dias[0]],[e('2026-07-27',{'15:00':12}),e('2026-07-27',{'15:00':10},'Operacional')],{mes:7,por:'hora',horas:[15]});
  expect(minutosJornada(dias[0],15)).toBe(15);expect(r.paradas).toBe(15);expect(r.minutosForaJornada).toBe(7);
  expect(r.motivos.reduce((s,m)=>s+m.minutos,0)).toBe(15);
 });
});
