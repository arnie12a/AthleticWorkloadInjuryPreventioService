
# Athletic Workload & Injury Prevention Service

Developed by Arnav Karnik.

## Prerequisites

- Docker Desktop
- Docker Compose
- Configured environment variables for PostgreSQL,
  Redis, and Supabase authentication

## Running the Application

Make sure Docker Desktop is running and navigate
to the athletic-workload-service directory.

### Build and Start the Application

```bash
docker compose up -d --build
```

### Access the Application

Frontend:

http://localhost:5173

Backend API:

http://localhost:8000

API Documentation:

http://localhost:8000/docs

### Start Existing Containers

```bash
docker compose up -d
```

### Stop the Application

```bash
docker compose down
```

### Check Container Status

```bash
docker compose ps
```

### View Application Logs

```bash
docker compose logs -f
```

### View Backend Logs

```bash
docker compose logs -f api
```

### View Background Worker Logs

```bash
docker compose logs -f worker
```

### Rebuild After Code Changes

Rebuild the entire application:

```bash
docker compose up -d --build
```

Rebuild only the frontend:

```bash
docker compose up -d --build frontend
```

Rebuild only the backend and worker:

```bash
docker compose up -d --build api worker
```

### Back Up the Database

```bash
mkdir -p backups

docker compose exec -T postgres sh -c \
'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' \
> "backups/workload_$(date +%Y%m%d_%H%M%S).dump"
```

### Data Persistence

PostgreSQL and Redis data are stored in Docker
volumes and persist when the application is stopped.

Do not run `docker compose down -v` unless you
intend to permanently delete the associated volumes
and their stored data.
