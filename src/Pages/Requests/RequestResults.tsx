import { useEffect, useMemo, useState, type FormEvent } from "react";
import { requestApi } from "../../api/requests";
import type { Exam } from "../../types/exams";
import type { LaboratoryRequest, RequestPatient } from "../../types/requests";
import type {
    RequestResultAnalysis,
    RequestResultData,
    RequestResultEntry,
    RequestResultVersion,
} from "../../types/requestResults";
import logoIrvet from "../../assets/logo_irvet.jpeg";
import { Printer, RefreshCw, X } from "lucide-react";

interface RequestResultsProps {
    request: LaboratoryRequest;
    exams: Exam[];
    onClose: () => void;
}

const INPUT_CLASS =
    "w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-[#1B2B4B] outline-none focus:border-[#2BB5C3] disabled:bg-slate-100";

function entryKey(entry: Pick<RequestResultEntry, "patientId" | "examId" | "parameterId">): string {
    return JSON.stringify([entry.patientId, entry.examId, entry.parameterId]);
}

function localDateTime(value: string): string {
    const date = value ? new Date(value) : new Date();
    if (Number.isNaN(date.getTime())) return "";
    return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
        .toISOString()
        .slice(0, 16);
}

function buildInitialData(request: LaboratoryRequest, exams: Exam[]): RequestResultData {
    const byId = new Map(exams.map((exam) => [exam.id, exam]));
    const patientExams = request.patients.flatMap((patient) =>
        patient.exams.flatMap((requested) => {
            const exam = byId.get(requested.examId);
            return exam ? [{ patient, exam }] : [];
        }),
    );
    const examIds = [...new Set(patientExams.map(({ exam }) => exam.id))];

    return {
        requestId: request.id,
        caseCode: request.code,
        resultDate: localDateTime(""),
        notes: "",
        analyses: examIds.map((examId) => ({
            examId,
            analyst: "",
            analyzedAt: localDateTime(""),
            lot: "",
        })),
        entries: patientExams.flatMap(({ patient, exam }) =>
            exam.parameters
                .filter((parameter) => parameter.status === "active" && parameter.displayType !== "title")
                .map((parameter) => ({
                    patientId: patient.id,
                    examId: exam.id,
                    parameterId: parameter.id,
                    value: "",
                    observations: "",
                })),
        ),
    };
}

function mergeSavedData(
    initial: RequestResultData,
    saved: RequestResultData,
): RequestResultData {
    const savedEntries = new Map(saved.entries.map((entry) => [entryKey(entry), entry]));
    const entries = initial.entries.map((entry) => savedEntries.get(entryKey(entry)) ?? entry);
    const savedAnalyses = new Map(saved.analyses.map((analysis) => [analysis.examId, analysis]));

    return {
        ...initial,
        ...saved,
        analyses: initial.analyses.map((analysis) => savedAnalyses.get(analysis.examId) ?? analysis),
        entries,
    };
}

function referenceFor(
    patient: RequestPatient,
    exam: Exam,
    parameterId: string,
): string {
    const parameter = exam.parameters.find((item) => item.id === parameterId);
    const ageMatch = patient.age.trim().match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
    const ageUnitInDays = (unit: string): number | null => {
        const normalized = unit.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("es");
        if (/^(a|ano|anos|year|years)$/.test(normalized)) return 365;
        if (/^(m|mes|meses|month|months)$/.test(normalized)) return 30;
        if (/^(d|dia|dias|day|days)$/.test(normalized)) return 1;
        return null;
    };
    const ageValue = ageMatch ? Number(ageMatch[1].replace(",", ".")) : Number.NaN;
    const patientAgeDays = ageMatch && ageMatch[2] && ageUnitInDays(ageMatch[2])
        ? ageValue * (ageUnitInDays(ageMatch[2]) ?? 1)
        : null;
    const reference = parameter?.references.find(
        (item) =>
            item.speciesId === patient.speciesId &&
            (item.sex === "any" ||
                (item.sex === "male" && patient.sex === "Macho") ||
                (item.sex === "female" && patient.sex === "Hembra")) &&
            (item.ageMin === null && item.ageMax === null ||
                patientAgeDays !== null &&
                ageUnitInDays(item.ageUnit) !== null &&
                patientAgeDays / (ageUnitInDays(item.ageUnit) ?? 1) >= (item.ageMin ?? Number.NEGATIVE_INFINITY) &&
                patientAgeDays / (ageUnitInDays(item.ageUnit) ?? 1) <= (item.ageMax ?? Number.POSITIVE_INFINITY)),
    );
    if (!reference) {
        const hasAgeReferences = parameter?.references.some(
            (item) => item.speciesId === patient.speciesId && (item.ageMin !== null || item.ageMax !== null),
        );
        if (hasAgeReferences && patientAgeDays === null) return "Ingrese edad para consultar la referencia";
        return "Sin referencia configurada";
    }
    if (reference.valueMin === null && reference.valueMax === null) {
        return reference.observations || "Sin referencia configurada";
    }

    const range = [reference.valueMin, reference.valueMax]
        .filter((value) => value !== null)
        .join(" - ");
    return `${range}${reference.unit ? ` ${reference.unit}` : ""}`;
}

