# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## Dispatch center backend setup

The dispatch center uses the existing authenticated PHP API session. Before using it, install `dispatches.php`, `courier-locations.php`, and `routes.php` in the API directory and import `dispatch-schema.sql` into the API's MySQL database. The XAMPP API copy at `C:\xampp\htdocs\irvet-api\api` is outside this Git repository, so these backend files must be deployed separately; the frontend's API base URL must point to the same API environment.

Route suggestions use courier GPS updated within the last five minutes and straight-line geodesic distance. They do not include road networks, traffic, or driving-time estimates.

## Exams and laboratory catalog backend setup

Import `database/exams-schema.sql` into the API database before deploying `exams.php`, `exam-types.php`, and `species.php`.

The migration creates or completes the laboratory, species, parameters, and exam tables. It also adds `parameter_species.species_id` when that column is missing.

## Solicitud: captura e historial de resultados

The request list and request records use the authenticated `requests.php` endpoint already configured in `src/api/resources.ts`. This repository does not include that existing PHP endpoint or its request/patient schema.

To enable persisted laboratory results, import `database/request-results-schema.sql` into the same MySQL database used by the API and deploy `backend/api/request-results.php` beside the existing API scripts as `request-results.php`. This endpoint uses the API's existing `bootstrap.php`, `config.php`, `$pdo`, PHP session, and role checks. It validates patient/exam/parameter associations directly against `laboratory_request_patients`, `laboratory_request_exams`, `exam_parameters`, and `parameters`. Result writes are limited to administrator, legal representative, administrative assistant, and laboratory operator roles.

The endpoint stores immutable, versioned result snapshots keyed by the existing request ID. Each result value retains its patient, exam, and parameter IDs. The existing request API and its schema remain untouched.
