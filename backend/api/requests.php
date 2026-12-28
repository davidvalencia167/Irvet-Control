<?php

declare(strict_types=1);

namespace Irvet\Requests;

header("Content-Type: application/json; charset=utf-8");
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS");

if (($_SERVER["REQUEST_METHOD"] ?? "") === "OPTIONS") {
    http_response_code(204);
    exit;
}

require_once __DIR__ . "/bootstrap.php";

$user = requireRoles([
    "Administrador",
    "Representante Legal",
    "Asistente Administrativo",
    "Responsable / Operador",
]);

function requestError(int $status, string $message): never
{
    jsonResponse(["message" => $message], $status);
}

function requestBody(): array
{
    $body = json_decode((string) file_get_contents("php://input"), true);
    if (!is_array($body)) {
        requestError(400, "El cuerpo de la solicitud no contiene JSON válido.");
    }
    return $body;
}

function laboratoryRequestUuid(): string
{
    $bytes = random_bytes(16);
    $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
    $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
    $hex = bin2hex($bytes);
    return substr($hex, 0, 8) . "-" . substr($hex, 8, 4) . "-" .
        substr($hex, 12, 4) . "-" . substr($hex, 16, 4) . "-" . substr($hex, 20);
}

function userValue(array $user, array $keys): string
{
    foreach ($keys as $key) {
        if (isset($user[$key])) {
            return trim((string) $user[$key]);
        }
    }
    return "";
}

function dbDate(?string $value): ?string
{
    $value = trim((string) $value);
    if ($value === "") {
        return null;
    }
    $timestamp = strtotime($value);
    if ($timestamp === false) {
        requestError(422, "Una fecha proporcionada no tiene un formato válido.");
    }
    return gmdate("Y-m-d H:i:s", $timestamp);
}

function listValue(array $body, string $key): string
{
    $value = $body[$key] ?? "";
    return is_string($value) || is_numeric($value) ? trim((string) $value) : "";
}

