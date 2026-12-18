import { useCallback, useEffect, useMemo, useState } from "react";
import type { BreedWithSpecies, Species, SpeciesWritePayload } from "../../types/breeds";
import { breedApi } from "../../api/breeds";
import { ChevronLeft, ChevronRight, Download, Leaf, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import AddBreedModal from "./components/AddBreedModal";


const PAGE_SIZE = 20;

type Notice = {
    kind: "success" | "error";
    text: string;
};

function getErrorMessage(error: unknown): string {
    return error instanceof Error
        ? error.message
        : "Ocurrió un error inesperado.";
}

function escapeCsv(value: string): string {
    return `"${value.replace(/"/g, '""')}"`;
}

export default function Breeds() {
    const [species, setSpecies] = useState<Species[]>([]);
    const [breeds, setBreeds] = useState<BreedWithSpecies[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState<Notice | null>(null);

    const [speciesSearch, setSpeciesSearch] = useState("");
    const [breedSearch, setBreedSearch] = useState("");
    const [page, setPage] = useState(1);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [addBreedOpen, setAddBreedOpen] = useState(false);

    const loadData = useCallback(async (showSpinner = true) => {
        if(showSpinner) setLoading(true);

        try {
            const [speciesResult, breedsResult] = await Promise.allSettled([
                breedApi.species(),
                breedApi.breeds(),
            ]);

            if (speciesResult.status === "fulfilled") {
                setSpecies(speciesResult.value.species)
            }

            if (breedsResult.status === "fulfilled") {
                setBreeds(breedsResult.value.breeds);
            }

            const failures = [speciesResult, breedsResult].filter(
                (result): result is PromiseRejectedResult =>
                result.status === "rejected",
            );

            if (failures.length > 0) {
                const firstError = failures[0].reason;

                setNotice({
                    kind: "error",
                    text: `No se pudieron cargar todos los registros: ${getErrorMessage(firstError)}`,
                });
            } else {
                setNotice(null);
            }
        } catch (error) {
            setNotice({
                kind: "error",
                text: getErrorMessage(error),
            });
        } finally {
            if (showSpinner) setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadData();
    }, [loadData]);

    useEffect(() => {
        setPage(1);
    }, [speciesSearch, breedSearch]);

    const filteredBreeds = useMemo(() => {
        const normalizedSpeciesSearch = speciesSearch
            .trim()
            .toLocaleLowerCase("es");
        
        const normalizedBreedSearch = breedSearch
            .trim()
            .toLocaleLowerCase("es");
        
        return breeds
            .filter((breed) => {
                const matchesSpecies =
                    !normalizedSpeciesSearch ||
                    breed.especie.nombre
                        .toLocaleLowerCase("es")
                        .includes(normalizedSpeciesSearch);
                const matchesBreed =
                    !normalizedBreedSearch ||
                    breed.nombre
                        .toLocaleLowerCase("es")
                        .includes(normalizedBreedSearch);
                
                return matchesSpecies && matchesBreed;
            })
            .sort((first, second) => {
                const speciesComparison = first.especie.nombre.localeCompare(
                    second.especie.nombre,
                    "es",
                );

                if (speciesComparison !== 0) return speciesComparison;
                return first.nombre.localeCompare(second.nombre, "es");
            });
    }, [breedSearch, breeds, speciesSearch]);

    const pageCount = Math.max(
        1,
        Math.ceil(filteredBreeds.length / PAGE_SIZE),
    );

    const currentPage = Math.min(page, pageCount);

    const visibleBreeds = filteredBreeds.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE,
    );

    const visibleIds = visibleBreeds.map((breed) => breed.id);

    const allVisibleSelected =
        visibleIds.length > 0 &&
        visibleIds.every((id) => selectedIds.includes(id));
    
    const toggleSelection = (id: string) => {
        setSelectedIds((current) =>
        current.includes(id)
            ? current.filter((selectedId) => selectedId !== id)
            : [...current, id],
        );
    };

    const toggleVisibleSelection = () => {
        setSelectedIds((current) => {
        if (allVisibleSelected) {
            return current.filter((id) => !visibleIds.includes(id));
        }

        return Array.from(new Set([...current, ...visibleIds]));
        });
    };

    const saveBreed = async (
        especieId: string,
        nombre: string,
    ): Promise<void> => {
        setBusy(true);
        setNotice(null);

        try {
            await breedApi.saveBreed({
                especieId,
                nombre,
            });

            await loadData(false);
            setAddBreedOpen(false);

            setNotice({
                kind: "success",
                text: "La raza fue guardada correctamente."
            });
        } catch (error) {
            throw error;
        } finally {
            setBusy(false);
        }
    };

    const saveSpecies = async (
        payload: SpeciesWritePayload,
    ): Promise<Species> => {
        setBusy(true);

        try {
            const result = await breedApi.saveSpecies(payload);
            await loadData(false);
            return result.species;
        } catch (error) {
            throw error;
        } finally {
            setBusy(false);
        }
    };

    const deleteSelectedBreeds = async () => {
        if (selectedIds.length === 0) {
            setNotice({
                kind: "error",
                text: "Seleccione al menos una raza para eliminar.",
            });
            return;
        }

        const confirmed = window.confirm(
            selectedIds.length === 1
            ? "¿Eliminar la raza seleccionada?"
            : `¿Eliminar las ${selectedIds.length} razas seleccionadas?`,
        );

        if (!confirmed) return;

        setBusy(true);
        setNotice(null);

        try {
            await breedApi.deleteBreeds(selectedIds);

            setSelectedIds([]);
            await loadData(false);

            setNotice({
                kind: "success",
                text:
                    selectedIds.length === 1
                    ? "La raza fue eliminada correctamente."
                    : "Las razas seleccionadas fueron eliminadas.",
            });
        } catch (error) {
            setNotice({
                kind: "error",
                text: getErrorMessage(error),
            });
        } finally {
            setBusy(false);
        }
    };

    const exportCsv = () => {
        const rows = [
            ["Especie", "Raza"],
            ...filteredBreeds.map((breed) => [
                breed.especie.nombre,
                breed.nombre,
            ]),
        ];

        const csv = rows
            .map((row) => 
                row.map((value) => escapeCsv(value)).join(";"),
            )
            .join("\r\n");
        
        const blob = new Blob(["\ufeff", csv], {
            type: "text/csv;charset=utf-8;",
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "razas.csv";
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    };

    const firstVisible =
        filteredBreeds.length === 0
        ? 0
        : (currentPage - 1) * PAGE_SIZE + 1;
    
    const lastVisible = 
        filteredBreeds.length === 0
        ? 0
        : Math.min(currentPage * PAGE_SIZE, filteredBreeds.length);
    
    return(
        <section className="space-y-4 pb-6">
            <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF9FB] text-[#2BB5C3]">
                        <Leaf size={21}/>
                    </div>

                    <div>
                        <h1 className="text-2xl font-extrabold tracking-tight text-[#1B2B4B]">Razas</h1>
                        <p className="mt-1 text-sm text-[#6B7A99]">Administra las especies y sus razas.</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button type="button" aria-label="Exportar registros" title="Exportar CSV" onClick={exportCsv} disabled={filteredBreeds.length === 0} className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-[#52617A] shadow-sm transition hover:border-[#2BB5C3] hover:text-[#2BB5C3] disabled:opacity-40">
                        <Download size={17}/>
                    </button>

                    <button type="button" onClick={() => setAddBreedOpen(true)} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#16A34A] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#15803D] disabled:opacity-50">
                        <Plus size={16}/>
                        Agregar Raza
                    </button>

                    <button type="button" onClick={() => void deleteSelectedBreeds()} disabled={busy || selectedIds.length === 0} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#DC2626] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#B91C1C] disabled:opacity-50">
                        <Trash2 size={16}/>
                        Borrar Raza
                    </button>

                    <button type="button" aria-label="Actualizar registros" title="Actualizar" disabled={loading || busy} onClick={() => void loadData()} className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-[#52617A] shadow-sm transition hover:border-[#2BB5C3] hover:text-[#2BB5C3] disabled:opacity-50">
                        <RefreshCw size={17} className={loading ? "animate-spin" : ""}/>
                    </button>
                </div>
            </header>

            {notice && (
                <div role="alert" className={`rounded-xl border px-4 py-3 text-xs font-semibold ${ notice.kind === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-rose-200 bg-rose-50 text-rose-700"}`}>
                    {notice.text}
                </div>
            )}

            <div className="overflow-hidden rounded-2xl border border-[rgba(27,43,75,0.08)] bg-white shadow-[0_8px_30px_rgba(27,43,75,0.07)]">
                <div className="overflow-x-auto">
                    <table className="w-full table-fixed border-collapse text-left">
                        <thead>
                            <tr className="bg-[#E8EEF5] text-[#52617A]">
                                <th className="w-10 border-b border-r border-white px-3 py-2">
                                    <input type="checkbox" aria-label="Seleccionar registros visibles" checked={allVisibleSelected} onChange={toggleVisibleSelection} className="h-4 w-4 accent-[#2BB5C3]" />
                                </th>

                                <th className="w-[38%] border-b border-r border-white px-3 py-2">
                                    <div className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.12em]">
                                        Especie
                                    </div>

                                    <label className="relative block">
                                        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8B98AD]"/>
                                        <input value={speciesSearch} onChange={(event) => setSpeciesSearch(event.target.value)} placeholder="Buscar especie..." className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2 text-xs font-normal text-[#1B2B4B] outline-none focus:border-[#2BB5C3]" />
                                    </label>
                                </th>

                                <th className="border-b border-white px-3 py-2">
                                    <div className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.12em]">
                                        Raza
                                    </div>

                                    <label className="relative block">
                                        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8B98AD]"/>
                                        <input value={breedSearch} onChange={(event) => setBreedSearch(event.target.value)} placeholder="Buscar raza..." className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2 text-xs font-normal text-[#1B2B4B] outline-none focus:border-[#2BB5C3]" />
                                    </label>
                                </th>
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={3} className="h-40 text-center text-xs text-[#8290A5]">Cargando razas...</td>
                                </tr>
                            ): visibleBreeds.length === 0 ? (
                                <tr>
                                    <td colSpan={3} className="h-40 text-center text-xs text-[#8290A5]">No hay razas registradas.</td>
                                </tr>
                            ): (
                                visibleBreeds.map((breed, index) => {
                                    const selected = selectedIds.includes(breed.id);

                                    return(
                                        <tr key={breed.id} onClick={() => toggleSelection(breed.id)} className={`cursor-pointer border-b border-[rgba(27,43,75,0.055)] text-xs transition ${ selected ? "bg-[#DDF7FA] text-[#1B2B4B]" : index % 2 === 0 ? "bg-[#F5F9FD] text-[#52617A]" : "bg-white text-[#52617A]"} hover:bg-[#EDF8FA]`}>
                                            <td className="px-3 py-2.5" onClick={(event) => event.stopPropagation()}>
                                                <input type="checkbox" aria-label={`Seleccionar ${breed.nombre}`} checked={selected} onChange={() => toggleSelection(breed.id)} className="h-4 w-4 accent-[#2BB5C3]" />
                                            </td>

                                            <td className="border-r border-[rgba(27,43,75,0.055)] px-3 py-2.5 font-semibold">{breed.especie.nombre}</td>
                                            <td className="px-3 py-2.5">{breed.nombre}</td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                <footer className="flex flex-col items-start justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center">
                    <p className="text-[11px] font-semibold text-[#8290A5]">
                        Registros {firstVisible} a {lastVisible} de {" "}
                        {filteredBreeds.length}
                    </p>

                    <div className="flex items-center gap-2">
                        <button type="button" aria-label="Página anterior" disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-[#52617A] disabled:opacity-40">
                            <ChevronLeft size={15}/>
                        </button>

                        <span className="text-xs font-semibold text-[#52617A]">Página</span>

                        <input type="number" min={1} max={pageCount} value={currentPage} onChange={(event) => {const nexPage = Number(event.target.value); if (Number.isFinite(nexPage) && nexPage >= 1 && nexPage <= pageCount) { setPage(nexPage)}}} className="h-8 w-12 rounded-lg border border-slate-200 text-center text-xs text-[#1B2B4B] outline-none focus:border-[#2BB5C3]" />

                        <span className="text-xs font-semibold text-[#52617A]">de {pageCount}</span>

                        <button type="button" aria-label="Página siguiente" disabled={currentPage >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-[#52617A] disabled:opacity-40">
                            <ChevronRight size={15}/>
                        </button>
                    </div>
                </footer>
            </div>

            {addBreedOpen && (
                <AddBreedModal species={species} breeds={breeds} busy={busy} onClose={() => {if (!busy) setAddBreedOpen(false);}} onSaveBreed={saveBreed} onSaveSpecies={saveSpecies}/>
            )}
        </section>
    );
}