# TaskFlow — Gestor de Tareas Full-Stack con Docker

[![CI](https://github.com/thelimmp/docker-task-manager/actions/workflows/ci.yml/badge.svg)](https://github.com/thelimmp/docker-task-manager/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-18%20%2B%20Vite%206-61DAFB?style=flat-square&logo=react&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-7-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)
![Licencia: MIT](https://img.shields.io/badge/Licencia-MIT-10B981?style=flat-square)

Aplicación **full-stack de 3 capas contenedorizada** construida con **React 18 + Vite 6**, **Nginx (reverse proxy)**, **Node.js + Express** y **MongoDB 7**, orquestada con **Docker Compose**. Incluye prioridades, categorías, fechas límite, búsqueda/filtros en vivo, dashboard KPI, modo claro/oscuro, modo *in-memory* sin Docker, pruebas `node:test` y CI.

## Características principales

- **Arquitectura de 3 contenedores con proxy inverso Nginx:** el navegador solo habla con `/api/*` en `localhost:3000`, evitando problemas de CORS y DNS de contenedores.
- **Patrón repositorio (`MongoTaskRepository` + `MemoryTaskRepository`):** permite ejecutar pruebas rápidas y previsualización local sin Docker.
- **Productividad completa:** prioridades (`low`, `medium`, `high`), categorías, fechas de vencimiento, búsqueda, filtros combinados, KPIs en tiempo real, modal de edición, *toasts* y **modo claro/oscuro**.
- **Seguridad y resiliencia:** `helmet`, validación de payloads y `ObjectId`, contenedor backend no-root (`USER node`), `healthchecks` IPv4/IPv6 y variables vía `.env.example`.

## Arquitectura

```mermaid
flowchart LR
    B["Navegador (localhost:3000)"] --> F["frontend (Nginx + React 18 SPA)"]
    F -->|"/api/* reverse proxy"| A["backend (Express REST API :5000)"]
    A -->|"Mongoose"| M["mongodb (MongoDB 7 + volumen)"]
```

## Endpoints API

| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Estado del servicio, modo de almacenamiento, conexión BD y *uptime* |
| `GET` | `/api/tasks` | Lista tareas (`?status=&priority=&category=&q=`) |
| `GET` | `/api/tasks/stats` | Métricas agregadas (`total`, `completed`, `pending`, `completionRate`, `byPriority`) |
| `POST` | `/api/tasks` | Crea una tarea (`title`, `description`, `priority`, `category`, `dueDate`) |
| `PUT` | `/api/tasks/:id` | Actualiza una tarea (valida payload y `ObjectId`) |
| `PATCH` | `/api/tasks/:id/toggle` | Alterna el estado `completed` |
| `DELETE` | `/api/tasks/:id` | Elimina una tarea |

## Inicio rápido

### Opción 1 — Stack completo con Docker Compose (recomendado)

```bash
git clone https://github.com/thelimmp/docker-task-manager.git
cd docker-task-manager
cp .env.example .env   # opcional
docker compose up --build
```

Abre `http://localhost:3000` (health API: `http://localhost:5000/api/health`).  
Para detener: `docker compose down` (agrega `-v` para borrar el volumen de MongoDB).

### Opción 2 — Vista previa local sin Docker (modo memoria)

```bash
# Terminal 1: Backend (precargado con 3 tareas demo)
cd backend && npm install && npm start

# Terminal 2: Frontend (Vite dev server con proxy /api)
cd frontend && npm install && npm run dev
```

## Pruebas y CI

```bash
cd backend
npm test
```

Usa `node:test` + `node:assert/strict` nativos (**13 pruebas**). GitHub Actions (`.github/workflows/ci.yml`) ejecuta los tests del backend, compila el build de Vite y valida `docker compose config --quiet`.

## Estructura del proyecto

```text
docker-task-manager/
├── .github/workflows/ci.yml   # Tests backend + build Vite + Compose check
├── backend/                   # Express REST API, repositorios y pruebas node:test
├── frontend/                  # React 18 + Vite 6 + Nginx reverse proxy
├── docker-compose.yml
├── .env.example
├── LICENSE
└── README.md
```

## Autor y Licencia

Desarrollado por **Andersson C.** ([@thelimmp](https://github.com/thelimmp)).  
Distribuido bajo la licencia [MIT](LICENSE).