function validatePayload(array $body): array
{
    $entryDate = dbDate(listValue($body, "entryDate"));
    $clientId = listValue($body, "clientId");
    $clientName = listValue($body, "clientName");
    $speciesId = listValue($body, "speciesId");
    $speciesName = listValue($body, "speciesName");
    $status = listValue($body, "status");
    $allowedStatuses = ["Pendiente", "En proceso", "Completada", "Anulada"];
    $patients = $body["patients"] ?? null;
    $owner = is_array($body["owner"] ?? null) ? $body["owner"] : [];
    $professional = is_array($body["professional"] ?? null) ? $body["professional"] : [];
    $epidemiology = is_array($body["epidemiology"] ?? null) ? $body["epidemiology"] : [];

    if ($entryDate === null || $clientId === "" || $speciesId === "" || $status === "") {
        requestError(422, "Fecha de ingreso, cliente, especie y estado son obligatorios.");
    }
    if (!in_array($status, $allowedStatuses, true)) {
        requestError(422, "El estado de la solicitud no es válido.");
    }
    if (!is_array($patients) || count($patients) === 0 || count($patients) > 10000) {
        requestError(422, "La solicitud debe contener al menos un paciente.");
    }

    $patientIds = [];
    $normalizedPatients = [];
    foreach ($patients as $index => $patient) {
        if (!is_array($patient)) {
            requestError(422, "La información de un paciente no es válida.");
        }
        $id = listValue($patient, "id");
        $identification = listValue($patient, "identification");
        $chip = listValue($patient, "chip");
        $name = listValue($patient, "name");
        $patientSpeciesId = listValue($patient, "speciesId");
        $sampleType = listValue($patient, "sampleType");
        $sex = listValue($patient, "sex");
        $exams = $patient["exams"] ?? null;
        if ($name === "" && $identification === "" && $chip === "") {
            requestError(422, "El paciente " . ($index + 1) . " necesita nombre, identificación o chip.");
        }
        if ($patientSpeciesId === "" || $sampleType === "") {
            requestError(422, "El paciente " . ($index + 1) . " necesita especie y tipo de muestra.");
        }
        if (!in_array($sex, ["Macho", "Hembra"], true)) {
            requestError(422, "El sexo del paciente " . ($index + 1) . " no es válido.");
        }
        if (!is_array($exams) || count($exams) === 0) {
            requestError(422, "El paciente " . ($index + 1) . " debe tener al menos un examen.");
        }

        $duplicateKey = strtolower($identification !== "" ? "id:" . $identification : "chip:" . $chip);
        if ($identification !== "" || $chip !== "") {
            if (isset($patientIds[$duplicateKey])) {
                requestError(422, "Existe un paciente duplicado por identificación o chip.");
            }
            $patientIds[$duplicateKey] = true;
        }

        $normalizedExams = [];
        $examKeys = [];
        foreach ($exams as $exam) {
            if (!is_array($exam)) {
                requestError(422, "La información de un examen no es válida.");
            }
            $examId = listValue($exam, "examId");
            if ($examId === "") {
                requestError(422, "Todos los exámenes deben tener un catálogo válido.");
            }
            if (isset($examKeys[$examId])) {
                continue;
            }
            $examKeys[$examId] = true;
            $normalizedExams[] = [
                "id" => listValue($exam, "id") ?: laboratoryRequestUuid(),
                "examId" => $examId,
                "name" => listValue($exam, "name"),
                "sampleType" => listValue($exam, "sampleType") ?: $sampleType,
                "resultStatus" => listValue($exam, "resultStatus") ?: "Pendiente",
            ];
        }
        if (count($normalizedExams) === 0) {
            requestError(422, "El paciente " . ($index + 1) . " debe tener al menos un examen.");
        }

        $normalizedPatients[] = [
            "id" => $id ?: laboratoryRequestUuid(),
            "number" => (string) ($index + 1),
            "identification" => $identification,
            "chip" => $chip,
            "registration" => listValue($patient, "registration"),
            "name" => $name,
            "breed" => listValue($patient, "breed"),
            "sex" => $sex,
            "age" => listValue($patient, "age"),
            "speciesId" => $patientSpeciesId,
            "speciesName" => listValue($patient, "speciesName"),
            "sampleType" => $sampleType,
            "observations" => listValue($patient, "observations"),
            "exams" => $normalizedExams,
        ];
    }

    $numberValue = static function (array $data, string $key): ?int {
        $value = $data[$key] ?? null;
        if ($value === null || $value === "") return null;
        if (!is_numeric($value) || (int) $value < 0) {
            requestError(422, "Los totales poblacionales deben ser números no negativos.");
        }
        return (int) $value;
    };

    return [
        "entryDate" => $entryDate,
        "clientId" => $clientId,
        "clientName" => $clientName,
        "speciesId" => $speciesId,
        "speciesName" => $speciesName,
        "status" => $status,
        "owner" => [
            "fullName" => listValue($owner, "fullName"),
            "document" => listValue($owner, "document"),
            "phone" => listValue($owner, "phone"),
            "email" => listValue($owner, "email"),
            "address" => listValue($owner, "address"),
        ],
        "professional" => [
            "id" => listValue($professional, "id"),
            "name" => listValue($professional, "name"),
            "professionalCard" => listValue($professional, "professionalCard"),
            "clinic" => listValue($professional, "clinic"),
            "phone" => listValue($professional, "phone"),
            "email" => listValue($professional, "email"),
        ],
        "epidemiology" => [
            "externalReferral" => listValue($epidemiology, "externalReferral"),
            "externalLaboratory" => listValue($epidemiology, "externalLaboratory"),
            "sampleTakenAt" => dbDate(listValue($epidemiology, "sampleTakenAt")),
            "reportLimitAt" => dbDate(listValue($epidemiology, "reportLimitAt")),
            "premise" => listValue($epidemiology, "premise"),
            "totalPopulation" => $numberValue($epidemiology, "totalPopulation"),
            "totalSick" => $numberValue($epidemiology, "totalSick"),
            "totalDead" => $numberValue($epidemiology, "totalDead"),
            "department" => listValue($epidemiology, "department"),
            "municipality" => listValue($epidemiology, "municipality"),
            "village" => listValue($epidemiology, "village"),
            "objective" => listValue($epidemiology, "objective"),
            "sampleObservations" => listValue($epidemiology, "sampleObservations"),
            "internalObservations" => listValue($epidemiology, "internalObservations"),
        ],
        "patients" => $normalizedPatients,
    ];
}

