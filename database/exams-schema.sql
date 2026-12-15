-- Exams and laboratory catalog schema

CREATE TABLE IF NOT EXISTS species (
    id CHAR(36) NOT NULL,
    name VARCHAR(80) NOT NULL,
    observations TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_species_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exam_types (
    id CHAR(36) NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'active',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_exam_types_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exams (
    id CHAR(36) NOT NULL,
    name VARCHAR(160) NOT NULL,
    test_type_id CHAR(36) NOT NULL,
    price DECIMAL(16, 2) NOT NULL DEFAULT 0,
    interpretation TEXT NOT NULL,
    report_type VARCHAR(16) NOT NULL DEFAULT 'standard',
    max_report_hours INT NOT NULL DEFAULT 0,
    external_lab VARCHAR(160) NOT NULL DEFAULT '',
    requires_ica TINYINT(1) NOT NULL DEFAULT 0,
    status VARCHAR(16) NOT NULL DEFAULT 'active',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_exams_name (name),
    KEY idx_exams_test_type (test_type_id),
    CONSTRAINT fk_exams_test_type
        FOREIGN KEY (test_type_id) REFERENCES exam_types (id)
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exam_parameters (
    id CHAR(36) NOT NULL,
    exam_id CHAR(36) NOT NULL,
    parameter_id CHAR(36) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    UNIQUE KEY uq_exam_parameters (exam_id, parameter_id),
    KEY idx_exam_parameters_exam (exam_id),
    CONSTRAINT fk_exam_parameters_exam
        FOREIGN KEY (exam_id) REFERENCES exams (id)
        ON DELETE CASCADE,
    CONSTRAINT fk_exam_parameters_parameter
        FOREIGN KEY (parameter_id) REFERENCES parameters (id)
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exam_species (
    exam_id CHAR(36) NOT NULL,
    species_id CHAR(36) NOT NULL,
    PRIMARY KEY (exam_id, species_id),
    CONSTRAINT fk_exam_species_exam
        FOREIGN KEY (exam_id) REFERENCES exams (id)
        ON DELETE CASCADE,
    CONSTRAINT fk_exam_species_species
        FOREIGN KEY (species_id) REFERENCES species (id)
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
