# Topological Dashboard: E-Commerce Network Analysis

A modern, high-fidelity data engineering and visualization platform for e-commerce transaction data. This project maps consumer behavior using RFM analysis and Association Rule Mining (Apriori) into interactive mathematical graphs.

## 🚀 Overview
This platform transforms raw transaction data (from the [Olist Brazilian E-Commerce Dataset](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce)) into actionable insights. It combines a robust Python/FastAPI data engine with a sleek, "Deep Dark Mode" React dashboard featuring Cytoscape.js for topological network analysis.

- **Backend:** FastAPI, Pandas, MLxtend, NetworkX, Docker.
- **Frontend:** React, TypeScript, Tailwind CSS, Cytoscape.js.
- **Goal:** Identify high-value customer clusters and product associations via graph theory.

## 🛠️ Prerequisites
- **Docker & Docker Compose** (Highly Recommended)
- **Git**
- **Kaggle API Credentials** (To download the dataset automatically)

## 📥 Installation & Setup

### 1. Clone the Repository
```bash
git clone <repository_url>
cd topological-dashboard
```

### 2. Configure Environment Variables
Copy the example environment file and fill in your Kaggle API credentials:
```bash
cp .env.example .env
```
Edit `.env` with your Kaggle username and key:
```env
KAGGLE_USERNAME=your_username
KAGGLE_KEY=your_api_key
```

### 3. Spin Up the Environment
Use Docker to build and start the application:
```bash
docker-compose up --build
```
Once the containers are running:
- **API Docs:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Frontend:** [http://localhost:3000](http://localhost:3000)

## 📂 Project Structure
```
topological-dashboard/
├── backend/            # FastAPI service
│   ├── data/           # Raw and processed datasets (Ignored by Git)
│   ├── scripts/        # Data processing and mining scripts
│   └── main.py         # API Entry point
├── frontend/           # React application (UI)
├── reports/            # Academic artifacts and progress reports
└── docker-compose.yml  # Container orchestration
```

## 📈 Current Progress
- [x] Dockerization of the Backend Engine.
- [x] Data Loading & Preprocessing Pipeline (Olist Dataset).
- [x] Proof-of-Concept: RFM Analysis & Apriori Rules.
- [x] FastAPI Endpoint Scaffolding.
- [x] React UI (Dark Mode & Glassmorphism).
- [x] Topological Graph Integration (Cytoscape.js).

## 🤝 Contributing
1.  **Sync Data:** The `.csv` files are ignored by Git. Use the provided `scripts/download_data.py` (inside the Docker container) to fetch the dataset.
2.  **Branching:** Create a feature branch for any new contributions.
3.  **Security:** NEVER commit `.env` files or raw CSV data.

---
