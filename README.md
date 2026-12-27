# CareerPilot AI

Local TypeScript MVP for evidence-based career planning. Requires Node 24 and npm. One package contains the Vite React UI, Express API and optional worker. No account or credentials are bundled.

## Run

From the project directory run `npm ci` on a fresh checkout, then `npm run build` and `npm start`. Open http://127.0.0.1:5000 unless PORT is set. For development use `npm run dev` instead and visit Vite's address. The Vite proxy expects port 5000. Run only one API instance per data directory.

Register with a new email and an eight-character or longer password. Set a target role and hours under Profile. Upload a text PDF under My resumes. Review keywords, rate skills and supply supporting evidence. Save, match against a labeled example or published job, open the roadmap and complete an exercise. Use Match reports to revisit snapshots. Removing a resume also removes its reports and roadmaps.

The score is the weighted mean of min(reviewed level / required level, 1) expressed as a percentage. Unassessed skills count as zero evidence and remain distinct from missing skills. Reports describe the selected job requirements only.

## Configuration

Copy .env.example to .env and restart the server after changes. Keep .env and .local private. Local mode uses node:sqlite in .local, private files outside dist, in-process asynchronous parsing, keyword extraction and template exercises. Use synthetic data for testing. Scans and password-protected PDFs are unsupported. Interrupted local processing may require re-upload.

- To create an admin, set ADMIN_EMAIL to a new email and ADMIN_PASSWORD to a unique strong password, start once, then remove both settings. Existing students are never promoted. Sign in and open Administration to edit skill aliases or publish jobs.
- For Gemini set GEMINI_API_KEY and GEMINI_MODEL to a model enabled in your account. Check consent at upload to send extracted text. Roadmap generation sends gap names and weekly hours separately on request. Check provider policy and costs before sending real data.
- For an authorized Greenhouse employer board set GREENHOUSE_BOARD to its board token and GREENHOUSE_COMPANY to its company name. Administration loads up to 100 listings on demand. Verify the original listing, enter a summary and weighted requirements, then publish. Reimporting the same provider ID updates its listing. Review stale listings manually.
- For MongoDB and Redis run docker compose up -d and set MONGODB_URI=mongodb://127.0.0.1:27017/careerpilot and REDIS_URL=redis://127.0.0.1:6379. With Redis run npm run worker separately with the same configuration and file access. Switching stores does not migrate existing data.
- For private S3 storage set STORAGE_BUCKET, AWS_REGION, optional STORAGE_ENDPOINT and standard AWS credentials outside source control. Downloads are streamed through the authenticated API.
- Production mode requires MongoDB, Redis, object storage, JWT_SECRET and HTTPS. This is a local MVP. Before public deployment review data retention, session concurrency, queue recovery, pagination, monitoring, external-service permissions and backups. MongoDB currently uses a shared records collection.

## Verification

Run npm test for API and scoring tests. Build first, then run npx playwright test for the student and admin browser journeys with installed Microsoft Edge. Run tests in a clean environment without real service variables. Tests use synthetic PDFs and isolated directories under .local.

## Scope

Live providers require separate verification. Scheduled job ingestion, full education and employment parsing, automatic proficiency inference, advanced resume comparisons, OpenAPI documentation and production deployment are outside this implementation.

## India job feed and study materials

Explore jobs reads ten public Greenhouse Job Board API feeds through GET /api/v1/jobs/india. No additional provider credentials are needed. The optional admin import settings are independent. Set INDIA_JOBS=off to disable automatic retrieval. The server caches results in memory for 15 minutes, or two minutes after partial failures. Refresh listings reads the latest cached feed. Bookmarks reference current listings, so closed or unavailable listings may disappear. Existing reports keep snapshots.

Filtering uses Indian locations and early-career wording. Verify eligibility and closing dates at the original employer link. For automatically sourced roles the match uses detected skill mentions at equal weight and estimated level 2. Missing skills and suggested learning plans may include optional qualifications. Jobs with no recognized skills link directly to the employer. No candidate data goes to the job boards.

Open My roadmap to see study materials under each exercise. Existing plans receive links without regeneration. Curated URLs are in src/materials.ts. Unrecognized skills get labeled search links. Run the live test in PowerShell with $env:LIVE_INDIA_TEST='1' and npx playwright test --timeout=50000. This test depends on both kinds of vacancies being available.
