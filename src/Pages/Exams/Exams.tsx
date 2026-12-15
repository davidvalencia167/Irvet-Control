import { useCallback, useEffect, useMemo, useState } from "react";
import type { ExamTestType, Exam, ExamWritePayload, ExamTestTypeWritePayload } from "../../types/exams";
import type { Parameter, Species } from "../../types/parameters";
import { examApi } from "../../api/exams";
import { Beaker, CircleAlert, Plus, RefreshCw, Search, Settings2, Trash2 } from "lucide-react";
import ExamFormModal from "./components/ExamFormModal";
import ExamTypeManagerModal from "./components/ExamTypeManagerModal";
import SpeciesManagerModal from "./components/SpeciesManagerModal";

type Notice = { kind: "success" | "error"; text: string };

type Filters = {
    name: string;
    type: string;
    price: string;
    interpretation: string;
    reportType: string;    
    hours: string;
    lab: string;
    ica: string;
};

const PAGE_SIZE = 10;

const emptyFilters: Filters = {
    name: "",
    type: "",
    price: "",
    interpretation: "",
    reportType: "",
    hours: "",
    lab: "",
    ica: "",
};

const reportTypeLabels = {
    standard: "Estandar",
    interpreted: "Interpretado",
    external: "Externo",
} as const;

function matches(value: string | number | boolean, filter: string): boolean {
    return String(value).toLocaleLowerCase("es").includes(filter.trim().toLocaleLowerCase("es"));
}

function formatMoney(value: number): string {
    return new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
    }).format(value);
}

function getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : "Ocurrió un error inesperado.";
}

