import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { banco, ouvirFalhas } from './banco';
import { useTaskStore } from '@/stores/taskStore';

const pedido = vi.fn();
const responder = (status: number, corpo: unknown) => pedido.mockResolvedValueOnce(new Response(JSON.stringify(corpo), { status }));

beforeEach(() => { vi.stubGlobal('fetch', pedido); useTaskStore.setState({ tasks: [] }); });
afterEach(() => { pedido.mockReset(); vi.unstubAllGlobals(); });

describe('banco', () => {
    test('monta a consulta que o servidor entende', async () => {
        responder(200, [{ id: 'a' }]);
        const { data } = await banco.from('tasks').select('*').eq('id', 'a').order('created_at', { ascending: false }).single();
        expect(pedido.mock.calls[0][0]).toBe('/api/tabela/tasks?id=eq.a&order=created_at.desc');
        expect(data).toEqual({ id: 'a' });
    });

    test('tarefa nova aparece na hora e vai para o servidor', async () => {
        responder(201, []);
        await useTaskStore.getState().addTask({ workspaceId: 'familia', title: 'Regar', status: 'pending', priority: 'low' });
        expect(useTaskStore.getState().tasks[0].title).toBe('Regar');
        expect(JSON.parse(pedido.mock.calls[0][1].body)).toMatchObject({ title: 'Regar', workspace_id: 'familia' });
    });

    test('gravação que falha avisa', async () => {
        const avisos: string[] = [];
        const parar = ouvirFalhas((m) => avisos.push(m));
        pedido.mockRejectedValueOnce(new Error('rede'));
        const { error } = await banco.from('tasks').delete().eq('id', 'a');
        parar();
        expect(error?.status).toBe(0);
        expect(avisos).toEqual(['Não foi salvo. Sem conexão com o servidor da casa.']);
    });
});
