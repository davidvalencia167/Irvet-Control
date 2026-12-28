import { useMemo, useState } from "react";
import type { LaboratoryRequest } from "../../types/requests";
import { FlaskConical, Plus, Printer, RefreshCw, Search, Trash2 } from "lucide-react";


interface RequestsListProps {
    requests: LaboratoryRequest[];
    busy: boolean;
    onAdd: () => void;
    onEdit: (request: LaboratoryRequest) => void;
    onPrint: (request: LaboratoryRequest) => void;
    onResults: (request: LaboratoryRequest) => void;
    onDelete: (requests: LaboratoryRequest[]) => Promise<void>;
    onRefresh: () => void;
}

type Filters = {
    entryDate: string;
    code: string;
    client: string;
    status: string;
    species: string;
    additional: string;
};
type SortColumn = keyof Filters;
type SortDirection = "asc" | "desc";

const EMPTY_FILTERS: Filters = {
    entryDate: "",
    code: "",
    client: "",
    status: "",
    species: "",
    additional: "",
};

const PAGE_OPTIONS = [10, 25, 50, 100];

function contains(value: string, filter: string): boolean {
    return value
        .toLocaleLowerCase("es")
        .includes(filter.trim().toLocaleLowerCase("es"));
}

function formatDateTime(value: string): string {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat("es-CO", {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(date);
}

export default function RequestsList({requests, busy, onAdd, onEdit, onPrint, onResults, onDelete, onRefresh,}: RequestsListProps) {
    const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [globalSearch, setGlobalSearch] = useState("");
    const [sortColumn, setSortColumn] = useState<SortColumn>("entryDate");
    const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

    const filteredRequests = useMemo(() => {
        const normalizedSearch = globalSearch
            .trim()
            .toLocaleLowerCase("es");
        
        return requests.filter((request) => {
            const additional = request.patients
                .map((patient) => `${patient.identification} ${patient.chip} ${patient.name} ${patient.sampleType}`,)
                .join(" ");
            
            const globalMatch =
                !normalizedSearch ||
                [
                    request.code,
                    request.clientName,
                    request.status,
                    request.speciesName,
                    additional,
                ].some((value) => 
                    value
                      .toLocaleLowerCase("es")
                      .includes(normalizedSearch),
                );

            return (
                globalMatch &&
                contains(formatDateTime(request.entryDate), filters.entryDate) &&
                contains(request.code, filters.code) &&
                contains(request.clientName, filters.client) &&
                contains(request.status, filters.status) &&
                contains(request.speciesName, filters.species) &&
                contains(additional, filters.additional)
            );
        }).sort((left, right) => {
            const valueFor = (request: LaboratoryRequest): string => {
                if (sortColumn === "entryDate") return request.entryDate;
                if (sortColumn === "code") return request.code;
                if (sortColumn === "client") return request.clientName;
                if (sortColumn === "status") return request.status;
                if (sortColumn === "species") return request.speciesName;
                return request.patients
                    .map((patient) => `${patient.identification} ${patient.chip} ${patient.name} ${patient.sampleType}`)
                    .join(" ");
            };
            const comparison = sortColumn === "entryDate"
                ? (Date.parse(valueFor(left)) || 0) - (Date.parse(valueFor(right)) || 0)
                : valueFor(left).localeCompare(valueFor(right), "es", { numeric: true, sensitivity: "base" });
            return sortDirection === "asc" ? comparison : -comparison;
        });
    }, [filters, globalSearch, requests, sortColumn, sortDirection]);

    const pageCount = Math.max(1, Math.ceil(filteredRequests.length / pageSize));

    const currentPage = Math.min(page, pageCount);

    const visibleRequests = filteredRequests.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    const selectedRequests = requests.filter((request) => selectedIds.includes(request.id));

    const visibleIds = visibleRequests.map((request) => request.id);

    const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

    const updateFilter = (key: keyof Filters, value: string) => {
        setFilters((current) => ({ ...current, [key]: value }));
        setPage(1);
    };

    const toggleVisible = () => {
        setSelectedIds((curent) => allVisibleSelected ? curent.filter((id) => !visibleIds.includes(id)) : Array.from(new Set([...curent, ...visibleIds]),),);
    };

    const statusStyle = (status: LaboratoryRequest["status"]) => {
        if (status === "Completada") {
            return "bg-emerald-100 text-emerald-700";
        }

        if (status === "En proceso") {
            return "bg-sky-100 text-sky-700";
        }

        if (status === "Anulada") {
            return "bg-rose-100 text-rose-700";
        }

        return "bg-amber-100 text-amber-700";
    };

    const rowStyle = (request: LaboratoryRequest) => {
        if (request.status === "Anulada") return "bg-rose-50";
        if (request.status === "En proceso") return "bg-yellow-100";
        if (request.status === "Pendiente") return "bg-yellow-50";
        return "";
    };

    const changeSort = (column: SortColumn) => {
        if (sortColumn === column) {
            setSortDirection((current) => current === "asc" ? "desc" : "asc");
        } else {
            setSortColumn(column);
            setSortDirection("asc");
        }
    };

    const sortableHeading = (label: string, column: SortColumn) => (
        <button type="button" onClick={() => changeSort(column)} className="text-left hover:text-[#1B2B4B]">
            {label}{sortColumn === column ? (sortDirection === "asc" ? " ▲" : " ▼") : ""}
        </button>
    );

    const deleteSelected = () => {
        if (selectedRequests.length === 0) return;
        void onDelete(selectedRequests);
    };

    return(
        <section className="space-y-4">
            <div className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2BB5C3]">Laboratorio veterinario</p>
                    <h2 className="text-xl font-extrabold text-[#1B2B4B]">Solicitudes</h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
                        <input value={globalSearch} onChange={(event) => { setGlobalSearch(event.target.value); setPage(1);}} placeholder="Buscar solicitudes..." className="rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#2BB5C3]" />
                    </div>

                    <button type="button" onClick={onAdd} disabled={busy} className="flex items-center gap-2 rounded-xl bg-[#2BB5C3] px-4 py-2 text-sm font-bold text-white shadow-sm disabled:opacity-50">
                        <Plus size={16}/>
                        Agregar Solicitud
                    </button>

                    <button type="button" onClick={deleteSelected} disabled={busy || selectedRequests.length === 0} className="flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-40">
                        <Trash2 size={16}/>
                        Borrar Solicitud
                    </button>

                    <button type="button" onClick={onRefresh} disabled={busy} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-[#1B2B4B] disabled:opacity-50" title="Actualizar listado">
                        <RefreshCw size={16}/>
                    </button>
                </div>
            </div>

            <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-275 border-collapse text-left">
                        <thead>
                            <tr className="border-b border-slate-200 bg-[#F7F9FC] text-[11px] uppercase tracking-wide text-[#6B7A99]">
                                <th className="w-12 px-3 py-3">
                                    <input type="checkbox" checked={allVisibleSelected} onChange={toggleVisible} />
                                </th>
                                <th className="px-3 py-3">{sortableHeading("Fecha de ingreso", "entryDate")}</th>
                                <th className="px-3 py-3">{sortableHeading("Código", "code")}</th>
                                <th className="px-3 py-3">{sortableHeading("Cliente", "client")}</th>
                                <th className="px-3 py-3">{sortableHeading("Estado", "status")}</th>
                                <th className="px-3 py-3">{sortableHeading("Especie", "species")}</th>
                                <th className="px-3 py-3">{sortableHeading("Pacientes / muestras", "additional")}</th>
                                <th className="px-3 py-3">Acciones</th>
                            </tr>

                            <tr className="border-b border-slate-100">
                                <th/>
                                <th className="px-2 py-2">
                                    <input value={filters.entryDate} onChange={(event) => updateFilter("entryDate", event.target.value)} className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs" placeholder="Filtrar" />
                                </th>
                                <th className="px-2 py-2">
                                    <input value={filters.code} onChange={(event) => updateFilter("code", event.target.value)} className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs" placeholder="Filtrar" />
                                </th>
                                <th className="px-2 py-2">
                                    <input value={filters.client} onChange={(event) => updateFilter("client", event.target.value)} className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs" placeholder="Filtrar" />
                                </th>
                                <th className="px-2 py-2">
                                    <input value={filters.status} onChange={(event) => updateFilter("status", event.target.value)} className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs" placeholder="Filtrar" />
                                </th>
                                <th className="px-2 py-2">
                                    <input value={filters.species} onChange={(event) => updateFilter("species", event.target.value)} className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs" placeholder="Filtrar" />
                                </th>
                                <th className="px-2 py-2">
                                    <input value={filters.additional} onChange={(event) => updateFilter("additional", event.target.value)} className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs" placeholder="Filtrar" />
                                </th>
                                <th/>
                            </tr>
                        </thead>

                        <tbody>
                            {visibleRequests.map((request) => (
                                <tr key={request.id} onDoubleClick={() => onEdit(request)} className={`cursor-pointer border-b border-slate-100 text-sm text-[#24324A] hover:brightness-[0.98] ${rowStyle(request)}`}>
                                    <td className="px-3 py-3">
                                        <input type="checkbox" checked={selectedIds.includes(request.id)} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...current, request.id] : current.filter((id) => id !== request.id))} />
                                    </td>
                                    <td className="px-3 py-3">
                                        {formatDateTime(request.entryDate)}
                                    </td>
                                    <td className="px-3 py-3 font-bold text-[#1B2B4B]" onClick={() => onEdit(request)}>{request.code}</td>
                                    <td className="px-3 py-3">{request.clientName || "—"}</td>
                                    <td className="px-3 py-3">
                                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusStyle(request.status,)}`}>
                                            {request.status}
                                        </span>
                                    </td>
                                    <td className="px-3 py-3">{request.speciesName || "—"}</td>
                                    <td className="px-3 py-3">
                                        {request.patients.length === 0 ? (
                                            <span className="text-slate-400">Sin pacientes</span>
                                        ) : (
                                            <div className="space-y-1">
                                                {request.patients.slice(0, 3).map((patient) => (
                                                    <div key={patient.id}>
                                                        {patient.name || patient.identification || "Paciente"}{" "}
                                                        · {patient.sampleType}
                                                    </div>
                                                ))}
                                                {request.patients.length > 3 && (
                                                    <div className="text-xs text-slate-500">
                                                        +{request.patients.length - 3} más
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-3 py-3">
                                        <button type="button" onClick={() => onResults(request)} title="Abrir resultados" className="rounded-lg p-2 text-[#2BB5C3] hover:bg-slate-100">
                                            <FlaskConical size={16}/>
                                        </button>
                                        <button type="button" onClick={() => onPrint(request)} title="Hoja de trabajo" className="rounded-lg p-2 text-[#1B2B4B] hover:bg-slate-100">
                                            <Printer size={16}/>
                                        </button>
                                    </td>
                                </tr>
                            ))}

                            {visibleRequests.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-500">
                                        No existen solicitudes con los filtros seleccionados.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        Total: <strong>{filteredRequests.length}</strong> registros
                    </div>

                    <div className="flex items-center gap-2">
                        <select value={pageSize} onChange={(event) => {setPageSize(Number(event.target.value)); setPage(1);}} className="rounded-lg border border-slate-200 px-2 py-1.5">
                            {PAGE_OPTIONS.map((option) => (
                                <option key={option} value={option}>
                                    {option} por página
                                </option>
                            ))}
                        </select>

                        <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={currentPage <= 1} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">
                            Anterior
                        </button>

                        <span>
                            Página {currentPage} de {pageCount}
                        </span>

                        <button type="button" disabled={currentPage >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">
                            Siguiente
                        </button>
                    </div>
                </div>
            </div>
        </section>
    );
}