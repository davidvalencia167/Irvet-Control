import type { Parameter, Species } from "./parameters";


export type ExamStatus = "active" | "inactive";
export type ExamReportType = "standard" | "interpreted" | "external";

export interface ExamTestType {
    id: string;
    name: string;
    description: string;
    status: ExamStatus;
    createdAt: string;
    updatedAt: string;
}

export interface ExamParameter {
    id: string;
    examId: string;
    parameterId: string;
    sortOrder: number;
}

export interface Exam {
    id: string;
    name: string;
    testTypeId: string;
    testTypeName: string;
    price: number;
    interpretation: string;
    parameterLinks: ExamParameter[];
    parameters: Parameter[];
    species: Species[];
    reportType: ExamReportType;
    maxReportHours: number;
    externalLab: string;
    requiresIca: string;
    status: ExamStatus;
    createdAt: string;
    updatedAt: string;
}

export interface ExamWritePayload {
    name: string;
    testTypeId: string;
    price: number;
    interpretation: string;
    parameterIds: string[];
    speciesIds: string[];
    reportType: ExamReportType;
    maxReportHours: number;
    externalLab: string;
    requiresIca: boolean;
    status: ExamStatus;
}

export interface ExamTestTypeWritePayload {
    name: string;
    description: string;
    status: ExamStatus;
}