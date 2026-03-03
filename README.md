# 🚀 Production-Ready Incremental Export System with Change Data Capture (CDC)

A fully containerized backend service implementing an efficient and scalable data export system using Change Data Capture (CDC) principles and watermark-based state management.

---


# 📌 Overview

In modern data architectures, exporting entire datasets repeatedly is inefficient and expensive.

This system solves that problem by:

- Tracking data changes using timestamps
- Maintaining per-consumer watermarks
- Supporting full, incremental, and delta exports
- Running exports asynchronously
- Writing results to CSV files
- Ensuring atomic watermark updates
- Providing structured logging and test coverage

---

# 🏗 Architecture

Client → REST API → Service Layer → PostgreSQL → CSV Export

Each consumer has an independent watermark to prevent:
- Data duplication
- Data loss
- Cross-consumer interference

---

# ✨ Features

✔ Full Export  
✔ Incremental Export  
✔ Delta Export (INSERT/UPDATE/DELETE detection)  
✔ Watermark Tracking  
✔ Async Background Jobs  
✔ Structured Logging  
✔ Dockerized Deployment  
✔ 100,000+ Seeded Records  
✔ 70%+ Test Coverage  

---

# 🛠 Tech Stack

- Node.js
- TypeScript
- Express.js
- PostgreSQL
- Docker & Docker Compose
- Jest (Testing)

---

# 📂 Project Structure
```
cdc-export-service/
│
├── src/
│   ├── database/
│   │   └── config.ts
│   │
│   ├── routes/
│   │   ├── exports.ts
│   │   └── health.ts
│   │
│   ├── services/
│   │   ├── exportService.ts
│   │   └── watermarkService.ts
│   │
│   ├── logger.ts
│   └── index.ts
│
├── seeds/
│   ├── 01_schema.sql
│   └── 02_seed.sql
│
├── tests/
│   ├── integration/
│       └── watermarkService.ts
│   └── unit/
│       ├── exportService.test.ts
│       ├── logger.test.ts
│       └── watermarkService.test.js 
│
├── output/
├── Dockerfile
├── docker-compose.yml
├── package.json
└── README.md
```
---

# 🗄 Database Schema

## users Table

| Column       | Description |
|--------------|-------------|
| id           | Primary Key |
| name         | User Name |
| email        | Unique Email |
| created_at   | Creation Timestamp |
| updated_at   | Last Update Timestamp |
| is_deleted   | Soft Delete Flag |

✔ Indexed on `updated_at` for performance optimization.

---

## watermarks Table

| Column            | Description |
|-------------------|-------------|
| consumer_id       | Unique Consumer |
| last_exported_at  | High-water mark |
| updated_at        | Watermark update time |

---

# 🚀 Getting Started

## Prerequisites

- Docker
- Docker Compose

## Run the Application

docker-compose up --build

This will:
- Start PostgreSQL
- Seed 100,000+ users
- Start backend service
- Expose API on port 8080

---

# 🔍 API Endpoints

## Health Check

GET /health

## Full Export

POST /exports/full  
Header: X-Consumer-ID

## Incremental Export

POST /exports/incremental  
Header: X-Consumer-ID

## Delta Export

POST /exports/delta  
Header: X-Consumer-ID

## Get Watermark

GET /exports/watermark  
Header: X-Consumer-ID

---

# 🧪 Running Tests

npm test

To generate coverage:

npm run test -- --coverage

Minimum 70% coverage maintained.

---

# 📁 Export Output

Generated CSV files are stored in:

./output/

---

# 🔐 Design Considerations

✔ Atomic watermark updates  
✔ Indexed timestamp queries  
✔ Multi-consumer support  
✔ Async processing  
✔ Structured logging  

---

# 📈 Scalability

This system can scale using:

- Message queues (Kafka / RabbitMQ)
- Cloud storage (S3)
- Worker services
- Streaming exports

---

## 🎥 Project Demo (YouTube)

📺 Watch the complete walkthrough here:  
👉 https://youtu.be/HvezqsgGRcI

---

# 👩‍💻 Author

Name: Kovvuri Harshitha  
Email: harshitahanisha@gmail.com  
