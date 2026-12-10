import { useState } from 'react';
import { hojeLocal } from '@/lib/datas';
import { opcoesPessoa, todos } from '@/lib/pessoas';
import { useCalendarStore, type CalendarEvent } from '@/stores/calendarStore';
import { Campo, Escolha, Folha } from '@/ui';

export function FolhaEvento({ evento, data, fechar }: { evento?: CalendarEvent; data?: string; fechar: () => void }) {
  const { addEvent, updateEvent, removeEvent } = useCalendarStore();
  const [title, setTitle] = useState(evento?.title ?? '');
  const [date, setDate] = useState(evento?.date ?? data ?? hojeLocal());
  const [time, setTime] = useState(evento?.time ?? '');
  const [owner, setOwner] = useState<CalendarEvent['owner']>(evento?.owner ?? 'both');
  const [description, setDescription] = useState(evento?.description ?? '');

  const quem: { valor: CalendarEvent['owner']; nome: string }[] = [{ valor: 'both', nome: todos() }, ...opcoesPessoa()];
  const dados = { title: title.trim(), date, time, owner, description: description.trim() };
  return (
    <Folha titulo={evento ? 'Editar compromisso' : 'Novo compromisso'} fechar={fechar} pode={!!dados.title && !!date}
      salvar={() => (evento ? updateEvent(evento.id, dados) : addEvent({ ...dados, feito: false }))}
      excluir={evento && (() => removeEvent(evento.id))}>
      <Campo rotulo="O que é" valor={title} aoTrocar={setTitle} autoFocus={!evento} placeholder="Consulta no veterinário" />
      <div className="dupla">
        <Campo rotulo="Dia" type="date" valor={date} aoTrocar={setDate} />
        <Campo rotulo="Hora (se tiver)" type="time" valor={time} aoTrocar={setTime} />
      </div>
      <Escolha rotulo="Quem vai" opcoes={quem} valor={owner} aoTrocar={setOwner} />
      <Campo rotulo="Detalhe" valor={description} aoTrocar={setDescription} linhas={3} />
    </Folha>
  );
}
