// Rode com: npm test (node --test, sem dependências)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  conferirNascimento,
  dataBrParaIso,
  descreverMedicamento,
  iniciais,
  isCpfValido,
  limparMedicamentos,
  mascararCpf,
  mascararData,
  mascararTelefone,
} from './util.js';

const HOJE = new Date(2026, 11, 14);

test('data: só números viram dd/mm/aaaa', () => {
  assert.equal(mascararData('1'), '1');
  assert.equal(mascararData('150'), '15/0');
  assert.equal(mascararData('1503'), '15/03');
  assert.equal(mascararData('15031'), '15/03/1');
  assert.equal(mascararData('15031980'), '15/03/1980');
  assert.equal(mascararData('15/03/1980'), '15/03/1980');
  assert.equal(mascararData('150319801234'), '15/03/1980');
});

test('data: confere se existe', () => {
  assert.equal(dataBrParaIso('15/03/1980'), '1980-03-15');
  assert.equal(dataBrParaIso('29/02/2024'), '2024-02-29');
  assert.equal(dataBrParaIso('29/02/2023'), null);
  assert.equal(dataBrParaIso('31/04/2000'), null);
  assert.equal(dataBrParaIso('15/3/1980'), null);
});

test('nascimento: vazio é permitido, futuro e incompleto não', () => {
  assert.deepEqual(conferirNascimento('', HOJE), { iso: null });
  assert.deepEqual(conferirNascimento('15/03/1980', HOJE), { iso: '1980-03-15' });
  assert.ok(conferirNascimento('15/03', HOJE).erro);
  assert.ok(conferirNascimento('15/12/2026', HOJE).erro);
  assert.ok(conferirNascimento('31/02/1980', HOJE).erro);
  assert.ok(conferirNascimento('01/01/1850', HOJE).erro);
});

test('telefone e CPF com máscara', () => {
  assert.equal(mascararTelefone('15991234567'), '(15) 99123-4567');
  assert.equal(mascararTelefone('1532221234'), '(15) 3222-1234');
  assert.equal(mascararTelefone('15'), '(15');
  assert.equal(mascararCpf('52998224725'), '529.982.247-25');
  assert.ok(isCpfValido('529.982.247-25'));
  assert.ok(!isCpfValido('111.111.111-11'));
});

test('remédios: tira linhas vazias e descreve', () => {
  const l = limparMedicamentos([{ nome: ' Losartana ', dose: '50 mg', uso: '1x ao dia' }, { nome: '', dose: ' ', uso: '' }]);
  assert.deepEqual(l, [{ nome: 'Losartana', dose: '50 mg', uso: '1x ao dia' }]);
  assert.equal(descreverMedicamento(l[0]), 'Losartana · 50 mg · 1x ao dia');
  assert.deepEqual(limparMedicamentos(null), []);
});

test('iniciais do nome', () => {
  assert.equal(iniciais('Maria da Silva Souza'), 'MS');
  assert.equal(iniciais('João'), 'J');
  assert.equal(iniciais(''), '?');
});
