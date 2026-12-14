

import { useMemo, useState, type FormEvent } from "react";
import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import type { Species } from "../../../types/parameters";

type SpeciesPayload = Pick<Species, "name" | "observations">;

interface SpeciesManagerModalProps {
  species: Species[];
  onClose: () => void;
  onSave: (payload: SpeciesPayload, id?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const inputClass =
  "w-full rounded-xl border border-[rgba(27,43,75,0.12)] bg-[#F7F9FC] px-3 py-2.5 text-sm text-[#1B2B4B] outline-none transition focus:border-[#2BB5C3] focus:ring-2 focus:ring-[#2BB5C3]/15";
const labelClass =
  "mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#6B7A99]";

export default function SpeciesManagerModal({
  species,
  onClose,
  onSave,
  onDelete,
}: SpeciesManagerModalProps) {
  const [name, setName] = useState("");
  const [observations, setObservations] = useState("");
  const [editingId, setEditingId] = useState<string | undefined>();
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);

  const filteredSpecies = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es");
    return species
      .filter((item) => item.name.toLocaleLowerCase("es").includes(query))
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
  }, [search, species]);

  const resetForm = () => {
    setName("");
    setObservations("");
    setEditingId(undefined);
    setDirty(false);
    setError("");
  };

  const startEditing = (item: Species) => {
    setName(item.name);
    setObservations(item.observations);
    setEditingId(item.id);
    setDirty(false);
    setError("");
  };

  const requestClose = () => {
    if (busy) return;
    if (dirty && !window.confirm("Hay cambios sin guardar. ¿Deseas descartarlos?")) return;
    onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    const normalizedName = name.trim();
    if (!normalizedName) {
      setError("El nombre de la especie es obligatorio.");
      return;
    }
    if (
      species.some(
        (item) =>
          item.id !== editingId &&
          item.name.trim().toLocaleLowerCase("es") === normalizedName.toLocaleLowerCase("es"),
      )
    ) {
      setError("Ya existe una especie con ese nombre.");
      return;
    }

    setBusy(true);
    try {
      await onSave(
        {
          name: normalizedName,
          observations: observations.trim(),
        },
        editingId,
      );
      resetForm();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo guardar la especie.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (item: Species) => {
    if (
      !window.confirm(
        `¿Eliminar la especie “${item.name}”? Si está asociada a parámetros o exámenes, el servidor no permitirá borrarla.`,
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");
    try {
      await onDelete(item.id);
      if (editingId === item.id) resetForm();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "No se pudo eliminar la especie.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-70 flex items-center justify-center bg-[#101a2d]/55 p-3 backdrop-blur-[2px]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="species-manager-title"
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <p className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2BB5C3]">
              Catálogo compartido
            </p>
            <h2 id="species-manager-title" className="text-lg font-extrabold text-[#1B2B4B]">
              Administrar especies
            </h2>
          </div>
          <button
            type="button"
            aria-label="Cerrar gestor de especies"
            disabled={busy}
            onClick={requestClose}
            className="rounded-xl p-2 text-[#73819A] hover:bg-slate-100 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </header>

        <div className="grid min-h-0 flex-1 gap-0 overflow-y-auto md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <form onSubmit={(event) => void handleSubmit(event)} className="border-b border-slate-100 p-5 md:border-b-0 md:border-r">
            <h3 className="mb-4 text-xs font-extrabold text-[#1B2B4B]">
              {editingId ? "Editar especie" : "Agregar especie"}
            </h3>

            <label htmlFor="species-name" className={labelClass}>Nombre *</label>
            <input
              id="species-name"
              autoFocus
              maxLength={80}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setDirty(true);
              }}
              placeholder="Ej. Canino"
              className={inputClass}
            />

            <label htmlFor="species-observations" className={`${labelClass} mt-4`}>
              Observaciones
            </label>
            <textarea
              id="species-observations"
              rows={4}
              value={observations}
              onChange={(event) => {
                setObservations(event.target.value);
                setDirty(true);
              }}
              placeholder="Nota general de la especie (opcional)"
              className={inputClass}
            />

            {error && (
              <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
                {error}
              </p>
            )}

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {editingId && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={resetForm}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold text-[#52617A]"
                >
                  Cancelar edición
                </button>
              )}
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-xl bg-[#2BB5C3] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#239eaa] disabled:opacity-60"
              >
                <Plus size={14} />
                {busy ? "Guardando..." : editingId ? "Guardar cambios" : "Guardar especie"}
              </button>
            </div>
          </form>

          <section className="min-w-0 p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-xs font-extrabold text-[#1B2B4B]">
                Especies registradas ({species.length})
              </h3>
            </div>

            <label className="relative mb-3 block">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8B98AD]" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar especie..."
                className={`${inputClass} pl-9`}
              />
            </label>

            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {filteredSpecies.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-[#8B98AD]">
                  No hay especies que coincidan.
                </p>
              ) : (
                filteredSpecies.map((item) => (
                  <article key={item.id} className="flex items-start gap-3 rounded-xl border border-slate-100 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#1B2B4B]">{item.name}</p>
                      <p className="mt-1 whitespace-pre-wrap text-[10px] text-[#8290A5]">
                        {item.observations || "Sin observaciones"}
                      </p>
                    </div>
                    <button
                      type="button"
                      title={`Editar ${item.name}`}
                      aria-label={`Editar ${item.name}`}
                      disabled={busy}
                      onClick={() => startEditing(item)}
                      className="rounded-lg p-1.5 text-[#52617A] hover:bg-[#EAF9FB] hover:text-[#168f9b] disabled:opacity-50"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      title={`Eliminar ${item.name}`}
                      aria-label={`Eliminar ${item.name}`}
                      disabled={busy}
                      onClick={() => void handleDelete(item)}
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 disabled:opacity-50"
                    >
                      <Trash2 size={14} />
                    </button>
                  </article>
                ))
              )}
            </div>
          </section>
        </div>

        <footer className="flex justify-end border-t border-slate-100 px-5 py-4">
          <button
            type="button"
            disabled={busy}
            onClick={requestClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-[#52617A] hover:bg-slate-50"
          >
            Cerrar
          </button>
        </footer>
      </section>
    </div>
  );
}