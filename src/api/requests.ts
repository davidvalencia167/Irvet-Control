import type { LaboratoryRequest, LaboratoryRequestWritePayload, RequestDeleteResponse, RequestListResponse, RequestSaveResponse } from "../types/requests";
import type { RequestResultData, RequestResultsResponse, SaveRequestResultsResponse } from "../types/requestResults";
import { request } from "./resources";


export const requestApi = {
    list(): Promise<RequestListResponse> {
        return request<RequestListResponse>("/requests.php");
    },

    get(id: string): Promise<{ request: LaboratoryRequest }> {
        return request<{ request: LaboratoryRequest }>(
            `/requests.php?id=${encodeURIComponent(id)}`,
        );
    },

    save(
        payload: LaboratoryRequestWritePayload,
        id?: string,
    ) : Promise<RequestSaveResponse> {
        return request<RequestSaveResponse>("/requests.php", {
            method: id ? "PUT" : "POST",
            body: JSON.stringify({
                ...payload,
                id,
            }),
        });
    },

    delete(id: string): Promise<RequestDeleteResponse> {
        return request<RequestDeleteResponse>("/requests.php", {
            method: "DELETE",
            body: JSON.stringify({ id }),
        });
    },

    getResults(requestId: string): Promise<RequestResultsResponse> {
        return request<RequestResultsResponse>(
            `/request-results.php?requestId=${encodeURIComponent(requestId)}`,
        );
    },

    saveResults(data: RequestResultData): Promise<SaveRequestResultsResponse> {
        return request<SaveRequestResultsResponse>("/request-results.php", {
            method: "POST",
            body: JSON.stringify(data),
        });
    },
};