import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Exam, ExamReportType, ExamStatus, ExamTestType, ExamWritePayload } from "../../../types/exams";
import type { Parameter, Species } from "../../../types/parameters";
import { Beaker, Plus, Search, Trash2, X } from "lucide-react";
import ParameterEditorModal from "./ParameterEditorModal";


interface ExamFormModalProps {
    exam: Exam | null;
    examTypes: ExamTestType[];
    species: Species[];
    parameters: Parameter[];
    saving: boolean;
    onClose: () => void;
    onSave: (payload: ExamWritePayload) => Promise<void>;
    onSaveParameter: (parameter: Parameter) => Promise<Parameter>;
    onManageSpecies: () => void;
}

interface ExamFormState {
    name: string;
    testTypeId: string;
    price: string;
    interpretation: string;
    parameterIds: string[];
    speciesIds: string[];
    reportType: ExamReportType;
    maxReportHours: string;
    externalLab: string;
    requiresIca: boolean;
    status: ExamStatus;
}

const inputClass =
    "w-full rounded-xl border border-[rgba(27, 43, 75, 0.12)] bg-[#F7F9FC] px-3 py-2.5 text-sm text-[#1B2B4B] outline-none transition focus:border-[#2BB5C3] focus:ring-2 focus:ring-[#2BB5C3]/15";

const labelClass =
    "mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#6B7A99]";

function initialForm(exam: Exam | null): ExamFormState {
    return {
        name: exam?.name ?? "",
        testTypeId: exam?.testTypeId ?? "",
        price: exam ? String(exam.price) : "",
        interpretation: exam?.interpretation ?? "",
        parameterIds: exam?.parameterLinks
            .slice()
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((link) => link.parameterId) ?? [],
        speciesIds: exam?.species.map((item) => item.id) ?? [],
        reportType: exam?.reportType ?? "standard",
        maxReportHours: exam ? String(exam.maxReportHours) : "",
        externalLab: exam?.externalLab ?? "",
        requiresIca: Boolean(exam?.requiresIca),
        status: exam?.status ?? "active",
    };
}

function getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : "Ocurrió un error inesperado.";
}

