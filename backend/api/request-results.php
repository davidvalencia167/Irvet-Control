<?php

declare(strict_types=1);

header("Content-Type: application/json; charset=utf-8");
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");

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

function requestResultError(int $status, string $message): never
{
    jsonResponse(["message" => $message], $status);
}

function requestResultUserId(array $user): string
{
    foreach (["id", "user_id", "usuario_id"] as $key) {
        if (isset($user[$key])) {
            return (string) $user[$key];
        }
    }

    return "";
}

function requestResultUserName(array $user): string
{
    foreach (["nombre", "name", "usuario", "username"] as $key) {
        if (isset($user[$key])) {
            return trim((string) $user[$key]);
        }
    }

    return "";
}

function requestResultPayload(array $body): array
{
    $requestId = trim((string) ($body["requestId"] ?? ""));
    $caseCode = trim((string) ($body["caseCode"] ?? ""));
    $resultDate = trim((string) ($body["resultDate"] ?? ""));
    $notes = (string) ($body["notes"] ?? "");
    $analyses = $body["analyses"] ?? null;
    $entries = $body["entries"] ?? null;

    if ($requestId === "" || strlen($requestId) > 64 ||
        $caseCode === "" || strlen($caseCode) > 80) {
        requestResultError(422, "La solicitud y el código de caso son obligatorios.");
    }
    if ($resultDate === "" || strtotime($resultDate) === false) {
        requestResultError(422, "La fecha de resultados no es válida.");
    }
    if (!is_array($analyses) || !array_is_list($analyses) ||
        !is_array($entries) || !array_is_list($entries)) {
        requestResultError(422, "La estructura de análisis o resultados no es válida.");
    }
    if (strlen($notes) > 10000 || count($analyses) > 500 || count($entries) > 10000) {
        requestResultError(422, "El contenido excede los límites permitidos.");
    }

    $normalizedAnalyses = [];
    $analysisExams = [];
    foreach ($analyses as $analysis) {
        if (!is_array($analysis)) {
            requestResultError(422, "Se encontró información de análisis inválida.");
        }

        $examId = trim((string) ($analysis["examId"] ?? ""));
        $analyst = trim((string) ($analysis["analyst"] ?? ""));
        $analyzedAt = trim((string) ($analysis["analyzedAt"] ?? ""));
        $lot = trim((string) ($analysis["lot"] ?? ""));
        if ($examId === "" || strlen($examId) > 64) {
            requestResultError(422, "Cada análisis debe estar asociado a un examen válido.");
        }
        if (isset($analysisExams[$examId])) {
            requestResultError(422, "La solicitud contiene información de análisis duplicada.");
        }
        if (strlen($analyst) > 160 || strlen($lot) > 100 ||
            ($analyzedAt !== "" && strtotime($analyzedAt) === false)) {
            requestResultError(422, "La información del análisis no es válida.");
        }

        $analysisExams[$examId] = true;
        $normalizedAnalyses[] = [
            "examId" => $examId,
            "analyst" => $analyst,
            "analyzedAt" => $analyzedAt,
            "lot" => $lot,
        ];
    }

    $normalizedEntries = [];
    $uniqueEntries = [];
    foreach ($entries as $entry) {
        if (!is_array($entry)) {
            requestResultError(422, "Se encontró un resultado inválido.");
        }

        $patientId = trim((string) ($entry["patientId"] ?? ""));
        $examId = trim((string) ($entry["examId"] ?? ""));
        $parameterId = trim((string) ($entry["parameterId"] ?? ""));
        $value = (string) ($entry["value"] ?? "");
        $observations = (string) ($entry["observations"] ?? "");
        if ($patientId === "" || $examId === "" || $parameterId === "" ||
            strlen($patientId) > 64 || strlen($examId) > 64 || strlen($parameterId) > 64) {
            requestResultError(422, "Cada resultado debe asociarse a paciente, examen y parámetro.");
        }
        if (strlen($value) > 5000 || strlen($observations) > 5000) {
            requestResultError(422, "Un resultado u observación excede el límite permitido.");
        }

        $key = json_encode([$patientId, $examId, $parameterId]);
        if (isset($uniqueEntries[$key])) {
            requestResultError(422, "La solicitud contiene parámetros duplicados para un paciente.");
        }

        $uniqueEntries[$key] = true;
        $normalizedEntries[] = [
            "patientId" => $patientId,
            "examId" => $examId,
            "parameterId" => $parameterId,
            "value" => $value,
            "observations" => $observations,
        ];
    }

    return [
        "requestId" => $requestId,
        "caseCode" => $caseCode,
        "resultDate" => $resultDate,
        "notes" => $notes,
        "analyses" => $normalizedAnalyses,
        "entries" => $normalizedEntries,
    ];
}

