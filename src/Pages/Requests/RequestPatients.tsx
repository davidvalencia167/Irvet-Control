import { useMemo, useState } from "react";
import type { Exam } from "../../types/exams";
import type { Species } from "../../types/parameters";
import type { BreedWithSpecies } from "../../types/breeds";
import type { RequestPatient, RequestSex, SampleType } from "../../types/requests";
import { Plus, Search, Trash2 } from "lucide-react";


interface RequestPatientsProps {
    patients: RequestPatient[];
    species: Species[];
    breeds: BreedWithSpecies[];
    exams: Exam[];
    onChange: (patients: RequestPatient[]) => void;
}

const SEX_OPTIONS: RequestSex[] = ["Macho", "Hembra"];

const SAMPLE_OPTIONS: SampleType[] = [
    "Sangre",
    "Suero",
    "Plasma",
    "Orina",
    "Heces",
    "Tejido",
    "Hisopado",
    "Otro",
];

const INPUT_CLASS =
    "w-full rounded-lg border border-slate-200 bg-[#F7F9FC] px-2 py-2 text-xs text-[#1B2B4B] outline-none focus:border-[#2BB5C3]";

export default function RequestPatients({patients, species, breeds, exams, onChange}: RequestPatientsProps) {
    const [examSearch, setExamSearch] = useState<Record<string, string>>({});
    
    const activeExams = useMemo(
        () => exams.filter((exam) => exam.status === "active"),
        [exams],
    );

    const addPatient = () => {
        onChange([
            ...patients,
            {
                id: crypto.randomUUID(),
                number: String(patients.length + 1),
                identification: "",
                chip: "",
                registration: "",
                name: "",
                breed: "",
                sex: "Macho",
                age: "",
                speciesId: "",
                speciesName: "",
                sampleType: "Sangre",
                observations: "",
                exams: [],
            },
        ]);
    };

    const removePatient = (patientId: string) => {
        if (!window.confirm("¿Desea eliminar este paciente y sus exámenes asociados?")) {
            return;
        }
        
        onChange(
            patients
                .filter((patient) => patient.id !== patientId)
                .map((patient, index) => ({ ...patient, number: String(index + 1) })),
        );
    };

    const updatePatient = (
        patientId: string,
        changes: Partial<RequestPatient>,
    ) => {
        onChange(
            patients.map((patient) => 
                patient.id === patientId
                ? { ...patient, ...changes }
                : patient,
            ),
        );
    };

    const toggleExam = (patient: RequestPatient, exam: Exam) => {
        const exists = patient.exams.some(
            (selected) => selected.examId === exam.id,
        );

        if (exists) {
            updatePatient(patient.id, {
                exams: patient.exams.filter(
                    (selected) => selected.examId !== exam.id,
                ),
            });
            return;
        }

        updatePatient(patient.id, {
            exams: [
                ...patient.exams,
                {
                    id: crypto.randomUUID(),
                    patientId: patient.id,
                    examId: exam.id,
                    name: exam.name,
                    sampleType: patient.sampleType,
                    resultStatus: "Pendiente",
                },
            ],
        });
    };

    const updateSpecies = (patient: RequestPatient, speciesId: string) => {
        const selected = species.find((item) => item.id === speciesId);
        const currentBreed = breeds.some(
            (breed) => breed.especieId === speciesId && breed.nombre === patient.breed,
        )
            ? patient.breed
            : "";

        updatePatient(patient.id, {
            speciesId,
            speciesName: selected?.name ?? "",
            breed: currentBreed,
        });
    };

    const filteredExams = (patient: RequestPatient) => {
        const search = (
            examSearch[patient.id] ?? ""
        ).trim().toLocaleLowerCase("es");

        return activeExams.filter(
            (exam) =>
                (exam.species.length === 0 || exam.species.some((item) => item.id === patient.speciesId)) &&
                (!search ||
                    exam.name.toLocaleLowerCase("es").includes(search) ||
                    exam.testTypeName.toLocaleLowerCase("es").includes(search)),
        );
    }

    return(
        <section className="space-y-3">
            <div className="flex items-center justify-between">
                <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#2BB5C3]">Pacientes</p>
                    <h3 className="font-extrabold text-[#1B2B4B]">Registro de pacientes</h3>
                </div>

                <button type="button" onClick={addPatient} className="flex items-center gap-2 rounded-xl bg-[#1B2B4B] px-3 py-2 text-xs font-bold text-white">
                    <Plus size={15}/>
                    AGREGAR PACIENTE
                </button>
            </div>

            {patients.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
                    No hay pacientes registrados.
                </div>
            ): (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full min-w-362.5 text-left">
                        <thead className="bg-[#F7F9FC] text-[10px] uppercase tracking-wide text-[#6B7A99]">
                            <tr>
                                <th className="px-2 py-3">Número</th>
                                <th className="px-2 py-3">Nombre / identificación</th>
                                <th className="px-2 py-3">Chip</th>
                                <th className="px-2 py-3">Registro</th>
                                <th className="px-2 py-3">Especie</th>
                                <th className="px-2 py-3">Raza</th>
                                <th className="px-2 py-3">Sexo</th>
                                <th className="px-2 py-3">Edad</th>
                                <th className="w-72 px-2 py-3">Examen / perfil</th>
                                <th className="px-2 py-3">Tipo de muestra</th>
                                <th className="w-12 px-2 py-3">Acción</th>
                            </tr>
                        </thead>

                        <tbody>
                            {patients.map((patient) => (
                                <tr key={patient.id} className="border-t border-slate-100 align-top">
                                    <td className="px-2 py-3 text-sm font-bold text-[#1B2B4B]">{patient.number}</td>
                                    <td className="space-y-1 px-2 py-2">
                                        <input value={patient.name} onChange={(event) => updatePatient(patient.id, {name: event.target.value})} placeholder="Nombre" className={INPUT_CLASS} />
                                        <input value={patient.identification} onChange={(event) => updatePatient(patient.id, {identification: event.target.value})} placeholder="Identificación" className={INPUT_CLASS} />
                                    </td>

                                    <td className="px-2 py-2">
                                        <input value={patient.chip} onChange={(event) => updatePatient(patient.id, {chip: event.target.value})} className={INPUT_CLASS} />
                                    </td>

                                    <td className="px-2 py-2">
                                        <input value={patient.registration} onChange={(event) => updatePatient(patient.id, {registration: event.target.value})} className={INPUT_CLASS} />
                                    </td>

                                    <td className="px-2 py-2">
                                        <select value={patient.speciesId} onChange={(event) => updateSpecies(patient, event.target.value)} className={INPUT_CLASS}>
                                            <option value="">Seleccione</option>
                                            {species.map((item) => (
                                                <option key={item.id} value={item.id}>{item.name}</option>
                                            ))}
                                        </select>
                                    </td>

                                    <td className="px-2 py-2">
                                        <select value={patient.breed} onChange={(event) => updatePatient(patient.id, {breed: event.target.value})} disabled={!patient.speciesId} className={`${INPUT_CLASS} disabled:cursor-not-allowed disabled:opacity-60`}>
                                            <option value="">
                                                {!patient.speciesId
                                                    ? "Seleccione primero una especie"
                                                    : breeds.some((breed) => breed.especieId === patient.speciesId)
                                                        ? "Seleccione una raza"
                                                        : "No hay razas para esta especie"}
                                            </option>
                                            {patient.breed && !breeds.some((breed) => breed.especieId === patient.speciesId && breed.nombre === patient.breed) && (
                                                <option value={patient.breed}>{patient.breed} (sin catálogo)</option>
                                            )}
                                            {breeds
                                                .filter((breed) => breed.especieId === patient.speciesId)
                                                .map((breed) => (
                                                    <option key={breed.id} value={breed.nombre}>{breed.nombre}</option>
                                                ))}
                                        </select>
                                    </td>

                                    <td className="px-2 py-2">
                                        <select value={patient.sex} onChange={(event) => updatePatient(patient.id, {sex: event.target.value as RequestSex})} className={INPUT_CLASS}>
                                            {SEX_OPTIONS.map((sex) => (
                                                <option key={sex} value={sex}>{sex}</option>
                                            ))}
                                        </select>
                                    </td>

                                    <td className="px-2 py-2">
                                        <input value={patient.age} onChange={(event) => updatePatient(patient.id, {age: event.target.value})} className={INPUT_CLASS} />
                                    </td>

                                    <td className="px-2 py-2">
                                        <div className="relative mb-2">
                                            <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400"/>
                                            <input value={examSearch[patient.id] ?? ""} onChange={(event) => setExamSearch((current) => ({...current, [patient.id]: event.target.value}))} placeholder="Buscar examen" className={`${INPUT_CLASS} pl-7`} />
                                        </div>

                                        <div className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-slate-100 p-2">
                                            {filteredExams(patient).map((exam) => {
                                                const selected = patient.exams.some(
                                                    (item) => item.examId === exam.id,
                                                );

                                                return (
                                                    <label key={exam.id} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-xs hover:bg-slate-50">
                                                        <input type="checkbox" checked={selected} onChange={() => toggleExam(patient, exam)} />
                                                        <span>{exam.name}</span>
                                                    </label>
                                                );
                                            })}
                                        </div>

                                        {patient.exams.length > 0 && (
                                            <div className="mt-2 space-y-2">
                                                {patient.exams.map((selectedExam) => (
                                                    <label key={selectedExam.id} className="flex items-center gap-2 text-[10px] text-slate-600">
                                                        <span className="min-w-0 flex-1 truncate">{selectedExam.name}</span>
                                                        <select
                                                            value={selectedExam.sampleType}
                                                            aria-label={`Tipo de muestra para ${selectedExam.name}`}
                                                            onChange={(event) => {
                                                                const sampleType = event.target.value as SampleType;
                                                                updatePatient(patient.id, {
                                                                    exams: patient.exams.map((item) =>
                                                                        item.id === selectedExam.id ? { ...item, sampleType } : item,
                                                                    ),
                                                                });
                                                            }}
                                                            className="rounded border border-slate-200 bg-white px-1 py-1"
                                                        >
                                                            {SAMPLE_OPTIONS.map((sampleType) => <option key={sampleType} value={sampleType}>{sampleType}</option>)}
                                                        </select>
                                                    </label>
                                                ))}
                                            </div>
                                        )}
                                    </td>

                                    <td className="px-2 py-2">
                                        <select value={patient.sampleType} onChange={(event) => {const sampleType = event.target.value as SampleType; updatePatient(patient.id, {sampleType})}} className={INPUT_CLASS}>
                                            {SAMPLE_OPTIONS.map((sampleType) => (
                                                <option key={sampleType} value={sampleType}>{sampleType}</option>
                                            ))}
                                        </select>
                                    </td>

                                    <td className="px-2 py-3">
                                        <button type="button" onClick={() => removePatient(patient.id)} title="Eliminar paciente" className="rounded-lg p-2 text-rose-600 hover:bg-rose-50">
                                            <Trash2 size={16}/>
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}