import { test } from 'node:test';
import assert from 'node:assert/strict';
import { casarFotos, chavePaciente, lerExportacao, nomeDoArquivo, separarNovos } from './importar.js';

const HOJE = '2026-12-14';

test('lê o JSON do H2 com nomes em maiúsculas e do Java', () => {
  const json = JSON.stringify({ pacientes: [
    { ID: 1, NOME: 'Ana Souza', CPF: '529.982.247-25', DATA_NASCIMENTO: '1980-03-15', CONDICAO_CLINICA: 'Artrose', imagens: ['C:\\fisioterapia\\imagens\\rx1.jpg', 'C:/fisioterapia/imagens/rx2.png'] },
    { id: 2, nome: 'Bruno', dataNascimento: '2030-01-01', cpf: '123', condicaoClinica: null },
    { id: 3, nome: '  ' },
  ] });
  const { pacientes, avisos } = lerExportacao(json, HOJE);
  assert.equal(pacientes.length, 2);
  assert.deepEqual(pacientes[0].imagens, ['rx1.jpg', 'rx2.png']);
  assert.equal(pacientes[0].cpf, '52998224725');
  assert.equal(pacientes[1].data_nascimento, null);
  assert.equal(pacientes[1].cpf, null);
  assert.equal(pacientes[1].condicao_clinica, 'Outra');
  assert.equal(avisos.length, 3);
});

test('arquivo errado dá mensagem clara', () => {
  assert.throws(() => lerExportacao('isto não é json', HOJE), /arquivo de importação/);
  assert.throws(() => lerExportacao('{"x":1}', HOJE), /lista de pacientes/);
});

test('não duplica: por CPF ou por nome + nascimento', () => {
  const existentes = [{ nome: 'Ana Souza', cpf: '52998224725' }, { nome: 'José', cpf: null, data_nascimento: '1950-01-01' }];
  const importados = [
    { nome: 'Ana S.', cpf: '52998224725' },
    { nome: 'jose', cpf: null, data_nascimento: '1950-01-01' },
    { nome: 'Carla', cpf: null, data_nascimento: null },
    { nome: 'Carla', cpf: null, data_nascimento: null },
  ];
  const { novos, repetidos } = separarNovos(importados, existentes);
  assert.deepEqual(novos.map((p) => p.nome), ['Carla']);
  assert.equal(repetidos.length, 3);
  assert.equal(chavePaciente({ nome: 'José  da Silva' }), chavePaciente({ nome: 'jose da silva' }));
});

test('casa fotos pelo nome do arquivo', () => {
  const { achados, faltando } = casarFotos(['RX1.jpg', 'falta.png'], [{ name: 'rx1.JPG' }, { name: 'outra.jpg' }]);
  assert.equal(achados.size, 1);
  assert.deepEqual(faltando, ['falta.png']);
  assert.equal(nomeDoArquivo('C:\\a\\b\\c.pdf'), 'c.pdf');
});