function validateRequestResults(PDO $pdo, string $requestId, ?array $data): void
{
    $requestStatement = $pdo->prepare(
        "SELECT id, code, is_locked
         FROM laboratory_requests
         WHERE id = :request_id
         LIMIT 1",
    );
    $requestStatement->execute(["request_id" => $requestId]);
    $request = $requestStatement->fetch(PDO::FETCH_ASSOC);
    if (!$request) {
        requestResultError(404, "No se encontró la solicitud.");
    }
    if ($data !== null && (bool) $request["is_locked"]) {
        requestResultError(423, "La solicitud está bloqueada y no admite modificaciones.");
    }
    if ($data !== null && (string) $request["code"] !== $data["caseCode"]) {
        requestResultError(409, "El código de caso no coincide con la solicitud.");
    }
    if ($data === null) {
        return;
    }

    $associationStatement = $pdo->prepare(
        "SELECT patient.id AS patient_id, request_exam.exam_id
         FROM laboratory_request_patients AS patient
         INNER JOIN laboratory_request_exams AS request_exam
           ON request_exam.patient_id = patient.id
         WHERE patient.request_id = :request_id",
    );
    $associationStatement->execute(["request_id" => $requestId]);
    $patientExams = [];
    $requestedExams = [];
    foreach ($associationStatement->fetchAll(PDO::FETCH_ASSOC) as $association) {
        $patientId = (string) $association["patient_id"];
        $examId = (string) $association["exam_id"];
        $patientExams[$patientId][$examId] = true;
        $requestedExams[$examId] = true;
    }

    $parameterStatement = $pdo->query(
        "SELECT ep.exam_id, ep.parameter_id, parameter.display_type
         FROM exam_parameters AS ep
         INNER JOIN parameters AS parameter
           ON parameter.id = ep.parameter_id
         WHERE parameter.status = 'active'",
    );
    $parameterTypes = [];
    foreach ($parameterStatement->fetchAll(PDO::FETCH_ASSOC) as $parameter) {
        $parameterTypes[(string) $parameter["exam_id"]][(string) $parameter["parameter_id"]] =
            (string) $parameter["display_type"];
    }

    $analysisByExam = [];
    foreach ($data["analyses"] as $analysis) {
        $examId = $analysis["examId"];
        if (empty($requestedExams[$examId]) || empty($parameterTypes[$examId])) {
            requestResultError(422, "El examen no está asociado a la solicitud o no tiene parámetros activos.");
        }
        $analysisByExam[$examId] = $analysis;
    }

    foreach ($data["entries"] as $entry) {
        $patientId = $entry["patientId"];
        $examId = $entry["examId"];
        $parameterId = $entry["parameterId"];
        $parameterType = $parameterTypes[$examId][$parameterId] ?? null;
        if (empty($patientExams[$patientId][$examId]) || $parameterType === null) {
            requestResultError(
                422,
                "Un resultado no pertenece al paciente, examen y parámetro de esta solicitud.",
            );
        }
        if ($parameterType === "numeric" && $entry["value"] !== "" &&
            !is_numeric($entry["value"])) {
            requestResultError(422, "Un resultado numérico contiene un formato no válido.");
        }
        $analysis = $analysisByExam[$examId] ?? null;
        if (!$analysis || $analysis["analyst"] === "" || $analysis["analyzedAt"] === "") {
            requestResultError(422, "Cada examen con resultados requiere analista y fecha de análisis.");
        }
    }
}

