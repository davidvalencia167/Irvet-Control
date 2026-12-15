-- Exams and laboratory catalog schema
-- Safe for a database that already has the parameters module.

CREATE TABLE IF NOT EXISTS species (
    id CHAR(36) NOT NULL,
    name VARCHAR(80) NOT NULL,
    observations TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_species_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS parameters (
    id CHAR(36) NOT NULL,
    name VARCHAR(120) NOT NULL,
    unit VARCHAR(40) NOT NULL DEFAULT '',
    show_as_title TINYINT(1) NOT NULL DEFAULT 0,
    display_type VARCHAR(16) NOT NULL DEFAULT 'numeric',
    status VARCHAR(16) NOT NULL DEFAULT 'active',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_parameters_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS parameter_species (
    id CHAR(36) NOT NULL,
    parameter_id CHAR(36) NOT NULL,
    species_id CHAR(36) NULL,
    name VARCHAR(80) NOT NULL,
    observations TEXT NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_parameter_species_name (parameter_id, name),
    UNIQUE KEY uq_parameter_species_parent_id (parameter_id, id),
    CONSTRAINT fk_parameter_species_parameter
        FOREIGN KEY (parameter_id) REFERENCES parameters (id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @column_exists = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'parameter_species'
      AND COLUMN_NAME = 'species_id'
);
SET @sql = IF(
    @column_exists = 0,
    'ALTER TABLE parameter_species ADD COLUMN species_id CHAR(36) NULL AFTER parameter_id',
    'SELECT 1'
);
PREPARE statement FROM @sql;
EXECUTE statement;
DEALLOCATE PREPARE statement;

UPDATE parameter_species ps
INNER JOIN species s ON s.name = ps.name
SET ps.species_id = s.id
WHERE ps.species_id IS NULL;

ALTER TABLE parameter_species
    MODIFY COLUMN species_id CHAR(36) NULL;

CREATE TABLE IF NOT EXISTS parameter_references (
    id CHAR(36) NOT NULL,
    parameter_id CHAR(36) NOT NULL,
    species_id CHAR(36) NOT NULL,
    age_min DECIMAL(10, 3) NULL,
    age_max DECIMAL(10, 3) NULL,
    age_unit VARCHAR(16) NOT NULL DEFAULT 'años',
    sex VARCHAR(16) NOT NULL DEFAULT 'any',
    value_min DECIMAL(16, 5) NULL,
    value_max DECIMAL(16, 5) NULL,
    unit VARCHAR(40) NOT NULL DEFAULT '',
    observations TEXT NOT NULL,
    PRIMARY KEY (id),
    KEY idx_parameter_references_parent (parameter_id),
    CONSTRAINT fk_parameter_references_parameter
        FOREIGN KEY (parameter_id) REFERENCES parameters (id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS parameter_alerts (
    id CHAR(36) NOT NULL,
    parameter_id CHAR(36) NOT NULL,
    value_min DECIMAL(16, 5) NULL,
    value_max DECIMAL(16, 5) NULL,
    type VARCHAR(16) NOT NULL DEFAULT 'custom',
    description VARCHAR(255) NOT NULL,
    observations TEXT NOT NULL,
    PRIMARY KEY (id),
    KEY idx_parameter_alerts_parent (parameter_id),
    CONSTRAINT fk_parameter_alerts_parameter
        FOREIGN KEY (parameter_id) REFERENCES parameters (id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS parameter_technical_data (
    parameter_id CHAR(36) NOT NULL,
    exam VARCHAR(160) NOT NULL DEFAULT '',
    equipment VARCHAR(160) NOT NULL DEFAULT '',
    processing_method VARCHAR(160) NOT NULL DEFAULT '',
    sample_type VARCHAR(160) NOT NULL DEFAULT '',
    observations TEXT NOT NULL,
    PRIMARY KEY (parameter_id),
    CONSTRAINT fk_parameter_technical_data_parameter
        FOREIGN KEY (parameter_id) REFERENCES parameters (id)
        ON DELETE CASCADE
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
