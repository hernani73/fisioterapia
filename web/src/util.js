// Funções puras do prontuário (sem DOM nem Supabase), testadas em util.test.js.

export function soDigitos(s) {
  return String(s ?? '').replace(/\D/g, '');
}

// ---------------------------------------------------------------- CPF
export function formatarCpf(cpf) {
  const d = soDigitos(cpf);
  return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : cpf || '';
}

export function mascararCpf(v) {
  return soDigitos(v)
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

export function isCpfValido(cpf) {
  const d = soDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (len) => {
    let soma = 0;
    for (let i = 0; i < len; i++) soma += Number(d[i]) * (len + 1 - i);
    const r = 11 - (soma % 11);
    return r >= 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

// ---------------------------------------------------------------- telefone
/** (15) 99123-4567 ou (15) 3222-1234, conforme a quantidade de números. */
export function mascararTelefone(v) {
  const d = soDigitos(v).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  const ddd = d.slice(0, 2);
  const resto = d.slice(2);
  if (resto.length <= 4) return `(${ddd}) ${resto}`;
  const corte = resto.length === 9 ? 5 : 4;
  return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

// ---------------------------------------------------------------- datas
/** Digita só números e as barras aparecem sozinhas: 15031980 → 15/03/1980. */
export function mascararData(v) {
  const d = soDigitos(v).slice(0, 8);
  if (d.length > 4) return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
  if (d.length > 2) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return d;
}

/** dd/mm/aaaa → aaaa-mm-dd; null se a data não existe (ex.: 31/02/2000). */
export function dataBrParaIso(v) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(v ?? '').trim());
  if (!m) return null;
  const [, dia, mes, ano] = m;
  const dt = new Date(Date.UTC(Number(ano), Number(mes) - 1, Number(dia)));
  if (dt.getUTCFullYear() !== Number(ano) || dt.getUTCMonth() !== Number(mes) - 1 || dt.getUTCDate() !== Number(dia)) {
    return null;
  }
  return `${ano}-${mes}-${dia}`;
}

export function dataBr(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

export function hojeIso(hoje = new Date()) {
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
}

export function idade(iso, hoje = new Date()) {
  if (!iso) return null;
  const [a, m, d] = iso.split('-').map(Number);
  let anos = hoje.getFullYear() - a;
  if (hoje.getMonth() + 1 < m || (hoje.getMonth() + 1 === m && hoje.getDate() < d)) anos--;
  return anos;
}

/**
 * Confere a data de nascimento digitada. Vazia é permitida (paciente sem documentos).
 * Devolve { iso } ou { erro } em português simples.
 */
export function conferirNascimento(texto, hoje = new Date()) {
  const t = String(texto ?? '').trim();
  if (!t) return { iso: null };
  if (soDigitos(t).length < 8) return { erro: 'Digite a data de nascimento completa: dia, mês e ano (ex.: 15031980).' };
  const iso = dataBrParaIso(t);
  if (!iso) return { erro: 'Essa data de nascimento não existe. Confira o dia e o mês.' };
  if (iso > hojeIso(hoje)) return { erro: 'A data de nascimento não pode ser depois de hoje.' };
  if (iso < '1900-01-01') return { erro: 'Confira o ano de nascimento.' };
  return { iso };
}

// ---------------------------------------------------------------- remédios
/** Limpa a lista de remédios: tira linhas vazias e espaços sobrando. */
export function limparMedicamentos(lista) {
  return (Array.isArray(lista) ? lista : [])
    .map((m) => ({
      nome: String(m?.nome ?? '').trim(),
      dose: String(m?.dose ?? '').trim(),
      uso: String(m?.uso ?? '').trim(),
    }))
    .filter((m) => m.nome || m.dose || m.uso);
}

export function descreverMedicamento(m) {
  return [m.nome || 'Remédio sem nome', m.dose, m.uso].filter(Boolean).join(' · ');
}

// ---------------------------------------------------------------- texto
export function normalizar(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function iniciais(nome) {
  const partes = String(nome ?? '').trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '?';
  const primeira = partes[0][0];
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
  return (primeira + ultima).toUpperCase();
}
