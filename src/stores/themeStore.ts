import { create } from 'zustand';

export type Tema = 'sistema' | 'claro' | 'escuro';
const CHAVE = 'familyhub-tema';

function lido(): Tema {
  try {
    const t = localStorage.getItem(CHAVE);
    if (t === 'claro' || t === 'escuro') return t;
  } catch { /* navegação privada */ }
  return 'sistema';
}
// "sistema" = sem atributo: o CSS segue o claro/escuro do aparelho.
function aplicar(t: Tema) {
  if (t === 'sistema') delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = t;
}
aplicar(lido());

export const useTemaStore = create<{ tema: Tema; trocar: (t: Tema) => void }>((set) => ({
  tema: lido(),
  trocar: (tema) => {
    aplicar(tema);
    try { localStorage.setItem(CHAVE, tema); } catch { /* vale até fechar */ }
    set({ tema });
  },
}));
