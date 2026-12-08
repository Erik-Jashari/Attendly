# Attendly

A QR-based attendance system for UBT. Professors open a class session that shows a rotating QR code. Active students log in and scan it to be marked present.

**Stack:** PERN (PostgreSQL · Express · React · Node.js), plain JavaScript · Prisma · Vite
**Architecture:** layered (presentation → business → data)

## Tabela e përgjegjësive / Responsibility table

| Anëtari / Member | Moduli / Module | Paketat / Packages | Klasat / Classes |
|---|---|---|---|
| Eriki | Sessions | `presentation/sessions`, `business/sessions`, `data/sessions`, `frontend/src/modules/sessions` | `SessionsController`, `SessionsService`, `QrTokenFactory`, `SessionsRepository` |
| Albioni | Attendance | `presentation/attendance`, `business/attendance`, `data/attendance`, `frontend/src/modules/attendance` | `AttendanceController`, `AttendanceService`, `ScanValidator`, `AttendanceRepository` |
| Amiri | Reports | `presentation/reports`, `business/reports`, `data/reports`, `frontend/src/modules/reports` | `ReportsController`, `ReportsService`, `ExportStrategy` (`CsvExport`, `PdfExport`), `ReportsRepository` |
| Ermiri | Justifications | `presentation/justifications`, `business/justifications`, `data/justifications`, `frontend/src/modules/justifications` | `JustificationsController`, `JustificationsService`, `NotificationObserver`, `JustificationsRepository` |
| Të gjithë / All | Shared work | `common/` (auth, config, database), `prisma/schema.prisma`, `packages/shared` | `Database`, `HttpError`, auth (User, Student, Professor, Course, Enrollment) |

Class names are a proposal and must match the DDD once it is written.

Backend paths are relative to `packages/backend/src/`.

## Getting started

```bash
npm install                       # installs all workspaces from the root
cp packages/backend/.env.example packages/backend/.env   # then set DATABASE_URL
npm run db:generate               # generate the Prisma client (after install / schema changes)
npm run db:migrate                # apply Prisma migrations
npm run dev:backend               # http://localhost:3000/api/health
npm run dev:frontend
npm run lint                      # also checks the layered architecture rules
```

## Architecture rules

The backend enforces the layered architecture with ESLint (`eslint-plugin-boundaries`, see `packages/backend/eslint.config.js`):

- `presentation → business → data`: a layer may only import the layer directly below it.
- Only `data/` may use Prisma, and only `presentation/` may use Express.
- Modules call each other only through the other module's **business service**, never through its repository.

If you break a rule, `npm run lint` fails and tells you which rule.