export default function ExamFormModal({exam, examTypes, species, parameters, saving, onClose, onSave, onSaveParameter, onManageSpecies} : ExamFormModalProps) {
    const [form, setForm] = useState<ExamFormState>(() => initialForm(exam));
    const [parameterList, setParameterList] = useState(parameters);
    const [parameterSearch, setParameterSearch] = useState("");
    const [parameterEditorOpen, setParameterEditorOpen] = useState(false);
    const [editingParameter, setEditingParameter] = useState<Parameter | null>(null);
    const [error, setError] = useState("");
    const [dirty, setDirty] = useState(false);

    useEffect(() => {
        setParameterList(parameters);
    }, [parameters]);

    const availableParameters = useMemo(() => {
        const normalized = parameterSearch.trim().toLocaleLowerCase("es");
        return parameterList.filter((parameter) => {
            const matchesSearch =
                !normalized || parameter.name.toLocaleLowerCase("es").includes(normalized);
            const isSelected = form.parameterIds.includes(parameter.id);
            return matchesSearch && !isSelected && parameter.status === "active";
        });
    },[form.parameterIds, parameterList, parameterSearch]);

    const selectedParameters = form.parameterIds
        .map((id) => parameterList.find((parameter) => parameter.id === id))
        .filter((parameter): parameter is Parameter => parameter !== undefined);
    
    const updateForm = (changes: Partial<ExamFormState>) => {
        setForm((current) => ({ ...current, ...changes }));
        setDirty(true);
        setError("");
    };

    const requestClose = () => {
        if (saving) return;
        if (dirty && !window.confirm("Hay cambios sin guardar. ¿Deseas cerrar y descartarlos?")) {
            return;
        }
        onClose();
    };

    const addParameter = (parameterId: string) => {
        updateForm({ parameterIds: [...form.parameterIds, parameterId] });
    };

    const removeParameter = (parameterId: string) => {
        updateForm({
            parameterIds: form.parameterIds.filter((id) => id !== parameterId),
        });
    };

    const openNewParameter = () => {
        setEditingParameter(null);
        setParameterEditorOpen(true);
    };

    const openEditParameter = (parameter: Parameter) => {
        setEditingParameter(parameter);
        setParameterEditorOpen(true);
    };

    const saveParameter = async (parameter: Parameter) => {
        const saved = await onSaveParameter(parameter);
        setParameterList((current) => {
            const exists = current.some((item) => item.id === saved.id);
            return exists
                ? current.map((item) => (item.id === saved.id ? saved : item))
                : [saved, ...current];
        });
        if (!form.parameterIds.includes(saved.id)) {
            setForm((current) => ({
                ...current,
                parameterIds: [...current.parameterIds, saved.id],
            }));
        }
        setDirty(true);
        setParameterEditorOpen(false);
        setEditingParameter(null);
        return saved;
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError("");

        const name = form.name.trim();
        const price = Number(form.price);
        const maxReportHours = Number(form.maxReportHours);

        if (!name) {
            setError("El nombre del examen es obligatorio.");
            return;
        }
        if (!form.testTypeId || !examTypes.some((type) => type.id === form.testTypeId && type.status === "active")) {
            setError("Selecciona un tipo de prueba activo.");
            return;
        }
        if (form.price.trim() === "" || !Number.isFinite(price) || price < 0) {
            setError("Ingresa un precio válido, igual o mayor que cero.");
            return;
        }
        if (form.maxReportHours.trim() === "" || !Number.isInteger(maxReportHours) || maxReportHours < 0) {
            setError("Ingresa un lapso válido en horas, igual o mayor que cero.");
            return;
        }
        if (form.speciesIds.length === 0) {
            setError("Selecciona al menos una especie relacionada.");
            return;
        }
        if (form.parameterIds.length === 0) {
            setError("Asocia al menos un parámetro al examen.");
            return;
        }
        if (form.reportType === "external" && !form.externalLab.trim()) {
            setError("Indica el laboratorio externo para este tipo de informe.");
            return;
        }

        const uniqueParameterIds = Array.from(new Set(form.parameterIds));
        const uniqueSpeciesIds = Array.from(new Set(form.speciesIds));

        const payload: ExamWritePayload = {
            name,
            testTypeId: form.testTypeId,
            price,
            interpretation: form.interpretation.trim(),
            parameterIds: uniqueParameterIds,
            speciesIds: uniqueSpeciesIds,
            reportType: form.reportType,
            maxReportHours,
            externalLab: form.externalLab.trim(),
            requiresIca: form.requiresIca,
            status: form.status,
        };

        try {
            await onSave(payload);
        } catch (saveError) {
            setError(getErrorMessage(saveError));
        }
    };

    return(
        <>
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101a2d]/55 p-2 backdrop-blur-[2px] sm:p-5" role="presentation" onMouseDown={(event) => {if(event.target === event.currentTarget) requestClose();}}>
                <section role="dialog" aria-modal="true" aria-labelledby="exam-form-title" className="flex max-h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
                    <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-7">
                        <div>
                            <p className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2BB5C3]">
                                Catálogo de laboratorio
                            </p>
                            <h2 id="exam-form-title" className="text-lg font-extrabold text-[#1B2B4B]">
                                {exam ? "Editar examen" : "Agregar examen"}
                            </h2>
                        </div>

                        <button type="button" aria-label="Cerrar formulario" disabled={saving} onClick={requestClose} className="rounded-xl p-2 text-[#73819A] hover:bg-slate-100 disabled:opacity-50">
                            <X size={19}/>
                        </button>
                    </header>

                    <form onSubmit={(event) => void handleSubmit(event)} className="flex min-h-0 flex-1 flex-col">
                        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
                            <section>
                                <h3 className="mb-3 text-xs font-extrabold text-[#1B2B4B]">Información del examen</h3>
                                <div className="grid gap-4 md:grid-cols-2">
                                    <div>
                                        <label htmlFor="exam-name" className={labelClass}>Nombre *</label>
                                        <input id="exam-name" autoFocus value={form.name} onChange={(event) => updateForm({ name: event.target.validationMessage })} maxLength={160} placeholder="Ej. Perfil renal" className={inputClass} />
                                    </div>

                                    <div>
                                        <label htmlFor="exam-type" className={labelClass}>Tipo de prueba *</label>
                                        <div className="flex gap-2">
                                            <select id="exam-type" value={form.testTypeId} onChange={(event) => updateForm({ testTypeId: event.target.value })} className={inputClass}>
                                                <option value="">Selecciona un tipo</option>
                                                {examTypes
                                                    .filter((type) => type.status === "active")
                                                    .map((type) => (
                                                        <option key={type.id} value={type.id}>{type.name}</option>
                                                    ))}
                                            </select>
                                        </div>
                                    </div>

                                    <div>
                                        <label htmlFor="exam-price" className={labelClass}>Precio (COP) *</label>
                                        <input id="exam-price" type="number" min="0" step="1" value={form.price} onChange={(event) => updateForm({ price: event.target.value })} placeholder="Ej. 45000" className={inputClass} />
                                        {form.price !== "" && Number.isFinite(Number(form.price)) && (
                                            <p className="mt-1 text-[10px] text-[#8290A5]">
                                                {new Intl.NumberFormat("es-CO", {
                                                    style: "currency",
                                                    currency: "COP",
                                                    maximumFractionDigits: 0,
                                                }).format(Number(form.price))}
                                            </p>
                                        )}
                                    </div>

                                    <div>
                                        <label htmlFor="exam-report-type" className={labelClass}>Tipo de informe *</label>
                                        <select id="exam-report-type" value={form.reportType} onChange={(event) => updateForm({ reportType: event.target.value as ExamReportType })} className={inputClass}>
                                            <option value="standard">Estándar</option>
                                            <option value="interpreted">Interpretado</option>
                                            <option value="external">Externo</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label htmlFor="exam-hours" className={labelClass}>Lapso máximo de reporte (horas) *</label>
                                        <input id="exam-hours" type="number" min="0" step="1" value={form.maxReportHours} onChange={(event) => updateForm({ maxReportHours: event.target.value })} placeholder="Ej. 24" className={inputClass} />
                                    </div>

                                    <div>
                                        <label htmlFor="exam-external-lab" className={labelClass}>Laboratorio externo{form.reportType === "external" ? " *" : ""}</label>
                                        <input id="exam-external-lab" value={form.externalLab} onChange={(event) => updateForm({ externalLab: event.target.value })} maxLength={160} placeholder="Nombre del laboratorio" className={inputClass} />
                                    </div>

                                    <div className="md:col-span-2">
                                        <label htmlFor="exam-interpretation" className={labelClass}>Interpretación</label>
                                        <textarea id="exam-interpretation" rows={3} value={form.interpretation} onChange={(event) => updateForm({ interpretation: event.target.value })} placeholder="Descripción o guía de interpretación..." className={inputClass}/>
                                    </div>

                                    <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-amber-50 px-3 py-3 text-xs font-semibold text-amber-900 md:col-span-2">
                                        <input type="checkbox" checked={form.requiresIca} onChange={(event) => updateForm({ requiresIca: event.target.checked })} className="h-4 w-4 accent-[#2BB5C3]" />
                                        Este examen requiere inspección ICA
                                    </label>
                                </div>
                            </section>

                            <section className="rounded-2xl border border-slate-100 p-4 sm:p-5">
                                <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                        <h3 className="text-xs font-extrabold text-[#1B2B4B]">Especies relacionadas *</h3>
                                        <p className="mt-1 text-[11px] text-[#8290A5]">
                                            Selecciona las especies para las que se ofrece este examen.
                                        </p>
                                    </div>
                                    <button type="button" onClick={onManageSpecies} className="rounded-lg border border-[#2BB5C3]/40 px-3 py-2 text-[11px] font-bold text-[#168f9b] hover:bg-[#EAF9FB]">
                                        Administrar especies
                                    </button>
                                </div>

                                {species.length === 0 ? (
                                    <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                                        No hay especies registradas. Agrégalas desde “Administrar especies”.
                                    </p>
                                ): (
                                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                        {species.map((item) => (
                                            <label key={item.id} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-xs transition ${ form.speciesIds.includes(item.id) ? "border-[#2BB5C3] bg-[#EAF9FB] text-[#1B2B4B]" : "border-slate-100 bg-white text-[#52617A] hover:border-slate-300"}`}>
                                                <input type="checkbox" checked={form.speciesIds.includes(item.id)} onChange={(event) => {const speciesIds = event.target.checked ? [...form.speciesIds, item.id] : form.speciesIds.filter((id) => id !== item.id); updateForm({ speciesIds })}} className="accent-[#2BB5C3]" />
                                                <span className="font-semibold">{item.name}</span>
                                            </label>
                                        ))}
                                    </div>
                                )}
                            </section>

                            <section className="rounded-2xl border border-slate-100 p-4 sm:p-5">
                                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                        <h3 className="text-xs font-extrabold text-[#1B2B4B]">Parámetros del examen *</h3>
                                        <p className="mt-1 text-[11px] text-[#8290A5]">
                                            Reutiliza parámetros existentes o crea uno nuevo para compartirlo con otros exámenes.
                                        </p>
                                    </div>
                                    <button type="button" onClick={openNewParameter} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#EAF9FB] px-3 py-2 text-[11px] font-bold text-[#168f9b] hover:bg-[#dcf4f6]">
                                        <Plus size={14}/>
                                        Agregar parámetro
                                    </button>
                                </div>

                                <label className="relative mb-3 block">
                                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8B98AD]"/>
                                    <input value={parameterSearch} onChange={(event) => setParameterSearch(event.target.value)} placeholder="Buscar parámetros disponibles..." className={`${inputClass} pl-9`} />
                                </label>

                                {availableParameters.length > 0 && (
                                    <div className="mb-4 flex flex-wrap gap-2">
                                        {availableParameters.map((parameter) => (
                                            <button key={parameter.id} type="button" onClick={() => addParameter(parameter.id)} className="rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-[#52617A] hover:border-[#2BB5C3] hover:bg-[#EAF9FB] hover:text-[#168f9b]">
                                                + {parameter.name}
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {selectedParameters.length === 0 ? (
                                    <div className="rounded-xl border border-dashed border-slate-200 py-7 text-center text-xs text-[#8B98AD]">
                                        Todavía no hay parámetros asociados.
                                    </div>
                                ): (
                                    <div className="space-y-2">
                                        {selectedParameters.map((parameter, index) => (
                                            <div key={parameter.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3">
                                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF9FB] text-[#239eaa]">
                                                    <Beaker size={15}/>
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-xs font-bold text-[#1B2B4B]">
                                                        {index + 1}. {parameter.name}
                                                    </p>
                                                    <p className="mt-0.5 text-[10px] text-[#8290A5]">
                                                        {parameter.unit || "Sin unidad"} · {parameter.species.length} especie(s) configurada(s)
                                                    </p>
                                                </div>
                                                <button type="button" onClick={() => openEditParameter(parameter)} className="rounded-lg px-2 py-1.5 text-[10px] font-bold text-[#168f9b] hover:bg-[#EAF9FB]">
                                                    Configurar
                                                </button>
                                                <button type="button" aria-label={`Quitar ${parameter.name} del examen`} onClick={() => removeParameter(parameter.id)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50">
                                                    <Trash2 size={14}/>
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </section>

                            <div>
                                <label htmlFor="exam-status" className={labelClass}>Estado</label>
                                <select id="exam-status" value={form.status} onChange={(event) => updateForm({ status: event.target.value as ExamStatus })} className={inputClass}>
                                    <option value="active">Activo</option>
                                    <option value="inactive">Inactivo</option>
                                </select>
                            </div>

                            {error && (
                                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">
                                    {error}
                                </p>
                            )}
                        </div>

                        <footer className="flex flex-col-reverse justify-between gap-2 border-t border-slate-100 bg-white px-5 py-4 sm:flex-row sm:items-center sm:px-7">
                            <p className="text-[10px] text-[#8B98AD]">* Campos obligatorios</p>
                            <div className="flex justify-end gap-2">
                                <button type="button" disabled={saving} onClick={requestClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-[#52617A] hover:bg-slate-50 disabled:opacity-50">
                                    Cancelar
                                </button>
                                <button type="submit" disabled={saving} className="rounded-xl bg-[#1B2B4B] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#263b62] disabled:opacity-60">
                                    {saving ? "Guardando..." : exam ? "Guardar cambios" : "Guardar examen"}
                                </button>
                            </div>
                        </footer>
                    </form>
                </section>
            </div>

            {parameterEditorOpen && (
                <ParameterEditorModal parameter={editingParameter} species={species} onClose={() => {setParameterEditorOpen(false); setEditingParameter(null);}} onSave={saveParameter}/>
            )}
        </>
    )
}