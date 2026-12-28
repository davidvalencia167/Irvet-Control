export interface RequestResultAnalysis {
    examId: string;
    analyst: string;
    analyzedAt: string;
    lot: string;
}

export interface RequestResultEntry {
    patientId: string;
    examId: string;
    parameterId: string;
    value: string;
    observations: string;
}

export interface RequestResultData {
    requestId: string;
    caseCode: string;
    resultDate: string;
    notes: string;
    analyses: RequestResultAnalysis[];
    entries: RequestResultEntry[];
}

export interface RequestResultVersion {
    version: number;
    createdAt: string;
    createdBy: string;
    data: RequestResultData;
}

export interface RequestResultsResponse {
    current: RequestResultVersion | null;
    history: RequestResultVersion[];
}

export interface SaveRequestResultsResponse {
    result: RequestResultVersion;
    message: string;
}
