import type { ComboCatalogo, ServicioCatalogo } from "../constants/services";
import type { Cliente, Medico, Orden, Responsable } from "../types";
import type {
    Exam,
    ExamTestType,
    ExamTestTypeWritePayload,
    ExamWritePayload,
} from "../types/exams";
import type { DailyTask, TaskCategory, TaskForm } from "../types/tasks";
import type {
    Parameter,
    Species,
    SpeciesWritePayload,
} from "../types/parameters";
import { getCurrentUser, setSessionMarker } from "./auth";



const API_URL = "https://sistemaintegralirvet.com/irvet-api/api";

export async function request<T>(endpoint:string, options: RequestInit = {},): Promise<T> {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            ...(options.headers ?? {}),
        },
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        if (response.status === 401) {
            setSessionMarker(false);
            window.dispatchEvent(new Event("irvet:unauthorized"));
        }
        const detail = data?.message
            ?? data?.error
            ?? (Array.isArray(data?.errors) ? data.errors.join(", ") : "")
            ?? "";
        throw new Error(detail ? `${detail} (HTTP ${response.status})` : `Error en la solicitud (HTTP ${response.status})`);
    }

    return data as T;
}

export const api = {
    async users() {
        return request<{ users: Responsable[] }>("/users.php");
    },

    async clients() {
        return request<{ clients: Cliente[] }>("/clients.php");
    },

    async saveClient(client: Omit<Cliente, "id">, id?: string,) {
        return request<{client: Cliente}>("/clients.php", {
            method: id ? "PUT" : "POST",
            body: JSON.stringify({ ...client, id }),
        });
    },

    async toggleClient(id: string, estado: Cliente["estado"]) {
        return request("/clients.php", {
            method: "PATCH",
            body: JSON.stringify({ id, estado }),
        });
    },

    async deleteClient(id: string) {
        return request<{ message: string }>("/clients.php", {
            method: "DELETE",
            body: JSON.stringify({ id }),
        });
    },

    async veterinarians() {
        return request<{ veterinarians: Medico[] }>(
      "/veterinarians.php",
        );
    },

    async saveVeterinarian(veterinarian: Omit<Medico, "id">, id?: string,) {
        return request<{ veterinarian: Medico }>(
            "/veterinarians.php", {
                method: id ? "PUT" : "POST",
                body: JSON.stringify({ ...veterinarian, id }),
            },
        );
    },

    async toggleVeterinarian(id: string, estado: Medico["estado"],) {
        return request("/veterinarians.php", {
            method: "PATCH",
            body: JSON.stringify({id, estado})
        });
    },

    async catalog() {
        return request<{
      catalog: Record<string, ServicioCatalogo[]>;
    }>("/catalog.php");
    },

    async addService(service: ServicioCatalogo) {
        return request("/catalog.php", {
            method: "POST",
            body: JSON.stringify(service),
        });
    },

    async updateService(original: ServicioCatalogo, updated: ServicioCatalogo) {
        await request("/catalog.php", {
            method: "DELETE",
            body: JSON.stringify({
                categoria: original.categoria,
                nombre: original.nombre,
            }),
        });

        return request("/catalog.php", {
            method: "POST",
            body: JSON.stringify(updated),
        });
    },

    async deleteService(categoria: string, nombre: string) {
        return request("/catalog.php", {
            method: "DELETE",
            body: JSON.stringify({ categoria, nombre })
        });
    },

    async combos() {
        return request<{ combos: ComboCatalogo[] }>(
            "/combos.php",
        );
    },

    async addCombo(combo: ComboCatalogo) {
        const { id, ...comboSinId } = combo;
        void id;
        return request("/combos.php", {
            method: "POST",
            body: JSON.stringify(comboSinId)
        });
    },

    async updateCombo(combo: ComboCatalogo) {
        return request("/combos.php", {
            method: "POST",
            body: JSON.stringify(combo),
        });
    },

    async deleteCombo(id: string) {
        return request("/combos.php", {
            method: "DELETE",
            body: JSON.stringify({ id })
        });
    },

    async orders() {
        return request<{ orders: Orden[]}>("/orders.php");
    },

    async saveOrder(order: Orden) {
        return request<{ order: Orden}>("/orders.php", {
            method: "POST",
            body: JSON.stringify(order),
        });
    },

    async updateOrder(order: Orden) {
        return request<{ order: Orden}>("/orders.php", {
            method: "PUT",
            body: JSON.stringify(order),
        });
    },

    async deleteOrder(id: string) {
        return request("/orders.php", {
            method: "DELETE",
            body: JSON.stringify({ id }),
        });
    },

    async tasks() {
        return request<{
            tasks: DailyTask[];
            categories: TaskCategory[];
        }>("/tasks.php");
    },

    async saveTask(task: TaskForm, id?: string) {
        return request<{ task: DailyTask }>("/tasks.php", {
            method: id ? "PUT" : "POST",
            body: JSON.stringify({
            ...task,
            id,
            }),
        });
    },

    async deleteTask(id: string) {
        return request("/tasks.php", {
            method: "DELETE",
            body: JSON.stringify({ id }),
        });
    },

    async createTaskCategory(name: string) {
        return request<{ category: TaskCategory }>("/task-categories.php", {
            method: "POST",
            body: JSON.stringify({ name }),
        });
    },

    async parameters() {
        return request<{ parameters: Parameter[] }>("/parameters.php");
    },

    async saveParameter(parameter: Parameter, id?: string) {
        return request<{ parameter: Parameter }>("/parameters.php", {
            method: id ? "PUT" : "POST",
            body: JSON.stringify({ ...parameter, id }),
        });
    },

    async deleteParameter(id: string) {
        return request("/parameters.php", {
            method: "DELETE",
            body: JSON.stringify({ id }),
        });
    },

    async examTypes() {
        return request<{ examTypes: ExamTestType[] }>("/exam-types.php");
    },

    async saveExamType(examType: ExamTestTypeWritePayload, id?: string) {
        return request<{ examType: ExamTestType }>("/exam-types.php", {
            method: id ? "PUT" : "POST",
            body: JSON.stringify({ ...examType, id }),
        });
    },

    async deleteExamType(id: string) {
        return request<{ message: string }>("/exam-types.php", {
            method: "DELETE",
            body: JSON.stringify({ id }),
        });
    },

    async species() {
        return request<{ species: Species[] }>("/species.php");
    },

    async saveSpecies(species: SpeciesWritePayload, id?: string) {
        return request<{ species: Species }>("/species.php", {
            method: id ? "PUT" : "POST",
            body: JSON.stringify({ ...species, id }),
        });
    },

    async deleteSpecies(id: string) {
        return request<{ message: string }>("/species.php", {
            method: "DELETE",
            body: JSON.stringify({ id }),
        });
    },

    async exams() {
        return request<{ exams: Exam[] }>("/exams.php");
    },

    async saveExam(exam: ExamWritePayload, id?: string) {
        return request<{ exam: Exam }>("/exams.php", {
            method: id ? "PUT" : "POST",
            body: JSON.stringify({ ...exam, id }),
        });
    },

    async deleteExam(id: string) {
        return request<{ message: string }>("/exams.php", {
            method: "DELETE",
            body: JSON.stringify({ id }),
        });
    },

    currentUser: getCurrentUser,
};