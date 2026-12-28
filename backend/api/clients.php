<?php

require_once __DIR__ . "/bootstrap.php";

$user = requireAuth();

if ($_SERVER["REQUEST_METHOD"] === "GET") {
    $stmt = $pdo->query(
        "SELECT
            id,
            nombre,
            nit,
            representante_legal AS representanteLegal,
            direccion,
            telefono,
            correo,
            aniversario,
            estado,
            observaciones
         FROM clients
         ORDER BY nombre"
    );

    jsonResponse([
        "clients" => $stmt->fetchAll(),
    ]);
}

if ($_SERVER["REQUEST_METHOD"] === "POST") {
    $body = requestBody();

    $id = createUuid();

    $stmt = $pdo->prepare(
        "INSERT INTO clients
        (
            id,
            nombre,
            nit,
            representante_legal,
            direccion,
            telefono,
            correo,
            aniversario,
            estado,
            observaciones
        )
        VALUES
        (
            :id,
            :nombre,
            :nit,
            :representante_legal,
            :direccion,
            :telefono,
            :correo,
            :aniversario,
            :estado,
            :observaciones
        )"
    );

    $stmt->execute([
        "id" => $id,
        "nombre" => trim((string) $body["nombre"]),
        "nit" => trim((string) ($body["nit"] ?? "")),
        "representante_legal" => trim(
            (string) ($body["representanteLegal"] ?? "")
        ),
        "direccion" => trim((string) ($body["direccion"] ?? "")),
        "telefono" => trim((string) ($body["telefono"] ?? "")),
        "correo" => trim((string) ($body["correo"] ?? "")),
        "aniversario" => $body["aniversario"] ?: null,
        "estado" => $body["estado"] ?? "Activo",
        "observaciones" => trim(
            (string) ($body["observaciones"] ?? "")
        ),
    ]);

    jsonResponse([
        "message" => "Cliente creado",
        "id" => $id,
    ], 201);
}

if ($_SERVER["REQUEST_METHOD"] === "PUT") {
    $body = requestBody();

    $stmt = $pdo->prepare(
        "UPDATE clients
         SET
            nombre = :nombre,
            nit = :nit,
            representante_legal = :representante_legal,
            direccion = :direccion,
            telefono = :telefono,
            correo = :correo,
            aniversario = :aniversario,
            estado = :estado,
            observaciones = :observaciones
         WHERE id = :id"
    );

    $stmt->execute([
        "id" => $body["id"],
        "nombre" => trim((string) $body["nombre"]),
        "nit" => trim((string) ($body["nit"] ?? "")),
        "representante_legal" => trim(
            (string) ($body["representanteLegal"] ?? "")
        ),
        "direccion" => trim((string) ($body["direccion"] ?? "")),
        "telefono" => trim((string) ($body["telefono"] ?? "")),
        "correo" => trim((string) ($body["correo"] ?? "")),
        "aniversario" => $body["aniversario"] ?: null,
        "estado" => $body["estado"],
        "observaciones" => trim(
            (string) ($body["observaciones"] ?? "")
        ),
    ]);

    jsonResponse([
        "message" => "Cliente actualizado",
    ]);
}

if ($_SERVER["REQUEST_METHOD"] === "PATCH") {
    $body = requestBody();

    $stmt = $pdo->prepare(
        "UPDATE clients
         SET estado = :estado
         WHERE id = :id"
    );

    $stmt->execute([
        "id" => $body["id"],
        "estado" => $body["estado"],
    ]);

    jsonResponse([
        "message" => "Estado actualizado",
    ]);
}

if ($_SERVER["REQUEST_METHOD"] === "DELETE") {
    $body = requestBody();
    $id = trim((string) ($body["id"] ?? ""));

    if ($id === "") {
        jsonResponse([
            "message" => "El identificador del cliente es obligatorio.",
        ], 422);
    }

    $pdo->beginTransaction();

    try {
        $clientStmt = $pdo->prepare(
            "SELECT id
             FROM clients
             WHERE id = :id
             LIMIT 1
             FOR UPDATE"
        );
        $clientStmt->execute(["id" => $id]);

        if (!$clientStmt->fetchColumn()) {
            $pdo->rollBack();
            jsonResponse([
                "message" => "No se encontró el cliente.",
            ], 404);
        }

        $requestStmt = $pdo->prepare(
            "SELECT COUNT(*)
             FROM laboratory_requests
             WHERE client_id = :id"
        );
        $requestStmt->execute(["id" => $id]);
        $requestCount = (int) $requestStmt->fetchColumn();

        $dispatchStmt = $pdo->prepare(
            "SELECT COUNT(*)
             FROM dispatches
             WHERE client_id = :id"
        );
        $dispatchStmt->execute(["id" => $id]);
        $dispatchCount = (int) $dispatchStmt->fetchColumn();

        if ($requestCount > 0 || $dispatchCount > 0) {
            $pdo->rollBack();
            jsonResponse([
                "message" => "No se puede eliminar el cliente porque tiene "
                    . ($requestCount > 0 ? "{$requestCount} solicitud(es)" : "")
                    . ($requestCount > 0 && $dispatchCount > 0 ? " y " : "")
                    . ($dispatchCount > 0 ? "{$dispatchCount} despacho(s)" : "")
                    . " asociados. Puede desactivarse para conservar el historial.",
            ], 409);
        }

        $deleteStmt = $pdo->prepare(
            "DELETE FROM clients
             WHERE id = :id"
        );
        $deleteStmt->execute(["id" => $id]);

        if ($deleteStmt->rowCount() !== 1) {
            $pdo->rollBack();
            jsonResponse([
                "message" => "No se pudo eliminar el cliente.",
            ], 409);
        }

        $pdo->commit();
        jsonResponse([
            "message" => "Cliente eliminado correctamente.",
        ]);
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log("IRVET clients.php DELETE error: " . $error->getMessage());
        jsonResponse([
            "message" => "No fue posible eliminar el cliente.",
        ], 500);
    }
}

jsonResponse([
    "message" => "Método no permitido",
], 405);
