import { useState, type FormEvent } from "react";
import { PawPrint, Plus, X } from "lucide-react";
import type { SpeciesWritePayload } from "../../../types/breeds";

interface AddSpeciesModalProps {
  speciesNames: string[];
  busy: boolean;
  onClose: () => void;
  onSave: (payload: SpeciesWritePayload) => Promise<void>;
}

const inputClass =
  "w-full rounded-xl border border-[rgba(27,43,75,0.12)] bg-[#F7F9FC] px-3 py-2.5 text-sm text-[#1B2B4B] outline-none transition focus:border-[#2BB5C3] focus:ring-2 focus:ring-[#2BB5C3]/15";

export default function AddSpeciesModal({
  speciesNames,
  busy,
  onClose,
  onSave,
}: AddSpeciesModalProps) {
  const [nombre, setNombre] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    const normalizedName = nombre.trim().replace(/\s+/g, " ");
    const normalizedObservations = observaciones.trim().replace(/\s+/g, " ");

    if (!normalizedName) {
      setError("La especie es obligatoria.");
      return;
    }

    const duplicate = speciesNames.some(
      (name) =>
        name.trim().toLocaleLowerCase("es") ===
        normalizedName.toLocaleLowerCase("es"),
    );

    if (duplicate) {
      setError("Ya existe una especie con ese nombre.");
      return;
    }

    try {
      await onSave({
        nombre: normalizedName,
        observaciones: normalizedObservations,
      });
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo guardar la especie.",
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-80 flex items-center justify-center bg-[#101A2D]/55 p-3 backdrop-blur-[2px]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-species-title"
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF9FB] text-[#2BB5C3]">
              <PawPrint size={18} />
            </div>
            <h2
              id="add-species-title"
              className="text-base font-extrabold text-[#1B2B4B]"
            >
              AGREGAR ESPECIE
            </h2>
          </div>

          <button
            type="button"
            aria-label="Cerrar"
            disabled={busy}
            onClick={onClose}
            className="rounded-xl p-2 text-[#73819A] transition hover:bg-slate-100 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </header>

        <form onSubmit={(event) => void handleSubmit(event)} className="p-5">
          <label
            htmlFor="breed-new-species-name"
            className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#6B7A99]"
          >
            Especie *
          </label>
          <input
            id="breed-new-species-name"
            autoFocus
            maxLength={80}
            value={nombre}
            disabled={busy}
            onChange={(event) => setNombre(event.target.value)}
            placeholder="Ej. Bovino"
            className={inputClass}
          />

          <label
            htmlFor="breed-new-species-observations"
            className="mb-1.5 mt-4 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#6B7A99]"
          >
            Observaciones
          </label>
          <textarea
            id="breed-new-species-observations"
            rows={4}
            maxLength={500}
            value={observaciones}
            disabled={busy}
            onChange={(event) => setObservaciones(event.target.value)}
            placeholder="Observaciones opcionales"
            className={inputClass}
          />

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700"
            >
              {error}
            </p>
          )}

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-[#52617A] hover:bg-slate-50 disabled:opacity-50"
            >
              Cerrar
            </button>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2BB5C3] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#239EAA] disabled:opacity-50"
            >
              <Plus size={15} />
              {busy ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
