
import { api, request } from "./resources";
import type { Exam, ExamWritePayload, ExamTestType, ExamTestTypeWritePayload } from "../types/exams";
import type { Parameter, Species } from "../types/parameters";

type SpeciesWritePayload = Pick<Species, "name" | "observations">;

export const examApi = {
    exams() {
        return request<{ exams: Exam[] }>("/exams.php");
    },

    saveExam(exam: ExamWritePayload, id?: string) {
        return request<{ exam: Exam }>("/exams.php", {
            method: id ? "PUT" : "POST",
            body: JSON.stringify({ ...exam, id }),
        });
    },

    deleteExam(id: string) {
        return request<{ message: string }>("/exams.php", {
            method: "DELETE",
            body: JSON.stringify({ id }),
        });
    },

    examTypes() {
        return request<{ examTypes: ExamTestType[] }>("/exam-types.php")
    },

    saveExamType(type: ExamTestTypeWritePayload, id?: string) {
        return request<{ examType: ExamTestType }>("/exam-types.php", {
            method: id ? "PUT" : "POST",
            body: JSON.stringify({ ...type, id }),
        });
    },

    deleteExamType(id: string) {
        return request<{ message: string }>("/exam-types.php", {
            method: "DELETE",
            body: JSON.stringify({ id }),
        });
    },

    species() {
        return request<{ species: Species[] }>("/species.php");
    },

    saveSpecies(species: SpeciesWritePayload, id?: string) {
        return request<{ species: Species }>("/species.php", {
            method: id ? "PUT" : "POST",
            body: JSON.stringify({ ...species, id }),
        });
    },

    deleteSpecies(id: string) {
        return request<{ message: string }>("/species.php", {
            method: "DELETE",
            body: JSON.stringify({ id }),
        });
    },

    parameters(): Promise<{ parameters: Parameter[] }> {
        return api.parameters();
    },

    saveParameter(parameter: Parameter, id?: string) {
        return api.saveParameter(parameter, id);
    },

    deleteParameter(id: string) {
        return api.deleteParameter(id);
    },
};