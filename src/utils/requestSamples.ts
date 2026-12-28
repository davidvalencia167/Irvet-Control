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
    const delimiters = ["\t", ";", ","];
    let delimiter = ",";
    let mostSeparators = -1;

    for (const candidate of delimiters) {
        let count = 0;
        let quoted = false;
        for (let index = 0; index < line.length; index += 1) {
            if (line[index] === '"') {
                if (quoted && line[index + 1] === '"') {
                    index += 1;
                } else {
                    quoted = !quoted;
                }
            } else if (!quoted && line[index] === candidate) {
                count += 1;
            }
        }
        if (count > mostSeparators) {
            delimiter = candidate;
            mostSeparators = count;
        }
    }

    const cells: string[] = [];
    let cell = "";
    let quoted = false;
    for (let index = 0; index < line.length; index += 1) {
        const character = line[index];
        if (character === '"') {
            if (quoted && line[index + 1] === '"') {
                cell += '"';
                index += 1;
            } else {
                quoted = !quoted;
            }
        } else if (character === delimiter && !quoted) {
            cells.push(cell.trim());
            cell = "";
        } else {
            cell += character;
        }
    }
    cells.push(cell.trim());
    return cells;
}

export async function importSamplesFile(file:File): Promise<ImportSamplesResult> {
    if (!/\.(csv|tsv|txt)$/i.test(file.name)) {
        throw new Error("Formato no compatible. Seleccione un archivo CSV, TSV o TXT.");
    }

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

    const patients: RequestPatient[] = [];
    const identifiers = new Set<string>();
    rows.forEach((line, index) => {
        const values = splitRow(line);
        const row = Object.fromEntries(
            header.map((column, columnIndex) => [column, values[columnIndex]?.trim() ?? ""]),
        );

        const identification = row.identificacion ?? row.identification ?? "";
        const name = row.nombre ?? row.name ?? "";
        const chip = row.chip ?? "";
        if (!identification && !chip && !name) {
            warnings.push(`La fila ${index + 2} no contiene identificación, chip ni nombre.`);
            return;
        }

        const keys = [identification, chip]
            .map((value) => value.trim().toLocaleLowerCase("es"))
            .filter(Boolean);
        if (keys.some((key) => identifiers.has(key))) {
            warnings.push(`La fila ${index + 2} está duplicada por identificación o chip y se omitió.`);
            return;
        }
        keys.forEach((key) => identifiers.add(key));

        const sexValue = row.sexo ?? row.sex ?? "";
        const sampleValue = row.tipo_muestra ?? row.muestra ?? row.sample_type ?? "";
        const sexIsValid = ["macho", "m", "hembra", "h"].includes(sexValue.trim().toLocaleLowerCase("es"));
        const sampleIsValid = !sampleValue || [
            "sangre", "suero", "plasma", "orina", "heces", "tejido", "hisopado", "otro",
        ].includes(sampleValue.trim().toLocaleLowerCase("es"));
        if (!sexIsValid && sexValue) warnings.push(`La fila ${index + 2} tiene un sexo no reconocido; revise la previsualización.`);
        if (!sampleIsValid) warnings.push(`La fila ${index + 2} tiene un tipo de muestra no reconocido; se marcó como Otro.`);

        patients.push({
            id: crypto.randomUUID(),
            number: String(patients.length + 1),
            identification,
            chip,
            registration: row.registro ?? row.registration ?? "",
            name,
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
        });
    });

    if (patients.length === 0) {
        throw new Error("No fue posible interpretar ningún paciente.");
    }

    return { patients, warnings };
}