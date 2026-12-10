import { create } from 'zustand';
import { banco, ouvir } from '@/lib/banco';

export type PetSpecies =
    | 'dog'
    | 'cat'
    | 'bird'
    | 'rodent'
    | 'reptile'
    | 'fish'
    | 'rabbit'
    | 'other';

export interface PetVaccination {
    id: string;
    name: string;
    date: string;
    nextDate?: string;
    veterinarian?: string;
    notes?: string;
}

export interface PetMedicalRecord {
    id: string;
    date: string;
    type: 'consulta' | 'exame' | 'cirurgia' | 'emergencia' | 'observacao' | 'outro';
    description: string;
    veterinarian?: string;
    cost?: number;
    notes?: string;
}

export interface Pet {
    id: string;
    name: string;
    species: PetSpecies;
    breed?: string;
    color?: string;
    gender?: 'macho' | 'femea';
    birthDate?: string;
    adoptionDate?: string;
    weight?: number;
    microchipId?: string;
    isNeutered?: boolean;
    allergies?: string[];
    dietNotes?: string;
    vetName?: string;
    vetPhone?: string;
    vaccinations: PetVaccination[];
    medicalRecords: PetMedicalRecord[];
    notes?: string;
    photoEmoji: string;
    createdAt: string;
}

export const ESPECIES: Record<PetSpecies, string> = {
    dog: 'Cachorro',
    cat: 'Gato',
    bird: 'Pássaro',
    rodent: 'Roedor',
    reptile: 'Réptil',
    fish: 'Peixe',
    rabbit: 'Coelho',
    other: 'Outro',
};

interface PetState {
    pets: Pet[];
    isLoading: boolean;
    fetchPets: () => Promise<void>;
    addPet: (pet: Omit<Pet, 'id' | 'createdAt' | 'vaccinations' | 'medicalRecords'>) => Promise<void>;
    updatePet: (id: string, data: Partial<Pet>) => Promise<void>;
    removePet: (id: string) => Promise<void>;
    addVaccination: (petId: string, vaccination: Omit<PetVaccination, 'id'>) => Promise<void>;
    removeVaccination: (petId: string, vaccinationId: string) => Promise<void>;
    addMedicalRecord: (petId: string, record: Omit<PetMedicalRecord, 'id'>) => Promise<void>;
    removeMedicalRecord: (petId: string, recordId: string) => Promise<void>;
    subscribeRealtime: () => () => void;
}