try {
    if (($_SERVER["REQUEST_METHOD"] ?? "") === "GET") {
        $requestId = trim((string) ($_GET["requestId"] ?? ""));
        if ($requestId === "" || strlen($requestId) > 64) {
            requestResultError(422, "El identificador de solicitud no es válido.");
        }

        validateRequestResults($pdo, $requestId, null);
        $statement = $pdo->prepare(
            "SELECT version, result_json, created_by_name, created_at
             FROM irvet_request_result_versions
             WHERE request_id = :request_id
             ORDER BY version ASC",
        );
        $statement->execute(["request_id" => $requestId]);
        $history = [];
        foreach ($statement->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $data = json_decode((string) $row["result_json"], true, 512, JSON_THROW_ON_ERROR);
            $history[] = [
                "version" => (int) $row["version"],
                "createdAt" => (string) $row["created_at"],
                "createdBy" => (string) $row["created_by_name"],
                "data" => $data,
            ];
        }

        jsonResponse([
            "current" => $history ? $history[count($history) - 1] : null,
            "history" => $history,
        ]);
    }

    if (($_SERVER["REQUEST_METHOD"] ?? "") !== "POST") {
        header("Allow: GET, POST, OPTIONS");
        requestResultError(405, "Método no permitido.");
    }

    $data = requestResultPayload(requestBody());
    validateRequestResults($pdo, $data["requestId"], $data);
    $userId = requestResultUserId($user);
    $userName = requestResultUserName($user);
    if ($userId === "" || $userName === "") {
        requestResultError(401, "La sesión no contiene la identidad del usuario.");
    }

    $pdo->beginTransaction();
    $lockStatement = $pdo->prepare(
        "INSERT INTO irvet_request_result_locks (request_id, current_version)
         VALUES (:request_id, 0)
         ON DUPLICATE KEY UPDATE request_id = request_id",
    );
    $lockStatement->execute(["request_id" => $data["requestId"]]);

    $versionStatement = $pdo->prepare(
        "SELECT current_version
         FROM irvet_request_result_locks
         WHERE request_id = :request_id
         FOR UPDATE",
    );
    $versionStatement->execute(["request_id" => $data["requestId"]]);
    $version = (int) $versionStatement->fetchColumn() + 1;

    $insertStatement = $pdo->prepare(
        "INSERT INTO irvet_request_result_versions
            (request_id, version, case_code, result_json, created_by, created_by_name)
         VALUES
            (:request_id, :version, :case_code, :result_json, :created_by, :created_by_name)",
    );
    $insertStatement->execute([
        "request_id" => $data["requestId"],
        "version" => $version,
        "case_code" => $data["caseCode"],
        "result_json" => json_encode(
            $data,
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR,
        ),
        "created_by" => $userId,
        "created_by_name" => substr($userName, 0, 160),
    ]);

    $updateStatement = $pdo->prepare(
        "UPDATE irvet_request_result_locks
         SET current_version = :version
         WHERE request_id = :request_id",
    );
    $updateStatement->execute([
        "version" => $version,
        "request_id" => $data["requestId"],
    ]);
    $requestStatusStatement = $pdo->prepare(
        "UPDATE laboratory_requests
         SET status = CASE WHEN status = 'Pendiente' THEN 'En proceso' ELSE status END
         WHERE id = :request_id",
    );
    $requestStatusStatement->execute(["request_id" => $data["requestId"]]);
    $pdo->commit();

    $result = [
        "version" => $version,
        "createdAt" => date(DATE_ATOM),
        "createdBy" => $userName,
        "data" => $data,
    ];
    jsonResponse([
        "result" => $result,
        "message" => "Resultados guardados correctamente.",
    ], 201);
} catch (PDOException $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log("IRVET request-results.php PDO error: " . $error->getMessage());
    jsonResponse(["message" => "No fue posible guardar los resultados."], 500);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log("IRVET request-results.php error: " . $error->getMessage());
    jsonResponse(["message" => "No fue posible procesar los resultados."], 500);
}
