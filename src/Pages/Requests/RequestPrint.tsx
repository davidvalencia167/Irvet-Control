import { Printer, X } from "lucide-react";
import type { LaboratoryRequest } from "../../types/requests";
import logoIrvet from "../../assets/logo_irvet.jpeg";

interface RequestPrintProps {
  request: LaboratoryRequest;
  onClose: () => void;
}

function formatDateTime(value: string): string {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(date);
}

export default function RequestPrint({
  request,
  onClose,
}: RequestPrintProps) {
  const printDocument = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-[#101A2D]/55 p-3 backdrop-blur-[2px] print:static print:block print:bg-white print:p-0">
      <style>{`@media print { body * { visibility: hidden !important; } #request-print-document, #request-print-document * { visibility: visible !important; } #request-print-document { position: absolute !important; inset: 0 !important; width: 100% !important; padding: 18mm !important; } }`}</style>
      <section className="flex max-h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:shadow-none">
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4 print:hidden">
          <h2 className="font-extrabold text-[#1B2B4B]">
            Hoja de trabajo
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={printDocument}
              className="flex items-center gap-2 rounded-xl bg-[#2BB5C3] px-4 py-2 text-sm font-bold text-white"
            >
              <Printer size={16} />
              Imprimir hoja
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        <article
          id="request-print-document"
          className="overflow-y-auto p-8 text-[12px] text-[#24324A] print:overflow-visible"
        >
          <header className="flex items-start justify-between border-b-2 border-[#1B2B4B] pb-5">
            <div className="flex items-center gap-4">
              <img
                src={logoIrvet}
                alt="IRVET"
                className="h-16 w-16 object-contain"
              />
              <div>
                <p className="text-lg font-extrabold text-[#1B2B4B]">
                  IRVET
                </p>
                <p>Laboratorio Veterinario</p>
              </div>
            </div>

            <div className="text-right">
              <p className="text-[10px] font-bold uppercase text-slate-500">
                Solicitud
              </p>
              <p className="text-xl font-extrabold text-[#1B2B4B]">
                {request.code}
              </p>
              <p>Versión {request.version}</p>
            </div>
          </header>

          <section className="mt-5 grid grid-cols-2 gap-6">
            <div>
              <h3 className="mb-2 border-b border-slate-300 pb-1 font-extrabold text-[#1B2B4B]">
                Información general
              </h3>
              <p>
                <strong>Fecha de ingreso:</strong>{" "}
                {formatDateTime(request.entryDate)}
              </p>
              <p>
                <strong>Cliente:</strong> {request.clientName || "—"}
              </p>
              <p>
                <strong>Especie:</strong> {request.speciesName || "—"}
              </p>
              <p>
                <strong>Estado:</strong> {request.status}
              </p>
            </div>

            <div>
              <h3 className="mb-2 border-b border-slate-300 pb-1 font-extrabold text-[#1B2B4B]">
                Profesional solicitante
              </h3>
              <p>
                <strong>Nombre:</strong>{" "}
                {request.professional.name || "—"}
              </p>
              <p>
                <strong>Tarjeta profesional:</strong>{" "}
                {request.professional.professionalCard || "—"}
              </p>
              <p>
                <strong>Clínica:</strong>{" "}
                {request.professional.clinic || "—"}
              </p>
              <p>
                <strong>Contacto:</strong>{" "}
                {request.professional.phone ||
                  request.professional.email ||
                  "—"}
              </p>
            </div>
          </section>

          <section className="mt-5">
            <h3 className="mb-2 border-b border-slate-300 pb-1 font-extrabold text-[#1B2B4B]">
              Propietario
            </h3>
            <div className="grid grid-cols-2 gap-x-6">
              <p>
                <strong>Nombre:</strong>{" "}
                {request.owner.fullName || "—"}
              </p>
              <p>
                <strong>Documento:</strong>{" "}
                {request.owner.document || "—"}
              </p>
              <p>
                <strong>Celular:</strong>{" "}
                {request.owner.phone || "—"}
              </p>
              <p>
                <strong>Email:</strong>{" "}
                {request.owner.email || "—"}
              </p>
              <p className="col-span-2">
                <strong>Dirección:</strong>{" "}
                {request.owner.address || "—"}
              </p>
            </div>
          </section>

          <section className="mt-5">
            <h3 className="mb-2 border-b border-slate-300 pb-1 font-extrabold text-[#1B2B4B]">
              Pacientes y exámenes
            </h3>

            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-2 text-left">
                    N.º
                  </th>
                  <th className="border border-slate-300 px-2 py-2 text-left">
                    Paciente
                  </th>
                  <th className="border border-slate-300 px-2 py-2 text-left">
                    Identificación
                  </th>
                  <th className="border border-slate-300 px-2 py-2 text-left">
                    Sexo / edad
                  </th>
                  <th className="border border-slate-300 px-2 py-2 text-left">
                    Muestra
                  </th>
                  <th className="border border-slate-300 px-2 py-2 text-left">
                    Exámenes
                  </th>
                </tr>
              </thead>
              <tbody>
                {request.patients.map((patient) => (
                  <tr key={patient.id}>
                    <td className="border border-slate-300 px-2 py-2">
                      {patient.number}
                    </td>
                    <td className="border border-slate-300 px-2 py-2">
                      {patient.name || "—"}
                      <br />
                      {patient.breed}
                    </td>
                    <td className="border border-slate-300 px-2 py-2">
                      {patient.identification || "—"}
                      {patient.chip && (
                        <>
                          <br />
                          Chip: {patient.chip}
                        </>
                      )}
                    </td>
                    <td className="border border-slate-300 px-2 py-2">
                      {patient.sex}
                      {patient.age && ` / ${patient.age}`}
                    </td>
                    <td className="border border-slate-300 px-2 py-2">
                      {patient.sampleType}
                    </td>
                    <td className="border border-slate-300 px-2 py-2">
                      {patient.exams.map((exam) => `${exam.name} (${exam.sampleType})`).join(", ") ||
                        "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="mt-5 grid grid-cols-2 gap-6">
            <div>
              <h3 className="mb-2 border-b border-slate-300 pb-1 font-extrabold text-[#1B2B4B]">
                Información epidemiológica
              </h3>
              <p>
                <strong>Remisión:</strong>{" "}
                {request.epidemiology.externalReferral || "—"}
              </p>
              <p>
                <strong>Predio:</strong>{" "}
                {request.epidemiology.premise || "—"}
              </p>
              <p>
                <strong>Población:</strong>{" "}
                {request.epidemiology.totalPopulation ?? "—"}
              </p>
              <p>
                <strong>Enfermos:</strong>{" "}
                {request.epidemiology.totalSick ?? "—"}
              </p>
              <p>
                <strong>Muertos:</strong>{" "}
                {request.epidemiology.totalDead ?? "—"}
              </p>
              <p>
                <strong>Toma de muestra:</strong>{" "}
                {formatDateTime(
                  request.epidemiology.sampleTakenAt,
                )}
              </p>
            </div>

            <div>
              <h3 className="mb-2 border-b border-slate-300 pb-1 font-extrabold text-[#1B2B4B]">
                Ubicación
              </h3>
              <p>
                <strong>Vereda:</strong>{" "}
                {request.epidemiology.village || "—"}
              </p>
              <p>
                <strong>Departamento:</strong>{" "}
                {request.epidemiology.department || "—"}
              </p>
              <p>
                <strong>Municipio:</strong>{" "}
                {request.epidemiology.municipality || "—"}
              </p>
              <p>
                <strong>Objetivo:</strong>{" "}
                {request.epidemiology.objective || "—"}
              </p>
              <p>
                <strong>Límite de reporte:</strong>{" "}
                {formatDateTime(
                  request.epidemiology.reportLimitAt,
                )}
              </p>
            </div>
          </section>

          <section className="mt-5 grid grid-cols-2 gap-6">
            <div>
              <h3 className="mb-2 border-b border-slate-300 pb-1 font-extrabold text-[#1B2B4B]">
                Observaciones de la muestra
              </h3>
              <p>
                {request.epidemiology.sampleObservations || "Sin observaciones."}
              </p>
            </div>
            <div>
              <h3 className="mb-2 border-b border-slate-300 pb-1 font-extrabold text-[#1B2B4B]">
                Observaciones internas
              </h3>
              <p>
                {request.epidemiology.internalObservations || "Sin observaciones."}
              </p>
            </div>
          </section>
        </article>
      </section>
    </div>
  );
}
