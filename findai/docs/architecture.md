# FindAI — Architecture

## Overview

```
Frontend (React + Vite + TypeScript)
    ↓ HTTP (Axios)
FastAPI Backend
    ↓
Services Layer
    ├── Face Recognition Service (InsightFace / DeepFace)
    ├── Matching Service (composite scoring)
    ├── Video Processing Service (OpenCV camera simulation)
    ├── Storage Service (Local / Alibaba OSS)
    ├── Qwen Service (Alibaba DashScope)
    ├── Notification Service (in-app)
    └── Verification Service (audit trail)
    ↓
SQLite Database (MVP) → PostgreSQL + Vector DB (Production)
```

## Data Flow

### Missing Person Registration
```
Photo Upload → Face Detection → Face Alignment → Face Embedding → Store → DB Record
```

### Found Person Matching
```
Photo Upload → Embedding → Search All Missing Embeddings
→ Calculate Face Similarity → Calculate Age/Gender/Location Scores
→ Weighted Composite Score → Top 5 Candidates → Match Records
```

### Camera Simulation
```
Video File → Frame Extraction (every Nth frame) → Face Detection
→ Embedding → Search → Threshold Check → CameraAlert → Snapshot → Notification
```

### Verification
```
Match Record → Human Review → Verify/Reject → VerificationLog
→ Status Update → Dashboard Update → Notification
```

## Scalability Roadmap

### Current (MVP)
- SQLite + local embedding comparison
- Single-process backend
- Local file storage

### Future
- PostgreSQL + Vector Database (Milvus/Pinecone)
- Distributed workers (Alibaba Function Compute)
- Alibaba Cloud OSS for media
- Redis caching
- Real-time WebSocket alerts
