import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Bird, Cat, ChevronRight, Dog, Fish, PawPrint, Rabbit, Rat, Turtle, X, type LucideIcon } from 'lucide-react';
import { dataCurta, dataLocal, deTexto, diasAte, hojeLocal, maisDias } from '@/lib/datas';
import { lerValor, reais } from '@/lib/dinheiro';
import { doseTomada, vacinasAte } from '@/lib/hoje';
import { ESPECIES, usePetStore, type Pet, type PetMedicalRecord, type PetSpecies } from '@/stores/petStore';
import { Abas, BotaoMais, BotaoSecao, Campo, Chave, Escolha, Folha, Linha, Pagina, Secao, Vazio } from '@/ui';

const ICONES: Record<PetSpecies, LucideIcon> = { dog: Dog, cat: Cat, bird: Bird, rodent: Rat, reptile: Turtle, fish: Fish, rabbit: Rabbit, other: PawPrint };
const REGISTROS: Record<PetMedicalRecord['type'], string> = { consulta: 'Consulta', exame: 'Exame', cirurgia: 'Cirurgia', emergencia: 'Emergência', observacao: 'Observação', outro: 'Outro' };

function idade(nascimento?: string) {
  if (!nascimento) return null;
  const n = deTexto(nascimento), h = new Date();
  const meses = (h.getFullYear() - n.getFullYear()) * 12 + h.getMonth() - n.getMonth() - (h.getDate() < n.getDate() ? 1 : 0);
  if (meses < 12) return meses === 1 ? '1 mês' : `${Math.max(0, meses)} meses`;
  const a = Math.floor(meses / 12), m = meses % 12;
  return `${a} ${a === 1 ? 'ano' : 'anos'}${m ? ` e ${m} ${m === 1 ? 'mês' : 'meses'}` : ''}`;
}
const peso = (p: Pet) => p.weight && `${p.weight.toLocaleString('pt-BR')} kg`;
const resumo = (p: Pet) => [p.breed || ESPECIES[p.species], idade(p.birthDate), peso(p)].filter(Boolean).join(', ');

export function Pets() {
  const { id } = useParams();
  const pets = usePetStore((s) => s.pets);
  const [nova, setNova] = useState(false);
  const pet = pets.find((p) => p.id === id);
  if (pet) return <DoPet key={pet.id} pet={pet} />;

  const proximas = vacinasAte(pets, dataLocal(maisDias(new Date(), 30)));
  return (
    <Pagina titulo="Pets" acao={<BotaoMais rotulo="Novo pet" aoTocar={() => setNova(true)} />}>
      {proximas.length > 0 && (
        <Secao titulo="Vacinas dos próximos 30 dias" nevoa>
          {proximas.map(({ pet: p, vacina }) => (
            <Linha key={vacina.id} titulo={`${vacina.name}: ${p.name}`} lado={<span className={diasAte(vacina.nextDate!) < 0 ? 'num alerta' : 'num'}>{dataCurta(vacina.nextDate!)}</span>}
              meta={diasAte(vacina.nextDate!) < 0 ? 'Atrasada' : undefined} />
          ))}
        </Secao>
      )}
      <div className="pilha">
        {pets.map((p) => {
          const Icone = ICONES[p.species];
          return (
            <Link key={p.id} className="cartao" to={`/pets/${p.id}`}>
              <span className="bicho"><Icone size={24} aria-hidden /></span>
              <div><h2>{p.name}</h2><small>{resumo(p)}</small></div>
              <ChevronRight size={20} aria-hidden />
            </Link>
          );
        })}
      </div>
      {pets.length === 0 && <Vazio>Nenhum pet cadastrado.</Vazio>}
      {nova && <FolhaPet fechar={() => setNova(false)} />}
    </Pagina>
  );
}

