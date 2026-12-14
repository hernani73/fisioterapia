// Importação dos pacientes do aplicativo antigo (Java + banco H2).
//
// O arquivo do banco H2 (.mv.db) é um formato interno do Java que o navegador não lê.
// Ele é convertido antes para JSON (ver scripts/exportar-h2.md), e este módulo lê esse
// JSON, confere cada paciente e evita duplicar quem já está cadastrado.
// Funções puras: testadas em importar.test.js.
import { normalizar, soDigitos } from './util.js';

/** Pega o primeiro campo existente, aceitando nomes do H2 (NOME, DATA_NASCIMENTO) e do Java (dataNascimento). */
function campo(obj, ...nomes) {
  for (const n of nomes) {
    for (const chave of [n, n.toUpperCase(), n.toLowerCase()]) {
      if (obj[chave] !== undefined && obj[chave] !== null) return obj[chave];
    }
  }
  return null;
}

const texto = (v) => (v === null || v === undefined ? '' : String(v).trim());

function dataIso(v, hojeIso) {
  const t = texto(v).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null;
  const [a, m, d] = t.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  if (dt.getUTCFullYear() !== a || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  if (t > hojeIso || t < '1900-01-01') return null;
  return t;
}

/** Só o nome do arquivo, venha o caminho com / ou \ (ex.: C:\fisioterapia\imagens\raio-x.jpg). */
export function nomeDoArquivo(caminho) {
  return texto(caminho).split(/[\\/]/).pop();
}

/**
 * Lê o JSON exportado do aplicativo antigo. Aceita { pacientes: [...] } ou a lista direto.
 * Devolve { pacientes, avisos } ou lança Error com mensagem em português.
 */
export function lerExportacao(conteudo, hojeIso) {
  let dados;
  try {
    dados = JSON.parse(conteudo);
  } catch {
    throw new Error('Este arquivo não é o arquivo de importação. Escolha o arquivo terminado em .json que recebeu.');
  }
  const lista = Array.isArray(dados) ? dados : dados?.pacientes;
  if (!Array.isArray(lista)) throw new Error('Não encontrei a lista de pacientes neste arquivo.');

  const avisos = [];
  const pacientes = [];
  lista.forEach((bruto, i) => {
    if (!bruto || typeof bruto !== 'object') return;
    const nome = texto(campo(bruto, 'nome'));
    if (!nome) {
      avisos.push(`Linha ${i + 1}: paciente sem nome, não importado.`);
      return;
    }
    const cpfDig = soDigitos(campo(bruto, 'cpf'));
    const cpf = cpfDig.length === 11 ? cpfDig : null;
    if (cpfDig && !cpf) avisos.push(`${nome}: CPF incompleto, importado sem CPF.`);
    const nascBruto = campo(bruto, 'data_nascimento', 'dataNascimento');
    const data_nascimento = dataIso(nascBruto, hojeIso);
    if (texto(nascBruto) && !data_nascimento) avisos.push(`${nome}: data de nascimento inválida, importado sem a data.`);
    const imagens = (campo(bruto, 'imagens', 'caminhos_imagens', 'caminhosImagens') ?? [])
      .map(nomeDoArquivo)
      .filter(Boolean);
    pacientes.push({
      id_antigo: campo(bruto, 'id') ?? null,
      nome,
      telefone: texto(campo(bruto, 'telefone')),
      cpf,
      data_nascimento,
      endereco: texto(campo(bruto, 'endereco')),
      condicao_clinica: texto(campo(bruto, 'condicao_clinica', 'condicaoClinica')) || 'Outra',
      anamnese: texto(campo(bruto, 'anamnese')),
      evolucao: texto(campo(bruto, 'evolucao')),
      imagens: [...new Set(imagens)],
    });
  });
  return { pacientes, avisos };
}

/** Chave para achar duplicados: CPF, ou nome + nascimento quando não há CPF. */
export function chavePaciente(p) {
  const cpf = soDigitos(p.cpf);
  if (cpf.length === 11) return `cpf:${cpf}`;
  return `nome:${normalizar(p.nome).replace(/\s+/g, ' ').trim()}|${p.data_nascimento ?? ''}`;
}

/** Separa quem é novo de quem já está cadastrado (ou repetido dentro do próprio arquivo). */
export function separarNovos(importados, existentes) {
  const vistos = new Set(existentes.map(chavePaciente));
  const novos = [];
  const repetidos = [];
  for (const p of importados) {
    const k = chavePaciente(p);
    if (vistos.has(k)) repetidos.push(p);
    else {
      vistos.add(k);
      novos.push(p);
    }
  }
  return { novos, repetidos };
}

/** Liga os nomes de foto citados aos arquivos da pasta escolhida (sem diferença de maiúsculas). */
export function casarFotos(nomesCitados, arquivos) {
  const porNome = new Map(arquivos.map((a) => [a.name.toLowerCase(), a]));
  const achados = new Map();
  const faltando = [];
  for (const n of nomesCitados) {
    const a = porNome.get(n.toLowerCase());
    if (a) achados.set(n, a);
    else faltando.push(n);
  }
  return { achados, faltando };
}
