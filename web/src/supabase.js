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

export const supabase = createClient(url, anonKey);
export const BUCKET = 'imagens-pacientes';