function makePatientExamGroups(
    request: LaboratoryRequest,
    exams: Exam[],
): Array<{ exam: Exam; patients: RequestPatient[] }> {
    const examsById = new Map(exams.map((exam) => [exam.id, exam]));
    const groups = new Map<string, { exam: Exam; patients: Map<string, RequestPatient> }>();

    request.patients.forEach((patient) => {
        patient.exams.forEach((requestedExam) => {
            const exam = examsById.get(requestedExam.examId);
            if (!exam) return;
            const group = groups.get(exam.id) ?? { exam, patients: new Map() };
            group.patients.set(patient.id, patient);
            groups.set(exam.id, group);
        });
    });

    return [...groups.values()].map(({ exam, patients }) => ({
        exam,
        patients: [...patients.values()],
    }));
}

function formatDate(value: string): string {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? value
        : new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function RequestResults({ request, exams, onClose }: RequestResultsProps) {
    const [data, setData] = useState<RequestResultData>(() => buildInitialData(request, exams));
    const [history, setHistory] = useState<RequestResultVersion[]>([]);
    const [viewVersion, setViewVersion] = useState("current");
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [expandedExams, setExpandedExams] = useState<string[]>([]);

    const initialData = useMemo(() => buildInitialData(request, exams), [request, exams]);
    const groups = useMemo(() => makePatientExamGroups(request, exams), [request, exams]);
    const historicalVersion = history.find((item) => String(item.version) === viewVersion);
    const readOnly = viewVersion !== "current" || Boolean(request.isLocked);
    const displayData = historicalVersion?.data ?? data;

    useEffect(() => {
        let active = true;

        requestApi.getResults(request.id)
            .then((response) => {
                if (!active) return;
                setLoadFailed(false);
                setHistory(response.history);
                setData(response.current
                    ? mergeSavedData(initialData, response.current.data)
                    : initialData);
                setExpandedExams(groups.map(({ exam }) => exam.id));
            })
            .catch((loadError: unknown) => {
                if (active) {
                    setLoadFailed(true);
                    setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los resultados.");
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [groups, initialData, request.id]);

    const updateAnalysis = (examId: string, changes: Partial<RequestResultAnalysis>) => {
        setData((current) => ({
            ...current,
            analyses: current.analyses.map((analysis) =>
                analysis.examId === examId ? { ...analysis, ...changes } : analysis,
            ),
        }));
    };

    const updateEntry = (
        target: RequestResultEntry,
        changes: Partial<RequestResultEntry>,
    ) => {
        const key = entryKey(target);
        setData((current) => ({
            ...current,
            entries: current.entries.map((entry) =>
                entryKey(entry) === key ? { ...entry, ...changes } : entry,
            ),
        }));
    };

    const save = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError("");
        setNotice("");

        const groupsWithParameters = groups.filter(({ exam }) =>
            exam.parameters.some((parameter) => parameter.status === "active" && parameter.displayType !== "title"),
        );
        for (const { exam } of groupsWithParameters) {
            const analysis = data.analyses.find((item) => item.examId === exam.id);
            if (!analysis?.analyst.trim() || !analysis.analyzedAt) {
                setError(`Complete analista y fecha de análisis para ${exam.name}.`);
                return;
            }
        }

        for (const entry of data.entries) {
            const exam = exams.find((item) => item.id === entry.examId);
            const parameter = exam?.parameters.find((item) => item.id === entry.parameterId);
            if (parameter?.displayType === "numeric" && entry.value.trim() && !Number.isFinite(Number(entry.value))) {
                setError(`El resultado de "${parameter.name}" debe ser numérico.`);
                return;
            }
        }

        setSaving(true);
        try {
            const response = await requestApi.saveResults(data);
            setHistory((current) => [...current, response.result]);
            setData(response.result.data);
            setViewVersion("current");
            setNotice(response.message);
        } catch (saveError: unknown) {
            setError(saveError instanceof Error ? saveError.message : "No se pudieron guardar los resultados.");
        } finally {
            setSaving(false);
        }
    };

    const toggleExam = (examId: string) => {
        setExpandedExams((current) =>
            current.includes(examId)
                ? current.filter((id) => id !== examId)
                : [...current, examId],
        );
    };

    const printReport = () => window.print();
    const printWithWarning = () => {
        const incomplete =
            !displayData.resultDate ||
            displayData.entries.some((entry) => !entry.value.trim()) ||
            displayData.analyses.some((analysis) => !analysis.analyst.trim() || !analysis.analyzedAt);
        if (incomplete && !window.confirm("El informe tiene resultados o datos de análisis pendientes. ¿Desea imprimirlo de todas formas?")) {
            return;
        }
        printReport();
    };

    return (
        <div className="fixed inset-0 z-70 flex items-center justify-center bg-[#101A2D]/60 p-2 sm:p-5">
            <section className="flex max-h-[96vh] w-full max-w-375 flex-col overflow-hidden rounded-2xl bg-white shadow-2xl print:fixed print:inset-0 print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:shadow-none">
                <style>{`@media print { body * { visibility: hidden !important; } #request-results-report, #request-results-report * { visibility: visible !important; } #request-results-report { position: absolute !important; inset: 0 !important; width: 100% !important; padding: 18mm !important; } }`}</style>
                <header className="flex shrink-0 items-center justify-between bg-[#1B2B4B] px-5 py-4 text-white print:hidden">
                    <div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-[#7DE0E8]">Caso {request.code}</p>
                        <h2 className="text-lg font-extrabold">RESULTADO</h2>
                    </div>
                    <div className="flex items-center gap-2">
                        <button type="button" onClick={printWithWarning} disabled={loading || !history.length} className="flex items-center gap-2 rounded-lg bg-[#2BB5C3] px-3 py-2 text-sm font-bold disabled:opacity-50">
                            <Printer size={16} /> INFORME
                        </button>
                        <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-white/10" aria-label="Cerrar resultados"><X size={20} /></button>
                    </div>
                </header>

                <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
                    <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                        {error && <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
                        {notice && <div role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div>}
                        {loading ? (
                            <div className="flex min-h-48 items-center justify-center gap-2 text-sm font-semibold text-[#1B2B4B]"><RefreshCw size={16} className="animate-spin" />Cargando resultados...</div>
                        ) : (
                            <>
                            <div className="mb-3 flex gap-2 print:hidden">
                                <button type="button" onClick={() => setExpandedExams(groups.map(({ exam }) => exam.id))} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold">Expandir todo</button>
                                <button type="button" onClick={() => setExpandedExams([])} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold">Contraer todo</button>
                            </div>
                            <div id="request-results-report" className="space-y-5">
                                <div className="hidden items-center justify-between border-b-2 border-[#1B2B4B] pb-4 print:flex">
                                    <div className="flex items-center gap-3"><img src={logoIrvet} alt="IRVET" className="h-14 w-14 object-contain" /><div><b className="text-lg text-[#1B2B4B]">IRVET</b><div>Laboratorio Veterinario</div></div></div>
                                    <div className="text-right"><b className="text-xl">{request.code}</b><div>{formatDate(displayData.resultDate)}</div></div>
                                </div>
                                <section className="hidden grid-cols-2 gap-5 text-sm print:grid">
                                    <div><b>Cliente:</b> {request.clientName || "—"}<br /><b>Propietario:</b> {request.owner.fullName || "—"}<br /><b>Documento:</b> {request.owner.document || "—"}<br /><b>Contacto:</b> {request.owner.phone || request.owner.email || "—"}</div>
                                    <div><b>Profesional:</b> {request.professional.name || "—"}<br /><b>Tarjeta:</b> {request.professional.professionalCard || "—"}<br /><b>Especie:</b> {request.speciesName || "—"}<br /><b>Estado:</b> {request.status}</div>
                                </section>
                                <section className="grid gap-3 rounded-xl border border-slate-200 bg-[#F7F9FC] p-4 md:grid-cols-3 print:border-0 print:bg-white print:p-0">
                                    <label className="text-xs font-bold text-slate-500">FECHA DE RESULTADOS<input type="datetime-local" value={displayData.resultDate ? localDateTime(displayData.resultDate) : ""} onChange={(event) => setData((current) => ({ ...current, resultDate: event.target.value ? new Date(event.target.value).toISOString() : "" }))} disabled={readOnly} className={`${INPUT_CLASS} mt-1`} /></label>
                                    <label className="text-xs font-bold text-slate-500">CASO<input value={displayData.caseCode} disabled className={`${INPUT_CLASS} mt-1 bg-slate-100`} /></label>
                                    <label className="text-xs font-bold text-slate-500">NOTAS<input value={displayData.notes} onChange={(event) => setData((current) => ({ ...current, notes: event.target.value }))} disabled={readOnly} className={`${INPUT_CLASS} mt-1`} /></label>
                                </section>

                                {groups.length === 0 && <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">Esta solicitud no tiene exámenes asociados al catálogo cargado.</p>}
                                {groups.map(({ exam, patients }) => {
                                    const expanded = expandedExams.includes(exam.id);
                                    const analysis = displayData.analyses.find((item) => item.examId === exam.id);
                                    return (
                                        <section key={exam.id} className="overflow-hidden rounded-xl border border-[#AFC2D8]">
                                            <button type="button" onClick={() => toggleExam(exam.id)} className="flex w-full items-center justify-between bg-[#DCEBFA] px-4 py-3 text-left font-extrabold text-[#1B2B4B] print:bg-white">
                                                <span>{exam.name}</span><span className="text-xs print:hidden">{expanded ? "Contraer" : "Expandir"}</span>
                                            </button>
                                            {expanded && (
                                                <div className="space-y-4 p-4">
                                                    <div className="grid gap-3 md:grid-cols-3 print:grid-cols-3">
                                                        <label className="text-xs font-bold text-slate-500">ANALISTA<input value={analysis?.analyst ?? ""} onChange={(event) => updateAnalysis(exam.id, { analyst: event.target.value })} disabled={readOnly} className={`${INPUT_CLASS} mt-1`} /></label>
                                                        <label className="text-xs font-bold text-slate-500">FECHA DE ANÁLISIS<input type="datetime-local" value={analysis?.analyzedAt ? localDateTime(analysis.analyzedAt) : ""} onChange={(event) => updateAnalysis(exam.id, { analyzedAt: event.target.value ? new Date(event.target.value).toISOString() : "" })} disabled={readOnly} className={`${INPUT_CLASS} mt-1`} /></label>
                                                        <label className="text-xs font-bold text-slate-500">LOTE<input value={analysis?.lot ?? ""} onChange={(event) => updateAnalysis(exam.id, { lot: event.target.value })} disabled={readOnly} className={`${INPUT_CLASS} mt-1`} /></label>
                                                    </div>
                                                    {patients.map((patient, index) => (
                                                        <div key={`${exam.id}:${patient.id}`} className="overflow-x-auto rounded-lg border border-slate-200">
                                                            <table className="w-full min-w-212.5 text-left text-sm">
                                                                <thead className="bg-[#F7F9FC] text-[10px] uppercase tracking-wide text-[#6B7A99]">
                                                                    <tr><th className="px-3 py-2">N.º</th><th className="px-3 py-2">Identificación / paciente</th><th className="px-3 py-2">Raza</th><th className="px-3 py-2">Sexo</th><th className="px-3 py-2">Edad</th><th className="px-3 py-2">Parámetro</th><th className="px-3 py-2">Resultado</th><th className="px-3 py-2">Unidad / referencia</th><th className="px-3 py-2">Observaciones</th></tr>
                                                                </thead>
                                                                <tbody>
                                                                    {exam.parameters.filter((parameter) => parameter.status === "active" && parameter.displayType !== "title").map((parameter) => {
                                                                        const target = displayData.entries.find((entry) => entry.patientId === patient.id && entry.examId === exam.id && entry.parameterId === parameter.id);
                                                                        if (!target) return null;
                                                                        const numeric = parameter.displayType === "numeric";
                                                                        return <tr key={parameter.id} className="border-t border-slate-100"><td className="px-3 py-2">{index + 1}</td><td className="px-3 py-2">{patient.identification || patient.name || "—"}</td><td className="px-3 py-2">{patient.breed || "—"}</td><td className="px-3 py-2">{patient.sex}</td><td className="px-3 py-2">{patient.age || "—"}</td><td className="px-3 py-2 font-semibold">{parameter.name}</td><td className="px-3 py-2"><input type={numeric ? "number" : "text"} step={numeric ? "any" : undefined} value={target.value} disabled={readOnly} onChange={(event) => updateEntry(target, { value: event.target.value })} className={`${INPUT_CLASS} min-w-28`} /></td><td className="px-3 py-2 text-xs">{parameter.unit || "—"}<div className="text-slate-500">{referenceFor(patient, exam, parameter.id)}</div></td><td className="px-3 py-2"><input value={target.observations} disabled={readOnly} onChange={(event) => updateEntry(target, { observations: event.target.value })} className={INPUT_CLASS} /></td></tr>;
                                                                    })}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </section>
                                    );
                                })}
                                <section className="rounded-xl border border-slate-200 p-4">
                                    <h3 className="mb-2 font-extrabold text-[#1B2B4B]">Pacientes incluidos</h3>
                                    <div className="overflow-x-auto">
                                        <table className="w-full min-w-160 text-left text-sm">
                                            <thead><tr className="border-b border-slate-300 text-xs uppercase text-slate-500"><th className="p-2">Paciente / ID</th><th className="p-2">Especie / raza</th><th className="p-2">Sexo / edad</th><th className="p-2">Exámenes / muestras</th></tr></thead>
                                            <tbody>{request.patients.map((patient) => <tr key={patient.id} className="border-b border-slate-100"><td className="p-2">{patient.name || "—"}<div>{patient.identification || "—"}{patient.chip ? ` · Chip ${patient.chip}` : ""}</div></td><td className="p-2">{patient.speciesName || request.speciesName || "—"} / {patient.breed || "—"}</td><td className="p-2">{patient.sex} / {patient.age || "—"}</td><td className="p-2">{patient.exams.map((exam) => `${exam.name} (${exam.sampleType})`).join(", ") || "—"}</td></tr>)}</tbody>
                                        </table>
                                    </div>
                                </section>
                            </div>
                            </>
                        )}
                    </div>
                    <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 print:hidden">
                        <label className="text-xs font-bold text-slate-600">HISTORIAL
                            <select value={viewVersion} onChange={(event) => setViewVersion(event.target.value)} className="ml-2 rounded-lg border border-slate-200 px-2 py-2">
                                <option value="current">Versión actual</option>
                                {history.map((item) => <option key={item.version} value={String(item.version)}>v{item.version} · {formatDate(item.createdAt)} · {item.createdBy}</option>)}
                            </select>
                        </label>
                        <button type="submit" disabled={saving || loading || loadFailed || readOnly || groups.length === 0} className="rounded-xl bg-[#2BB5C3] px-7 py-2.5 text-sm font-extrabold text-white disabled:opacity-50">{saving ? "GUARDANDO..." : "GUARDAR RESULTADOS"}</button>
                    </footer>
                </form>
            </section>
        </div>
    );
}
