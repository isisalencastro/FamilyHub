import { usePessoaStore } from '@/stores/pessoaStore';

/** O que é da casa, sem responsável. As pessoas são user1 e user2 no banco; os nomes vêm do servidor. */
export const CASA = 'familia';
export const pessoas = () => usePessoaStore.getState().pessoas;
export const nomeDe = (id: string | null | undefined) => pessoas().find((p) => p.id === id)?.nome;
/** "Ana e Bia" */
export const todos = () => pessoas().map((p) => p.nome).join(' e ');
/** As pessoas como opções de um formulário. */
export const opcoesPessoa = () => pessoas().map((p) => ({ valor: p.id, nome: p.nome }));