function nextRequestCode(PDO $pdo): string
{
    $prefix = "SOL-" . date("Ymd") . "-";
    $statement = $pdo->prepare(
        "SELECT code FROM laboratory_requests
         WHERE code LIKE :prefix
         ORDER BY code DESC LIMIT 1 FOR UPDATE",
    );
    $statement->execute(["prefix" => $prefix . "%"]);
    $row = $statement->fetch(PDO::FETCH_ASSOC);
    $number = $row ? ((int) substr((string) $row["code"], strlen($prefix))) + 1 : 1;
    return $prefix . str_pad((string) $number, 4, "0", STR_PAD_LEFT);
}

function auditRequest(
    PDO $pdo,
    string $requestId,
    int $version,
    array $user,
    string $change,
    string $previous,
    string $new
): void {
    $statement = $pdo->prepare(
        "INSERT INTO laboratory_request_history
            (id, request_id, version, user_id, user_name, change_name, previous_value, new_value)
         VALUES (:id, :request_id, :version, :user_id, :user_name, :change_name, :previous_value, :new_value)"
    );
    $statement->execute([
        "id" => laboratoryRequestUuid(),
        "request_id" => $requestId,
        "version" => $version,
        "user_id" => userValue($user, ["id", "user_id", "usuario_id"]),
        "user_name" => userValue($user, ["nombre", "name", "usuario", "username"]),
        "change_name" => $change,
        "previous_value" => $previous,
        "new_value" => $new,
    ]);
}

function fetchRequest(PDO $pdo, string $id): ?array
{
    $statement = $pdo->prepare("SELECT * FROM laboratory_requests WHERE id = :id LIMIT 1");
    $statement->execute(["id" => $id]);
    $row = $statement->fetch(PDO::FETCH_ASSOC);
    if (!$row) return null;

    $patientStatement = $pdo->prepare(
        "SELECT * FROM laboratory_request_patients WHERE request_id = :request_id ORDER BY CAST(patient_number AS UNSIGNED), patient_number"
    );
    $patientStatement->execute(["request_id" => $id]);
    $patients = [];
    foreach ($patientStatement->fetchAll(PDO::FETCH_ASSOC) as $patient) {
        $examStatement = $pdo->prepare(
            "SELECT * FROM laboratory_request_exams WHERE patient_id = :patient_id ORDER BY created_at, name"
        );
        $examStatement->execute(["patient_id" => (string) $patient["id"]]);
        $exams = [];
        foreach ($examStatement->fetchAll(PDO::FETCH_ASSOC) as $exam) {
            $exams[] = [
                "id" => (string) $exam["id"],
                "patientId" => (string) $exam["patient_id"],
                "examId" => (string) $exam["exam_id"],
                "name" => (string) $exam["name"],
                "sampleType" => (string) $exam["sample_type"],
                "resultStatus" => (string) $exam["result_status"],
            ];
        }
        $patients[] = [
            "id" => (string) $patient["id"],
            "requestId" => $id,
            "number" => (string) $patient["patient_number"],
            "identification" => (string) $patient["identification"],
            "chip" => (string) $patient["chip"],
            "registration" => (string) $patient["registration"],
            "name" => (string) $patient["name"],
            "breed" => (string) $patient["breed"],
            "sex" => (string) $patient["sex"],
            "age" => (string) $patient["age"],
            "speciesId" => (string) $patient["species_id"],
            "speciesName" => (string) $patient["species_name"],
            "sampleType" => (string) $patient["sample_type"],
            "observations" => (string) $patient["observations"],
            "exams" => $exams,
        ];
    }

    $historyStatement = $pdo->prepare(
        "SELECT * FROM laboratory_request_history WHERE request_id = :request_id ORDER BY created_at ASC"
    );
    $historyStatement->execute(["request_id" => $id]);
    $history = [];
    foreach ($historyStatement->fetchAll(PDO::FETCH_ASSOC) as $entry) {
        $history[] = [
            "id" => (string) $entry["id"],
            "requestId" => $id,
            "userId" => (string) $entry["user_id"],
            "userName" => (string) $entry["user_name"],
            "change" => (string) $entry["change_name"],
            "previousValue" => (string) $entry["previous_value"],
            "newValue" => (string) $entry["new_value"],
            "createdAt" => (string) $entry["created_at"],
        ];
    }

    return [
        "id" => (string) $row["id"],
        "code" => (string) $row["code"],
        "entryDate" => (string) $row["entry_date"],
        "clientId" => (string) $row["client_id"],
        "clientName" => (string) $row["client_name"],
        "speciesId" => (string) $row["species_id"],
        "speciesName" => (string) $row["species_name"],
        "status" => (string) $row["status"],
        "version" => (int) $row["version"],
        "owner" => [
            "fullName" => (string) $row["owner_full_name"],
            "document" => (string) $row["owner_document"],
            "phone" => (string) $row["owner_phone"],
            "email" => (string) $row["owner_email"],
            "address" => (string) $row["owner_address"],
        ],
        "professional" => [
            "id" => (string) $row["professional_id"],
            "name" => (string) $row["professional_name"],
            "professionalCard" => (string) $row["professional_card"],
            "clinic" => (string) $row["professional_clinic"],
            "phone" => (string) $row["professional_phone"],
            "email" => (string) $row["professional_email"],
        ],
        "epidemiology" => [
            "externalReferral" => (string) $row["external_referral"],
            "externalLaboratory" => (string) $row["external_laboratory"],
            "sampleTakenAt" => (string) $row["sample_taken_at"],
            "reportLimitAt" => (string) $row["report_limit_at"],
            "premise" => (string) $row["premise"],
            "totalPopulation" => $row["total_population"] === null ? null : (int) $row["total_population"],
            "totalSick" => $row["total_sick"] === null ? null : (int) $row["total_sick"],
            "totalDead" => $row["total_dead"] === null ? null : (int) $row["total_dead"],
            "department" => (string) $row["department"],
            "municipality" => (string) $row["municipality"],
            "village" => (string) $row["village"],
            "objective" => (string) $row["objective"],
            "sampleObservations" => (string) $row["sample_observations"],
            "internalObservations" => (string) $row["internal_observations"],
        ],
        "patients" => $patients,
        "history" => $history,
        "createdAt" => (string) $row["created_at"],
        "updatedAt" => (string) $row["updated_at"],
        "createdById" => (string) $row["created_by_id"],
        "createdByName" => (string) $row["created_by_name"],
        "updatedById" => (string) $row["updated_by_id"],
        "updatedByName" => (string) $row["updated_by_name"],
        "isLocked" => (bool) $row["is_locked"],
        "lockedAt" => (string) $row["locked_at"],
        "lockedById" => (string) $row["locked_by_id"],
        "lockedByName" => (string) $row["locked_by_name"],
    ];
}