export const usePetStore = create<PetState>((set, get) => ({
    pets: [],
    isLoading: false,

    fetchPets: async () => {
        set({ isLoading: true });

        const [petsRes, vacsRes, medsRes] = await Promise.all([
            banco.from('pets').select('*').order('created_at', { ascending: false }),
            banco.from('pet_vaccinations').select('*'),
            banco.from('pet_medical_records').select('*'),
        ]);

        if (!petsRes.error && petsRes.data) {
            const vaccinations = vacsRes.data || [];
            const medRecords = medsRes.data || [];

            const pets: Pet[] = petsRes.data.map((p: any) => ({
                id: p.id,
                name: p.name,
                species: p.species as PetSpecies,
                breed: p.breed,
                color: p.color,
                gender: p.gender,
                birthDate: p.birth_date,
                adoptionDate: p.adoption_date,
                weight: p.weight ? parseFloat(p.weight) : undefined,
                microchipId: p.microchip_id,
                isNeutered: p.is_neutered,
                allergies: p.allergies || [],
                dietNotes: p.diet_notes,
                vetName: p.vet_name,
                vetPhone: p.vet_phone,
                notes: p.notes,
                photoEmoji: p.photo_emoji || '🐾',
                createdAt: p.created_at,
                vaccinations: vaccinations
                    .filter((v: any) => v.pet_id === p.id)
                    .map((v: any) => ({
                        id: v.id,
                        name: v.name,
                        date: v.date,
                        nextDate: v.next_date,
                        veterinarian: v.veterinarian,
                        notes: v.notes,
                    })),
                medicalRecords: medRecords
                    .filter((m: any) => m.pet_id === p.id)
                    .map((m: any) => ({
                        id: m.id,
                        date: m.date,
                        type: m.type,
                        description: m.description,
                        veterinarian: m.veterinarian,
                        cost: m.cost ? parseFloat(m.cost) : undefined,
                        notes: m.notes,
                    })),
            }));
            set({ pets });
        }
        set({ isLoading: false });
    },

    addPet: async (petData) => {
        const id = `pet-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const createdAt = new Date().toISOString();
        const pet: Pet = {
            ...petData,
            id,
            vaccinations: [],
            medicalRecords: [],
            createdAt,
        };

        set((state) => ({ pets: [pet, ...state.pets] }));

        await banco.from('pets').insert({
            id,
            name: petData.name,
            species: petData.species,
            breed: petData.breed || null,
            color: petData.color || null,
            gender: petData.gender || null,
            birth_date: petData.birthDate || null,
            adoption_date: petData.adoptionDate || null,
            weight: petData.weight || null,
            microchip_id: petData.microchipId || null,
            is_neutered: petData.isNeutered || false,
            allergies: petData.allergies || [],
            diet_notes: petData.dietNotes || null,
            vet_name: petData.vetName || null,
            vet_phone: petData.vetPhone || null,
            notes: petData.notes || null,
            photo_emoji: petData.photoEmoji || '🐾',
            created_at: createdAt,
        });
    },

    updatePet: async (id, data) => {
        set((state) => ({
            pets: state.pets.map((p) => (p.id === id ? { ...p, ...data } : p)),
        }));

        const dbData: any = {};
        if ('name' in data) dbData.name = data.name || null;
        if ('species' in data) dbData.species = data.species || null;
        if ('breed' in data) dbData.breed = data.breed || null;
        if ('color' in data) dbData.color = data.color || null;
        if ('gender' in data) dbData.gender = data.gender || null;
        if ('birthDate' in data) dbData.birth_date = data.birthDate || null;
        if ('adoptionDate' in data) dbData.adoption_date = data.adoptionDate || null;
        if ('weight' in data) dbData.weight = data.weight || null;
        if ('microchipId' in data) dbData.microchip_id = data.microchipId || null;
        if ('isNeutered' in data) dbData.is_neutered = data.isNeutered || null;
        if ('allergies' in data) dbData.allergies = data.allergies || null;
        if ('dietNotes' in data) dbData.diet_notes = data.dietNotes || null;
        if ('vetName' in data) dbData.vet_name = data.vetName || null;
        if ('vetPhone' in data) dbData.vet_phone = data.vetPhone || null;
        if ('notes' in data) dbData.notes = data.notes || null;
        if ('photoEmoji' in data) dbData.photo_emoji = data.photoEmoji || null;

        if (Object.keys(dbData).length > 0) {
            await banco.from('pets').update(dbData).eq('id', id);
        }
    },

    removePet: async (id) => {
        set((state) => ({ pets: state.pets.filter((p) => p.id !== id) }));

        await banco.from('pets').delete().eq('id', id); // cascades
    },

    addVaccination: async (petId, vaccination) => {
        const vacId = `vac-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const newVac: PetVaccination = { ...vaccination, id: vacId };

        set((state) => ({
            pets: state.pets.map((p) =>
                p.id === petId ? { ...p, vaccinations: [...p.vaccinations, newVac] } : p
            ),
        }));

        await banco.from('pet_vaccinations').insert({
            id: vacId,
            pet_id: petId,
            name: vaccination.name,
            date: vaccination.date,
            next_date: vaccination.nextDate || null,
            veterinarian: vaccination.veterinarian || null,
            notes: vaccination.notes || null,
        });
    },

    removeVaccination: async (petId, vaccinationId) => {
        set((state) => ({
            pets: state.pets.map((p) =>
                p.id === petId
                    ? { ...p, vaccinations: p.vaccinations.filter((v) => v.id !== vaccinationId) }
                    : p
            ),
        }));

        await banco.from('pet_vaccinations').delete().eq('id', vaccinationId);
    },

    addMedicalRecord: async (petId, record) => {
        const medId = `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const newRec: PetMedicalRecord = { ...record, id: medId };

        set((state) => ({
            pets: state.pets.map((p) =>
                p.id === petId ? { ...p, medicalRecords: [...p.medicalRecords, newRec] } : p
            ),
        }));

        await banco.from('pet_medical_records').insert({
            id: medId,
            pet_id: petId,
            date: record.date,
            type: record.type,
            description: record.description,
            veterinarian: record.veterinarian || null,
            cost: record.cost || null,
            notes: record.notes || null,
        });
    },

    removeMedicalRecord: async (petId, recordId) => {
        set((state) => ({
            pets: state.pets.map((p) =>
                p.id === petId
                    ? { ...p, medicalRecords: p.medicalRecords.filter((r) => r.id !== recordId) }
                    : p
            ),
        }));

        await banco.from('pet_medical_records').delete().eq('id', recordId);
    },

    subscribeRealtime: () => ouvir(['pets', 'pet_vaccinations', 'pet_medical_records'], () => get().fetchPets()),
}));
