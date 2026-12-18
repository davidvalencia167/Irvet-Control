
export interface Species {
    id: string;
    nombre: string;
    observaciones: string;
    creadoEn?: string;
    actualizadoEn?: string;
}

export interface Breed {
    id: string;
    especieId: string;
    nombre: string;
    creadoEn?: string;
    actualizadoEn?: string;
}

export interface BreedWithSpecies extends Breed {
    especie: Species;
}

export interface SpeciesWritePayload {
    nombre: string;
    observaciones: string;
}

export interface BreedWritePayload {
    especieId: string;
    nombre: string;
}

export interface SpeciesListResponse {
    species: Species[];
}

export interface BreedListResponse {
    breeds: BreedWithSpecies[];
}

export interface BreedMutationResponse {
    breed: BreedWithSpecies;
}

export interface SpeciesMutationResponse {
    species: Species;
}

export interface DeleteBreedsResponse {
    deleted: number;
    message: string;
}

export interface DeleteSpeciesResponse {
    deleted: number;
    message: string;
}