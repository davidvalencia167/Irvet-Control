CREATE TABLE IF NOT EXISTS irvet_request_result_locks (
    request_id VARCHAR(64) NOT NULL,
    current_version INT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (request_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS irvet_request_result_versions (
    request_id VARCHAR(64) NOT NULL,
    version INT UNSIGNED NOT NULL,
    case_code VARCHAR(80) NOT NULL,
    result_json LONGTEXT NOT NULL,
    created_by VARCHAR(64) NOT NULL,
    created_by_name VARCHAR(160) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (request_id, version),
    KEY idx_irvet_request_result_versions_created (request_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
