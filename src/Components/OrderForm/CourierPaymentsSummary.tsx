import { useMemo, useState } from "react";
import { CalendarDays, Wallet } from "lucide-react";
import { currentDate } from "../../constants";
import type { Orden, PaymentRow } from "../../types";
import { calculatePaymentSummary } from "../../utils/payment";

const formatMoney = (value: number) => `$${value.toLocaleString("es-CO")}`;

const abbreviations: Array<[string, string]> = [
  ["tsh-t4 total-trigliceridos-colesterol", "TSH/T4/TG/COL"],
  ["t4 total-trigliceridos-colesterol", "T4/TG/COL"],
  ["cuadro hematico", "CH"],
  ["conteo de reticulocitos", "RET"],
  ["frotis hemoparasitos", "FH"],
  ["albumina", "ALB"],
  ["alanina aminotransferasa", "ALT"],
  ["amilasa pancreatica", "AMI"],
  ["aspartato aminotransferasa", "AST"],
  ["bilirrubina directa", "BD"],
  ["bilirrubina total", "BT"],
  ["nitrogeno ureico", "BUN"],
  ["calcio serico", "CA"],
  ["cloro serico", "CL"],
  ["colesterol", "COL"],
  ["creatinina", "CREA"],
  ["fosfatasa alcalina", "FA"],
  ["fosforo serico", "P"],
  ["gama glutamil", "GGT"],
  ["glicemia", "GLI"],
  ["magnesio", "MG"],
  ["trigliceridos", "TG"],
  ["citoquimico de orina", "CQU"],
  ["espermograma", "ESP"],
  ["coprológico seriado", "COP-3"],
  ["coprológico", "COP"],
  ["coprocultivo", "CC"],
  ["cultivo de secreciones", "CS"],
  ["urocultivo", "UC"],
  ["test de parvovirus", "PV"],
  ["test de distemper", "DIST"],
  ["test de ehrlichia", "ERL"],
  ["test embarazo", "TE"],
  ["test de inmunodeficiencia felina", "FIV/FeLV"],
  ["lipasa especifica canina", "LEC"],
  ["lipasa especifica felina", "LEF"],
  ["histopatologia", "HPT"],
  ["radiografia", "RX"],
  ["ecografia", "ECO"],
];

function examAbbreviation(description: string) {
  const normalized = description
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const abbreviation = abbreviations.find(([name]) => normalized.startsWith(
    name.normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
  ))?.[1];
  if (abbreviation) return abbreviation;

  const explicit = description.match(/\b[A-Z][A-Z0-9]{1,5}(?:\/[A-Z][A-Z0-9]{1,5})*\b/);
  if (explicit) return explicit[0];

  return description
    .replace(/\([^)]*\)/g, "")
    .split(/[\s/,-]+/)
    .filter((word) => word && !["de", "del", "y", "para", "canino", "canina", "felino", "felina"].includes(word.toLowerCase()))
    .map((word) => word[0].toLocaleUpperCase())
    .join("");
}

function getOrderNumbers(order: Orden) {
  const petOrderNumbers = (order.mascotas ?? [])
    .map((pet) => pet.numeroOrden.trim())
    .filter(Boolean);
  return petOrderNumbers.length > 0 ? petOrderNumbers : order.numeroOrden ? [order.numeroOrden] : [];
}

function getExams(order: Orden) {
  const descriptions = (order.mascotas ?? []).flatMap((pet) => pet.servicios.map((service) => service.descripcion));
  const services = descriptions.length > 0 ? descriptions : order.serviciosSeleccionados;
  return [...new Set(services.filter(Boolean))];
}

function paymentMethods(payments: PaymentRow[]) {
  return [...new Set(
    payments
      .filter((payment) => (payment.tipo ?? "Pago") === "Pago" && Number(payment.valor) > 0)
      .map((payment) => payment.medio || "Sin método"),
  )].join(", ") || "—";
}

