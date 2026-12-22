import type { ImportSamplesResult, RequestPatient, RequestSex, SampleType } from "../types/requests";


function normalizeSex(value: string): RequestSex {
    const normalized = value.trim().toLocaleLowerCase("es");

    if (normalized === "macho" || normalized === "m") return "Macho";
    if (normalized === "hembra" || normalized === "h") return "Hembra";

    return "Macho";
}

function normalizeSampleType(value: string): SampleType {
    const allowed: SampleType[] = [
        "Sangre",
        "Suero",
        "Plasma",
        "Orina",
        "Heces",
        "Tejido",
        "Hisopado",
        "Otro",
    ];

    const match = allowed.find(
        (item) =>
            item.toLocaleLowerCase("es") ===
            value.trim().toLocaleLowerCase("es"),
    );

    return match ?? "Otro";
}

function splitRow(line: string): string[] {
    if (line.includes("\t")) return line.split("\t").map((item) => item.trim());

    if (line.includes(";")) return line.split(";").map((item) => item.trim());

    return line.split(",").map((item) => item.trim());
}

export async function importSamplesFile(file:File): Promise<ImportSamplesResult> {
    const text = await file.text();
    const lines = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
    
    if (lines.length === 0) {
        throw new Error("El archivo no contiene registros.");
    }

    const header = splitRow(lines[0]).map((item) => 
        item
            .toLocaleLowerCase("es")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/\s+/g, "_"),
    );

    const rows = lines.slice(1);
    const warnings: string[] = [];

    const patients: RequestPatient[] = rows.map((line, index) => {
        const values = splitRow(line);
        const row = Object.fromEntries(
            header.map((column, columnIndex) => [column, values[columnIndex]?.trim() ?? ""]),
        );

        if (!row.identificacion && !row.chip && !row.nombre) {
            warnings.push(`La fila ${index + 2} no contiene identificación, chip ni nombre.`);
        }

        return {
            id: crypto.randomUUID(),
            number: String(index + 1),
            identification: row.identificacion ?? row.identification ?? "",
            chip: row.chip ?? "",
            registration: row.registro ?? row.registration ?? "",
            name: row.nombre ?? row.name ?? "",
            breed: row.raza ?? row.breed ?? "",
            sex: normalizeSex(row.sexo ?? row.sex ?? ""),
            age: row.edad ?? row.age ?? "",
            speciesId: "",
            speciesName: row.especie ?? row.species ?? "",
            sampleType: normalizeSampleType(
                row.tipo_muestra ?? row.muestra ?? row.sample_type ?? "",
            ),
            observations: row.observaciones ?? "",
            exams: [],
        };
    });

    if (patients.length === 0) {
        throw new Error("No fue posible interpretar ningún paciente.");
    }

    return { patients, warnings };
}