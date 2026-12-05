
# Athletic Workload & Injury Prevention Service

**Project Participant:** Arnav Karnik

## Running the Application

### Prerequisites

- Git
- Docker Desktop
- Docker Compose
- Supabase project with email authentication enabled

Make sure Docker Desktop is running before starting the application.

### 1. Clone the Repository

```bash
git clone git@github.com:arnie12a/AthleticWorkloadInjuryPreventioService.git
cd AthleticWorkloadInjuryPreventionService/athletic-workload-service
```

### 2. Configure Environment Variables

Create a `.env` file from the provided template:

```bash
cp .env.example .env
```

Fill in the required PostgreSQL, Redis, and Supabase configuration values.

Configure the backend and frontend environment files as required by `docker-compose.yml`, using your Supabase project URL and publishable key.

### 3. Build and Start the Application

From the `athletic-workload-service` directory, run:

```bash
docker compose up -d --build
```

This starts all five services:

- React frontend
- FastAPI backend
- Python background worker
- PostgreSQL
- Redis

### 4. Verify the Containers

```bash
docker compose ps
```

Verify that all five containers are running.

### 5. Access the Application

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- API Documentation: http://localhost:8000/docs

### 6. Use the Application

1. Create an account or sign in.
2. Configure your heart rate settings in the athlete profile.
3. Upload a Garmin FIT file.
4. Wait for the background worker to process the activity.
5. View your workout statistics, workload trends, and injury history.

### 7. View Application Logs

```bash
docker compose logs -f
```

To view background worker logs specifically:

```bash
docker compose logs -f worker
```

### 8. Stop the Application

```bash
docker compose down
```

Stored data is retained in persistent Docker volumes.

To restart the application:

```bash
docker compose up -d
```

Do not use `docker compose down -v` unless you intend to delete all stored application data.
