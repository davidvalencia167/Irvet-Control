import { useCallback, useEffect, useMemo, useState } from "react";
import type { RequestFormCatalogs, LaboratoryRequest, RequestProfessional } from "../../types/requests";
import type { Medico, Cliente } from "../../types";
import type { Species } from "../../types/parameters";
import type { Exam } from "../../types/exams";
import { requestApi } from "../../api/requests";
import { api } from "../../api/resources";
import { examApi } from "../../api/exams";
import { breedApi } from "../../api/breeds";
import { RefreshCw } from "lucide-react";
import RequestsList from "./RequestsList";
import RequestForm from "./RequestForm";
import RequestPrint from "./RequestPrint";
import RequestResults from "./RequestResults";

interface RequestsProps {
    initialClients?: Cliente[];
}


function getErrorMessage(error: unknown): string {
    return error instanceof Error
        ? error.message
        : "Ocurrió un error inesperado.";
}

export default function Requests({ initialClients = [] }: RequestsProps) {
    const [requests, setRequests] = useState<LaboratoryRequest[]>([]);
    const [clients, setClients] = useState<Cliente[]>(initialClients);
    const [clientsError, setClientsError] = useState("");
    const [speciesError, setSpeciesError] = useState("");
    const [medics, setMedics] = useState<Medico[]>([]);
    const [species, setSpecies] = useState<Species[]>([]);
    const [breeds, setBreeds] = useState<RequestFormCatalogs["breeds"]>([]);
    const [exams, setExams] = useState<Exam[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState("");
    const [formOpen, setFormOpen] = useState(false);
    const [printRequest, setPrintRequest] = useState<LaboratoryRequest | null>(null);
    const [resultsRequest, setResultsRequest] = useState<LaboratoryRequest | null>(null);
    const [editingRequest, setEditingRequest] = useState<LaboratoryRequest | null>(null);

    const loadData = useCallback(async (showSpinner = true) => {
        if (showSpinner) setLoading(true);

        let requestLoadError = "";

        try {
            const [
                requestResult,
                clientResult,
                medicalResult,
                speciesResult,
                breedResult,
                examResult,
            ] = await Promise.allSettled([
                requestApi.list(),
                api.clients(),
                api.veterinarians(),
                breedApi.species(),
                breedApi.breeds(),
                examApi.exams(),
            ]);

            const loadErrors: string[] = [];

            if (
                requestResult.status === "fulfilled" &&
                Array.isArray(requestResult.value?.requests)
            ) {
                setRequests(requestResult.value.requests);
            } else {
                const message = requestResult.status === "rejected"
                    ? getErrorMessage(requestResult.reason)
                    : "La API de solicitudes devolvió una respuesta inválida.";
                requestLoadError = message;
                loadErrors.push(`Solicitudes: ${message}`);
            }

            if (
                clientResult.status === "fulfilled" &&
                Array.isArray(clientResult.value?.clients)
            ) {
                setClients((current) => {
                    const apiClients = clientResult.value.clients;
                    const clientsById = new Map(
                        [...current, ...apiClients].map((client) => [client.id, client]),
                    );
                    return [...clientsById.values()];
                });
                setClientsError("");
            } else {
                const message = clientResult.status === "rejected"
                    ? getErrorMessage(clientResult.reason)
                    : "La API de clientes devolvió una respuesta inválida.";
                setClientsError(message);
                loadErrors.push(`Clientes: ${message}`);
            }

            if (
                medicalResult.status === "fulfilled" &&
                Array.isArray(medicalResult.value?.veterinarians)
            ) {
                setMedics(medicalResult.value.veterinarians);
            } else {
                loadErrors.push(
                    `Profesionales: ${medicalResult.status === "rejected"
                        ? getErrorMessage(medicalResult.reason)
                        : "La API devolvió una respuesta inválida."}`,
                );
            }

            if (
                speciesResult.status === "fulfilled" &&
                Array.isArray(speciesResult.value?.species)
            ) {
                const normalizedSpecies = speciesResult.value.species.map((item) => ({
                    id: item.id,
                    name: item.nombre,
                    observations: item.observaciones,
                    createdAt: item.creadoEn ?? "",
                    updatedAt: item.actualizadoEn ?? "",
                }));
                setSpecies(normalizedSpecies);
                setSpeciesError(
                    normalizedSpecies.length === 0
                        ? "No hay especies registradas en el catálogo."
                        : "",
                );
            } else {
                const message = speciesResult.status === "rejected"
                    ? getErrorMessage(speciesResult.reason)
                    : "La API de especies devolvió una respuesta inválida.";
                setSpeciesError(message);
                loadErrors.push(`Especies: ${message}`);
            }

            if (
                breedResult.status === "fulfilled" &&
                Array.isArray(breedResult.value?.breeds)
            ) {
                setBreeds(breedResult.value.breeds);
            } else {
                loadErrors.push(
                    `Razas: ${breedResult.status === "rejected"
                        ? getErrorMessage(breedResult.reason)
                        : "La API devolvió una respuesta inválida."}`,
                );
            }

            if (
                examResult.status === "fulfilled" &&
                Array.isArray(examResult.value?.exams)
            ) {
                setExams(examResult.value.exams);
            } else {
                loadErrors.push(
                    `Exámenes: ${examResult.status === "rejected"
                        ? getErrorMessage(examResult.reason)
                        : "La API devolvió una respuesta inválida."}`,
                );
            }

            setNotice(loadErrors.length > 0
                ? `No se pudieron cargar todos los datos: ${loadErrors.join(" ")}`
                : "");
            return requestLoadError;
        } catch (error) {
            requestLoadError = getErrorMessage(error);
            setNotice(`No se pudieron cargar las solicitudes: ${requestLoadError}`);
            return requestLoadError;
        } finally {
            if (showSpinner) setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadData();
    }, [loadData]);

    useEffect(() => {
        if (initialClients.length === 0) return;
        setClients((current) => {
            const clientsById = new Map(
                [...current, ...initialClients].map((client) => [client.id, client]),
            );
            return [...clientsById.values()];
        });
    }, [initialClients]);

    const catalogs = useMemo<RequestFormCatalogs>(() => {
        const professionals: RequestProfessional[] = medics.map((medical) => ({
            id: medical.id,
            name: medical.nombre,
            professionalCard: medical.matricula,
            clinic: medical.clinica,
            phone: medical.telefono,
            email: medical.correo,
        }));

        return {
            species,
            breeds,
            exams,
            patients: [],
            clients: clients
                .filter((client) => client.estado === "Activo")
                .map((client) => ({
                    id: client.id,
                    name: client.nombre,
                    description: client.nit,
                })),
            professionals,
        };
    }, [clients, medics, species, breeds, exams]);

    const openCreate = () => {
        setEditingRequest(null);
        setFormOpen(true);
    };

    const openEdit = (request: LaboratoryRequest) => {
        setEditingRequest(request);
        setFormOpen(true);
    };

    const closeForm = () => {
        if (busy) return;
        setFormOpen(false);
        setEditingRequest(null);
    };

    const saveRequest = async (
        payload: Parameters<typeof requestApi.save>[0],
    ) => {
        setBusy(true);

        try {
            const saved = await requestApi.save(payload, editingRequest?.id);
            const requestLoadError = await loadData(false);
            const savedRequest = saved?.request;
            if (savedRequest?.id) {
                setRequests((current) => [
                    savedRequest,
                    ...current.filter((item) => item.id !== savedRequest.id),
                ]);
            }
            setFormOpen(false);
            setEditingRequest(null);
            setNotice(requestLoadError
                ? `${saved?.message || "La solicitud se guardó correctamente."} No se pudo actualizar el listado: ${requestLoadError}`
                : saved?.message || (editingRequest
                    ? "Solicitud actualizada correctamente."
                    : "Solicitud creada correctamente."));
        } catch (error) {
            setNotice(`No se pudo guardar la solicitud: ${getErrorMessage(error)}`);
            throw error;
        } finally {
            setBusy(false);
        }
    };

    const deleteRequests = async (selected: LaboratoryRequest[]) => {
        if (selected.length === 0) return;

        const message =
            selected.length === 1
            ? `¿Desea eliminar la solicitud ${selected[0].code}?`
            : `¿Desea eliminar las ${selected.length} solicitudes seleccionadas?`;
        
        if (!window.confirm(`${message} Esta acción no se puede deshacer.`)) {
            return;
        }

        setBusy(true);

        try {
            for (const request of selected) {
                await requestApi.delete(request.id);
            }

            await loadData(false);
            setNotice("Solicitud(es) eliminada(s) correctamente.");
        } catch (error) {
            setNotice(`No se pudieron eliminar las solicitudes: ${getErrorMessage(error)}`);
        } finally {
            setBusy(false);
        }
    };

    const setRequestLocked = async (
        request: LaboratoryRequest,
        isLocked: boolean,
    ) => {
        setBusy(true);
        try {
            await requestApi.setLocked(request.id, isLocked);
            await loadData(false);
            setEditingRequest(null);
            setFormOpen(false);
            setNotice(
                isLocked
                    ? "Solicitud bloqueada correctamente."
                    : "Solicitud desbloqueada correctamente.",
            );
        } catch (error) {
            setNotice(
                `No se pudo cambiar el bloqueo: ${getErrorMessage(error)}`,
            );
        } finally {
            setBusy(false);
        }
    };

    return(
        <section className="space-y-4">
            {notice && (
                <div className={`rounded-xl border px-4 py-3 text-sm ${ notice.toLocaleLowerCase().includes("correctamente") ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-800"}`}>{notice}</div>
            )}

            {loading ? (
                <div className="flex min-h-48 items-center justify-center rounded-2xl bg-white shadow-sm">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#1B2B4B]">
                        <RefreshCw size={16} className="animate-spin"/>
                        Cargando solicitudes...
                    </div>
                </div>
            ): (
                <RequestsList requests={requests} busy={busy} onAdd={openCreate} onEdit={openEdit} onPrint={(request) => setPrintRequest(request)} onResults={(request) => setResultsRequest(request)} onDelete={deleteRequests} onRefresh={() => void loadData()}/>
            )}

            {formOpen && (
                <RequestForm
                    request={editingRequest}
                    catalogs={catalogs}
                    clientsError={clientsError}
                    speciesError={speciesError}
                    saving={busy}
                    onClose={closeForm}
                    onSave={saveRequest}
                    onLock={setRequestLocked}
                />
            )}

            {printRequest && (
                <RequestPrint request={printRequest} onClose={() => setPrintRequest(null)}/>
            )}

            {resultsRequest && (
                <RequestResults
                    request={resultsRequest}
                    exams={catalogs.exams}
                    onClose={() => setResultsRequest(null)}
                />
            )}
        </section>
    )
}