export default function Exams() {
    const [exams, setExams] = useState<Exam[]>([]);
    const [testTypes, setTestTypes] = useState<ExamTestType[]>([]);
    const [species, setSpecies] = useState<Species[]>([]);
    const [parameters, setParameters] = useState<Parameter[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState<Notice | null>(null);
    const [filters, setFilters] = useState<Filters>(emptyFilters);
    const [page, setPage] = useState(1);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [editingExam, setEditingExam] = useState<Exam | null>(null);
    const [examFormOpen, setExamFormOpen] = useState(false);
    const [typeManagerOpen, setTypeManagerOpen] = useState(false);
    const [speciesManagerOpen, setSpeciesManagerOpen] = useState(false);

    const loadData = useCallback(async (showSpinner = true) => {
        if(showSpinner) setLoading(true);
        try {
            const [examResult, typeResult, speciesResult, parameterResult] = await Promise.allSettled([
                examApi.exams(),
                examApi.examTypes(),
                examApi.species(),
                examApi.parameters(),
            ]);
            if (examResult.status === "fulfilled") setExams(examResult.value.exams);
            if (typeResult.status === "fulfilled") setTestTypes(typeResult.value.examTypes);
            if (speciesResult.status === "fulfilled") setSpecies(speciesResult.value.species);
            if (parameterResult.status === "fulfilled") setParameters(parameterResult.value.parameters);

            const failures = [examResult, typeResult, speciesResult, parameterResult]
                .filter((result): result is PromiseRejectedResult => result.status === "rejected");

            if (failures.length > 0) {
                const firstError = failures[0].reason;
                setNotice({
                    kind: "error",
                    text: `No se pudieron cargar todos los datos de Exámenes: ${getErrorMessage(firstError)}`,
                });
            } else {
                setNotice(null);
            }
        } catch (error) {
            setNotice({
                kind: "error",
                text: `No se pudieron cargar los datos de Exámenes: ${getErrorMessage(error)}`,
            });
        } finally {
            if(showSpinner) setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadData();
    }, [loadData]);

    const filteredExams = useMemo(
        () =>
            exams.filter((exam) => {
                const fieldsMatch =
                    matches(exam.name, filters.name) &&
                    matches(exam.testTypeName, filters.type) &&
                    matches(exam.price, filters.price) &&
                    matches(exam.interpretation, filters.interpretation) &&
                    matches(reportTypeLabels[exam.reportType], filters.reportType) &&
                    matches(exam.maxReportHours, filters.hours) &&
                    matches(exam.externalLab, filters.lab) &&
                    matches(exam.requiresIca ? "Sí" : "No", filters.ica);
                return fieldsMatch;
            }),
        [exams, filters],
    );

    const pageCount = Math.max(1, Math.ceil(filteredExams.length / PAGE_SIZE));
    const currentPage = Math.min(page, pageCount);
    const visibleExams = filteredExams.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE,
    );
    const visibleIds = visibleExams.map((exam) => exam.id);
    const allVisibleSelected =
        visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    const updateFilter = (key: keyof Filters, value: string) => {
        setFilters((current) => ({ ...current, [key]: value }));
        setPage(1);
    };

    const clearFilters = () => {
        setFilters(emptyFilters);
        setPage(1);
    };

    const saveExam = async (payload: ExamWritePayload) => {
        setBusy(true);
        try {
            await examApi.saveExam(payload, editingExam?.id);
            await loadData(false);
            setExamFormOpen(false);
            setEditingExam(null);
            setSelectedIds([]);
            setNotice({
                kind: "success",
                text: editingExam ? "Examen actualizado correctamente." : "Examen creado correctamente.",
            });
        } catch (error) {
            throw new Error(`No se pudo guardar el examen: ${getErrorMessage(error)}`);
        } finally {
            setBusy(false);
        }
    };

    const saveParameter = async (parameter: Parameter): Promise<Parameter> => {
        const result = await examApi.saveParameter(parameter, parameter.id || undefined);
        setParameters((current) => {
            const exists = current.some((item) => item.id === result.parameter.id);
            return exists
              ? current.map((item) => (item.id === result.parameter.id ? result.parameter : item))
              : [result.parameter, ...current]
        });
        return result.parameter;
    };

    const saveExamType = async (payload: ExamTestTypeWritePayload, id?: string) => {
        await examApi.saveExamType(payload, id);
        await loadData(false);
    };

    const deleteExamType = async (id: string) => {
        await examApi.deleteExamType(id);
        await loadData(false);
    };

    const saveSpecies = async (
        payload: Pick<Species, "name" | "observations">,
        id?: string,
    ) => {
        await examApi.saveSpecies(payload, id);
        await loadData(false);
    };

    const deleteSpecies = async (id: string) => {
        await examApi.deleteSpecies(id);
        await loadData(false);
    };

    const deleteExams = async (ids: string[]) => {
        if (ids.length === 0) return;

        const prompt =
            ids.length === 1
                ? "¿Deseas eliminar el examen seleccionado?"
                : `¿Deseas eliminar los ${ids.length} exámenes seleccionados?`;

        if (!window.confirm(`${prompt} Esta acción no se puede deshacer.`)) return;

        setBusy(true);
        try {
            for (const id of ids) {
                await examApi.deleteExam(id);
            }
            await loadData(false);
            setSelectedIds([]);
            setNotice({
                kind: "success",
                text: ids.length === 1 ? "Examen eliminado." : "Exámenes eliminados.",
            });
        } catch (error) {
            setNotice({
                kind: "error",
                text: `No se pudo completar la eliminación: ${getErrorMessage(error)}`,
            });
            await loadData(false);
        } finally {
            setBusy(false);
        }
    };

    const toggleSelected = (id: string) => {
        setSelectedIds((current) =>
        current.includes(id)
            ? current.filter((selectedId) => selectedId !== id)
            : [...current, id],
        );
    };

    const renderFilter = (key: keyof Filters, label: string) => (
        <input aria-label={`Buscar por ${label}`} value={filters[key]} onChange={(event) => updateFilter(key, event.target.value)} placeholder="Filtrar..." className="w-full min-w-20 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-normal normal-case tracking-normal text-[#52617A] outline-none focus:border-[#2BB5C3]" />
    );

    const openNewExam = () => {
        setEditingExam(null);
        setExamFormOpen(true);
    };

    const openEditExam = (exam: Exam) => {
        setEditingExam(exam);
        setExamFormOpen(true);
    };

    return(
        <section className="space-y-5 pb-6">
            <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                    <div className="mb-2 flex items-center gap-2 text-[#2BB5C3]">
                        <Beaker size={17}/>
                        <span className="text-[10px] font-extrabold uppercase tracking-[0.18em]">
                            Catálogo de laboratorio
                        </span>
                    </div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-[#1B2B4B]">Exámenes</h1>
                    <p className="mt-1 text-sm text-[#6B7A99]">
                        Administra exámenes, parámetros, especies e informes.
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setTypeManagerOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-[#52617A] hover:bg-slate-50">
                        <Settings2 size={15}/>
                        Tipos de prueba
                    </button>
                    <button type="button" onClick={() => setSpeciesManagerOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-[#52617A] hover:bg-slate-50">
                        <Settings2 size={15}/>
                        Especies
                    </button>
                    <button type="button" onClick={() => void loadData()} disabled={loading || busy} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-[#52617A] hover:bg-slate-50 disabled:opacity-50">
                        <RefreshCw size={15} className={loading ? "animate-spin" : ""}/>
                        Actualizar
                    </button>
                    <button type="button" onClick={openNewExam} className="inline-flex items-center gap-2 rounded-xl bg-[#2BB5C3] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#239eaa]">
                        <Plus size={16}/>
                        Agregar examen
                    </button>
                </div>
            </header>

            {
                notice && (
                    <div role="status" className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${notice.kind === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-700"}`}>
                        <span>{notice.text}</span>
                        <button type="button" aria-label="Cerrar mensaje" onClick={() => setNotice(null)}>
                            ×
                        </button>
                    </div>
            )}
            
            <div className="rounded-2xl border border-[rgba(27, 43, 75, 0.07)] bg-white p-4 shadow-sm md:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-[#6B7A99]">
                        <Search size={15}/>
                        <span>Usa los campos bajo cada columna para filtrar.</span>
                        {Object.values(filters).some(Boolean) && (
                            <button type="button" onClick={clearFilters} className="font-bold text-[#1594a0]">
                                Limpiar filtros
                            </button>
                        )}
                    </div>
                    {
                        selectedIds.length > 0 && (
                            <button type="button" disabled={busy} onClick={() => void deleteExams(selectedIds)} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-100 disabled:opacity-50">
                                <Trash2 size={14}/>
                                Borrar seleccionados ({selectedIds.length})
                            </button>
                        )}
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-312.5 border-collapse text-left">
                        <thead>
                            <tr className="border-b border-slate-100 text-[10px] font-extrabold uppercase tracking-widest text-[#8390A5]">
                                <th className="w-9 px-2 py-3">
                                    <input type="checkbox" aria-label="Seleccionar exámenes visibles" checked={allVisibleSelected} onChange={() => setSelectedIds((current) => allVisibleSelected ? current.filter((id) => !visibleIds.includes(id)) : Array.from(new Set([...current, ...visibleIds])), )} className="accent-[#2BB5C3]" />
                                </th>
                                <th className="min-w-40 px-2 py-3">Nombre</th>
                                <th className="min-w-40 px-2 py-3">Tipo de prueba</th>
                                <th className="min-w-40 px-2 py-3">Precio</th>
                                <th className="min-w-40 px-2 py-3">Interpretación</th>
                                <th className="min-w-40 px-2 py-3">Tipo de informe</th>
                                <th className="min-w-40 px-2 py-3">Lapso (h)</th>
                                <th className="min-w-40 px-2 py-3">Laboratorio externo</th>
                                <th className="min-w-40 px-2 py-3">Inspección ICA</th>
                                <th className="min-w-40 px-2 py-3">Parámetros</th>
                                <th className="min-w-40 px-2 py-3">Acciones</th>
                            </tr>

                            <tr className="border-b border-slate-100">
                                <th className="px-2 py-2"/> 
                                <th className="px-2 py-2">{renderFilter("name", "nombre")}</th>
                                <th className="px-2 py-2">{renderFilter("type", "tipo de prueba")}</th>
                                <th className="px-2 py-2">{renderFilter("price", "precio")}</th>
                                <th className="px-2 py-2">{renderFilter("interpretation", "interpretación")}</th>
                                <th className="px-2 py-2">{renderFilter("reportType", "tipo de informe")}</th>
                                <th className="px-2 py-2">{renderFilter("hours", "lapso")}</th>
                                <th className="px-2 py-2">{renderFilter("lab", "laboratorio")}</th>
                                <th className="px-2 py-2">{renderFilter("ica", "inspección ICA")}</th>
                                <th className="px-2 py-2">
                                    <span className="text-[10px] font-normal normal-case text-slate-400">
                                        {parameters.length} disponibles
                                    </span>
                                </th>
                                <th className="px-2 py-2"/>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {
                                loading ? (
                                    <tr>
                                        <td colSpan={11} className="py-14 text-center text-sm text-[#6B7A99]">
                                            Cargando exámenes...
                                        </td>
                                    </tr>
                                ) : visibleExams.length === 0 ? (
                                    <tr>
                                        <td colSpan={11} className="py-14 text-center">
                                            <CircleAlert size={25} className="mx-auto mb-2 text-slate-300"/>
                                            <p className="text-sm font-bold text-[#1B2B4B]">No hay exámenes para mostrar</p>
                                            <p className="mt-1 text-xs text-[#8B98AD]">
                                                Ajusta los filtros o registra un examen.
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    visibleExams.map((exam) => (
                                        <tr key={exam.id} className="align-top transition hover:bg-slate-50/70">
                                            <td className="px-2 py-4">
                                                <input type="checkbox" aria-label={`Seleccionar examen ${exam.name}`} checked={selectedIds.includes(exam.id)} onChange={() => toggleSelected(exam.id)} className="accent-[#2BB5C3]" />
                                            </td>
                                            <td className="px-2 py-4">
                                                <p className="text-xs font-bold text-[#1B2B4B]">{exam.name}</p>
                                                <p className="mt-1 text-[10px] text-[#8B98AD]">
                                                    {exam.species.map((item) => item.name).join(", ") || "Sin especies"}
                                                </p>
                                            </td>
                                            <td className="px-2 py-4 text-xs text-[#52617A]">{exam.testTypeName}</td>
                                            <td className="px-2 py-4 text-xs font-semibold text-[#1B2B4B]">
                                                {formatMoney(exam.price)}
                                            </td>
                                            <td className="max-w-52 px-2 py-4 text-xs leading-relaxed text-[#52617A]">
                                                <span className="line-clamp-2">{exam.interpretation || "—"}</span>
                                            </td>
                                            <td className="px-2 py-4 text-xs text-[#52617A]">
                                                {reportTypeLabels[exam.reportType]}
                                            </td>
                                            <td className="px-2 py-4 text-xs text-[#52617A]">{exam.maxReportHours}</td>
                                            <td className="px-2 py-4 text-xs text-[#52617A]">{exam.externalLab || "—"}</td>
                                            <td className="px-2 py-4">
                                                <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${exam.requiresIca ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-500"}`}>
                                                    {exam.requiresIca ? "Sí" : "No"}
                                                </span>
                                            </td>
                                            <td className="px-2 py-4">
                                                <div className="flex flex-wrap gap-1">
                                                    {exam.parameters.slice(0, 3).map((parameter) => (
                                                        <span key={parameter.id} className="rounded-full bg-[#EAF9FB] px-2 py-1 text-[10px] font-semibold text-[#168f9b]">
                                                            {parameter.name}
                                                        </span>
                                                    ))}
                                                    {exam.parameters.length > 3 && (
                                                        <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] text-[#52617A]">
                                                            +{exam.parameters.length - 3}
                                                        </span>
                                                    )}
                                                    {exam.parameters.length === 0 && (
                                                        <span className="text-[10px] text-[#9AA5B5]">Sin parámetros</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-2 py-3">
                                                <div className="flex justify-end gap-1">
                                                    <button type="button" title="Editar examen" aria-label={`Editar ${exam.name}`} onClick={() => openEditExam(exam)} className="rounded-lg p-2 text-[#52617A] hover:bg-[#EAF9FB] hover:text-[#168f9b]">
                                                        <Settings2 size={15}/>
                                                    </button>
                                                    <button type="button" title="Borrar examen" aria-label={`Borrar ${exam.name}`} onClick={() => void deleteExams([exam.id])} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50">
                                                        <Trash2 size={15}/>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                        </tbody>
                    </table>
                </div>

                <footer className="mt-4 flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
                    <p className="text-xs text-[#6B7A99]">
                        {filteredExams.length === 0 
                            ? "0 registros"
                            : `Mostrando ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(
                                currentPage * PAGE_SIZE,
                                filteredExams.length,
                                )} de ${filteredExams.length} registros`}
                    </p>
                    <div className="flex items-center justify-end gap-2">
                        <button type="button" disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-[#52617A] disabled:opacity-40">
                            Anterior
                        </button>
                        <span className="text-xs font-semibold text-[#52617A]">
                            Página {currentPage} de {pageCount}
                        </span>
                        <button type="button" disabled={currentPage >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))} className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-[#52617A] disabled:opacity-40">
                            Siguiente
                        </button>
                    </div>
                </footer>
            </div>

            {examFormOpen && (
                <ExamFormModal exam={editingExam} examTypes={testTypes} species={species} parameters={parameters} saving={busy} onClose={() => {if(!busy){setExamFormOpen(false); setEditingExam(null)}}} onSave={saveExam} onSaveParameter={saveParameter} onManageSpecies={() => setSpeciesManagerOpen(true)} />
            )}

            {typeManagerOpen && (
                <ExamTypeManagerModal types={testTypes} onClose={() => setTypeManagerOpen(false)} onSave={saveExamType} onDelete={deleteExamType}/>
            )}

            {speciesManagerOpen && (
                <SpeciesManagerModal species={species} onClose={() => setSpeciesManagerOpen(false)} onSave={saveSpecies} onDelete={deleteSpecies}/>
            )}
        </section>
    );
}