import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Beaker,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  FlaskConical,
  Pencil,
  Plus,
  Search,
  Settings2,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../../api/resources";
import type {
  Parameter,
  ParameterAlert,
  ParameterAlertType,
  ParameterDisplayType,
  ParameterReference,
  ParameterSex,
  ParameterSpecies,
  Species,
} from "../../types/parameters";

type ParameterTab = "species" | "references" | "alerts";
type Notice = { type: "success" | "error"; message: string };

const DEMO_STORAGE_KEY = "irvet.parameters.demo.v1";
const PAGE_SIZE = 8;

const inputClass =
  "w-full rounded-xl border border-[rgba(27,43,75,0.12)] bg-[#F7F9FC] px-3 py-2.5 text-sm text-[#1B2B4B] outline-none transition focus:border-[#2BB5C3] focus:ring-2 focus:ring-[#2BB5C3]/15";
const labelClass =
  "mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#6B7A99]";

function createEmptyParameter(): Parameter {
  return {
    id: "",
    name: "",
    unit: "",
    showAsTitle: false,
    displayType: "numeric",
    species: [],
    references: [],
    alerts: [],
    technicalData: {
      parameterId: "",
      exam: "",
      equipment: "",
      processingMethod: "",
      sampleType: "",
      observations: "",
    },
    status: "active",
    createdAt: "",
    updatedAt: "",
  };
}

function isParameterList(value: unknown): value is Parameter[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        "id" in item &&
        typeof item.id === "string" &&
        "name" in item &&
        typeof item.name === "string",
    )
  );
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Ocurrió un error inesperado.";
}

function displayTypeLabel(type: ParameterDisplayType) {
  if (type === "title") return "Título";
  if (type === "text") return "Texto";
  return "Numérico";
}

function referenceSummary(parameter: Parameter) {
  if (parameter.references.length === 0) return "Sin referencias";
  const first = parameter.references[0];
  const speciesName =
    parameter.species.find((species) => species.id === first.speciesId)?.name ?? "Especie";
  const range =
    first.valueMin !== null && first.valueMax !== null
      ? `${first.valueMin} – ${first.valueMax} ${first.unit || parameter.unit}`.trim()
      : first.valueMin !== null
        ? `Desde ${first.valueMin} ${first.unit || parameter.unit}`.trim()
        : first.valueMax !== null
          ? `Hasta ${first.valueMax} ${first.unit || parameter.unit}`.trim()
          : "Rango por definir";
  return parameter.references.length > 1
    ? `${speciesName}: ${range} · +${parameter.references.length - 1}`
    : `${speciesName}: ${range}`;
}

function createId() {
  return crypto.randomUUID();
}

