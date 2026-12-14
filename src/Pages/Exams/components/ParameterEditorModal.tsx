import { useState, type FormEvent } from "react";
import { Plus, Trash2, X } from "lucide-react";
import type {
  Parameter,
  ParameterAlert,
  ParameterAlertType,
  ParameterDisplayType,
  ParameterReference,
  ParameterSex,
  ParameterSpecies,
  Species,
} from "../../../types/parameters";

interface ParameterEditorModalProps {
  parameter: Parameter | null;
  species: Species[];
  onClose: () => void;
  onSave: (parameter: Parameter) => Promise<Parameter>;
}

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

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Ocurrió un error inesperado.";
}

function toNullableNumber(value: string): number | null {
  if (value.trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export default function ParameterEditorModal({
  parameter,
  species,
  onClose,
  onSave,
}: ParameterEditorModalProps) {
  const [draft, setDraft] = useState<Parameter>(() => {
    const source = parameter ?? createEmptyParameter();
    return {
      ...source,
      species: source.species.map((item) => ({ ...item })),
      references: source.references.map((item) => ({ ...item })),
      alerts: source.alerts.map((item) => ({ ...item })),
      technicalData: { ...source.technicalData },
    };
  });
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");

  const updateDraft = (changes: Partial<Parameter>) => {
    setDraft((current) => ({ ...current, ...changes }));
    setDirty(true);
    setError("");
  };

  const requestClose = () => {
    if (saving) return;
    if (dirty && !window.confirm("Hay cambios sin guardar. ¿Deseas descartarlos?")) return;
    onClose();
  };

  const addSpecies = (speciesId: string) => {
    const selectedSpecies = species.find((item) => item.id === speciesId);
    if (!selectedSpecies) return;

    if (draft.species.some((item) => item.speciesId === speciesId)) {
      setError("Esta especie ya está asociada al parámetro.");
      return;
    }

    const association: ParameterSpecies = {
      id: crypto.randomUUID(),
      parameterId: draft.id,
      speciesId: selectedSpecies.id,
      name: selectedSpecies.name,
      observations: "",
    };

    updateDraft({ species: [...draft.species, association] });
  };

  const removeSpecies = (speciesId: string) => {
    const hasReferences = draft.references.some((item) => item.speciesId === speciesId);
    if (
      hasReferences &&
      !window.confirm("Esta especie tiene referencias asociadas. Al quitarla también se eliminarán esas referencias. ¿Continuar?")
    ) {
      return;
    }

    updateDraft({
      species: draft.species.filter((item) => item.speciesId !== speciesId),
      references: draft.references.filter((item) => item.speciesId !== speciesId),
    });
  };

  const addReference = (speciesId: string) => {
    const association = draft.species.find((item) => item.speciesId === speciesId);
    if (!association) return;

    const reference: ParameterReference = {
      id: crypto.randomUUID(),
      parameterId: draft.id,
      speciesId,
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
  };

  const updateReference = (id: string, changes: Partial<ParameterReference>) => {
    updateDraft({
      references: draft.references.map((item) =>
        item.id === id ? { ...item, ...changes } : item,
      ),
    });
  };

  const removeReference = (id: string) => {
    updateDraft({
      references: draft.references.filter((item) => item.id !== id),
    });
  };

  const addAlert = () => {
    const alert: ParameterAlert = {
      id: crypto.randomUUID(),
      parameterId: draft.id,
      valueMin: null,
      valueMax: null,
      type: "custom",
      description: "",
      observations: "",
    };
    updateDraft({ alerts: [...draft.alerts, alert] });
  };

  const updateAlert = (id: string, changes: Partial<ParameterAlert>) => {
    updateDraft({
      alerts: draft.alerts.map((item) =>
        item.id === id ? { ...item, ...changes } : item,
      ),
    });
  };

  const removeAlert = (id: string) => {
    updateDraft({
      alerts: draft.alerts.filter((item) => item.id !== id),
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    const name = draft.name.trim();
    const unit = draft.unit.trim();

    if (!name) {
      setError("El nombre del parámetro es obligatorio.");
      return;
    }
    if (!draft.showAsTitle && !unit) {
      setError("La unidad de medida es obligatoria.");
      return;
    }
    if (draft.species.length === 0) {
      setError("Asocia al menos una especie al parámetro.");
      return;
    }

    const invalidReference = draft.references.some(
      (reference) =>
        (reference.valueMin !== null &&
          reference.valueMax !== null &&
          reference.valueMin > reference.valueMax) ||
        (reference.ageMin !== null &&
          reference.ageMax !== null &&
          reference.ageMin > reference.ageMax) ||
        (reference.ageMin !== null && reference.ageMin < 0) ||
        (reference.ageMax !== null && reference.ageMax < 0),
    );

    if (invalidReference) {
      setError("Revisa los rangos de referencia: los valores mínimos no pueden superar a los máximos.");
      return;
    }

    if (
      draft.alerts.some(
        (alert) =>
          (alert.valueMin !== null &&
            alert.valueMax !== null &&
            alert.valueMin > alert.valueMax) ||
          !alert.description.trim(),
      )
    ) {
      setError("Cada alerta debe tener una descripción y un rango válido.");
      return;
    }

    const now = new Date().toISOString();
    const parameterId = draft.id || crypto.randomUUID();

    const payload: Parameter = {
      ...draft,
      id: parameterId,
      name,
      unit,
      displayType: draft.showAsTitle ? "title" : draft.displayType,
      species: draft.species.map((item) => ({
        ...item,
        parameterId,
      })),
      references: draft.references.map((item) => ({
        ...item,
        parameterId,
      })),
      alerts: draft.alerts.map((item) => ({
        ...item,
        parameterId,
      })),
      technicalData: {
        ...draft.technicalData,
        parameterId,
      },
      createdAt: draft.createdAt || now,
      updatedAt: now,
    };

    setSaving(true);
    try {
      await onSave(payload);
      setDirty(false);
    } catch (saveError) {
      setError(`No se pudo guardar el parámetro: ${getErrorMessage(saveError)}`);
    } finally {
      setSaving(false);
    }
  };

  const availableSpecies = species.filter(
    (item) => !draft.species.some((association) => association.speciesId === item.id),
  );

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center bg-[#101a2d]/60 p-2 backdrop-blur-[2px] sm:p-5"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="parameter-editor-title"
        className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-7">
          <div>
            <p className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2BB5C3]">
              Catálogo compartido
            </p>
            <h2 id="parameter-editor-title" className="text-lg font-extrabold text-[#1B2B4B]">
              {parameter ? "Configurar parámetro" : "Agregar parámetro"}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Cerrar editor de parámetro"
            disabled={saving}
            onClick={requestClose}
            className="rounded-xl p-2 text-[#73819A] hover:bg-slate-100 disabled:opacity-50"
          >
            <X size={19} />
          </button>
        </header>

        <form onSubmit={(event) => void handleSubmit(event)} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
            <section>
              <h3 className="mb-3 text-xs font-extrabold text-[#1B2B4B]">Información general</h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="parameter-name" className={labelClass}>Nombre *</label>
                  <input
                    id="parameter-name"
                    autoFocus
                    value={draft.name}
                    onChange={(event) => updateDraft({ name: event.target.value })}
                    maxLength={120}
                    placeholder="Ej. Creatinina"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="parameter-unit" className={labelClass}>Unidad de medida</label>
                  <input
                    id="parameter-unit"
                    value={draft.unit}
                    onChange={(event) => updateDraft({ unit: event.target.value })}
                    maxLength={40}
                    disabled={draft.showAsTitle}
                    placeholder="Ej. mg/dL"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-col gap-3 rounded-xl bg-[#F7F9FC] p-3 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#52617A]">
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
                      onChange={(event) =>
                        updateDraft({
                          displayType: event.target.value as ParameterDisplayType,
                        })
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-[#2BB5C3]"
                    >
                      <option value="numeric">Numérico</option>
                      <option value="text">Texto</option>
                    </select>
                  </label>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-100 p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-extrabold text-[#1B2B4B]">Especies del parámetro</h3>
                  <p className="mt-1 text-[10px] text-[#8290A5]">
                    Se reutiliza el catálogo global de especies.
                  </p>
                </div>
              </div>

              {species.length === 0 ? (
                <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                  No hay especies en el catálogo. Cierra este formulario y agrégalas desde “Administrar especies”.
                </p>
              ) : (
                <div className="mb-4 flex flex-wrap gap-2">
                  {availableSpecies.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => addSpecies(item.id)}
                      className="rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-[#52617A] hover:border-[#2BB5C3] hover:bg-[#EAF9FB] hover:text-[#168f9b]"
                    >
                      <Plus size={12} className="mr-1 inline" />
                      {item.name}
                    </button>
                  ))}
                  {availableSpecies.length === 0 && (
                    <p className="text-xs text-[#8290A5]">Todas las especies están asociadas.</p>
                  )}
                </div>
              )}

              <div className="space-y-3">
                {draft.species.map((association) => {
                  const globalSpecies = species.find(
                    (item) => item.id === association.speciesId,
                  );
                  const references = draft.references.filter(
                    (reference) => reference.speciesId === association.speciesId,
                  );

                  return (
                    <article
                      key={association.speciesId}
                      className="rounded-xl border border-slate-100 bg-[#FCFDFE] p-3 sm:p-4"
                    >
                      <div className="mb-3 flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-extrabold text-[#1B2B4B]">
                            {globalSpecies?.name ?? association.name}
                          </p>
                          {globalSpecies?.observations && (
                            <p className="mt-1 text-[10px] text-[#8290A5]">
                              {globalSpecies.observations}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          aria-label={`Quitar ${globalSpecies?.name ?? association.name}`}
                          onClick={() => removeSpecies(association.speciesId)}
                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <label className={labelClass}>Observaciones para este parámetro</label>
                      <input
                        value={association.observations}
                        onChange={(event) =>
                          updateDraft({
                            species: draft.species.map((item) =>
                              item.speciesId === association.speciesId
                                ? { ...item, observations: event.target.value }
                                : item,
                            ),
                          })
                        }
                        placeholder="Nota específica (opcional)"
                        className={inputClass}
                      />

                      <div className="mt-4 flex items-center justify-between gap-3">
                        <p className="text-[11px] font-extrabold text-[#52617A]">
                          Referencias ({references.length})
                        </p>
                        <button
                          type="button"
                          onClick={() => addReference(association.speciesId)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#EAF9FB] px-2.5 py-1.5 text-[10px] font-bold text-[#168f9b] hover:bg-[#dcf4f6]"
                        >
                          <Plus size={13} />
                          Agregar rango
                        </button>
                      </div>

                      {references.map((reference, index) => (
                        <div
                          key={reference.id}
                          className="mt-3 rounded-xl border border-slate-100 bg-white p-3"
                        >
                          <div className="mb-3 flex items-center justify-between">
                            <p className="text-[10px] font-bold text-[#52617A]">
                              Rango {index + 1}
                            </p>
                            <button
                              type="button"
                              aria-label={`Eliminar rango ${index + 1} para ${association.name}`}
                              onClick={() => removeReference(reference.id)}
                              className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div>
                              <label className={labelClass}>Edad mínima</label>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={reference.ageMin ?? ""}
                                onChange={(event) =>
                                  updateReference(reference.id, {
                                    ageMin: toNullableNumber(event.target.value),
                                  })
                                }
                                className={inputClass}
                              />
                            </div>
                            <div>
                              <label className={labelClass}>Edad máxima</label>
                              <div className="flex gap-1">
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={reference.ageMax ?? ""}
                                  onChange={(event) =>
                                    updateReference(reference.id, {
                                      ageMax: toNullableNumber(event.target.value),
                                    })
                                  }
                                  className={inputClass}
                                />
                                <select
                                  aria-label="Unidad de edad"
                                  value={reference.ageUnit}
                                  onChange={(event) =>
                                    updateReference(reference.id, { ageUnit: event.target.value })
                                  }
                                  className="w-24 rounded-xl border border-slate-200 bg-[#F7F9FC] px-2 text-xs outline-none"
                                >
                                  <option value="días">días</option>
                                  <option value="meses">meses</option>
                                  <option value="años">años</option>
                                </select>
                              </div>
                            </div>
                            <div>
                              <label className={labelClass}>Sexo</label>
                              <select
                                value={reference.sex}
                                onChange={(event) =>
                                  updateReference(reference.id, {
                                    sex: event.target.value as ParameterSex,
                                  })
                                }
                                className={inputClass}
                              >
                                <option value="any">Cualquiera</option>
                                <option value="male">Macho</option>
                                <option value="female">Hembra</option>
                              </select>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className={labelClass}>Mínimo</label>
                                <input
                                  type="number"
                                  step="any"
                                  value={reference.valueMin ?? ""}
                                  onChange={(event) =>
                                    updateReference(reference.id, {
                                      valueMin: toNullableNumber(event.target.value),
                                    })
                                  }
                                  className={inputClass}
                                />
                              </div>
                              <div>
                                <label className={labelClass}>Máximo</label>
                                <input
                                  type="number"
                                  step="any"
                                  value={reference.valueMax ?? ""}
                                  onChange={(event) =>
                                    updateReference(reference.id, {
                                      valueMax: toNullableNumber(event.target.value),
                                    })
                                  }
                                  className={inputClass}
                                />
                              </div>
                            </div>
                            <div>
                              <label className={labelClass}>Unidad</label>
                              <input
                                value={reference.unit}
                                onChange={(event) =>
                                  updateReference(reference.id, { unit: event.target.value })
                                }
                                placeholder={draft.unit || "Unidad"}
                                className={inputClass}
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className={labelClass}>Observaciones</label>
                              <input
                                value={reference.observations}
                                onChange={(event) =>
                                  updateReference(reference.id, {
                                    observations: event.target.value,
                                  })
                                }
                                placeholder="Opcional"
                                className={inputClass}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </article>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-100 p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-extrabold text-[#1B2B4B]">Alertas</h3>
                  <p className="mt-1 text-[10px] text-[#8290A5]">
                    No se agregan rangos clínicos de ejemplo.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addAlert}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#EAF9FB] px-2.5 py-1.5 text-[10px] font-bold text-[#168f9b] hover:bg-[#dcf4f6]"
                >
                  <Plus size={13} />
                  Agregar alerta
                </button>
              </div>

              {draft.alerts.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-[#8B98AD]">
                  No hay alertas configuradas.
                </p>
              ) : (
                <div className="space-y-3">
                  {draft.alerts.map((alert, index) => (
                    <div key={alert.id} className="rounded-xl border border-amber-100 bg-amber-50/40 p-3">
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-[10px] font-extrabold text-[#52617A]">
                          Alerta {index + 1}
                        </p>
                        <button
                          type="button"
                          aria-label={`Eliminar alerta ${index + 1}`}
                          onClick={() => removeAlert(alert.id)}
                          className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <label className={labelClass}>Tipo</label>
                          <select
                            value={alert.type}
                            onChange={(event) =>
                              updateAlert(alert.id, {
                                type: event.target.value as ParameterAlertType,
                              })
                            }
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
                          <input
                            type="number"
                            step="any"
                            value={alert.valueMin ?? ""}
                            onChange={(event) =>
                              updateAlert(alert.id, {
                                valueMin: toNullableNumber(event.target.value),
                              })
                            }
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Valor máximo</label>
                          <input
                            type="number"
                            step="any"
                            value={alert.valueMax ?? ""}
                            onChange={(event) =>
                              updateAlert(alert.id, {
                                valueMax: toNullableNumber(event.target.value),
                              })
                            }
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Descripción *</label>
                          <input
                            value={alert.description}
                            onChange={(event) =>
                              updateAlert(alert.id, { description: event.target.value })
                            }
                            className={inputClass}
                          />
                        </div>
                        <div className="sm:col-span-2 lg:col-span-4">
                          <label className={labelClass}>Observaciones</label>
                          <input
                            value={alert.observations}
                            onChange={(event) =>
                              updateAlert(alert.id, { observations: event.target.value })
                            }
                            className={inputClass}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-100 p-4">
              <h3 className="mb-3 text-xs font-extrabold text-[#1B2B4B]">Datos técnicos</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {([
                  ["exam", "Examen asociado"],
                  ["equipment", "Equipo utilizado"],
                  ["processingMethod", "Método de procesamiento"],
                  ["sampleType", "Tipo de muestra"],
                ] as const).map(([field, label]) => (
                  <div key={field}>
                    <label htmlFor={`parameter-${field}`} className={labelClass}>{label}</label>
                    <input
                      id={`parameter-${field}`}
                      value={draft.technicalData[field]}
                      onChange={(event) =>
                        updateDraft({
                          technicalData: {
                            ...draft.technicalData,
                            [field]: event.target.value,
                          },
                        })
                      }
                      maxLength={160}
                      className={inputClass}
                    />
                  </div>
                ))}
                <div className="sm:col-span-2">
                  <label htmlFor="parameter-technical-notes" className={labelClass}>
                    Observaciones técnicas
                  </label>
                  <textarea
                    id="parameter-technical-notes"
                    rows={2}
                    value={draft.technicalData.observations}
                    onChange={(event) =>
                      updateDraft({
                        technicalData: {
                          ...draft.technicalData,
                          observations: event.target.value,
                        },
                      })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            {error && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">
                {error}
              </p>
            )}
          </div>

          <footer className="flex justify-end gap-2 border-t border-slate-100 bg-white px-5 py-4 sm:px-7">
            <button
              type="button"
              disabled={saving}
              onClick={requestClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-[#52617A] hover:bg-slate-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || species.length === 0}
              className="rounded-xl bg-[#1B2B4B] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#263b62] disabled:opacity-60"
            >
              {saving ? "Guardando..." : parameter ? "Guardar cambios" : "Guardar parámetro"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
