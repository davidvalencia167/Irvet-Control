import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import type { ExamStatus, ExamTestType, ExamTestTypeWritePayload } from "../../../types/exams";
import { useMemo, useState, type FormEvent } from "react";


interface ExamTypeManagerModalProps {
    types: ExamTestType[];
    onClose: () => void;
    onSave: (payload: ExamTestTypeWritePayload, id?: string) => Promise<void>;
    onDelete: (id: string) => Promise<void>;
}

const inputClass = 
    "w-full rounded-xl border border-[rgba(27,43,75,0.12)] bg-[#F7F9FC] px-3 py-2.5 text-sm text-[#1B2B4B] outline-none transition focus:border-[#2BB5C3] focus:ring-2 focus:ring-[#2BB5C3]/15";

const labelClass = 
    "mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#6B7A99]";

export default function ExamTypeManagerModal({types, onClose, onSave, onDelete}: ExamTypeManagerModalProps) {
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [status, setStatus] = useState<ExamStatus>("active");
    const [editingId, setEditingId] = useState<string | undefined>();
    const [search, setSearch] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [dirty, setDirty] = useState(false);

  const filteredTypes = useMemo(() => {
        const query = search.trim().toLocaleLowerCase("es");
        return types
            .filter((item) => item.name.toLocaleLowerCase("es").includes(query))
            .sort((a, b) => a.name.localeCompare(b.name, "es"));
    }, [search, types]);

  const resetForm = () => {
    setName("");
    setDescription("");
    setStatus("active");
    setEditingId(undefined);
    setDirty(false);
    setError("");
  };

  const startEditing = (item: ExamTestType) => {
    setName(item.name);
    setDescription(item.description);
    setStatus(item.status);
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
      setError("El nombre del tipo de prueba es obligatorio.");
      return;
    }
    if (
      types.some(
        (item) =>
          item.id !== editingId &&
          item.name.trim().toLocaleLowerCase("es") === normalizedName.toLocaleLowerCase("es"),
      )
    ) {
      setError("Ya existe un tipo de prueba con ese nombre.");
      return;
    }

    setBusy(true);
    try {
      await onSave(
        {
          name: normalizedName,
          description: description.trim(),
          status,
        },
        editingId,
      );
      resetForm();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo guardar el tipo de prueba.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (item: ExamTestType) => {
    if (
      !window.confirm(
        `¿Eliminar el tipo “${item.name}”? Si está asignado a exámenes, el servidor rechazará la operación.`,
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
          : "No se pudo eliminar el tipo de prueba.",
      );
    } finally {
      setBusy(false);
    }
  };

  return(
    <div className="fixed inset-0 z-70 flex items-center justify-center bg-[#101a2d]/55 p-3 backdrop-blur-[2px]" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) requestClose();}}>
        <section role="dialog" aria-modal="true" aria-labelledby="exam-type-manager-title" className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
                <div>
                    <p className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2BB5C3]">
                        Catálogo de exámenes
                    </p>
                    <h2 id="exam-type-manager-title" className="text-lg font-extrabold text-[#1B2B4B]">Tipos de prueba</h2>
                </div>
                <button type="button" aria-label="Cerrar gestor de tipos" disabled={busy} onClick={requestClose} className="rounded-xl p-2 text-[#73819A] hover:bg-slate-100 disabled:opacity-50">
                    <X size={18}/>
                </button>
            </header>

            <div className="grid min-h-0 flex-1 gap-0 overflow-y-auto md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                <form onSubmit={(event) => void handleSubmit(event)} className="border-b border-slate-100 p-5 md:border-b-0 md:border-r">
                    <h3 className="mb-4 text-xs font-extrabold text-[#1B2B4B]">
                        {editingId ? "Editar tipo de prueba" : "Agregar tipo de prueba"}
                    </h3>

                    <label htmlFor="exam-type-name" className={labelClass}>Nombre *</label>
                    <input id="exam-type-name" autoFocus maxLength={100} value={name} onChange={(event) => {setName(event.target.value); setDirty(true);}} placeholder="Ej. Hematología" className={inputClass} />

                    <label htmlFor="exam-type-description" className={`${labelClass} mt-4`}>Descripción</label>
                    <textarea id="exam-type-description" rows={3} value={description} onChange={(event) => {setDescription(event.target.value); setDirty(true);}} placeholder="Descripción opcional" className={inputClass}/>

                    <label htmlFor="exam-type-status" className={`${labelClass} mt-4`}>Estado</label>
                    <select id="exam-type-status" value={status} onChange={(event) => {setStatus(event.target.value as ExamStatus); setDirty(true);}} className={inputClass}>
                        <option value="active">Activo</option>
                        <option value="inactive">Inactivo</option>
                    </select>

                    {error && (
                        <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
                            {error}
                        </p>
                    )}

                    <div className="mt-5 flex flex-wrap justify-end gap-2">
                        {editingId && (
                            <button type="button" disabled={busy} onClick={resetForm} className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold text-[#52617A]">
                                Cancelar edición
                            </button>
                        )}
                        <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-[#2BB5C3] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#239eaa] disabled:opacity-60">
                            <Plus size={14}/>
                            {busy ? "Guardando..." : editingId ? "Guardar cambios" : "Guardar tipo"}
                        </button>
                    </div>
                </form>

                <section className="min-w-0 p-5">
                    <div className="mb-3 flex items-center justify-between gap-3">
                        <h3 className="text-xs font-extrabold text-[#1B2B4B]">
                            Tipos registrados ({types.length})
                        </h3>
                    </div>

                    <label className="relative mb-3 block">
                        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8B98AD]"/>
                        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar tipo..." className={`${inputClass} pl-9`} />
                    </label>

                    <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                        {filteredTypes.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-[#8B98AD]">
                                No hay tipos que coincidan.
                            </p>
                        ): (
                            filteredTypes.map((item) => (
                                <article key={item.id} className="flex items-start gap-3 rounded-xl border border-slate-100 p-3">
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="text-xs font-bold text-[#1B2B4B]">{item.name}</p>
                                            <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${ item.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                                                {item.status === "active" ? "Activo" : "Inactivo"}
                                            </span>
                                        </div>
                                        <p className="mt-1 whitespace-pre-wrap text-[10px] text-[#8290A5]">
                                            {item.description || "Sin descripción"}
                                        </p>
                                    </div>
                                    <button type="button" title={`Editar ${item.name}`} aria-label={`Editar ${item.name}`} disabled={busy} onClick={() => startEditing(item)} className="rounded-lg p-1.5 text-[#52617A] hover:bg-[#EAF9FB] hover:text-[#168f9b] disabled:opacity-50">
                                        <Pencil size={14}/>
                                    </button>
                                    <button type="button" title={`Eliminar ${item.name}`} aria-label={`Eliminar ${item.name}`} disabled={busy} onClick={() => void handleDelete(item)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 disabled:opacity-50">
                                        <Trash2 size={14}/>
                                    </button>
                                </article>
                            ))
                        )}
                    </div>
                </section>
            </div>

            <footer className="flex justify-end border-t border-slate-100 px-5 py-4">
                <button type="button" disabled={busy} onClick={requestClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-[#52617A] hover:bg-slate-50">
                    Cerrar
                </button>
            </footer>
        </section>
    </div>
  );
}