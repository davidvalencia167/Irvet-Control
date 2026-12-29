import type { Exam } from "./exams";
import type { Species } from "./parameters";
import type { BreedWithSpecies } from "./breeds";


export type RequestStatus = 
    | "Pendiente"
    | "En proceso"
    | "Completada"
    | "Anulada";

export type RequestSex = "Macho" | "Hembra";

export type SampleType =
    | "Sangre"
    | "Suero"
    | "Plasma"
    | "Orina"
    | "Heces"
    | "Tejido"
    | "Hisopado"
    | "Otro";


export interface RequestOwner {
    fullName: string;
    document: string;
    phone: string;
    email: string;
    address: string;
}

export interface RequestProfessional {
    id: string;
    name: string;
    professionalCard: string;
    clinic: string;
    phone: string;
    email: string;
}

export interface RequestPatient {
    id: string;
    requestId?: string;
    number: string;
    identification: string;
    chip: string;
    registration: string;
    name: string;
    breed: string;
    sex: RequestSex;
    age: string;
    speciesId: string;
    speciesName: string;
    sampleType: SampleType;
    observations: string;
    exams: RequestedExam[];
}

export interface RequestedExam {
    id: string;
    patientId: string;
    examId: string;
    name: string;
    sampleType: SampleType;
    resultStatus: "Pendiente" | "En proceso" | "Completado";
}

export interface RequestEpidemiology {
    externalReferral: string;
    externalLaboratory: string;
    sampleTakenAt: string;
    reportLimitAt: string;
    premise: string;
    totalPopulation: number | null;
    totalSick: number | null;
    totalDead: number | null;
    department: string;
    municipality: string;
    village: string;
    objective: string;
    sampleObservations: string;
    internalObservations: string;
}

export interface RequestHistoryEntry {
    id: string;
    requestId: string;
    userId: string;
    userName: string;
    change: string;
    previousValue: string;
    newValue: string;
    createdAt: string;
}

export interface LaboratoryRequest {
    id: string;
    code: string;
    entryDate: string;
    clientId: string;
    clientName: string;
    speciesId: string;
    speciesName: string;
    status: RequestStatus;
    version: number;
    owner: RequestOwner;
    professional: RequestProfessional;
    epidemiology: RequestEpidemiology;
    patients: RequestPatient[];
    history: RequestHistoryEntry[];
    createdAt: string;
    updatedAt: string;
    createdById: string;
    createdByName: string;
    updatedById: string;
    updatedByName: string;
    isLocked?: boolean;
    lockedAt?: string;
    lockedById?: string;
    lockedByName?: string;
}

export type LaboratoryRequestWritePayload = Omit<
    LaboratoryRequest,
    | "id"
    | "code"
    | "version"
    | "history"
    | "createdAt"
    | "updatedAt"
    | "createdById"
    | "createdByName"
    | "updatedById"
    | "updatedByName"
    | "isLocked"
    | "lockedAt"
    | "lockedById"
    | "lockedByName"
>;

export interface RequestListResponse {
    requests: LaboratoryRequest[];
    total: number;
}

export interface RequestSaveResponse {
    request?: LaboratoryRequest;
    message?: string;
}

export interface RequestDeleteResponse {
    message: string;
}

export interface RequestCatalogOption {
    id: string;
    name: string;
    description?: string;
}

export interface ImportSamplesResult {
    patients: RequestPatient[];
    warnings: string[];
}

export const EMPTY_OWNER: RequestOwner = {
    fullName: "",
    document: "",
    phone: "",
    email: "",
    address: "",
};

export const EMPTY_PROFESSIONAL: RequestProfessional = {
    id: "",
    name: "",
    professionalCard: "",
    clinic: "",
    phone: "",
    email: "",
};

export const EMPTY_EPIDEMIOLOGY: RequestEpidemiology = {
    externalReferral: "",
    externalLaboratory: "",
    sampleTakenAt: "",
    reportLimitAt: "",
    premise: "",
    totalPopulation: null,
    totalSick: null,
    totalDead: null,
    department: "",
    municipality: "",
    village: "",
    objective: "",
    sampleObservations: "",
    internalObservations: "",
};

export interface RequestFormCatalogs {
    species: Species[];
    breeds: BreedWithSpecies[];
    exams: Exam[];
    patients: RequestCatalogOption[];
    clients: RequestCatalogOption[];
    professionals: RequestProfessional[];
}