export default function Parameters() {
  const [parameters, setParameters] = useState<Parameter[]>([]);
  const [speciesCatalog, setSpeciesCatalog] = useState<Species[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [search, setSearch] = useState("");
  const [speciesFilter, setSpeciesFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingParameter, setEditingParameter] = useState<Parameter | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      try {
        const [parameterResult, speciesResult] = await Promise.allSettled([
          api.parameters(),
          api.species(),
        ]);
        if (!active) return;

        if (speciesResult.status === "fulfilled") {
          setSpeciesCatalog(speciesResult.value.species);
        } else {
          setNotice({
            type: "error",
            message: `No se pudo cargar el catálogo global de especies: ${getErrorMessage(speciesResult.reason)}`,
          });
        }

        if (parameterResult.status === "fulfilled") {
          setParameters(parameterResult.value.parameters);
          setIsDemo(false);
        } else {
          const error = parameterResult.reason;
          const isMissingEndpoint =
            error instanceof Error && error.message.includes("(HTTP 404)");

          if (isMissingEndpoint) {
            setIsDemo(true);
            try {
              const stored = window.localStorage.getItem(DEMO_STORAGE_KEY);
              if (stored) {
                const parsed: unknown = JSON.parse(stored);
                if (!isParameterList(parsed)) {
                  throw new Error("Los datos locales de demostración tienen un formato inválido.");
                }
                setParameters(parsed);
              }
            } catch (storageError) {
              setNotice({
                type: "error",
                message: `No se pudieron leer los datos de demostración: ${getErrorMessage(storageError)}`,
              });
            }
          } else {
            setNotice({
              type: "error",
              message: `No se pudieron cargar los parámetros: ${getErrorMessage(error)}`,
            });
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, []);

  const speciesOptions = useMemo(
    () =>
      Array.from(
        new Set(
          parameters.flatMap((parameter) => parameter.species.map((species) => species.name)),
        ),
      ).sort((a, b) => a.localeCompare(b, "es")),
    [parameters],
  );

  const filteredParameters = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("es");
    return parameters.filter((parameter) => {
      const matchesSearch =
        !normalizedSearch ||
        parameter.name.toLocaleLowerCase("es").includes(normalizedSearch) ||
        parameter.unit.toLocaleLowerCase("es").includes(normalizedSearch);
      const matchesSpecies =
        speciesFilter === "all" ||
        parameter.species.some((species) => species.name === speciesFilter);
      return matchesSearch && matchesSpecies;
    });
  }, [parameters, search, speciesFilter]);

  const pageCount = Math.max(1, Math.ceil(filteredParameters.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleParameters = filteredParameters.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const visibleIds = visibleParameters.map((parameter) => parameter.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const persistDemo = (nextParameters: Parameter[]) => {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(nextParameters));
    setParameters(nextParameters);
  };

  const openNewParameter = () => setEditingParameter(createEmptyParameter());

  const createGlobalSpecies = async (name: string, observations: string) => {
    const existing = speciesCatalog.find(
      (item) => item.name.trim().toLocaleLowerCase("es") === name.trim().toLocaleLowerCase("es"),
    );
    if (existing) return existing;

    if (isDemo) {
      const now = new Date().toISOString();
      const species: Species = {
        id: createId(),
        name,
        observations,
        createdAt: now,
        updatedAt: now,
      };
      setSpeciesCatalog((current) => [...current, species]);
      return species;
    }

    const result = await api.saveSpecies({ name, observations });
    setSpeciesCatalog((current) => [...current, result.species]);
    return result.species;
  };

  const saveParameter = async (draft: Parameter) => {
    const normalizedName = draft.name.trim().toLocaleLowerCase("es");
    if (
      parameters.some(
        (parameter) =>
          parameter.id !== draft.id &&
          parameter.name.trim().toLocaleLowerCase("es") === normalizedName,
      )
    ) {
      throw new Error("Ya existe un parámetro con ese nombre.");
    }

    if (
      draft.species.some(
        (item) => !speciesCatalog.some((globalSpecies) => globalSpecies.id === item.speciesId),
      )
    ) {
      throw new Error("Asocia cada especie desde el catálogo global antes de guardar.");
    }

    if (draft.references.some((reference) => !draft.species.some((item) => item.speciesId === reference.speciesId))) {
      throw new Error("Hay referencias asociadas a especies que ya no están configuradas.");
    }

    const now = new Date().toISOString();
    const id = draft.id || createId();
    const payload: Parameter = {
      ...draft,
      id,
      name: draft.name.trim(),
      unit: draft.unit.trim(),
      createdAt: draft.createdAt || now,
      updatedAt: now,
      species: draft.species.map((species) => ({ ...species, parameterId: id })),
      references: draft.references.map((reference) => ({ ...reference, parameterId: id })),
      alerts: draft.alerts.map((alert) => ({ ...alert, parameterId: id })),
      technicalData: { ...draft.technicalData, parameterId: id },
    };

    setSaving(true);
    try {
      if (isDemo) {
        const nextParameters = draft.id
          ? parameters.map((item) => (item.id === draft.id ? payload : item))
          : [payload, ...parameters];
        persistDemo(nextParameters);
      } else {
        const result = await api.saveParameter(payload, draft.id || undefined);
        setParameters((current) =>
          draft.id
            ? current.map((item) => (item.id === draft.id ? result.parameter : item))
            : [result.parameter, ...current],
        );
      }
      setEditingParameter(null);
      setSelectedIds([]);
      setNotice({
        type: "success",
        message: draft.id ? "Parámetro actualizado correctamente." : "Parámetro creado correctamente.",
      });
    } catch (error) {
      throw new Error(`No se pudo guardar el parámetro: ${getErrorMessage(error)}`);
    } finally {
      setSaving(false);
    }
  };

  const deleteParameters = async (ids: string[]) => {
    if (!ids.length) return;
    const subject = ids.length === 1 ? "este parámetro" : `estos ${ids.length} parámetros`;
    if (!window.confirm(`¿Estás seguro de que deseas eliminar ${subject}? Esta acción no se puede deshacer.`)) {
      return;
    }

    setSaving(true);
    try {
      if (isDemo) {
        persistDemo(parameters.filter((parameter) => !ids.includes(parameter.id)));
      } else {
        for (const id of ids) {
          await api.deleteParameter(id);
        }
        const result = await api.parameters();
        setParameters(result.parameters);
      }
      setSelectedIds([]);
      setNotice({
        type: "success",
        message: ids.length === 1 ? "Parámetro eliminado." : "Parámetros eliminados.",
      });
    } catch (error) {
      setNotice({
        type: "error",
        message: `No se pudo completar la eliminación: ${getErrorMessage(error)}`,
      });
      if (!isDemo) {
        try {
          const result = await api.parameters();
          setParameters(result.parameters);
        } catch (refreshError) {
          setNotice({
            type: "error",
            message: `La eliminación pudo quedar incompleta y no fue posible recargar los datos: ${getErrorMessage(refreshError)}`,
          });
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleSelected = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((selectedId) => selectedId !== id) : [...current, id],
    );
  };

  return (
    <section className="space-y-5 pb-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[#2BB5C3]">
            <Beaker size={17} />
            <span className="text-[10px] font-extrabold uppercase tracking-[0.18em]">
              Administración de laboratorio
            </span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1B2B4B]">Parámetros</h1>
          <p className="mt-1 text-sm text-[#6B7A99]">
            Configura unidades, rangos de referencia y alertas para los resultados.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewParameter}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2BB5C3] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#239eaa]"
        >
          <Plus size={17} />
          Agregar parámetro
        </button>
      </header>

      {isDemo && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          <CircleAlert size={18} className="mt-0.5 shrink-0" />
          <p className="text-xs leading-relaxed">
            <strong>Modo de demostración local.</strong> El endpoint de parámetros devolvió 404.
            Los cambios se guardan en este navegador y no se sincronizan con el servidor.
          </p>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          <span>{notice.message}</span>
          <button type="button" aria-label="Cerrar mensaje" onClick={() => setNotice(null)}>
            <X size={16} />
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-[rgba(27,43,75,0.07)] bg-white p-4 shadow-sm md:p-5">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row">
            <label className="relative block flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8B98AD]" />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Buscar por nombre o unidad..."
                className={`${inputClass} pl-9`}
                aria-label="Buscar parámetros"
              />
            </label>
            <select
              value={speciesFilter}
              onChange={(event) => {
                setSpeciesFilter(event.target.value);
                setPage(1);
              }}
              className={`${inputClass} sm:w-52`}
              aria-label="Filtrar por especie"
            >
              <option value="all">Todas las especies</option>
              {speciesOptions.map((species) => (
                <option key={species} value={species}>
                  {species}
                </option>
              ))}
            </select>
          </div>
          {selectedIds.length > 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void deleteParameters(selectedIds)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-100 disabled:opacity-50"
            >
              <Trash2 size={15} />
              Eliminar seleccionados ({selectedIds.length})
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-225 border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-100 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#8390A5]">
                <th className="w-10 px-2 py-3">
                  <input
                    type="checkbox"
                    aria-label="Seleccionar todos los parámetros visibles"
                    checked={allVisibleSelected}
                    onChange={() =>
                      setSelectedIds((current) =>
                        allVisibleSelected
                          ? current.filter((id) => !visibleIds.includes(id))
                          : Array.from(new Set([...current, ...visibleIds])),
                      )
                    }
                    className="accent-[#2BB5C3]"
                  />
                </th>
                <th className="px-3 py-3">Nombre del parámetro</th>
                <th className="px-3 py-3">Unidad</th>
                <th className="px-3 py-3">Visualización</th>
                <th className="px-3 py-3">Especies</th>
                <th className="px-3 py-3">Valores de referencia</th>
                <th className="px-3 py-3">Estado</th>
                <th className="px-3 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center text-sm text-[#6B7A99]">
                    Cargando parámetros...
                  </td>
                </tr>
              ) : visibleParameters.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center">
                    <FlaskConical size={28} className="mx-auto mb-2 text-slate-300" />
                    <p className="text-sm font-bold text-[#1B2B4B]">No hay parámetros para mostrar</p>
                    <p className="mt-1 text-xs text-[#8B98AD]">
                      Prueba otra búsqueda o agrega el primer parámetro.
                    </p>
                  </td>
                </tr>
              ) : (
                visibleParameters.map((parameter) => (
                  <tr key={parameter.id} className="transition hover:bg-slate-50/70">
                    <td className="px-2 py-4">
                      <input
                        type="checkbox"
                        aria-label={`Seleccionar ${parameter.name}`}
                        checked={selectedIds.includes(parameter.id)}
                        onChange={() => toggleSelected(parameter.id)}
                        className="accent-[#2BB5C3]"
                      />
                    </td>
                    <td className="px-3 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF9FB] text-[#239eaa]">
                          <Beaker size={17} />
                        </span>
                        <span>
                          <span className="block text-sm font-bold text-[#1B2B4B]">{parameter.name}</span>
                          {parameter.showAsTitle && (
                            <span className="mt-0.5 block text-[10px] font-semibold text-[#2BB5C3]">
                              Se muestra como título
                            </span>
                          )}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-4 text-sm text-[#52617A]">{parameter.unit || "—"}</td>
                    <td className="px-3 py-4 text-xs font-semibold text-[#52617A]">
                      {displayTypeLabel(parameter.displayType)}
                    </td>
                    <td className="px-3 py-4">
                      <div className="flex max-w-48 flex-wrap gap-1">
                        {parameter.species.length ? (
                          parameter.species.slice(0, 3).map((species) => (
                            <span
                              key={species.id}
                              className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-[#52617A]"
                            >
                              {species.name}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-[#9AA5B5]">Sin especies</span>
                        )}
                        {parameter.species.length > 3 && (
                          <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-[#52617A]">
                            +{parameter.species.length - 3}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="max-w-56 px-3 py-4 text-xs leading-relaxed text-[#52617A]">
                      {referenceSummary(parameter)}
                    </td>
                    <td className="px-3 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                          parameter.status === "active"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {parameter.status === "active" ? "Activo" : "Inactivo"}
                      </span>
                    </td>
                    <td className="px-3 py-4">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          title="Editar parámetro"
                          aria-label={`Editar ${parameter.name}`}
                          onClick={() => setEditingParameter(parameter)}
                          className="rounded-lg p-2 text-[#52617A] transition hover:bg-[#EAF9FB] hover:text-[#1999a6]"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          title="Eliminar parámetro"
                          aria-label={`Eliminar ${parameter.name}`}
                          onClick={() => void deleteParameters([parameter.id])}
                          className="rounded-lg p-2 text-rose-500 transition hover:bg-rose-50"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
          <p className="text-xs text-[#6B7A99]">
            {filteredParameters.length === 0
              ? "0 registros"
              : `Mostrando ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(
                  currentPage * PAGE_SIZE,
                  filteredParameters.length,
                )} de ${filteredParameters.length} registros`}
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              aria-label="Página anterior"
              disabled={currentPage <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className="rounded-lg border border-slate-200 p-2 text-[#52617A] disabled:opacity-40"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="min-w-20 text-center text-xs font-semibold text-[#52617A]">
              Página {currentPage} de {pageCount}
            </span>
            <button
              type="button"
              aria-label="Página siguiente"
              disabled={currentPage >= pageCount}
              onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
              className="rounded-lg border border-slate-200 p-2 text-[#52617A] disabled:opacity-40"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {editingParameter && (
        <ParameterDialog
          key={editingParameter.id || "new"}
          initialParameter={editingParameter}
          speciesCatalog={speciesCatalog}
          existingNames={parameters
            .filter((parameter) => parameter.id !== editingParameter.id)
            .map((parameter) => parameter.name)}
          saving={saving}
          onClose={() => setEditingParameter(null)}
          onSave={saveParameter}
          onCreateSpecies={createGlobalSpecies}
        />
      )}
    </section>
  );
}

interface ParameterDialogProps {
  initialParameter: Parameter;
  speciesCatalog: Species[];
  existingNames: string[];
  saving: boolean;
  onClose: () => void;
  onSave: (parameter: Parameter) => Promise<void>;
  onCreateSpecies: (name: string, observations: string) => Promise<Species>;
}

function ParameterDialog({
  initialParameter,
  speciesCatalog,
  existingNames,
  saving,
  onClose,
  onSave,
  onCreateSpecies,
}: ParameterDialogProps) {
  const [draft, setDraft] = useState<Parameter>(() => ({
    ...initialParameter,
    species: initialParameter.species.map((species) => ({ ...species })),
    references: initialParameter.references.map((reference) => ({ ...reference })),
    alerts: initialParameter.alerts.map((alert) => ({ ...alert })),
    technicalData: { ...initialParameter.technicalData },
  }));
  const [activeTab, setActiveTab] = useState<ParameterTab>("species");
  const [speciesSearch, setSpeciesSearch] = useState("");
  const [showSpeciesDialog, setShowSpeciesDialog] = useState(false);
  const [newSpeciesName, setNewSpeciesName] = useState("");
  const [newSpeciesObservations, setNewSpeciesObservations] = useState("");
  const [speciesSaving, setSpeciesSaving] = useState(false);
  const [technicalExpanded, setTechnicalExpanded] = useState(false);
  const [formError, setFormError] = useState("");

  const availableSpecies = speciesCatalog.filter(
    (species) =>
      species.name.toLocaleLowerCase("es").includes(speciesSearch.trim().toLocaleLowerCase("es")) &&
      !draft.species.some((item) => item.speciesId === species.id),
  );

  const updateDraft = (changes: Partial<Parameter>) => {
    setDraft((current) => ({ ...current, ...changes }));
  };

  const addSpecies = (globalSpecies: Species, observations = globalSpecies.observations) => {
    if (!globalSpecies.id) {
      setFormError("La especie no tiene un identificador global válido.");
      return;
    }
    if (draft.species.some((item) => item.speciesId === globalSpecies.id)) {
      setFormError("Esta especie ya está asociada al parámetro.");
      return;
    }
    const species: ParameterSpecies = {
      id: createId(),
      parameterId: draft.id,
      name: globalSpecies.name,
      observations,
      speciesId: globalSpecies.id,
      referenceText: "",
      alertText: "",
    };
    updateDraft({ species: [...draft.species, species] });
    setFormError("");
  };

  const removeSpecies = (associationId: string) => {
    const association = draft.species.find((species) => species.id === associationId);
    if (!association) return;
    const linkedReferences = draft.references.filter((reference) => reference.speciesId === association.speciesId);
    const shouldRemove = linkedReferences.length === 0
      ? true
      : window.confirm(
          `Esta especie tiene ${linkedReferences.length} referencia(s). Al quitarla también se eliminarán esas referencias. ¿Continuar?`,
        );
    if (!shouldRemove) return;
    updateDraft({
      species: draft.species.filter((species) => species.id !== associationId),
      references: draft.references.filter((reference) => reference.speciesId !== association.speciesId),
    });
  };

  const addReference = (speciesId?: string) => {
    if (draft.species.length === 0) {
      setFormError("Agrega una especie antes de configurar valores de referencia.");
      return;
    }
    const reference: ParameterReference = {
      id: createId(),
      parameterId: draft.id,
      speciesId: speciesId ?? draft.species[0].speciesId,
      ageMin: null,
      ageMax: null,
      ageUnit: "años",
      sex: "any",
      valueMin: null,
      valueMax: null,
      unit: draft.unit,
      observations: "",
    };
    updateDraft({ references: [...draft.references, reference] });
    setFormError("");
  };

  const updateReference = (id: string, changes: Partial<ParameterReference>) => {
    updateDraft({
      references: draft.references.map((reference) =>
        reference.id === id ? { ...reference, ...changes } : reference,
      ),
    });
  };

  const addAlert = () => {
    const alert: ParameterAlert = {
      id: createId(),
      parameterId: draft.id,
      valueMin: null,
      valueMax: null,
      type: "custom",
      description: "",
      observations: "",
    };
    updateDraft({ alerts: [...draft.alerts, alert] });
    setFormError("");
  };

  const updateAlert = (id: string, changes: Partial<ParameterAlert>) => {
    updateDraft({
      alerts: draft.alerts.map((alert) => (alert.id === id ? { ...alert, ...changes } : alert)),
    });
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    const name = draft.name.trim();
    if (!name) {
      setFormError("El nombre del parámetro es obligatorio.");
      return;
    }
    if (!draft.showAsTitle && !draft.unit.trim()) {
      setFormError("La unidad de medida es obligatoria.");
      return;
    }
    if (existingNames.some((existingName) => existingName.trim().toLocaleLowerCase("es") === name.toLocaleLowerCase("es"))) {
      setFormError("Ya existe un parámetro con ese nombre.");
      return;
    }
    if (
      draft.references.some(
        (reference) =>
          (reference.valueMin !== null &&
            reference.valueMax !== null &&
            reference.valueMin > reference.valueMax) ||
          (reference.ageMin !== null && reference.ageMax !== null && reference.ageMin > reference.ageMax),
      )
    ) {
      setFormError("Revisa los rangos: el valor mínimo no puede superar al máximo.");
      return;
    }
    if (draft.alerts.some((alert) => alert.valueMin !== null && alert.valueMax !== null && alert.valueMin > alert.valueMax)) {
      setFormError("En las alertas, el valor mínimo no puede superar al máximo.");
      return;
    }
    if (draft.alerts.some((alert) => !alert.description.trim())) {
      setFormError("Escribe una descripción para cada alerta configurada.");
      return;
    }

    try {
      await onSave({
        ...draft,
        name,
        unit: draft.unit.trim(),
        displayType: draft.showAsTitle ? "title" : draft.displayType,
      });
    } catch (error) {
      setFormError(getErrorMessage(error));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101a2d]/55 p-2 backdrop-blur-[2px] sm:p-5"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="parameter-dialog-title"
        className="flex max-h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-7">
          <div>
            <p className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2BB5C3]">
              Configuración de laboratorio
            </p>
            <h2 id="parameter-dialog-title" className="text-lg font-extrabold text-[#1B2B4B]">
              {draft.id ? "Editar parámetro" : "Agregar parámetro"}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Cerrar sin guardar"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl p-2 text-[#73819A] hover:bg-slate-100 disabled:opacity-50"
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={(event) => void handleSave(event)} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
            <section>
              <div className="mb-3 flex items-center gap-2">
                <ClipboardList size={16} className="text-[#2BB5C3]" />
                <h3 className="text-xs font-extrabold text-[#1B2B4B]">Información general</h3>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="parameter-name" className={labelClass}>Nombre del parámetro *</label>
                  <input
                    id="parameter-name"
                    autoFocus
                    value={draft.name}
                    onChange={(event) => updateDraft({ name: event.target.value })}
                    placeholder="Ej. Hematocrito"
                    className={inputClass}
                    maxLength={120}
                  />
                </div>
                <div>
                  <label htmlFor="parameter-unit" className={labelClass}>Unidad de medida</label>
                  <input
                    id="parameter-unit"
                    value={draft.unit}
                    onChange={(event) => updateDraft({ unit: event.target.value })}
                    placeholder="Ej. g/dL, %, mg/dL"
                    className={inputClass}
                    disabled={draft.showAsTitle}
                    maxLength={40}
                  />
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-3 rounded-xl bg-[#F7F9FC] p-3 sm:flex-row sm:items-center sm:justify-between">
                <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[#52617A]">
                  <input
                    type="checkbox"
                    checked={draft.showAsTitle}
                    onChange={(event) =>
                      updateDraft({
                        showAsTitle: event.target.checked,
                        displayType: event.target.checked ? "title" : "numeric",
                      })
                    }
                    className="h-4 w-4 accent-[#2BB5C3]"
                  />
                  Mostrar como título
                </label>
                {!draft.showAsTitle && (
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#52617A]">
                    Tipo de visualización
                    <select
                      value={draft.displayType}
                      onChange={(event) => updateDraft({ displayType: event.target.value as ParameterDisplayType })}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-[#2BB5C3]"
                    >
                      <option value="numeric">Numérico</option>
                      <option value="text">Texto</option>
                    </select>
                  </label>
                )}
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-100">
              <div className="flex gap-1 overflow-x-auto border-b border-slate-100 bg-slate-50/70 px-3 pt-2 sm:px-5">
                {([
                  ["species", "Especies", draft.species.length],
                ] as const).map(([tab, title, count]) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab);
                      setFormError("");
                    }}
                    className={`shrink-0 border-b-2 px-3 py-3 text-[11px] font-extrabold uppercase tracking-wide transition ${
                      activeTab === tab
                        ? "border-[#2BB5C3] text-[#1B2B4B]"
                        : "border-transparent text-[#8B98AD] hover:text-[#52617A]"
                    }`}
                  >
                    {title}
                    <span className="ml-1.5 rounded-full bg-slate-200/70 px-1.5 py-0.5 text-[9px]">
                      {count}
                    </span>
                  </button>
                ))}
              </div>

              <div className="min-h-64 p-4 sm:p-5">
                {activeTab === "species" && (
                  <div className="space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h3 className="text-sm font-extrabold text-[#1B2B4B]">Especies configuradas</h3>
                        <p className="mt-1 text-xs text-[#8290A5]">Asocia las especies que utilizan este parámetro.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowSpeciesDialog(true);
                          setNewSpeciesName("");
                          setNewSpeciesObservations("");
                        }}
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#2BB5C3]/40 px-3 py-2 text-xs font-bold text-[#1697a3] hover:bg-[#EAF9FB]"
                      >
                        <Plus size={14} />
                        Agregar especie
                      </button>
                    </div>

                    <label className="relative block">
                      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8B98AD]" />
                      <input
                        value={speciesSearch}
                        onChange={(event) => setSpeciesSearch(event.target.value)}
                        placeholder="Buscar especie para asociar..."
                        className={`${inputClass} pl-9`}
                      />
                    </label>

                    {availableSpecies.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {availableSpecies.map((species) => (
                          <button
                            key={species.id}
                            type="button"
                            onClick={() => addSpecies(species)}
                            className="rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-[#52617A] transition hover:border-[#2BB5C3] hover:bg-[#EAF9FB] hover:text-[#168f9b]"
                          >
                            + {species.name}
                          </button>
                        ))}
                        {speciesSearch.trim() &&
                          !speciesCatalog.some((species) => species.name.toLocaleLowerCase("es") === speciesSearch.trim().toLocaleLowerCase("es")) && (
                            <button
                              type="button"
                              onClick={() => {
                                setNewSpeciesName(speciesSearch.trim());
                                setShowSpeciesDialog(true);
                              }}
                              className="rounded-full border border-dashed border-[#2BB5C3] px-3 py-1.5 text-[11px] font-bold text-[#168f9b]"
                            >
                              Crear “{speciesSearch.trim()}”
                            </button>
                          )}
                      </div>
                    )}

                    <div className="overflow-hidden rounded-xl border border-slate-100">
                      <div className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] bg-[#E8EFF7] text-xs font-extrabold text-[#344054] sm:grid">
                        <div className="border-r border-slate-200 px-3 py-2.5">Especie</div>
                        <div className="border-r border-slate-200 px-3 py-2.5">Referencia</div>
                        <div className="px-3 py-2.5">Alerta</div>
                      </div>
                      {draft.species.length === 0 ? (
                        <div className="border-t border-slate-100 py-8 text-center text-xs text-[#8B98AD]">
                          Todavía no hay especies asociadas.
                        </div>
                      ) : (
                        draft.species.map((species) => (
                          <div
                            key={species.id}
                            className="grid grid-cols-1 border-t border-slate-100 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]"
                          >
                            <div className="flex min-w-0 items-start gap-3 border-b border-slate-100 p-3 sm:border-b-0 sm:border-r">
                              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF9FB] text-[#239eaa]">
                                <Beaker size={15} />
                              </span>
                              <div className="min-w-0 flex-1">
                                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#8290A5] sm:hidden">Especie</span>
                                <p className="text-xs font-bold text-[#1B2B4B]">{species.name}</p>
                                <label className="sr-only" htmlFor={`species-observation-${species.id}`}>Observaciones de {species.name}</label>
                                <input
                                  id={`species-observation-${species.id}`}
                                  value={species.observations}
                                  onChange={(event) =>
                                    updateDraft({
                                      species: draft.species.map((item) =>
                                        item.id === species.id ? { ...item, observations: event.target.value } : item,
                                      ),
                                    })
                                  }
                                  placeholder="Observaciones por especie (opcional)"
                                  className="mt-1 w-full border-0 bg-transparent p-0 text-[11px] text-[#6B7A99] outline-none placeholder:text-[#A7B0BE]"
                                />
                              </div>
                              <button
                                type="button"
                                aria-label={`Quitar especie ${species.name}`}
                                onClick={() => removeSpecies(species.id)}
                                className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                            <div className="border-b border-slate-100 px-3 py-2.5 sm:border-b-0 sm:border-r">
                              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#8290A5] sm:hidden" htmlFor={`species-reference-${species.id}`}>Referencia</label>
                              <input
                                id={`species-reference-${species.id}`}
                                value={species.referenceText ?? ""}
                                onChange={(event) =>
                                  updateDraft({
                                    species: draft.species.map((item) =>
                                      item.id === species.id ? { ...item, referenceText: event.target.value } : item,
                                    ),
                                  })
                                }
                                placeholder="Escribir referencia"
                                className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-[#1B2B4B] outline-none focus:border-[#2BB5C3] focus:ring-2 focus:ring-[#2BB5C3]/15"
                              />
                            </div>
                            <div className="px-3 py-2.5">
                              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#8290A5] sm:hidden" htmlFor={`species-alert-${species.id}`}>Alerta</label>
                              <input
                                id={`species-alert-${species.id}`}
                                value={species.alertText ?? ""}
                                onChange={(event) =>
                                  updateDraft({
                                    species: draft.species.map((item) =>
                                      item.id === species.id ? { ...item, alertText: event.target.value } : item,
                                    ),
                                  })
                                }
                                placeholder="Escribir alerta"
                                className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-[#1B2B4B] outline-none focus:border-[#2BB5C3] focus:ring-2 focus:ring-[#2BB5C3]/15"
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {activeTab === "references" && (
                  <div className="space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h3 className="text-sm font-extrabold text-[#1B2B4B]">Valores de referencia</h3>
                        <p className="mt-1 text-xs text-[#8290A5]">Define rangos por especie, edad y sexo.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => addReference()}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#EAF9FB] px-3 py-2 text-xs font-bold text-[#168f9b] hover:bg-[#dcf4f6]"
                      >
                        <Plus size={14} />
                        Agregar referencia
                      </button>
                    </div>

                    {draft.references.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-[#8B98AD]">
                        Agrega especies y define los rangos de referencia que correspondan.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {draft.references.map((reference, index) => (
                          <ReferenceEditor
                            key={reference.id}
                            reference={reference}
                            index={index}
                            species={draft.species}
                            parameterUnit={draft.unit}
                            onChange={(changes) => updateReference(reference.id, changes)}
                            onDelete={() =>
                              updateDraft({
                                references: draft.references.filter((item) => item.id !== reference.id),
                              })
                            }
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === "alerts" && (
                  <div className="space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h3 className="text-sm font-extrabold text-[#1B2B4B]">Alertas del resultado</h3>
                        <p className="mt-1 text-xs text-[#8290A5]">Configura los límites que requieren atención.</p>
                      </div>
                      <button
                        type="button"
                        onClick={addAlert}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#EAF9FB] px-3 py-2 text-xs font-bold text-[#168f9b] hover:bg-[#dcf4f6]"
                      >
                        <Plus size={14} />
                        Agregar alerta
                      </button>
                    </div>
                    {draft.alerts.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-[#8B98AD]">
                        No hay alertas configuradas.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {draft.alerts.map((alert, index) => (
                          <AlertEditor
                            key={alert.id}
                            alert={alert}
                            index={index}
                            onChange={(changes) => updateAlert(alert.id, changes)}
                            onDelete={() =>
                              updateDraft({ alerts: draft.alerts.filter((item) => item.id !== alert.id) })
                            }
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>

            <section className="overflow-hidden rounded-xl border border-slate-100">
              <button
                type="button"
                aria-expanded={technicalExpanded}
                onClick={() => setTechnicalExpanded((expanded) => !expanded)}
                className="flex w-full items-center justify-between bg-[#F8FAFC] px-4 py-3.5 text-left"
              >
                <span className="flex items-center gap-2.5">
                  <Settings2 size={16} className="text-[#2BB5C3]" />
                  <span>
                    <span className="block text-xs font-extrabold text-[#1B2B4B]">Datos técnicos</span>
                    <span className="mt-0.5 block text-[10px] text-[#8290A5]">Examen, equipo, método y muestra</span>
                  </span>
                </span>
                <ChevronDown
                  size={17}
                  className={`text-[#73819A] transition-transform ${technicalExpanded ? "rotate-180" : ""}`}
                />
              </button>
              {technicalExpanded && (
                <div className="grid gap-4 p-4 sm:grid-cols-2">
                  {([
                    ["exam", "Examen asociado", "Ej. Hemograma"],
                    ["equipment", "Equipo utilizado", "Ej. Analizador hematológico"],
                    ["processingMethod", "Método de procesamiento", "Ej. Impedancia"],
                    ["sampleType", "Tipo de muestra", "Ej. Sangre con EDTA"],
                  ] as const).map(([field, label, placeholder]) => (
                    <div key={field}>
                      <label htmlFor={`technical-${field}`} className={labelClass}>{label}</label>
                      <input
                        id={`technical-${field}`}
                        value={draft.technicalData[field]}
                        onChange={(event) =>
                          updateDraft({
                            technicalData: { ...draft.technicalData, [field]: event.target.value },
                          })
                        }
                        placeholder={placeholder}
                        className={inputClass}
                      />
                    </div>
                  ))}
                  <div className="sm:col-span-2">
                    <label htmlFor="technical-observations" className={labelClass}>Observaciones técnicas</label>
                    <textarea
                      id="technical-observations"
                      rows={2}
                      value={draft.technicalData.observations}
                      onChange={(event) =>
                        updateDraft({
                          technicalData: { ...draft.technicalData, observations: event.target.value },
                        })
                      }
                      className={inputClass}
                      placeholder="Notas adicionales para el procesamiento..."
                    />
                  </div>
                </div>
              )}
            </section>

            {formError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">
                {formError}
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse justify-between gap-2 border-t border-slate-100 bg-white px-5 py-4 sm:flex-row sm:items-center sm:px-7">
            <p className="text-[10px] text-[#8B98AD]">* Campos obligatorios</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-[#52617A] hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#1B2B4B] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#263b62] disabled:opacity-60"
              >
                {saving ? "Guardando..." : draft.id ? "Guardar cambios" : "Guardar parámetro"}
              </button>
            </div>
          </div>
        </form>
      </div>

      {showSpeciesDialog && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-[#101a2d]/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-species-title"
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h3 id="add-species-title" className="text-base font-extrabold text-[#1B2B4B]">Agregar especie</h3>
                <p className="mt-1 text-xs text-[#8290A5]">Asóciala a este parámetro y añade una nota opcional.</p>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setShowSpeciesDialog(false)}
                className="rounded-lg p-1.5 text-[#73819A] hover:bg-slate-100"
              >
                <X size={17} />
              </button>
            </div>
            <label htmlFor="new-species-name" className={labelClass}>Nombre de la especie *</label>
            <input
              id="new-species-name"
              autoFocus
              value={newSpeciesName}
              onChange={(event) => setNewSpeciesName(event.target.value)}
              placeholder="Ej. Caprino"
              className={inputClass}
              maxLength={80}
            />
            <label htmlFor="new-species-observations" className={`${labelClass} mt-4`}>Observaciones</label>
            <textarea
              id="new-species-observations"
              rows={3}
              value={newSpeciesObservations}
              onChange={(event) => setNewSpeciesObservations(event.target.value)}
              placeholder="Detalles para esta especie (opcional)"
              className={inputClass}
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSpeciesDialog(false)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-[#52617A]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!newSpeciesName.trim()) {
                    setFormError("Escribe el nombre de la especie.");
                    return;
                  }
                  setSpeciesSaving(true);
                  setFormError("");
                  void onCreateSpecies(newSpeciesName.trim(), newSpeciesObservations.trim())
                    .then((species) => {
                      addSpecies(species, newSpeciesObservations.trim());
                      setShowSpeciesDialog(false);
                    })
                    .catch((error: unknown) => {
                      setFormError(getErrorMessage(error));
                    })
                    .finally(() => setSpeciesSaving(false));
                }}
                disabled={speciesSaving}
                className="rounded-xl bg-[#2BB5C3] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#239eaa]"
              >
                {speciesSaving ? "Guardando..." : "Guardar especie"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface ReferenceEditorProps {
  reference: ParameterReference;
  index: number;
  species: ParameterSpecies[];
  parameterUnit: string;
  onChange: (changes: Partial<ParameterReference>) => void;
  onDelete: () => void;
}

function ReferenceEditor({
  reference,
  index,
  species,
  parameterUnit,
  onChange,
  onDelete,
}: ReferenceEditorProps) {
  const numberValue = (value: string) => (value === "" ? null : Number(value));
  return (
    <div className="rounded-xl border border-slate-100 bg-[#FCFDFE] p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-extrabold text-[#1B2B4B]">Rango de referencia {index + 1}</p>
        <button type="button" aria-label={`Eliminar referencia ${index + 1}`} onClick={onDelete} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50">
          <Trash2 size={14} />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className={labelClass}>Especie *</label>
          <select
            value={reference.speciesId}
            onChange={(event) => onChange({ speciesId: event.target.value })}
            className={inputClass}
          >
            {species.map((item) => <option key={item.id} value={item.speciesId}>{item.name}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass}>Sexo</label>
          <select
            value={reference.sex}
            onChange={(event) => onChange({ sex: event.target.value as ParameterSex })}
            className={inputClass}
          >
            <option value="any">Cualquiera</option>
            <option value="male">Macho</option>
            <option value="female">Hembra</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>Edad mínima</label>
          <input type="number" min="0" value={reference.ageMin ?? ""} onChange={(event) => onChange({ ageMin: numberValue(event.target.value) })} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Edad máxima</label>
          <div className="flex gap-1.5">
            <input type="number" min="0" value={reference.ageMax ?? ""} onChange={(event) => onChange({ ageMax: numberValue(event.target.value) })} className={inputClass} />
            <select value={reference.ageUnit} onChange={(event) => onChange({ ageUnit: event.target.value })} className="w-24 rounded-xl border border-[rgba(27,43,75,0.12)] bg-[#F7F9FC] px-2 text-xs outline-none">
              <option value="días">días</option>
              <option value="meses">meses</option>
              <option value="años">años</option>
            </select>
          </div>
        </div>
        <div>
          <label className={labelClass}>Valor mínimo</label>
          <input type="number" step="any" value={reference.valueMin ?? ""} onChange={(event) => onChange({ valueMin: numberValue(event.target.value) })} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Valor máximo</label>
          <input type="number" step="any" value={reference.valueMax ?? ""} onChange={(event) => onChange({ valueMax: numberValue(event.target.value) })} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Unidad de referencia</label>
          <input value={reference.unit} onChange={(event) => onChange({ unit: event.target.value })} placeholder={parameterUnit || "Unidad"} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Observaciones</label>
          <input value={reference.observations} onChange={(event) => onChange({ observations: event.target.value })} placeholder="Opcional" className={inputClass} />
        </div>
      </div>
    </div>
  );
}

interface AlertEditorProps {
  alert: ParameterAlert;
  index: number;
  onChange: (changes: Partial<ParameterAlert>) => void;
  onDelete: () => void;
}

function AlertEditor({ alert, index, onChange, onDelete }: AlertEditorProps) {
  const numberValue = (value: string) => (value === "" ? null : Number(value));
  return (
    <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="flex items-center gap-2 text-xs font-extrabold text-[#1B2B4B]">
          <ShieldAlert size={15} className="text-amber-600" />
          Alerta {index + 1}
        </p>
        <button type="button" aria-label={`Eliminar alerta ${index + 1}`} onClick={onDelete} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50">
          <Trash2 size={14} />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className={labelClass}>Tipo de alerta</label>
          <select
            value={alert.type}
            onChange={(event) => onChange({ type: event.target.value as ParameterAlertType })}
            className={inputClass}
          >
            <option value="low">Bajo</option>
            <option value="high">Alto</option>
            <option value="critical">Crítico</option>
            <option value="custom">Personalizado</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>Valor mínimo</label>
          <input type="number" step="any" value={alert.valueMin ?? ""} onChange={(event) => onChange({ valueMin: numberValue(event.target.value) })} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Valor máximo</label>
          <input type="number" step="any" value={alert.valueMax ?? ""} onChange={(event) => onChange({ valueMax: numberValue(event.target.value) })} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Descripción *</label>
          <input value={alert.description} onChange={(event) => onChange({ description: event.target.value })} placeholder="Ej. Resultado crítico" className={inputClass} />
        </div>
        <div className="sm:col-span-2 lg:col-span-4">
          <label className={labelClass}>Observaciones</label>
          <input value={alert.observations} onChange={(event) => onChange({ observations: event.target.value })} placeholder="Acciones o notas asociadas" className={inputClass} />
        </div>
      </div>
    </div>
  );
}
