import type { LaboratoryRequest, LaboratoryRequestWritePayload, RequestDeleteResponse, RequestListResponse, RequestSaveResponse } from "../types/requests";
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
};