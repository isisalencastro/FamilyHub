import { create } from 'zustand';
import { banco, enderecoArquivo, enviarArquivo, falhou, ouvir } from '@/lib/banco';
import { hojeLocal } from '@/lib/datas';
import type { DocCategory } from '@/types';

export interface DocMetadata {
    id: string;
    name: string;
    category: DocCategory;
    owner: string;
    fileSize: string;
    fileName: string;
    fileType: string;
    uploadedAt: string;
    tags: string[];
    hasFile: boolean;
}

const DOC_CATEGORIES: { value: DocCategory; label: string }[] = [
    { value: 'identidade', label: 'Identidade' },
    { value: 'comprovantes', label: 'Comprovantes' },
    { value: 'contratos', label: 'Contratos' },
    { value: 'saude', label: 'Saúde' },
    { value: 'educacao', label: 'Educação' },
    { value: 'outros', label: 'Outros' },
];

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    const mb = bytes / 1024 / 1024;
    return mb < 1 ? `${Math.round(bytes / 1024)} KB` : `${mb.toFixed(1).replace('.', ',')} MB`;
}

interface DocState {
    documents: DocMetadata[];
    categories: typeof DOC_CATEGORIES;
    isLoading: boolean;
    loadDocuments: () => Promise<void>;
    /** Devolve false quando o arquivo ou o registro não foi salvo. */
    addDocument: (doc: { name: string; category: DocCategory; owner: string; tags: string[]; file: File | null }) => Promise<boolean>;
    deleteDocument: (id: string) => Promise<void>;
    openFile: (id: string) => void;
    downloadFile: (id: string) => void;
    searchDocs: (query: string) => DocMetadata[];
    subscribeRealtime: () => () => void;
}

// Navega direto para o servidor: depois de um await, o iPhone bloqueia a janela nova.
function abrir(endereco: string, novaAba: boolean) {
    const a = document.createElement('a');
    a.href = endereco;
    if (novaAba) { a.target = '_blank'; a.rel = 'noopener'; } else a.download = '';
    a.click();
}

export const useDocStore = create<DocState>((set, get) => ({
    documents: [],
    categories: DOC_CATEGORIES,
    isLoading: false,

    loadDocuments: async () => {
        set({ isLoading: true });
        const { data, error } = await banco.from('documents').select('*').order('uploaded_at', { ascending: false });
        if (!error && data) {
            set({
                documents: data.map((d: any) => ({
                    id: d.id,
                    name: d.name,
                    category: d.category,
                    owner: d.owner,
                    fileSize: d.file_size || '',
                    fileName: d.file_name || '',
                    fileType: d.file_type || '',
                    uploadedAt: d.uploaded_at || '',
                    tags: d.tags || [],
                    hasFile: !!d.has_file,
                })),
            });
        }
        set({ isLoading: false });
    },

    addDocument: async ({ name, category, owner, tags, file }) => {
        const doc: DocMetadata = {
            id: `doc-${crypto.randomUUID()}`,
            name, category, owner, tags,
            fileSize: file ? formatBytes(file.size) : '',
            fileName: file?.name ?? '',
            fileType: file?.type ?? '',
            uploadedAt: hojeLocal(),
            hasFile: !!file,
        };
        set({ isLoading: true });
        try {
            if (file) await enviarArquivo(doc.id, file);
        } catch (e) {
            set({ isLoading: false });
            falhou((e as Error).message);
            return false;
        }
        const { error } = await banco.from('documents').insert({
            id: doc.id, name, category, owner, tags,
            file_size: doc.fileSize,
            file_name: doc.fileName,
            file_type: doc.fileType,
            uploaded_at: doc.uploadedAt,
            has_file: doc.hasFile,
        });
        set({ isLoading: false });
        return !error;
    },

    // O servidor apaga o arquivo junto com o registro.
    deleteDocument: async (id) => {
        set((s) => ({ documents: s.documents.filter((d) => d.id !== id) }));
        await banco.from('documents').delete().eq('id', id);
    },

    openFile: (id) => abrir(enderecoArquivo(id), true),
    downloadFile: (id) => abrir(enderecoArquivo(id, true), false),

    searchDocs: (query) => {
        const q = query.toLowerCase();
        return get().documents.filter(
            (d) =>
                d.name.toLowerCase().includes(q) ||
                d.owner.toLowerCase().includes(q) ||
                d.tags.some((t) => t.toLowerCase().includes(q))
        );
    },

    subscribeRealtime: () => ouvir(['documents'], () => get().loadDocuments()),
}));