function DoPet({ pet }: { pet: Pet }) {
  const { removeVaccination, removeMedicalRecord } = usePetStore();
  const [aba, setAba] = useState<'ficha' | 'vacinas' | 'historico'>('ficha');
  const [folha, setFolha] = useState<'editar' | 'vacina' | 'registro' | null>(null);
  const ficha: [string, string | null | undefined][] = [
    ['Espécie', ESPECIES[pet.species]], ['Raça', pet.breed], ['Sexo', pet.gender === 'macho' ? 'Macho' : pet.gender === 'femea' ? 'Fêmea' : null],
    ['Nascimento', pet.birthDate && dataCurta(pet.birthDate)], ['Peso', peso(pet) || null], ['Cor', pet.color], ['Castração', pet.isNeutered ? 'Feita' : 'Não feita'],
    ['Microchip', pet.microchipId], ['Alimentação', pet.dietNotes], ['Observações', pet.notes], ['Veterinário', pet.vetName],
  ];
  const vacinas = [...pet.vaccinations].sort((a, b) => b.date.localeCompare(a.date));
  const registros = [...pet.medicalRecords].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Pagina titulo={pet.name} sub={resumo(pet)} voltar={{ para: '/pets', nome: 'Pets' }} acao={<button type="button" className="botao contorno" onClick={() => setFolha('editar')}>Editar</button>}>
      <Abas nome="O que ver" valor={aba} aoTrocar={setAba} opcoes={[{ valor: 'ficha', nome: 'Ficha' }, { valor: 'vacinas', nome: 'Vacinas' }, { valor: 'historico', nome: 'Histórico' }]} />
      {aba === 'ficha' && (
        <dl className="ficha">
          {ficha.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          {pet.vetPhone && <div><dt>Telefone</dt><dd><a href={`tel:${pet.vetPhone.replace(/[^\d+]/g, '')}`}>{pet.vetPhone}</a></dd></div>}
        </dl>
      )}
      {aba === 'vacinas' && (
        <Secao titulo="Vacinas" lado={<BotaoSecao rotulo="Nova vacina" aoTocar={() => setFolha('vacina')} />}>
          {vacinas.map((v) => {
            const atrasada = v.nextDate && v.nextDate < hojeLocal() && !doseTomada(pet, v);
            return <Linha key={v.id} titulo={v.name} meta={<>{[`aplicada em ${dataCurta(v.date)}`, v.veterinarian, v.nextDate && `próxima em ${dataCurta(v.nextDate)}`].filter(Boolean).join(', ')}{atrasada && <span className="alerta">, atrasada</span>}</>}
              lado={<Tirar nome={`a vacina ${v.name}`} tirar={() => removeVaccination(pet.id, v.id)} />} />;
          })}
          {vacinas.length === 0 && <Vazio>Nenhuma vacina registrada.</Vazio>}
        </Secao>
      )}
      {aba === 'historico' && (
        <Secao titulo="Consultas, exames e notas" lado={<BotaoSecao rotulo="Novo registro" aoTocar={() => setFolha('registro')} />}>
          {registros.map((r) => <Linha key={r.id} titulo={r.description} meta={[REGISTROS[r.type], dataCurta(r.date), r.veterinarian, r.cost !== undefined && reais(r.cost)].filter(Boolean).join(', ')}
            lado={<Tirar nome={`o registro ${r.description}`} tirar={() => removeMedicalRecord(pet.id, r.id)} />} />)}
          {registros.length === 0 && <Vazio>Nenhum registro ainda.</Vazio>}
        </Secao>
      )}
      {folha === 'editar' && <FolhaPet pet={pet} fechar={() => setFolha(null)} />}
      {folha === 'vacina' && <FolhaVacina pet={pet} fechar={() => setFolha(null)} />}
      {folha === 'registro' && <FolhaRegistro pet={pet} fechar={() => setFolha(null)} />}
    </Pagina>
  );
}

/** Tirar um registro de saúde pede dois toques. */
function Tirar({ nome, tirar }: { nome: string; tirar: () => void }) {
  const [certeza, setCerteza] = useState(false);
  return certeza ? <button type="button" className="botao perigo" onClick={tirar} onBlur={() => setCerteza(false)} autoFocus>Excluir</button>
    : <button type="button" className="icone" aria-label={`Excluir ${nome}`} onClick={() => setCerteza(true)}><X size={18} aria-hidden /></button>;
}

