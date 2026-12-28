CREATE TABLE IF NOT EXISTS laboratory_requests (
    id VARCHAR(64) NOT NULL,
    code VARCHAR(80) NOT NULL,
    entry_date DATETIME NOT NULL,
    client_id VARCHAR(64) NOT NULL DEFAULT '',
    client_name VARCHAR(160) NOT NULL DEFAULT '',
    species_id VARCHAR(64) NOT NULL DEFAULT '',
    species_name VARCHAR(160) NOT NULL DEFAULT '',
    status ENUM('Pendiente','En proceso','Completada','Anulada') NOT NULL DEFAULT 'Pendiente',
    version INT UNSIGNED NOT NULL DEFAULT 1,
    owner_full_name VARCHAR(160) NOT NULL DEFAULT '',
    owner_document VARCHAR(80) NOT NULL DEFAULT '',
    owner_phone VARCHAR(40) NOT NULL DEFAULT '',
    owner_email VARCHAR(160) NOT NULL DEFAULT '',
    owner_address VARCHAR(255) NOT NULL DEFAULT '',
    professional_id VARCHAR(64) NOT NULL DEFAULT '',
    professional_name VARCHAR(160) NOT NULL DEFAULT '',
    professional_card VARCHAR(80) NOT NULL DEFAULT '',
    professional_clinic VARCHAR(160) NOT NULL DEFAULT '',
    professional_phone VARCHAR(40) NOT NULL DEFAULT '',
    professional_email VARCHAR(160) NOT NULL DEFAULT '',
    external_referral VARCHAR(160) NOT NULL DEFAULT '',
    external_laboratory VARCHAR(160) NOT NULL DEFAULT '',
    sample_taken_at DATETIME NULL,
    report_limit_at DATETIME NULL,
    premise VARCHAR(255) NOT NULL DEFAULT '',
    total_population INT UNSIGNED NULL,
    total_sick INT UNSIGNED NULL,
    total_dead INT UNSIGNED NULL,
    department VARCHAR(160) NOT NULL DEFAULT '',
    municipality VARCHAR(160) NOT NULL DEFAULT '',
    village VARCHAR(160) NOT NULL DEFAULT '',
    objective TEXT NULL,
    sample_observations TEXT NULL,
    internal_observations TEXT NULL,
    is_locked TINYINT(1) NOT NULL DEFAULT 0,
    locked_at DATETIME NULL,
    locked_by_id VARCHAR(64) NOT NULL DEFAULT '',
    locked_by_name VARCHAR(160) NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_by_id VARCHAR(64) NOT NULL DEFAULT '',
    created_by_name VARCHAR(160) NOT NULL DEFAULT '',
    updated_by_id VARCHAR(64) NOT NULL DEFAULT '',
    updated_by_name VARCHAR(160) NOT NULL DEFAULT '',
    PRIMARY KEY (id),
    UNIQUE KEY uq_laboratory_requests_code (code),
    KEY idx_laboratory_requests_entry (entry_date),
    KEY idx_laboratory_requests_status (status),
    KEY idx_laboratory_requests_client (client_id),
    KEY idx_laboratory_requests_species (species_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS laboratory_request_patients (
    id VARCHAR(64) NOT NULL,
    request_id VARCHAR(64) NOT NULL,
    patient_number VARCHAR(20) NOT NULL,
    identification VARCHAR(80) NOT NULL DEFAULT '',
    chip VARCHAR(80) NOT NULL DEFAULT '',
    registration VARCHAR(80) NOT NULL DEFAULT '',
    name VARCHAR(160) NOT NULL DEFAULT '',
    breed VARCHAR(160) NOT NULL DEFAULT '',
    sex ENUM('Macho','Hembra') NOT NULL DEFAULT 'Macho',
    age VARCHAR(40) NOT NULL DEFAULT '',
    species_id VARCHAR(64) NOT NULL DEFAULT '',
    species_name VARCHAR(160) NOT NULL DEFAULT '',
    sample_type VARCHAR(40) NOT NULL DEFAULT 'Sangre',
    observations TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_request_patients_request (request_id),
    KEY idx_request_patients_identification (identification),
    CONSTRAINT fk_request_patients_request
        FOREIGN KEY (request_id) REFERENCES laboratory_requests(id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS laboratory_request_exams (
    id VARCHAR(64) NOT NULL,
    request_id VARCHAR(64) NOT NULL,
    patient_id VARCHAR(64) NOT NULL,
    exam_id VARCHAR(64) NOT NULL,
    name VARCHAR(160) NOT NULL,
    sample_type VARCHAR(40) NOT NULL DEFAULT 'Sangre',
    result_status ENUM('Pendiente','En proceso','Completado') NOT NULL DEFAULT 'Pendiente',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_request_patient_exam (request_id, patient_id, exam_id),
    KEY idx_request_exams_request (request_id),
    KEY idx_request_exams_patient (patient_id),
    CONSTRAINT fk_request_exams_request
        FOREIGN KEY (request_id) REFERENCES laboratory_requests(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_request_exams_patient
        FOREIGN KEY (patient_id) REFERENCES laboratory_request_patients(id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS laboratory_request_history (
    id VARCHAR(64) NOT NULL,
    request_id VARCHAR(64) NOT NULL,
    version INT UNSIGNED NOT NULL,
    user_id VARCHAR(64) NOT NULL DEFAULT '',
    user_name VARCHAR(160) NOT NULL DEFAULT '',
    change_name VARCHAR(160) NOT NULL,
    previous_value TEXT NULL,
    new_value TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_request_history_request (request_id, version),
    CONSTRAINT fk_request_history_request
        FOREIGN KEY (request_id) REFERENCES laboratory_requests(id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
