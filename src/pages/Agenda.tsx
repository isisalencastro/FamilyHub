import { useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { FolhaEvento } from '@/components/FolhaEvento';
import { dataFalada, dataLocal, deTexto, hojeLocal } from '@/lib/datas';
import { nomeDe, todos } from '@/lib/pessoas';
import { useCalendarCommentsStore } from '@/stores/calendarCommentsStore';
import { useCalendarStore, type CalendarEvent } from '@/stores/calendarStore';
import { usePessoaStore } from '@/stores/pessoaStore';
import { BotaoMais, Linha, Pagina, Secao, Vazio } from '@/ui';

const NOMES = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

function ha(iso: string) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  if (min < 1440) return `há ${Math.floor(min / 60)} h`;
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export function Agenda() {
  const { events, updateEvent } = useCalendarStore();
  const { comments, addComment, removeComment } = useCalendarCommentsStore();
  const eu = usePessoaStore((s) => s.eu);
  const [dia, setDia] = useState(hojeLocal());
  const [mes, setMes] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [folha, setFolha] = useState<{ evento?: CalendarEvent } | null>(null);
  const [recado, setRecado] = useState('');

  const total = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const dias = Array.from({ length: total }, (_, i) => dataLocal(new Date(mes.getFullYear(), mes.getMonth(), i + 1)));
  const doDia = (d: string) => events.filter((e) => e.date === d);
  const nomeMes = mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const irPara = (d: Date) => {
    setMes(new Date(d.getFullYear(), d.getMonth(), 1));
    const hoje = new Date();
    setDia(dataLocal(d.getFullYear() === hoje.getFullYear() && d.getMonth() === hoje.getMonth() ? hoje : new Date(d.getFullYear(), d.getMonth(), 1)));
  };
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (!recado.trim() || !eu) return;
    addComment({ author: eu.id, authorAvatar: '', authorColor: '', text: recado.trim(), date: '' });
    setRecado('');
  };

  return (
    <Pagina titulo="Agenda" acao={<BotaoMais rotulo="Novo compromisso" aoTocar={() => setFolha({})} />}>
      <div className="colunas">
        <section>
          <div className="mes-topo">
            <h2>{nomeMes[0].toUpperCase() + nomeMes.slice(1)}</h2>
            <button type="button" className="botao" onClick={() => irPara(new Date())}>Hoje</button>
            <button type="button" className="icone" aria-label="Mês anterior" onClick={() => irPara(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))}><ChevronLeft size={20} aria-hidden /></button>
            <button type="button" className="icone" aria-label="Próximo mês" onClick={() => irPara(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))}><ChevronRight size={20} aria-hidden /></button>
          </div>
          <div className="mes">
            {NOMES.map((n) => <span key={n} className="mes-nome">{n}</span>)}
            {dias.map((d, i) => {
              const lista = doDia(d);
              return (
                <button key={d} type="button" className={d === hojeLocal() ? 'dia hoje' : 'dia'} aria-pressed={d === dia} onClick={() => setDia(d)}
                  aria-label={`${dataFalada(deTexto(d))}${lista.length ? `, ${lista.length} ${lista.length === 1 ? 'compromisso' : 'compromissos'}` : ''}`}
                  style={i === 0 ? { gridColumnStart: mes.getDay() + 1 } : undefined}>
                  <span className="dia-num">{i + 1}</span>
                  {lista.length > 0 && <span className="dia-ponto" />}
                  <span className="dia-eventos">{lista.slice(0, 3).map((e) => <span key={e.id}>{e.time} {e.title}</span>)}{lista.length > 3 && `mais ${lista.length - 3}`}</span>
                </button>
              );
            })}
          </div>
        </section>
        <div>
          <Secao titulo={dataFalada(deTexto(dia))}>
            {doDia(dia).map((e) => (
              <Linha key={e.id} titulo={e.title} meta={[nomeDe(e.owner) ?? todos(), e.description].filter(Boolean).join(', ')} feito={e.feito}
                aoMarcar={() => updateEvent(e.id, { feito: !e.feito })} aoAbrir={() => setFolha({ evento: e })} lado={<span className="num">{e.time ?? 'dia todo'}</span>} />
            ))}
            {doDia(dia).length === 0 && <Vazio>Nada marcado.</Vazio>}
          </Secao>
          <Secao titulo="Recados">
            <form className="adicionar" onSubmit={enviar}>
              <input value={recado} onChange={(e) => setRecado(e.target.value)} placeholder="Deixe um recado" aria-label="Deixe um recado" enterKeyHint="send" />
              <button type="submit" className="botao principal" disabled={!recado.trim()}>Enviar</button>
            </form>
            <ul style={{ marginTop: 12 }}>
              {comments.map((c) => (
                <li className="recado" key={c.id}>
                  <div><strong>{nomeDe(c.author) ?? 'Família'}</strong><time dateTime={c.createdAt}>{ha(c.createdAt)}</time><p>{c.text}</p></div>
                  {c.author === eu?.id && <button type="button" className="icone" aria-label="Apagar recado" onClick={() => removeComment(c.id)}><Trash2 size={18} aria-hidden /></button>}
                </li>
              ))}
            </ul>
          </Secao>
        </div>
      </div>
      {folha && <FolhaEvento evento={folha.evento} data={dia} fechar={() => setFolha(null)} />}
    </Pagina>
  );
}
