import type { LaboratoryRequest, LaboratoryRequestWritePayload, RequestDeleteResponse, RequestListResponse, RequestSaveResponse } from "../types/requests";
import type { RequestResultData, RequestResultsResponse, SaveRequestResultsResponse } from "../types/requestResults";
import { request } from "./resources";


export const requestApi = {
    list(params?: {
        page?: number;
        pageSize?: number;
        search?: string;
    }): Promise<RequestListResponse> {
        const query = new URLSearchParams();
        if (params?.page) query.set("page", String(params.page));
        if (params?.pageSize) query.set("pageSize", String(params.pageSize));
        if (params?.search) query.set("search", params.search);
        const suffix = query.size > 0 ? `?${query.toString()}` : "";
        return request<RequestListResponse>(`/requests.php${suffix}`);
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

    setLocked(id: string, isLocked: boolean): Promise<{ request: LaboratoryRequest; message: string }> {
        return request<{ request: LaboratoryRequest; message: string }>("/requests.php", {
            method: "PATCH",
            body: JSON.stringify({ id, isLocked }),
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