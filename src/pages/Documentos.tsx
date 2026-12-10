import { useState } from 'react';
import { Download, FileText, Search, Upload } from 'lucide-react';
import { dataCurta } from '@/lib/datas';
import { pessoas } from '@/lib/pessoas';
import { useDocStore } from '@/stores/docStore';
import type { DocCategory } from '@/types';
import { BotaoMais, Campo, Chips, Escolha, Folha, Linha, Pagina, Vazio } from '@/ui';

export function Documentos() {
  const { documents, categories, openFile, downloadFile, searchDocs } = useDocStore();
  const [categoria, setCategoria] = useState<DocCategory | 'todos'>('todos');
  const [busca, setBusca] = useState('');
  const [folha, setFolha] = useState<{ id?: string } | null>(null);
  const achados = busca.trim() ? searchDocs(busca.trim()) : documents;
  const vistos = categoria === 'todos' ? achados : achados.filter((d) => d.category === categoria);
  const aberto = documents.find((d) => d.id === folha?.id);
  return (
    <Pagina titulo="Documentos" sub={documents.length === 1 ? '1 documento guardado.' : `${documents.length} documentos guardados.`} acao={<BotaoMais rotulo="Novo documento" aoTocar={() => setFolha({})} />}>
      <div className="busca"><Search size={18} aria-hidden /><input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou dono" aria-label="Buscar documentos" /></div>
      <Chips nome="Categoria" valor={categoria} aoTrocar={setCategoria} opcoes={[{ valor: 'todos', nome: 'Todos' },
        ...categories.map((c) => ({ valor: c.value, nome: c.label, conta: documents.filter((d) => d.category === c.value).length }))]} />
      <section>
        {vistos.map((d) => (
          <Linha key={d.id} titulo={d.name} aoAbrir={() => setFolha({ id: d.id })}
            meta={[categories.find((c) => c.value === d.category)?.label, d.owner, d.uploadedAt && dataCurta(d.uploadedAt), d.fileSize].filter(Boolean).join(', ')}
            lado={d.hasFile ? <button type="button" className="botao contorno" onClick={() => openFile(d.id)}>Abrir</button> : undefined} />
        ))}
        {vistos.length === 0 && <Vazio>{busca ? 'Nada com esse nome.' : 'Nenhum documento aqui.'}</Vazio>}
      </section>
      {folha && !folha.id && <FolhaDocumento fechar={() => setFolha(null)} />}
      {aberto && (
        <Folha titulo={aberto.name} fechar={() => setFolha(null)} excluir={() => useDocStore.getState().deleteDocument(aberto.id)}>
          <dl className="ficha">
            <div><dt>Categoria</dt><dd>{categories.find((c) => c.value === aberto.category)?.label}</dd></div>
            <div><dt>De quem</dt><dd>{aberto.owner}</dd></div>
            <div><dt>Guardado em</dt><dd>{aberto.uploadedAt && dataCurta(aberto.uploadedAt)}</dd></div>
            <div><dt>Arquivo</dt><dd>{aberto.hasFile ? `${aberto.fileName}, ${aberto.fileSize}` : 'Sem arquivo'}</dd></div>
          </dl>
          {aberto.hasFile && (
            <div className="botoes">
              <button type="button" className="botao principal" onClick={() => openFile(aberto.id)}><FileText size={18} aria-hidden />Abrir</button>
              <button type="button" className="botao contorno" onClick={() => downloadFile(aberto.id)}><Download size={18} aria-hidden />Baixar</button>
            </div>
          )}
        </Folha>
      )}
    </Pagina>
  );
}

function FolhaDocumento({ fechar }: { fechar: () => void }) {
  const { categories, addDocument } = useDocStore();
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<DocCategory>('outros');
  const [owner, setOwner] = useState('Família');
  const escolher = (f?: File) => {
    if (!f) return;
    setFile(f);
    if (!name.trim()) setName(f.name.replace(/\.[^.]+$/, ''));
  };
  return (
    <Folha titulo="Novo documento" fechar={fechar} pode={!!name.trim()} rotulo="Guardar" salvar={() => addDocument({ name: name.trim(), category, owner, tags: [], file })}>
      <label className="anexo"><Upload size={22} aria-hidden /><span>{file ? file.name : 'Escolher arquivo ou foto, até 50 MB'}</span><input type="file" onChange={(e) => escolher(e.target.files?.[0])} /></label>
      <Campo rotulo="Nome" valor={name} aoTrocar={setName} placeholder="Contrato do aluguel" />
      <Escolha rotulo="Categoria" opcoes={categories.map((c) => ({ valor: c.value, nome: c.label }))} valor={category} aoTrocar={setCategory} />
      <Escolha rotulo="De quem" opcoes={['Família', ...pessoas().map((p) => p.nome)].map((n) => ({ valor: n, nome: n }))} valor={owner} aoTrocar={setOwner} />
    </Folha>
  );
}
