# MERN-Project

## Local Docker backend

Create a root `.env` from `.env.example` and set `JWT_SECRET`. Start the API and local MongoDB together.

```sh
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d --build --renew-anon-volumes
```

The API listens on port 5000. MongoDB reuses the `mongo_data` volume and is published on loopback for tools such as Compass. Set `MONGO_HOST_PORT` in `.env` if port 27017 is already in use. Use `--renew-anon-volumes` when backend dependencies change so the API gets the rebuilt image’s `node_modules`.

To use the local configuration with plain `docker compose up`, set `COMPOSE_FILE=docker-compose.yml;docker-compose.local.yml` in `.env` on Windows. Use a colon between the filenames on macOS or Linux. For Atlas, set `MONGODB_URI` to the Atlas connection string and use `docker compose -f docker-compose.yml up -d --build`.