function replaceRequestRelations(PDO $pdo, string $requestId, array $patients): void
{
    $deleteExams = $pdo->prepare("DELETE FROM laboratory_request_exams WHERE request_id = :request_id");
    $deleteExams->execute(["request_id" => $requestId]);
    $deletePatients = $pdo->prepare("DELETE FROM laboratory_request_patients WHERE request_id = :request_id");
    $deletePatients->execute(["request_id" => $requestId]);

    $insertPatient = $pdo->prepare(
        "INSERT INTO laboratory_request_patients
            (id, request_id, patient_number, identification, chip, registration, name, breed, sex, age,
             species_id, species_name, sample_type, observations)
         VALUES
            (:id, :request_id, :patient_number, :identification, :chip, :registration, :name, :breed, :sex, :age,
             :species_id, :species_name, :sample_type, :observations)"
    );
    $insertExam = $pdo->prepare(
        "INSERT INTO laboratory_request_exams
            (id, request_id, patient_id, exam_id, name, sample_type, result_status)
         VALUES
            (:id, :request_id, :patient_id, :exam_id, :name, :sample_type, :result_status)"
    );

    foreach ($patients as $patient) {
        $insertPatient->execute([
            "id" => $patient["id"],
            "request_id" => $requestId,
            "patient_number" => $patient["number"],
            "identification" => $patient["identification"],
            "chip" => $patient["chip"],
            "registration" => $patient["registration"],
            "name" => $patient["name"],
            "breed" => $patient["breed"],
            "sex" => $patient["sex"],
            "age" => $patient["age"],
            "species_id" => $patient["speciesId"],
            "species_name" => $patient["speciesName"],
            "sample_type" => $patient["sampleType"],
            "observations" => $patient["observations"],
        ]);
        foreach ($patient["exams"] as $exam) {
            $insertExam->execute([
                "id" => $exam["id"],
                "request_id" => $requestId,
                "patient_id" => $patient["id"],
                "exam_id" => $exam["examId"],
                "name" => $exam["name"],
                "sample_type" => $exam["sampleType"],
                "result_status" => $exam["resultStatus"],
            ]);
        }
    }

    function userRole(array $user): string
    {
        return userValue($user, ["rol", "role", "tipo"]);
    }

    try {
        $method = $_SERVER["REQUEST_METHOD"] ?? "";

        if ($method === "GET") {
            $id = trim((string) ($_GET["id"] ?? ""));
            if ($id !== "") {
                $request = fetchRequest($pdo, $id);
                if (!$request) requestError(404, "No se encontró la solicitud.");
                jsonResponse(["request" => $request]);
            }

            $page = max(1, (int) ($_GET["page"] ?? 1));
            $pageSize = min(100, max(1, (int) ($_GET["pageSize"] ?? 100)));
            $search = trim((string) ($_GET["search"] ?? ""));
            $offset = ($page - 1) * $pageSize;

            $where = "";
            $parameters = [];
            if ($search !== "") {
                $where = " WHERE code LIKE :search OR client_name LIKE :search OR species_name LIKE :search OR status LIKE :search";
                $parameters["search"] = "%" . $search . "%";
            }
            $countStatement = $pdo->prepare("SELECT COUNT(*) FROM laboratory_requests" . $where);
            $countStatement->execute($parameters);
            $total = (int) $countStatement->fetchColumn();

            $listStatement = $pdo->prepare(
                "SELECT id FROM laboratory_requests" . $where .
                " ORDER BY entry_date DESC, created_at DESC LIMIT :limit OFFSET :offset"
            );
            foreach ($parameters as $key => $value) {
                $listStatement->bindValue($key, $value, PDO::PARAM_STR);
            }
            $listStatement->bindValue("limit", $pageSize, PDO::PARAM_INT);
            $listStatement->bindValue("offset", $offset, PDO::PARAM_INT);
            $listStatement->execute();

            $requests = [];
            foreach ($listStatement->fetchAll(PDO::FETCH_ASSOC) as $row) {
                $request = fetchRequest($pdo, (string) $row["id"]);
                if ($request) $requests[] = $request;
            }
            jsonResponse(["requests" => $requests, "total" => $total]);
        }

        if ($method === "POST" || $method === "PUT") {
            $body = requestBody();
            $data = validatePayload($body);
            $userId = userValue($user, ["id", "user_id", "usuario_id"]);
            $userName = userValue($user, ["nombre", "name", "usuario", "username"]);
            if ($userId === "" || $userName === "") {
                requestError(401, "La sesión no contiene la identidad del usuario.");
            }

            $pdo->beginTransaction();
            $requestId = laboratoryRequestUuid();
            $code = "";
            $previous = null;
            $version = 1;

            if ($method === "PUT") {
                $requestId = trim((string) ($body["id"] ?? ""));
                if ($requestId === "") requestError(422, "El identificador de la solicitud es obligatorio.");
                $existing = fetchRequest($pdo, $requestId);
                if (!$existing) requestError(404, "No se encontró la solicitud.");
                if (!empty($existing["isLocked"])) requestError(423, "La solicitud está bloqueada y no puede modificarse.");
                $code = (string) $existing["code"];
                $previous = $existing;
                $version = (int) $existing["version"] + 1;
            } else {
                $code = nextRequestCode($pdo);
            }

            $owner = $data["owner"];
            $professional = $data["professional"];
            $epidemiology = $data["epidemiology"];

            if ($method === "POST") {
                $statement = $pdo->prepare(
                    "INSERT INTO laboratory_requests
                        (id, code, entry_date, client_id, client_name, species_id, species_name, status, version,
                         owner_full_name, owner_document, owner_phone, owner_email, owner_address,
                         professional_id, professional_name, professional_card, professional_clinic, professional_phone, professional_email,
                         external_referral, external_laboratory, sample_taken_at, report_limit_at, premise,
                         total_population, total_sick, total_dead, department, municipality, village,
                         objective, sample_observations, internal_observations,
                         created_by_id, created_by_name, updated_by_id, updated_by_name)
                     VALUES
                        (:id, :code, :entry_date, :client_id, :client_name, :species_id, :species_name, :status, :version,
                         :owner_full_name, :owner_document, :owner_phone, :owner_email, :owner_address,
                         :professional_id, :professional_name, :professional_card, :professional_clinic, :professional_phone, :professional_email,
                         :external_referral, :external_laboratory, :sample_taken_at, :report_limit_at, :premise,
                         :total_population, :total_sick, :total_dead, :department, :municipality, :village,
                         :objective, :sample_observations, :internal_observations,
                         :created_by_id, :created_by_name, :updated_by_id, :updated_by_name)"
                );
            } else {
                $statement = $pdo->prepare(
                    "UPDATE laboratory_requests SET
                        entry_date=:entry_date, client_id=:client_id, client_name=:client_name,
                        species_id=:species_id, species_name=:species_name, status=:status, version=:version,
                        owner_full_name=:owner_full_name, owner_document=:owner_document, owner_phone=:owner_phone,
                        owner_email=:owner_email, owner_address=:owner_address,
                        professional_id=:professional_id, professional_name=:professional_name,
                        professional_card=:professional_card, professional_clinic=:professional_clinic,
                        professional_phone=:professional_phone, professional_email=:professional_email,
                        external_referral=:external_referral, external_laboratory=:external_laboratory,
                        sample_taken_at=:sample_taken_at, report_limit_at=:report_limit_at, premise=:premise,
                        total_population=:total_population, total_sick=:total_sick, total_dead=:total_dead,
                        department=:department, municipality=:municipality, village=:village,
                        objective=:objective, sample_observations=:sample_observations,
                        internal_observations=:internal_observations,
                        updated_by_id=:updated_by_id, updated_by_name=:updated_by_name
                     WHERE id=:id"
                );
            }

            $parameters = [
                "id" => $requestId,
                "entry_date" => $data["entryDate"],
                "client_id" => $data["clientId"],
                "client_name" => $data["clientName"],
                "species_id" => $data["speciesId"],
                "species_name" => $data["speciesName"],
                "status" => $data["status"],
                "version" => $version,
                "owner_full_name" => $owner["fullName"],
                "owner_document" => $owner["document"],
                "owner_phone" => $owner["phone"],
                "owner_email" => $owner["email"],
                "owner_address" => $owner["address"],
                "professional_id" => $professional["id"],
                "professional_name" => $professional["name"],
                "professional_card" => $professional["professionalCard"],
                "professional_clinic" => $professional["clinic"],
                "professional_phone" => $professional["phone"],
                "professional_email" => $professional["email"],
                "external_referral" => $epidemiology["externalReferral"],
                "external_laboratory" => $epidemiology["externalLaboratory"],
                "sample_taken_at" => $epidemiology["sampleTakenAt"],
                "report_limit_at" => $epidemiology["reportLimitAt"],
                "premise" => $epidemiology["premise"],
                "total_population" => $epidemiology["totalPopulation"],
                "total_sick" => $epidemiology["totalSick"],
                "total_dead" => $epidemiology["totalDead"],
                "department" => $epidemiology["department"],
                "municipality" => $epidemiology["municipality"],
                "village" => $epidemiology["village"],
                "objective" => $epidemiology["objective"],
                "sample_observations" => $epidemiology["sampleObservations"],
                "internal_observations" => $epidemiology["internalObservations"],
                "updated_by_id" => $userId,
                "updated_by_name" => $userName,
            ];
            if ($method === "POST") {
                $parameters["code"] = $code;
                $parameters["created_by_id"] = $userId;
                $parameters["created_by_name"] = $userName;
            }
            $statement->execute($parameters);
            replaceRequestRelations($pdo, $requestId, $data["patients"]);

            $change = $method === "POST" ? "Creación de solicitud" : "Modificación de solicitud";
            auditRequest(
                $pdo,
                $requestId,
                $version,
                $user,
                $change,
                $method === "POST" ? "" : json_encode($previous, JSON_UNESCAPED_UNICODE),
                json_encode($data, JSON_UNESCAPED_UNICODE),
            );
            $pdo->commit();

            $request = fetchRequest($pdo, $requestId);
            jsonResponse([
                "request" => $request,
                "message" => $method === "POST"
                    ? "Solicitud creada correctamente."
                    : "Solicitud actualizada correctamente.",
            ], $method === "POST" ? 201 : 200);
        }

        if ($method === "PATCH") {
            $body = requestBody();
            $requestId = trim((string) ($body["id"] ?? ""));
            $locked = filter_var($body["isLocked"] ?? false, FILTER_VALIDATE_BOOLEAN);
            if ($requestId === "") requestError(422, "El identificador de la solicitud es obligatorio.");
            $role = userRole($user);
            if (!in_array($role, ["Administrador", "Representante Legal"], true)) {
                requestError(403, "No tiene permiso para bloquear o desbloquear solicitudes.");
            }
            $existing = fetchRequest($pdo, $requestId);
            if (!$existing) requestError(404, "No se encontró la solicitud.");

            $pdo->beginTransaction();
            $userId = userValue($user, ["id", "user_id", "usuario_id"]);
            $userName = userValue($user, ["nombre", "name", "usuario", "username"]);
            $statement = $pdo->prepare(
                "UPDATE laboratory_requests
                 SET is_locked=:is_locked,
                     locked_at=CASE WHEN :is_locked=1 THEN NOW() ELSE NULL END,
                     locked_by_id=CASE WHEN :is_locked=1 THEN :user_id ELSE '' END,
                     locked_by_name=CASE WHEN :is_locked=1 THEN :user_name ELSE '' END,
                     updated_by_id=:updated_by_id,
                     updated_by_name=:updated_by_name,
                     version=version+1
                 WHERE id=:id"
            );
            $statement->execute([
                "is_locked" => $locked ? 1 : 0,
                "user_id" => $userId,
                "user_name" => $userName,
                "updated_by_id" => $userId,
                "updated_by_name" => $userName,
                "id" => $requestId,
            ]);
            auditRequest(
                $pdo,
                $requestId,
                (int) $existing["version"] + 1,
                $user,
                $locked ? "Bloqueo de solicitud" : "Desbloqueo de solicitud",
                $locked ? "Desbloqueada" : "Bloqueada",
                $locked ? "Bloqueada" : "Desbloqueada",
            );
            $pdo->commit();
            jsonResponse([
                "request" => fetchRequest($pdo, $requestId),
                "message" => $locked
                    ? "Solicitud bloqueada correctamente."
                    : "Solicitud desbloqueada correctamente.",
            ]);
        }

        if ($method === "DELETE") {
            $body = requestBody();
            $requestId = trim((string) ($body["id"] ?? ""));
            if ($requestId === "") requestError(422, "El identificador de la solicitud es obligatorio.");
            $role = userRole($user);
            if (!in_array($role, ["Administrador", "Representante Legal"], true)) {
                requestError(403, "No tiene permiso para eliminar o anular solicitudes.");
            }
            $existing = fetchRequest($pdo, $requestId);
            if (!$existing) requestError(404, "No se encontró la solicitud.");
            if (!empty($existing["isLocked"])) requestError(423, "Una solicitud bloqueada no puede eliminarse.");

            $pdo->beginTransaction();
            $userId = userValue($user, ["id", "user_id", "usuario_id"]);
            $userName = userValue($user, ["nombre", "name", "usuario", "username"]);
            $statement = $pdo->prepare(
                "UPDATE laboratory_requests
                 SET status='Anulada', version=version+1, updated_by_id=:user_id, updated_by_name=:user_name
                 WHERE id=:id"
            );
            $statement->execute(["user_id" => $userId, "user_name" => $userName, "id" => $requestId]);
            auditRequest(
                $pdo,
                $requestId,
                (int) $existing["version"] + 1,
                $user,
                "Anulación de solicitud",
                (string) $existing["status"],
                "Anulada",
            );
            $pdo->commit();
            jsonResponse(["message" => "Solicitud anulada correctamente."], 200);
        }

        header("Allow: GET, POST, PUT, PATCH, DELETE, OPTIONS");
        requestError(405, "Método no permitido.");
    } catch (PDOException $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        error_log("IRVET requests.php PDO error: " . $error->getMessage());
        jsonResponse(["message" => "No fue posible procesar la solicitud."], 500);
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        error_log("IRVET requests.php error: " . $error->getMessage());
        jsonResponse(["message" => "No fue posible completar la operación."], 500);
    }
}