function FolhaPet({ pet, fechar }: { pet?: Pet; fechar: () => void }) {
  const { addPet, updatePet, removePet } = usePetStore();
  const navegar = useNavigate();
  const [f, setF] = useState({
    name: pet?.name ?? '', species: pet?.species ?? 'dog' as PetSpecies, breed: pet?.breed ?? '', color: pet?.color ?? '', gender: pet?.gender ?? '' as '' | 'macho' | 'femea',
    birthDate: pet?.birthDate ?? '', weight: pet?.weight ? pet.weight.toLocaleString('pt-BR') : '', isNeutered: pet?.isNeutered ?? false, microchipId: pet?.microchipId ?? '',
    vetName: pet?.vetName ?? '', vetPhone: pet?.vetPhone ?? '', dietNotes: pet?.dietNotes ?? '', notes: pet?.notes ?? '',
  });
  const por = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF({ ...f, [k]: v });
  const salvar = () => {
    const dados = { ...f, name: f.name.trim(), gender: f.gender || undefined, weight: lerValor(f.weight) ?? undefined, photoEmoji: '' };
    return pet ? updatePet(pet.id, dados) : addPet(dados);
  };
  return (
    <Folha titulo={pet ? `Editar ${pet.name}` : 'Novo pet'} fechar={fechar} salvar={salvar} pode={!!f.name.trim()} excluir={pet && (() => { removePet(pet.id); navegar('/pets'); })}>
      <Campo rotulo="Nome" valor={f.name} aoTrocar={por('name')} autoFocus={!pet} />
      <Escolha rotulo="Espécie" opcoes={(Object.keys(ESPECIES) as PetSpecies[]).map((e) => ({ valor: e, nome: ESPECIES[e] }))} valor={f.species} aoTrocar={por('species')} />
      <Escolha rotulo="Sexo" opcoes={[{ valor: 'femea', nome: 'Fêmea' }, { valor: 'macho', nome: 'Macho' }, { valor: '', nome: 'Não sei' }]} valor={f.gender} aoTrocar={por('gender')} />
      <div className="dupla"><Campo rotulo="Raça" valor={f.breed} aoTrocar={por('breed')} /><Campo rotulo="Cor" valor={f.color} aoTrocar={por('color')} /></div>
      <div className="dupla"><Campo rotulo="Nascimento" type="date" valor={f.birthDate} aoTrocar={por('birthDate')} /><Campo rotulo="Peso (kg)" inputMode="decimal" valor={f.weight} aoTrocar={por('weight')} /></div>
      <Chave rotulo="Castração feita" valor={f.isNeutered} aoTrocar={por('isNeutered')} />
      <Campo rotulo="Microchip" valor={f.microchipId} aoTrocar={por('microchipId')} />
      <Campo rotulo="Veterinário" valor={f.vetName} aoTrocar={por('vetName')} />
      <Campo rotulo="Telefone do veterinário" type="tel" valor={f.vetPhone} aoTrocar={por('vetPhone')} />
      <Campo rotulo="Alimentação" valor={f.dietNotes} aoTrocar={por('dietNotes')} linhas={2} />
      <Campo rotulo="Observações" valor={f.notes} aoTrocar={por('notes')} linhas={3} />
    </Folha>
  );
}

function FolhaVacina({ pet, fechar }: { pet: Pet; fechar: () => void }) {
  const addVaccination = usePetStore((s) => s.addVaccination);
  const [name, setName] = useState('');
  const [date, setDate] = useState(hojeLocal());
  const [nextDate, setNextDate] = useState('');
  const [veterinarian, setVeterinarian] = useState(pet.vetName ?? '');
  return (
    <Folha titulo={`Vacina de ${pet.name}`} fechar={fechar} pode={!!name.trim() && !!date} salvar={() => addVaccination(pet.id, { name: name.trim(), date, nextDate: nextDate || undefined, veterinarian: veterinarian.trim() || undefined })}>
      <Campo rotulo="Vacina" valor={name} aoTrocar={setName} autoFocus placeholder="V10" />
      <div className="dupla"><Campo rotulo="Aplicada em" type="date" valor={date} aoTrocar={setDate} /><Campo rotulo="Próxima dose" type="date" valor={nextDate} aoTrocar={setNextDate} /></div>
      <Campo rotulo="Veterinário" valor={veterinarian} aoTrocar={setVeterinarian} />
    </Folha>
  );
}

function FolhaRegistro({ pet, fechar }: { pet: Pet; fechar: () => void }) {
  const addMedicalRecord = usePetStore((s) => s.addMedicalRecord);
  const [type, setType] = useState<PetMedicalRecord['type']>('consulta');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(hojeLocal());
  const [veterinarian, setVeterinarian] = useState(pet.vetName ?? '');
  const [custo, setCusto] = useState('');
  const nota = type === 'observacao';
  return (
    <Folha titulo={`Registro de ${pet.name}`} fechar={fechar} pode={!!description.trim() && !!date}
      salvar={() => addMedicalRecord(pet.id, { type, description: description.trim(), date, veterinarian: nota ? undefined : veterinarian.trim() || undefined, cost: nota ? undefined : lerValor(custo) ?? undefined })}>
      <Escolha rotulo="Tipo" opcoes={(Object.keys(REGISTROS) as PetMedicalRecord['type'][]).map((r) => ({ valor: r, nome: REGISTROS[r] }))} valor={type} aoTrocar={setType} />
      <Campo rotulo="O que foi" valor={description} aoTrocar={setDescription} placeholder="Retorno da alergia" />
      <Campo rotulo="Dia" type="date" valor={date} aoTrocar={setDate} />
      {!nota && <div className="dupla"><Campo rotulo="Veterinário" valor={veterinarian} aoTrocar={setVeterinarian} /><Campo rotulo="Custo (R$)" inputMode="decimal" valor={custo} aoTrocar={setCusto} /></div>}
    </Folha>
  );
}
