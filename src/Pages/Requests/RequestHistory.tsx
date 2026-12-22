import type { RequestHistoryEntry } from "../../types/requests";


interface RequestHistoryProps {
    history: RequestHistoryEntry[];
}

function formatDateTime(value: string): string {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat("es-CO", {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(date);
}

export default function RequestHistory({history}: RequestHistoryProps) {
    return(
        <section className="space-y-3">
            <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#2BB5C3]">
                    Auditoría
                </p>
                <h3 className="font-extrabold text-[#1B2B4B]">
                    Historial de cambios
                </h3>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-170 text-left text-sm">
                    <thead className="bg-[#F7F9FC] text-[10px] uppercase tracking-wide text-[#6B7A99]">
                        <tr>
                            <th className="px-3 py-3">Usuario responsable</th>
                            <th className="px-3 py-3">Cambio</th>
                            <th className="px-3 py-3">Valor anterior</th>
                            <th className="px-3 py-3">Valor nuevo</th>
                            <th className="px-3 py-3">Fecha del cambio</th>
                        </tr>
                    </thead>
                    <tbody>
                        {history.map((entry) => (
                            <tr key={entry.id} className="border-t border-slate-100">
                                <td className="px-3 py-3 font-semibold text-[#1B2B4B]">
                                    {entry.userName}
                                </td>
                                <td className="px-3 py-3">{entry.change}</td>
                                <td className="max-w-52 truncate px-3 py-3 text-slate-500">
                                    {entry.previousValue || "—"}
                                </td>
                                <td className="max-w-52 truncate px-3 py-3 text-slate-500">
                                    {entry.newValue || "—"}
                                </td>
                                <td className="px-3 py-3">
                                    {formatDateTime(entry.createdAt)}
                                </td>
                            </tr>
                        ))}
                        {history.length === 0 && (
                            <tr>
                                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                                    No existen modificaciones registradas.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </section>
    );
}