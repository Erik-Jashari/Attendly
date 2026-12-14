# Attendly

A QR-based attendance system for UBT. Professors open a class session that shows a rotating QR code. Active students log in and scan it to be marked present.

**Stack:** PERN (PostgreSQL · Express · React · Node.js), plain JavaScript · Prisma · Vite
**Architecture:** layered (presentation → business → data)

## Tabela e përgjegjësive / Responsibility table

| Anëtari / Member | Moduli / Module | Paketat / Packages | Klasat / Classes |
|---|---|---|---|
| Eriki | Sessions | `presentation/sessions`, `business/sessions`, `data/sessions`, `frontend/src/modules/sessions` | `SessionsRoutes`, `SessionsController`, `ISessionsService`, `SessionsService`, `QrTokenFactory`, `SessionScheduler`, `SessionClosedListener`, `SessionStatus`, `ClassSession`, `QrToken`, `InvalidTokenError`, `SessionsRepository`, `ProfessorSessionPage` |
| Albioni | Attendance | `presentation/attendance`, `business/attendance`, `data/attendance`, `frontend/src/modules/attendance` | `AttendanceRoutes`, `AttendanceController`, `IAttendanceService`, `AttendanceService`, `ScanValidator`, `ScanRule` (`ActiveStudentRule`, `EnrollmentRule`, `DuplicateScanRule`), `ScanContext`, `AttendanceStatus`, `AttendanceRepository`, `ScanPage`, `LiveAttendanceList` |
| Amiri | Reports | `presentation/reports`, `business/reports`, `data/reports`, `frontend/src/modules/reports` | `ReportsRoutes`, `ReportsController`, `IReportsService`, `ReportsService`, `AttendanceCalculator`, `ReportExporter` (`CsvReportExporter`, `PdfReportExporter`), `AttendanceReport`, `StudentSummary`, `CourseAttendance`, `ExportFile`, `LimitStatus`, `ReportsRepository`, `ReportsPage`, `MyAttendancePage` |
| Ermiri | Justifications | `presentation/justifications`, `business/justifications`, `data/justifications`, `frontend/src/modules/justifications` | `JustificationsController`, `JustificationsService`, `NotificationObserver`, `JustificationsRepository` |
| Të gjithë / All | Shared work | `common/` (auth, config, database, errors, http), `prisma/schema.prisma`, `packages/shared` | `Database`, `HttpError`, `DomainError`, auth (User, Student, Professor, Course, Enrollment) |

Class names for sessions, attendance and reports follow the SAD (DeSCRIPTR, sections 4.3–4.5). Justifications is still a proposal until its DeSCRIPTR is written. All names must match the DDD.

Backend paths are relative to `packages/backend/src/`.

## Getting started

```bash
npm install                       # installs all workspaces from the root
cp packages/backend/.env.example packages/backend/.env   # then set DATABASE_URL and JWT_SECRET
npm run db:generate               # generate the Prisma client (after install / schema changes)
npm run db:migrate                # apply Prisma migrations
npm run db:seed                   # test accounts and one session for today
npm run dev:backend               # http://localhost:3000/api/health
npm run dev:frontend
npm run dev:phone                 # instead of dev:frontend, to test the camera on a phone (same Wi-Fi, use the https Network URL)
npm run lint                      # also checks the layered architecture rules
```

## Login (development)

After `npm run db:seed`, log in with `dev-professor@attendly.test` or `dev-student@attendly.test`, password `attendly123`.

Protect a route with `AuthGuard.requireRole(role)` and read the user with `AuthGuard.currentUser(req)`. In the frontend, call the API with `apiFetch` from `common/auth.js`.

## Architecture rules

The backend enforces the layered architecture with ESLint (`eslint-plugin-boundaries`, see `packages/backend/eslint.config.js`):

- `presentation → business → data`: a layer may only import the layer directly below it.
- Only `data/` may use Prisma, and only `presentation/` may use Express.
- Modules call each other only through the other module's **business service**, never through its repository.

If you break a rule, `npm run lint` fails and tells you which rule.
