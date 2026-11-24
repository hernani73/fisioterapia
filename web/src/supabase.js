import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  document.body.innerHTML =
    '<p style="padding:24px;font-family:sans-serif">Configuração ausente: defina ' +
    '<code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> ' +
    '(arquivo <code>web/.env.local</code> ou variáveis de ambiente na Vercel).</p>';
  throw new Error('Supabase não configurado');
}

// Lido ANTES de criar o cliente, que consome e limpa o #hash da URL.
const hash = new URLSearchParams(location.hash.slice(1));
export const linkRecuperacao = {
  ativo: hash.get('type') === 'recovery',
  erro: hash.get('error_code') || null, // ex.: otp_expired (link vencido ou já usado)
};
if (linkRecuperacao.erro) history.replaceState(null, '', location.pathname);

export const supabase = createClient(url, anonKey);
export const BUCKET = 'imagens-pacientes';
