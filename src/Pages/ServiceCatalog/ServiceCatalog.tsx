import { useState } from "react";
import type { ServicioCatalogo } from "../../constants/services";
import { Pencil, Plus, Trash2, X } from "lucide-react";



interface ServiceCatalogProps {
    catalogo: Record<string, ServicioCatalogo[]>;
    onAdd: (service: ServicioCatalogo) => void;
    onUpdate: (original: ServicioCatalogo, updated: ServicioCatalogo) => Promise<void>;
    onDelete: (categoria: string, nombre: string) => void;
}


export default function ServiceCatalog({catalogo, onAdd, onUpdate, onDelete}: ServiceCatalogProps) {

    const [categoria, setCategoria] = useState("");
    const [nombre, setNombre] = useState("");
    const [precio, setPrecio] = useState("");
    const [error, setError] = useState("");
    const [servicioEnEdicion, setServicioEnEdicion] = useState<ServicioCatalogo | null>(null);
    const [guardando, setGuardando] = useState(false);

    const limpiarFormulario = () => {
        setCategoria("");
        setNombre("");
        setPrecio("");
        setError("");
        setServicioEnEdicion(null);
    };

    const handleSave = async () => {
        const category = categoria.trim();
        const serviceName = nombre.trim();
        const servicePrice = Number(precio);

        if (!category || !serviceName || !servicePrice || servicePrice <= 0) {
            setError("Completa la categoría, descripción y precio.");
            return;
        }

        const updatedService = {
            categoria: category,
            nombre: serviceName,
            precio: servicePrice
        };

        setGuardando(true);
        setError("");
        try {
            if (servicioEnEdicion) {
                await onUpdate(servicioEnEdicion, updatedService);
            } else {
                await onAdd(updatedService);
            }
            limpiarFormulario();
        } catch (saveError) {
            setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el servicio.");
        } finally {
            setGuardando(false);
        }
    };

    const editarServicio = (category: string, service: ServicioCatalogo) => {
        setServicioEnEdicion({
            categoria: category,
            nombre: service.nombre,
            precio: service.precio,
        });
        setCategoria(category);
        setNombre(service.nombre);
        setPrecio(String(service.precio));
        setError("");
        document.getElementById("service-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    return(
        <div className="space-y-5">
            <div id="service-form" className="bg-white rounded-2xl border border-[rgba(27, 43, 75, 0.06)] p-6">
                <h2 className="text-[16px] font-extrabold text-[#1B2B4B]">
                    {servicioEnEdicion ? "Editar servicio" : "Agregar servicio"}
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                    <input value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder="Categoría. Ej: Inmunológicos" className="w-full px-3 py-2 text-sm bg-[#F4F7FA] border rounded-xl"/>
                    <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Descripción del servicio" className="w-full px-3 py-2 text-sm bg-[#F4F7FA] border rounded-xl"/>
                    <input type="number" min="1" value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="Precio" className="w-full px-3 py-2 text-sm bg-[#F4F7FA] border rounded-xl"  />
                </div>

                {
                    error && (
                        <p className="text-[12px] text-rose-500 mt-2">{error}</p>
                    )}

                    <div className="mt-4 flex items-center gap-2">
                        <button type="button" onClick={handleSave} disabled={guardando} className="flex items-center gap-2 text-white text-[13px] font-bold px-4 py-2.5 rounded-xl disabled:opacity-60" style={{background: "#2BB5C3"}}>
                            {servicioEnEdicion ? <Pencil size={15}/> : <Plus size={15}/>}
                            {guardando ? "Guardando..." : servicioEnEdicion ? "Guardar cambios" : "Agregar servicio"}
                        </button>
                        {servicioEnEdicion && (
                            <button type="button" onClick={limpiarFormulario} className="flex items-center gap-2 text-[#6B7A99] text-[13px] font-bold px-4 py-2.5 rounded-xl border border-[rgba(27,43,75,0.12)] hover:bg-[#F4F7FA]">
                                <X size={15}/>
                                Cancelar
                            </button>
                        )}
                    </div>
            </div>

            <div className="bg-white rounded-2xl border border-[rgba(27, 43, 75, 0.06)] p-6">
                <h2 className="text-[16px] font-extrabold text-[#1B2B4B] mb-4">
                    Servicios registrados
                </h2>

                <div className="space-y-5">
                    {
                        Object.entries(catalogo).map(([category, services]) => (
                            <div key={category}>
                                <h3 className="text-[13px] font-bold text-[#2BB5C3] mb-2">
                                    {category}
                                </h3>

                                <div className="space-y-2">
                                    {
                                        services.map((service) => (
                                            <div key={`${service.categoria}-${service.nombre}`} className="flex items-center justify-between gap-4 border rounded-xl px-4 py-3">
                                                <div>
                                                    <p className="text-[13px] font-semibold text-[#1B2B4B]">
                                                        {service.nombre}
                                                    </p>
                                                    <p className="text-[12px] text-[#6B7A99]">
                                                        ${service.precio.toLocaleString("es-CO")}
                                                    </p>
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    <button type="button" title="Editar servicio" aria-label={`Editar ${service.nombre}`} onClick={() => editarServicio(category, service)} className="p-2 rounded-lg bg-[#EAF9FB] text-[#2BB5C3] hover:bg-[#d8f3f6]">
                                                        <Pencil size={14}/>
                                                    </button>
                                                    <button type="button" title="Eliminar servicio" aria-label={`Eliminar ${service.nombre}`} onClick={() => onDelete(category, service.nombre)} className="p-2 rounded-lg bg-rose-50 text-rose-500 hover:bg-rose-100">
                                                        <Trash2 size={14}/>
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                </div>
                            </div>
                        ))}
                </div>
            </div>
        </div>
    );
}