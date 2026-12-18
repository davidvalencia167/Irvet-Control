import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { BreedWithSpecies, Species, SpeciesWritePayload } from "../../../types/breeds";
import { PawPrint, Plus, Search, X } from "lucide-react";
import AddSpeciesModal from "./AddSpeciesModal";


interface AddBreedModalProps {
    species: Species[];
    breeds: BreedWithSpecies[];
    busy: boolean;
    onClose: () => void;
    onSaveBreed: (especieId: string, nombre: string) => Promise<void>;
    onSaveSpecies: (payload: SpeciesWritePayload) => Promise<Species>;
}

const inputClass =
  "w-full rounded-xl border border-[rgba(27,43,75,0.12)] bg-[#F7F9FC] px-3 py-2.5 text-sm text-[#1B2B4B] outline-none transition focus:border-[#2BB5C3] focus:ring-2 focus:ring-[#2BB5C3]/15";

export default function AddBreedModal({ species, breeds, busy, onClose, onSaveBreed, onSaveSpecies }: AddBreedModalProps) {
    const [especieId, setEspecieId] = useState("");
    const [nombre, setNombre] = useState("");
    const [speciesSearch, setSpeciesSearch] = useState("");
    const [speciesModalOpen, setSpeciesModalOpen] = useState(false);
    const [speciesBusy, setSpeciesBusy] = useState(false);
    const [error, setError] = useState("");

    const filteredSpecies = useMemo(() => {
        const query = speciesSearch.trim().toLocaleLowerCase("es");
        return [...species]
            .filter((item) => 
                item.nombre.toLocaleLowerCase("es").includes(query),
            )
            .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    }, [species, speciesSearch]);

    useEffect(() => {
        if (especieId && !species.some((item) => item.id === especieId)) {
            setEspecieId("");
        }
    }, [especieId, species]);

    const handleSaveSpecies = async (payload: SpeciesWritePayload) => {
        setSpeciesBusy(true);
        setError("");

        try {
            const createdSpecies = await onSaveSpecies(payload);
            setEspecieId(createdSpecies.id);
            setSpeciesModalOpen(false);
            setSpeciesSearch("");
        } catch (saveError) {
            throw saveError;
        } finally {
            setSpeciesBusy(false);
        }
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError("");

        const normalizedName = nombre.trim().replace(/\s+/g, " ");

        if (!especieId) {
            setError("Debe seleccionar una especie.");
            return;
        }

        if (!normalizedName) {
            setError("El nombre de la raza es obligatorio.");
            return;
        }

        const duplicate = breeds.some(
            (breed) => 
                breed.especieId === especieId &&
                breed.nombre.trim().toLocaleLowerCase("es") ===
                    normalizedName.toLocaleLowerCase("es"),
        );

        if (duplicate) {
            setError("Ya existe esa raza dentro de la especie seleccionada.");
            return;
        }

        try {
            await onSaveBreed(especieId, normalizedName);
        } catch (saveError) {
            setError(
                saveError instanceof Error
                    ? saveError.message
                    : "No se pudo guardar la raza."
            );
        }
    };

    return(
        <>
            <div className="fixed inset-0 z-70 flex items-center justify-center bg-[#101A2D]/55 p-3 backdrop-blur-[2px]" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy && !speciesModalOpen) {onClose();}}}>
            <section role="dialog" aria-modal="true" aria-labelledby="add-breed-title" className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
                <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF9FB] text-[#2BB5C3]">
                            <PawPrint size={18}/>
                        </div>
                        <h2 id="add-breed-title" className="text-base font-extrabold text-[#1B2B4B]">AGREGAR RAZA</h2>
                    </div>
                    <button type="button" aria-label="Cerrar" disabled={busy} onClick={onClose} className="rounded-xl p-2 text-[#73819A] transition hover:bg-slate-100 disabled:opacity-50">
                        <X size={18}/>
                    </button>
                </header>

                <form onSubmit={(event) => void handleSubmit(event)} className="p-5">
                    <label htmlFor="breed-species-search" className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#6B7A99]">
                        Especie *
                    </label>

                    <div className="relative">
                        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8B98AD]"/>
                        <input id="breed-species-search" value={speciesSearch} disabled={busy} onChange={(event) => setSpeciesSearch(event.target.value)} placeholder="Buscar especie..." className={`${inputClass} pl-9`} />
                    </div>

                    <div className="mt-2 flex gap-2">
                        <select aria-label="Especie" value={especieId} disabled={busy} onChange={(event) => setEspecieId(event.target.value)} className={inputClass}>
                            <option value="">Seleccionar especie...</option>

                            {filteredSpecies.map((item) => (
                                <option key={item.id} value={item.id}>
                                    {item.nombre}
                                </option>
                            ))}
                        </select>

                        <button type="button" aria-label="Agregar especie" title="Agregar especie" disabled={busy} onClick={() => setSpeciesModalOpen(true)} className="flex h-10.5 w-10.5 shrink-0 items-center justify-center rounded-xl bg-[#2BB5C3] text-white shadow-sm transition hover:bg-[#239EAA] disabled:opacity-50">
                            <Plus size={18}/>
                        </button>
                    </div>

                    <label htmlFor="breed-name" className="mb-1.5 mt-4 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#6B7A99]">Raza *</label>
                    <input id="breed-name" maxLength={120} value={nombre} disabled={busy} onChange={(event) => setNombre(event.target.value)} placeholder="Ej. Labrador Retriever" className={inputClass} />

                    {error && (
                        <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">{error}</p>
                    )}

                    <div className="mt-5 flex justify-end gap-2">
                        <button type="button" disabled={busy} onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-[#52617A] hover:bg-slate-50 disabled:opacity-50">
                            Cerrar
                        </button>

                        <button type="submit" disabled={busy} className="rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#15803D] disabled:opacity-50">
                            {busy ? "Guardando..." : "Guardar"}
                        </button>
                    </div>
                </form>
            </section>
            </div>

            {speciesModalOpen && (
                <AddSpeciesModal speciesNames={species.map((item) => item.nombre)} busy={speciesBusy} onClose={() => {if (!speciesBusy) setSpeciesModalOpen(false);}} onSave={handleSaveSpecies}/>
            )}
        </>
    );
}