import type { BreedListResponse, BreedMutationResponse, BreedWithSpecies, BreedWritePayload, DeleteBreedsResponse, DeleteSpeciesResponse, Species, SpeciesListResponse, SpeciesMutationResponse, SpeciesWritePayload } from "../types/breeds";
import { request } from "./resources";


interface LegacySpecies {
    id: string;
    name?: string;
    nombre?: string;
    observations?: string;
    observaciones?: string;
    createdAt?: string;
    creadoEn?: string;
    updatedAt?: string;
    actualizadoEn?: string;
}

interface LegacyBreed {
    id: string;
    especieId?: string;
    speciesId?: string;
    nombre?: string;
    name?: string;
    creadoEn?: string;
    createdAt?: string;
    actualizadoEn?: string;
    updatedAt?: string;
    especie?: LegacySpecies;
    species?: LegacySpecies;
}

function normalizeSpecies(raw: LegacySpecies): Species {
    return{
        id: String(raw.id),
        nombre: (raw.nombre ?? raw.name ?? "").trim(),
        observaciones: (raw.observaciones ?? raw.observations ?? "").trim(),
        creadoEn: raw.creadoEn ?? raw.createdAt,
        actualizadoEn: raw.actualizadoEn ?? raw.updatedAt,
    };
}

function normalizeBreed(raw: LegacyBreed): BreedWithSpecies {
    const rawSpecies = raw.especie ?? raw.species;

    const species = rawSpecies
        ? normalizeSpecies(rawSpecies)
        : {
            id: String(raw.especieId ?? raw.speciesId ?? ""),
            nombre: "",
            observaciones: "",
        };
    return {
        id: String(raw.id),
        especieId: String(raw.especieId ?? raw.speciesId ?? species.id),
        nombre: (raw.nombre ?? raw.name ?? "").trim(),
        creadoEn: raw.creadoEn ?? raw.createdAt,
        actualizadoEn: raw.actualizadoEn ?? raw.updatedAt,
        especie: species,
    };
}

export const breedApi = {
    async species(): Promise<SpeciesListResponse> {
        const result = await request<{ species: LegacySpecies[] }>("/species.php");

        return {
            species: (result.species ?? []).map(normalizeSpecies),
        };
    },

    async saveSpecies(
        payload: SpeciesWritePayload,
    ): Promise<SpeciesMutationResponse> {
        const result = await request<{ species: LegacySpecies }>("/species.php", {
            method: "POST",
            body: JSON.stringify({
                name: payload.nombre,
                observations: payload.observaciones,
            }),
        });

        return {
            species: normalizeSpecies(result.species),
        };
    },

    async deleteSpecies(id: string): Promise<DeleteSpeciesResponse> {
        return request<DeleteSpeciesResponse>("/species.php", {
            method: "DELETE",
            body: JSON.stringify({ id }),
        });
    },

    async breeds(): Promise<BreedListResponse> {
        const result = await request<{ breeds: LegacyBreed[] }>("/breeds.php");

        return {
            breeds: (result.breeds ?? []).map(normalizeBreed),
        };
    },

    async saveBreed(
        payload: BreedWritePayload,
    ): Promise<BreedMutationResponse> {
        const result = await request<{ breed: LegacyBreed }>("/breeds.php", {
            method: "POST",
            body: JSON.stringify({
                especieId: payload.especieId,
                nombre: payload.nombre,
            }),
        });

        return {
            breed: normalizeBreed(result.breed),
        };
    },

    async deleteBreeds(ids: string[]): Promise<DeleteBreedsResponse> {
        return request<DeleteBreedsResponse>("/breeds.php", {
            method: "DELETE",
            body: JSON.stringify({ ids }),
        });
    },
};