export default function CourierPaymentsSummary({ ordenes }: { ordenes: Orden[] }) {
  const [dateFilter, setDateFilter] = useState(currentDate());
  const [courierFilter, setCourierFilter] = useState("");

  const couriers = useMemo(
    () => [...new Set(ordenes.map((order) => order.domiciliario.trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b)),
    [ordenes],
  );

  const filteredOrders = useMemo(
    () => ordenes
      .filter((order) => !dateFilter || order.fecha === dateFilter)
      .filter((order) => !courierFilter || order.domiciliario === courierFilter)
      .slice()
      .sort((a, b) => (a.horaSolicitud || "").localeCompare(b.horaSolicitud || "")),
    [ordenes, dateFilter, courierFilter],
  );

  const groups = useMemo(() => {
    const grouped = new Map<string, Orden[]>();
    filteredOrders.forEach((order) => {
      const courier = order.domiciliario.trim() || "Sin domiciliario asignado";
      grouped.set(courier, [...(grouped.get(courier) ?? []), order]);
    });
    return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [filteredOrders]);

  const overall = filteredOrders.reduce(
    (totals, order) => {
      const summary = calculatePaymentSummary(
        order.valorTotal,
        order.pagos ?? [],
        order.gastosDomiciliario ?? [],
      );
      const cash = summary.byMethod.Efectivo ?? 0;
      totals.cash += cash;
      totals.transfers += Math.max(0, summary.received - cash);
      totals.services += summary.total;
      totals.pending += Math.max(0, summary.total - summary.received);
      totals.expenses += summary.expenses;
      return totals;
    },
    { cash: 0, transfers: 0, services: 0, pending: 0, expenses: 0 },
  );

  const transferBreakdown = Object.entries(
    filteredOrders.reduce<Record<string, number>>((methods, order) => {
      const summary = calculatePaymentSummary(order.valorTotal, order.pagos ?? []);
      Object.entries(summary.byMethod).forEach(([method, value]) => {
        if (method !== "Efectivo") methods[method] = (methods[method] ?? 0) + value;
      });
      return methods;
    }, {}),
  ).filter(([, value]) => value > 0);

  return (
    <div className="space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-extrabold tracking-tight text-[#1B2B4B]">Consolidado de pagos por domiciliario</h2>
          <p className="mt-0.5 text-[12px] text-[#6B7A99]">Servicios, recaudo, egresos y balance del día.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2">
            <CalendarDays size={13} className="text-[#6B7A99]" />
            <span className="sr-only">Filtrar por fecha</span>
            <input aria-label="Filtrar por fecha" type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} className="w-32 text-[11px] text-[#1B2B4B] outline-none" />
            <button type="button" onClick={() => setDateFilter("")} className="text-[10px] font-semibold text-[#2BB5C3]">Todas</button>
          </div>
          <label>
            <span className="sr-only">Filtrar por domiciliario</span>
            <select value={courierFilter} onChange={(event) => setCourierFilter(event.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-[#1B2B4B]">
              <option value="">Todos los domiciliarios</option>
              {couriers.map((courier) => <option key={courier} value={courier}>{courier}</option>)}
            </select>
          </label>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { label: "Valor de servicios", amount: overall.services, tone: "text-[#1B2B4B]" },
          { label: "Efectivo", amount: overall.cash, tone: "text-emerald-700" },
          { label: "Transferencia", amount: overall.transfers, tone: "text-blue-700" },
          { label: "Pendiente", amount: overall.pending, tone: "text-amber-700" },
          { label: "Egresos", amount: overall.expenses, tone: "text-rose-600" },
          { label: "Total del día", amount: overall.cash - overall.expenses, tone: "text-[#1B2B4B]" },
        ].map(({ label, amount, tone }) => (
          <div key={label} className="flex items-center gap-2 rounded-xl border border-slate-100 bg-white px-3 py-2">
            <Wallet size={14} className={tone} />
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase text-[#6B7A99]">{label}</p>
              <p className={`truncate text-[13px] font-extrabold ${tone}`}>{formatMoney(amount)}</p>
              {label === "Transferencia" && transferBreakdown.length > 0 && (
                <p className="mt-1 text-[9px] leading-4 text-[#6B7A99]">
                  {transferBreakdown.map(([method, value]) => `${method} ${formatMoney(value)}`).join(" · ")}
                </p>
              )}
            </div>
          </div>
        ))}
      </section>

      {groups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-[12px] text-[#6B7A99]">
          No hay servicios para la fecha seleccionada.
        </div>
      ) : groups.map(([courier, orders]) => {
        const courierSummary = orders.reduce(
          (totals, order) => {
            const summary = calculatePaymentSummary(
              order.valorTotal,
              order.pagos ?? [],
              order.gastosDomiciliario ?? [],
            );
            totals.cash += summary.byMethod.Efectivo ?? 0;
            totals.transfers += Math.max(0, summary.received - (summary.byMethod.Efectivo ?? 0));
            totals.pending += Math.max(0, summary.total - summary.received);
            totals.expenses += summary.expenses;
            return totals;
          },
          { cash: 0, transfers: 0, pending: 0, expenses: 0 },
        );
        const payments = orders.flatMap((order) =>
          (order.pagos ?? [])
            .filter((payment) => (payment.tipo ?? "Pago") === "Pago" && Number(payment.valor) > 0)
            .map((payment) => ({ order, payment })),
        );
        const expenses = orders.flatMap((order) =>
          (order.gastosDomiciliario ?? [])
            .filter((expense) => expense.autorizado && Number(expense.valor) > 0)
            .map((expense) => ({ order, expense })),
        );
        return (
          <section key={courier} className="overflow-hidden rounded-xl border border-[#2BB5C3]/20 bg-white shadow-sm">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#F8FAFC] px-3 py-2">
              <div className="flex items-center gap-2">
                <h2 className="text-[13px] font-extrabold text-[#1B2B4B]">{courier}</h2>
                <span className="text-[10px] text-[#6B7A99]">{orders.length} servicios</span>
              </div>
              <p className="text-[10px] font-semibold text-[#6B7A99]">
                Efectivo <b className="text-emerald-700">{formatMoney(courierSummary.cash)}</b>
                <span className="mx-2">·</span>
                Transferencia <b className="text-blue-700">{formatMoney(courierSummary.transfers)}</b>
                <span className="mx-2">·</span>
                Pendiente <b className="text-amber-700">{formatMoney(courierSummary.pending)}</b>
                <span className="mx-2">·</span>
                Neto del día <b className="text-[#1B2B4B]">{formatMoney(courierSummary.cash - courierSummary.expenses)}</b>
              </p>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full min-w-245 table-fixed">
                <thead className="bg-[#F8FAFC]">
                  <tr>
                    <th className="w-[8%] px-2 py-2 text-left text-[9px] font-bold uppercase text-[#6B7A99]">Hora</th>
                    <th className="w-[20%] px-2 py-2 text-left text-[9px] font-bold uppercase text-[#6B7A99]">Veterinaria</th>
                    <th className="w-[10%] px-1 py-2 text-left text-[9px] font-bold uppercase text-[#6B7A99]">N° orden</th>
                    <th className="w-[30%] px-2 py-2 text-left text-[9px] font-bold uppercase text-[#6B7A99]">Exámenes</th>
                    <th className="w-[14%] px-1 py-2 text-left text-[9px] font-bold uppercase text-[#6B7A99]">Método de pago</th>
                    <th className="w-[9%] px-1 py-2 text-right text-[9px] font-bold uppercase text-[#6B7A99]">Valor sugerido</th>
                    <th className="w-[9%] px-1 py-2 text-right text-[9px] font-bold uppercase text-[#6B7A99]">Valor pagado</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => {
                    const summary = calculatePaymentSummary(order.valorTotal, order.pagos ?? []);
                    const exams = getExams(order);
                    const orderNumbers = getOrderNumbers(order);
                    return (
                      <tr key={order.id} className="border-t border-slate-100 text-[11px] hover:bg-[#F8FAFC]">
                        <td className="whitespace-nowrap px-2 py-2 font-semibold text-[#1B2B4B]">{order.horaSolicitud || "—"}</td>
                        <td className="truncate px-2 py-2 text-[#1B2B4B]" title={order.cliente}>{order.cliente || "—"}</td>
                        <td className="px-1 py-2 align-top font-mono text-[10px] leading-4 text-[#1B2B4B]" title={orderNumbers.join(", ") || "Sin número"}>
                          {orderNumbers.length > 0
                            ? orderNumbers.map((number, index) => <span key={`${number}-${index}`} className="block">{number}</span>)
                            : "—"}
                        </td>
                        <td className="px-2 py-2 align-top text-[#1B2B4B]" title={exams.join(", ") || "Sin exámenes"}>
                          {exams.length > 0 ? exams.map(examAbbreviation).join(", ") : "—"}
                        </td>
                        <td className="truncate px-1 py-2 text-[10px] text-[#6B7A99]" title={paymentMethods(order.pagos ?? [])}>{paymentMethods(order.pagos ?? [])}</td>
                        <td className="whitespace-nowrap px-1 py-2 text-right text-[10px] font-semibold text-[#1B2B4B]">{formatMoney(summary.total)}</td>
                        <td className="whitespace-nowrap px-1 py-2 text-right text-[10px] font-semibold text-emerald-700">{formatMoney(summary.received)}</td>
                      </tr>
                    );
                  })}
                  {orders.length === 0 && (
                    <tr><td colSpan={7} className="px-2 py-5 text-center text-[10px] text-[#6B7A99]">Sin servicios para mostrar.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="grid grid-cols-1 divide-y divide-slate-100 border-t border-slate-100 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
              <section className="min-w-0">
                <h3 className="px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-[#6B7A99]">Pagos adicionales o abonos ({payments.length})</h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-110">
                    <thead className="bg-[#F8FAFC]">
                      <tr>{["Hora", "Veterinaria", "Método de pago", "Valor"].map((heading) => <th key={heading} className="px-2 py-1.5 text-left text-[9px] font-bold uppercase text-[#6B7A99]">{heading}</th>)}</tr>
                    </thead>
                    <tbody>
                      {payments.map(({ order, payment }) => (
                        <tr key={`${order.id}-${payment.id}`} className="border-t border-slate-100 text-[10px]">
                          <td className="whitespace-nowrap px-2 py-1.5">{order.horaSolicitud || "—"}</td>
                          <td className="truncate px-2 py-1.5" title={order.cliente}>{order.cliente || "—"}</td>
                          <td className="px-2 py-1.5">{payment.medio || "Sin método"}</td>
                          <td className="whitespace-nowrap px-2 py-1.5 text-right font-semibold text-emerald-700">{formatMoney(Number(payment.valor))}</td>
                        </tr>
                      ))}
                      {payments.length === 0 && <tr><td colSpan={4} className="px-2 py-4 text-center text-[10px] text-[#6B7A99]">Sin abonos registrados.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </section>
              <section className="min-w-0">
                <h3 className="px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-rose-700">Egresos ({expenses.length})</h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[320px]">
                    <thead className="bg-[#F8FAFC]">
                      <tr>{["Hora", "Descripción", "Valor"].map((heading) => <th key={heading} className="px-2 py-1.5 text-left text-[9px] font-bold uppercase text-[#6B7A99]">{heading}</th>)}</tr>
                    </thead>
                    <tbody>
                      {expenses.map(({ order, expense }) => (
                        <tr key={`${order.id}-${expense.id}`} className="border-t border-slate-100 text-[10px]">
                          <td className="whitespace-nowrap px-2 py-1.5">{order.horaSolicitud || "—"}</td>
                          <td className="px-2 py-1.5">{expense.concepto || "—"}</td>
                          <td className="whitespace-nowrap px-2 py-1.5 text-right font-semibold text-rose-600">{formatMoney(Number(expense.valor))}</td>
                        </tr>
                      ))}
                      {expenses.length === 0 && <tr><td colSpan={3} className="px-2 py-4 text-center text-[10px] text-[#6B7A99]">Sin egresos autorizados.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </section>
        );
      })}
    </div>
  );
}
