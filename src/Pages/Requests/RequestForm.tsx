import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { EMPTY_EPIDEMIOLOGY, EMPTY_OWNER, EMPTY_PROFESSIONAL, type ImportSamplesResult, type LaboratoryRequest, type LaboratoryRequestWritePayload, type RequestFormCatalogs, type RequestOwner, type RequestPatient, type RequestProfessional, type RequestStatus } from "../../types/requests";
import { importSamplesFile } from "../../utils/requestSamples";
import RequestHistory from "./RequestHistory";
import RequestPatients from "./RequestPatients";
import { Upload, X } from "lucide-react";



interface RequestFormProps {
    request: LaboratoryRequest | null;
    catalogs: RequestFormCatalogs;
    clientsError: string;
    speciesError: string;
    saving: boolean;
    onClose: () => void;
    onSave: (payload: LaboratoryRequestWritePayload) => Promise<void>;
    onLock?: (request: LaboratoryRequest, isLocked: boolean) => Promise<void>;
}

interface RequestFormState {
    entryDate: string;
    clientId: string;
    clientName: string;
    speciesId: string;
    speciesName: string;
    status: RequestStatus;
    owner: RequestOwner;
    professional: RequestProfessional;
    epidemiology: typeof EMPTY_EPIDEMIOLOGY;
    patients: RequestPatient[];
    version: number;
}

const INPUT_CLASS =
    "w-full rounded-xl border border-[rgba(27,43,75,0.12)] bg-[#F7F9FC] px-3 py-2.5 text-sm text-[#1B2B4B] outline-none transition focus:border-[#2BB5C3] focus:ring-2 focus:ring-[#2BB5C3]/15";

const LABEL_CLASS =
    "mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#6B7A99]";

const STATUS_OPTIONS: RequestStatus[] = [
    "Pendiente",
    "En proceso",
    "Completada",
    "Anulada",
];

function toLocalDateTime(value?: string): string {
    if (value) {
        const date = new Date(value);

        if (!Number.isNaN(date.getTime())) {
            const offset = date.getTimezoneOffset();
            return new Date(date.getTime() - offset * 60_000)
                .toISOString()
                .slice(0, 16);
        }
    }

    const now = new Date();
    const offset = now.getTimezoneOffset();

    return new Date(now.getTime() - offset * 60_000)
        .toISOString()
        .slice(0, 16)
}

function initialState(request: LaboratoryRequest | null): RequestFormState {
    if (request) {
        return {
            entryDate: toLocalDateTime(request.entryDate),
            clientId: request.clientId,
            clientName: request.clientName,
            speciesId: request.speciesId,
            speciesName: request.speciesName,
            status: request.status,
            owner: {
                ...EMPTY_OWNER,
                ...request.owner,
            },
            professional: {
                ...EMPTY_PROFESSIONAL,
                ...request.professional,
            },
            epidemiology: {
                ...EMPTY_EPIDEMIOLOGY,
                ...request.epidemiology,
            },
            patients: request.patients.map((patient) => ({
                ...patient,
                exams: patient.exams.map((exam) => ({...exam})),
            })),
            version: request.version,
        };
    }

    return {
        entryDate: toLocalDateTime(),
        clientId: "",
        clientName: "",
        speciesId: "",
        speciesName: "",
        status: "Pendiente",
        owner: { ...EMPTY_OWNER },
        professional: { ...EMPTY_PROFESSIONAL },
        epidemiology: { ...EMPTY_EPIDEMIOLOGY },
        patients: [],
        version: 1,
    };
}

function getErrorMessage(error: unknown): string {
    return error instanceof Error
        ? error.message
        : "Ocurrió un error inesperado.";
}

export default function RequestForm({request, catalogs, clientsError, speciesError, saving, onClose, onSave, onLock}: RequestFormProps) {
    const [form, setForm] = useState<RequestFormState>(() => initialState(request));
    const [error, setError] = useState("");
    const [importWarning, setImportWarning] = useState("");
    const [importPreview, setImportPreview] = useState<ImportSamplesResult | null>(null);
    const [dirty, setDirty] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const selectedClient = useMemo(
        () => catalogs.clients.find((client) => client.id === form.clientId),
        [catalogs.clients, form.clientId],
    );

    const updateForm = (changes: Partial<RequestFormState>) => {
        setForm((current) => ({...current, ...changes}));
        setDirty(true);
        setError("");
    };

    const updateOwner = (changes: Partial<RequestOwner>) => {
        updateForm({
            owner: {
                ...form.owner,
                ...changes,
            },
        });
    };

    const updateProfessional = (
        changes: Partial<RequestProfessional>,
    ) => {
        updateForm({
            professional: {
                ...form.professional,
                ...changes,
            },
        });
    };

    const updateEpidemiology = (
        changes: Partial<typeof EMPTY_EPIDEMIOLOGY>,
    ) => {
        updateForm({
            epidemiology: {
                ...form.epidemiology,
                ...changes,
            },
        });
    };

    const changeClient = (clientId: string) => {
       const client = catalogs.clients.find((item) => item.id === clientId);
       
       updateForm({
        clientId,
        clientName: client?.name ?? "",
       });

    };

    const changeSpecies = (speciesId: string) => {
        const species = catalogs.species.find((item) => item.id === speciesId);

        updateForm({
            speciesId,
            speciesName: species?.name ?? "",
        });
    };

    const changeProfessional = (professionalId: string) => {
    const professional = catalogs.professionals.find(
      (item) => item.id === professionalId,
    );

    if (!professional) {
      updateProfessional({
        id: "",
        name: "",
      });
      return;
    }

    updateProfessional(professional);
  };

  const handleImport = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    try {
      setImportWarning("");
      const result = await importSamplesFile(file);
      const existingIdentifiers = new Set(
        form.patients.flatMap((patient) =>
          [patient.identification, patient.chip]
            .map((value) => value.trim().toLocaleLowerCase("es"))
            .filter(Boolean),
        ),
      );
      const warnings = [...result.warnings];
      const patients = result.patients.filter((patient, index) => {
        const duplicate = [patient.identification, patient.chip]
          .map((value) => value.trim().toLocaleLowerCase("es"))
          .filter(Boolean)
          .some((value) => existingIdentifiers.has(value));
        if (duplicate) {
          warnings.push(`El registro ${index + 1} ya existe en esta solicitud y se omitió.`);
          return false;
        }
        return true;
      }).map((patient) => {
        const species = patient.speciesName
          ? catalogs.species.find((item) =>
              item.name.trim().toLocaleLowerCase("es") === patient.speciesName.trim().toLocaleLowerCase("es"),
            )
          : catalogs.species.find((item) => item.id === form.speciesId);
        if (patient.speciesName && !species) {
          warnings.push(`No se encontró la especie "${patient.speciesName}" en el catálogo; selecciónela antes de guardar.`);
        }
        return {
          ...patient,
          speciesId: species?.id ?? "",
          speciesName: species?.name ?? patient.speciesName,
        };
      });
      setImportPreview({ patients, warnings });
    } catch (importError) {
      setImportWarning(getErrorMessage(importError));
    } finally {
      event.target.value = "";
    }
  };

  const confirmImport = () => {
    if (!importPreview) return;
    updateForm({
      patients: [
        ...form.patients,
        ...importPreview.patients.map((patient, index) => ({
          ...patient,
          number: String(form.patients.length + index + 1),
        })),
      ],
    });
    const summary = `Se agregaron ${importPreview.patients.length} paciente(s).`;
    setImportWarning(
      importPreview.warnings.length
        ? `${summary} ${importPreview.warnings.join(" ")}`
        : summary,
    );
    setImportPreview(null);
  };

  const requestClose = () => {
    if (saving) return;

    if (
      dirty &&
      !window.confirm(
        "Hay cambios sin guardar. ¿Desea cerrar y descartarlos?",
      )
    ) {
      return;
    }

    onClose();
  };

  const validate = (): boolean => {
    if (!form.entryDate) {
      setError("La fecha de ingreso es obligatoria.");
      return false;
    }

    if (!form.clientId || !form.clientName) {
      setError("Seleccione un cliente.");
      return false;
    }

    if (!form.speciesId || !form.speciesName) {
      setError("Seleccione una especie.");
      return false;
    }

    if (form.patients.length === 0) {
      setError("Agregue al menos un paciente.");
      return false;
    }

    for (const patient of form.patients) {
      if (
        !patient.name.trim() &&
        !patient.identification.trim() &&
        !patient.chip.trim()
      ) {
        setError(
          `El paciente ${patient.number} debe tener nombre, identificación o chip.`,
        );
        return false;
      }

      if (!patient.speciesId) {
        setError(
          `El paciente ${patient.number} debe tener una especie.`,
        );
        return false;
      }

      if (!patient.sampleType) {
        setError(
          `El paciente ${patient.number} debe tener un tipo de muestra.`,
        );
        return false;
      }

      if (patient.exams.length === 0) {
        setError(
          `El paciente ${patient.number} debe tener al menos un examen asociado.`,
        );
        return false;
      }

      const incompatibleExam = patient.exams.find((requestedExam) => {
        const exam = catalogs.exams.find((item) => item.id === requestedExam.examId);
        return exam && exam.species.length > 0 &&
          !exam.species.some((species) => species.id === patient.speciesId);
      });
      if (incompatibleExam) {
        setError(
          `El examen "${incompatibleExam.name}" no está configurado para la especie de ${patient.name || `paciente ${patient.number}`}.`,
        );
        return false;
      }
    }

    return true;
  };

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setError("");

    if (request?.isLocked) {
      setError("La solicitud está bloqueada y no puede modificarse.");
      return;
    }

    if (!validate()) return;

    const uniquePatients = form.patients.map((patient, index) => ({
      ...patient,
      number: String(index + 1),
      exams: Array.from(
        new Map(
          patient.exams.map((exam) => [exam.examId, exam]),
        ).values(),
      ),
    }));

    const payload: LaboratoryRequestWritePayload = {
      entryDate: new Date(form.entryDate).toISOString(),
      clientId: form.clientId,
      clientName:
        selectedClient?.name ?? form.clientName,
      speciesId: form.speciesId,
      speciesName: form.speciesName,
      status: form.status,
      owner: {
        ...form.owner,
        fullName: form.owner.fullName.trim(),
        document: form.owner.document.trim(),
        phone: form.owner.phone.trim(),
        email: form.owner.email.trim(),
        address: form.owner.address.trim(),
      },
      professional: {
        ...form.professional,
        name: form.professional.name.trim(),
        professionalCard: form.professional.professionalCard.trim(),
        clinic: form.professional.clinic.trim(),
        phone: form.professional.phone.trim(),
        email: form.professional.email.trim(),
      },
      epidemiology: {
        ...form.epidemiology,
        totalPopulation:
          form.epidemiology.totalPopulation === null
            ? null
            : Number(form.epidemiology.totalPopulation),
        totalSick:
          form.epidemiology.totalSick === null
            ? null
            : Number(form.epidemiology.totalSick),
        totalDead:
          form.epidemiology.totalDead === null
            ? null
            : Number(form.epidemiology.totalDead),
      },
      patients: uniquePatients,
    };

    try {
      await onSave(payload);
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    }
  };

    return(
        <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101A2D]/55 p-2 backdrop-blur-[2px] sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-form-title"
        className="flex max-h-[96vh] w-full max-w-370 flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-slate-200 bg-[#1B2B4B] px-5 py-4 text-white sm:px-7">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#7DE0E8]">
              Solicitudes
            </p>
            <h2
              id="request-form-title"
              className="text-lg font-extrabold"
            >
              {request ? "EDITAR SOLICITUD" : "AGREGAR SOLICITUD"}
            </h2>
          </div>

          <button
            type="button"
            onClick={requestClose}
            disabled={saving}
            className="rounded-xl p-2 text-white/80 hover:bg-white/10 disabled:opacity-50"
            aria-label="Cerrar formulario"
          >
            <X size={20} />
          </button>
        </header>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-7">
            {error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                {error}
              </div>
            )}

            <section className="space-y-4">
              <h3 className="border-b border-slate-200 pb-2 font-extrabold text-[#1B2B4B]">
                Información general
              </h3>

              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
                <div>
                  <label className={LABEL_CLASS}>
                    Fecha de ingreso *
                  </label>
                  <input
                    type="datetime-local"
                    value={form.entryDate}
                    onChange={(event) =>
                      updateForm({ entryDate: event.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Cliente *
                  </label>
                  <select
                    value={form.clientId}
                    onChange={(event) =>
                      changeClient(event.target.value)
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="">Seleccione un cliente</option>
                    {catalogs.clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.name}
                      </option>
                    ))}
                  </select>
                  {clientsError ? (
                    <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
                      No se pudieron cargar los clientes: {clientsError}
                    </p>
                  ) : catalogs.clients.length === 0 ? (
                    <p className="mt-1.5 text-xs text-[#6B7A99]">
                      No hay clientes registrados. Cree uno desde el módulo Clientes.
                    </p>
                  ) : null}
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Especie *
                  </label>
                  <select
                    value={form.speciesId}
                    onChange={(event) =>
                      changeSpecies(event.target.value)
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="">Seleccione una especie</option>
                    {catalogs.species.map((species) => (
                      <option key={species.id} value={species.id}>
                        {species.name}
                      </option>
                    ))}
                  </select>
                  {speciesError && (
                    <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
                      No se pudieron mostrar las especies: {speciesError}
                    </p>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>Código</label>
                  <input
                    value={request?.code ?? "Generado automáticamente"}
                    disabled
                    className={`${INPUT_CLASS} bg-slate-100`}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Estado</label>
                  <select
                    value={form.status}
                    onChange={(event) =>
                      updateForm({
                        status: event.target.value as RequestStatus,
                      })
                    }
                    className={INPUT_CLASS}
                  >
                    {STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.txt,.tsv,text/csv,text/plain"
                  onChange={handleImport}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 rounded-xl border border-[#2BB5C3] px-4 py-2 text-sm font-bold text-[#1B2B4B]"
                >
                  <Upload size={16} />
                  IMPORTAR MUESTRAS
                </button>

                {importWarning && (
                  <p className="mt-2 text-xs text-slate-600">
                    {importWarning}
                  </p>
                )}
                {importPreview && (
                  <div className="mt-3 space-y-3 rounded-xl border border-sky-200 bg-sky-50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold text-[#1B2B4B]">
                        Previsualización: {importPreview.patients.length} registro(s) válido(s)
                      </p>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setImportPreview(null)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold">Cancelar</button>
                        <button type="button" onClick={confirmImport} disabled={!importPreview.patients.length} className="rounded-lg bg-[#2BB5C3] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">Agregar registros</button>
                      </div>
                    </div>
                    {importPreview.warnings.length > 0 && (
                      <ul className="list-inside list-disc space-y-1 text-xs text-amber-800">
                        {importPreview.warnings.map((warning, index) => <li key={`${index}:${warning}`}>{warning}</li>)}
                      </ul>
                    )}
                    <div className="max-h-44 overflow-auto rounded-lg border border-sky-100 bg-white">
                      <table className="w-full min-w-155 text-left text-xs">
                        <thead className="sticky top-0 bg-slate-100"><tr><th className="p-2">Nombre</th><th className="p-2">Identificación</th><th className="p-2">Chip</th><th className="p-2">Especie</th><th className="p-2">Raza</th><th className="p-2">Sexo / edad</th><th className="p-2">Muestra</th></tr></thead>
                        <tbody>{importPreview.patients.map((patient) => <tr key={patient.id} className="border-t border-slate-100"><td className="p-2">{patient.name || "—"}</td><td className="p-2">{patient.identification || "—"}</td><td className="p-2">{patient.chip || "—"}</td><td className="p-2">{patient.speciesName || "—"}</td><td className="p-2">{patient.breed || "—"}</td><td className="p-2">{patient.sex} / {patient.age || "—"}</td><td className="p-2">{patient.sampleType}</td></tr>)}</tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <div className="my-6">
              <RequestPatients
                patients={form.patients}
                species={catalogs.species}
                breeds={catalogs.breeds}
                exams={catalogs.exams}
                onChange={(patients) =>
                  updateForm({ patients })
                }
              />
            </div>

            <section className="space-y-4">
              <h3 className="border-b border-slate-200 pb-2 font-extrabold text-[#1B2B4B]">
                Información complementaria
              </h3>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={LABEL_CLASS}>
                      Remisión / Laboratorio externo
                    </label>
                    <input
                      value={form.epidemiology.externalReferral}
                      onChange={(event) =>
                        updateEpidemiology({
                          externalReferral: event.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Propietario
                    </label>
                    <input
                      value={form.owner.fullName}
                      onChange={(event) =>
                        updateOwner({ fullName: event.target.value })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Tarjeta profesional
                    </label>
                    <input
                      value={form.professional.professionalCard}
                      onChange={(event) =>
                        updateProfessional({
                          professionalCard: event.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Profesional que solicita
                    </label>
                    <select
                      value={form.professional.id}
                      onChange={(event) =>
                        changeProfessional(event.target.value)
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="">Seleccione un profesional</option>
                      {catalogs.professionals.map((professional) => (
                        <option
                          key={professional.id}
                          value={professional.id}
                        >
                          {professional.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Toma de muestra / Fecha
                    </label>
                    <input
                      type="datetime-local"
                      value={
                        form.epidemiology.sampleTakenAt
                          ? toLocalDateTime(
                              form.epidemiology.sampleTakenAt,
                            )
                          : ""
                      }
                      onChange={(event) =>
                        updateEpidemiology({
                          sampleTakenAt: event.target.value
                            ? new Date(event.target.value).toISOString()
                            : "",
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>Predio</label>
                    <input
                      value={form.epidemiology.premise}
                      onChange={(event) =>
                        updateEpidemiology({
                          premise: event.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Total población
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={
                        form.epidemiology.totalPopulation ?? ""
                      }
                      onChange={(event) =>
                        updateEpidemiology({
                          totalPopulation:
                            event.target.value === ""
                              ? null
                              : Number(event.target.value),
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Total enfermos
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.epidemiology.totalSick ?? ""}
                      onChange={(event) =>
                        updateEpidemiology({
                          totalSick:
                            event.target.value === ""
                              ? null
                              : Number(event.target.value),
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Total muertos
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.epidemiology.totalDead ?? ""}
                      onChange={(event) =>
                        updateEpidemiology({
                          totalDead:
                            event.target.value === ""
                              ? null
                              : Number(event.target.value),
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className={LABEL_CLASS}>
                      Observaciones de la muestra
                    </label>
                    <textarea
                      rows={3}
                      value={
                        form.epidemiology.sampleObservations
                      }
                      onChange={(event) =>
                        updateEpidemiology({
                          sampleObservations: event.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={LABEL_CLASS}>Email</label>
                    <input
                      type="email"
                      value={form.owner.email}
                      onChange={(event) =>
                        updateOwner({ email: event.target.value })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Documento del propietario
                    </label>
                    <input
                      value={form.owner.document}
                      onChange={(event) =>
                        updateOwner({
                          document: event.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Celular del propietario
                    </label>
                    <input
                      value={form.owner.phone}
                      onChange={(event) =>
                        updateOwner({ phone: event.target.value })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>Dirección</label>
                    <input
                      value={form.owner.address}
                      onChange={(event) =>
                        updateOwner({
                          address: event.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Límite de reporte / Fecha
                    </label>
                    <input
                      type="datetime-local"
                      value={
                        form.epidemiology.reportLimitAt
                          ? toLocalDateTime(
                              form.epidemiology.reportLimitAt,
                            )
                          : ""
                      }
                      onChange={(event) =>
                        updateEpidemiology({
                          reportLimitAt: event.target.value
                            ? new Date(event.target.value).toISOString()
                            : "",
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>Vereda</label>
                    <input
                      value={form.epidemiology.village}
                      onChange={(event) =>
                        updateEpidemiology({
                          village: event.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Departamento
                    </label>
                    <input
                      value={form.epidemiology.department}
                      onChange={(event) =>
                        updateEpidemiology({
                          department: event.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>Municipio</label>
                    <input
                      value={form.epidemiology.municipality}
                      onChange={(event) =>
                        updateEpidemiology({
                          municipality: event.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className={LABEL_CLASS}>
                      Objetivo del examen
                    </label>
                    <input
                      value={form.epidemiology.objective}
                      onChange={(event) =>
                        updateEpidemiology({
                          objective: event.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className={LABEL_CLASS}>
                      Observaciones internas
                    </label>
                    <textarea
                      rows={3}
                      value={
                        form.epidemiology.internalObservations
                      }
                      onChange={(event) =>
                        updateEpidemiology({
                          internalObservations: event.target.value,
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>
            </section>

            <div className="my-6 grid gap-4 sm:grid-cols-3">
              <div>
                <label className={LABEL_CLASS}>Versión</label>
                <input
                  value={form.version}
                  disabled
                  className={`${INPUT_CLASS} bg-slate-100`}
                />
              </div>
            </div>

            {request && (
              <RequestHistory history={request.history} />
            )}
          </div>

          <footer className="flex shrink-0 justify-end border-t border-slate-200 bg-white px-5 py-4 sm:px-7">
            {request && onLock && (
              <button
                type="button"
                onClick={() => void onLock(request, !request.isLocked)}
                disabled={saving}
                className="mr-auto rounded-xl border border-[#1B2B4B] px-5 py-2.5 text-sm font-extrabold text-[#1B2B4B] disabled:opacity-50"
              >
                {request.isLocked ? "DESBLOQUEAR" : "BLOQUEAR"}
              </button>
            )}
            {request?.isLocked && (
              <span className="mr-3 self-center rounded-lg bg-amber-100 px-3 py-2 text-xs font-bold text-amber-800">
                Solicitud bloqueada
              </span>
            )}
            <button
              type="submit"
              disabled={saving || Boolean(request?.isLocked)}
              className="rounded-xl bg-[#2BB5C3] px-7 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-[#2BB5C3]/20 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "GUARDANDO..." : "GUARDAR"}
            </button>
          </footer>
        </form>
      </section>
    </div>

    )

}