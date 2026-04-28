# Topological Dashboard: E-Commerce Network Analysis

A data engineering and visualization platform that maps e-commerce consumer behavior into interactive topological graphs using co-occurrence analysis, RFM segmentation, and community detection via graph theory.

## 🚀 Overview

This platform transforms raw transaction data from the [Olist Brazilian E-Commerce Dataset](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce) into a live, interactive product network graph. It identifies which product categories are most frequently bought together, calculates centrality metrics for each category (hub, bridge, community), and surfaces those insights via a React dashboard with Cytoscape.js.

- **Backend:** FastAPI · Pandas · NumPy · NetworkX · Scikit-learn · Docker
- **Frontend:** React · Vite · Tailwind CSS · Cytoscape.js · Framer Motion
- **Analysis:** Co-occurrence Matrix (dot product) · RFM Segmentation · K-Means Clustering · Betweenness & Degree Centrality · Community Detection (NetworkX)
- **Goal:** Identify high-value customer clusters and product cross-sell relationships via graph topology.

## 🛠️ Prerequisites

- **Docker & Docker Compose**
- **Git**
- **Kaggle API Credentials** (to download the dataset automatically)

## 📥 Installation & Setup

### 1. Clone the Repository
```bash
git clone https://github.com/idrissa-abd1/topological-dashboard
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

Once running:
- **API (FastAPI docs):** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Frontend (React UI):** [http://localhost:5173](http://localhost:5173)

### 4. Load the Data
The dataset is not tracked by Git. Download it by running inside the backend container:
```bash
docker exec -it topological-dashboard-backend-1 python scripts/data_loader.py
```

## 📂 Project Structure

```
topological-dashboard/
├── backend/
│   ├── data/               # Raw & processed datasets (Git-ignored)
│   ├── scripts/
│   │   ├── data_loader.py      # Kaggle download + preprocessing
│   │   ├── segmentation.py     # RFM analysis + K-Means clustering
│   │   ├── association_rules.py # Co-occurrence Matrix engine
│   │   └── network_builder.py  # NetworkX graph + centrality metrics
│   ├── requirements.txt
│   └── main.py             # FastAPI entry point + startup pipeline
├── frontend/
│   ├── src/
│   │   ├── App.jsx             # Main layout + Framer Motion sidebar
│   │   └── NetworkGraph.jsx    # Cytoscape.js graph component
│   └── index.html
├── reports/                # Academic reports (Git-ignored)
└── docker-compose.yml
```

## 📈 Current Progress

- [x] Dockerized backend + frontend services
- [x] Data loading & preprocessing pipeline (Olist Dataset, 95k+ customers)
- [x] RFM Analysis + K-Means customer segmentation (4 clusters)
- [x] **Co-occurrence Matrix** product association engine (replaced Apriori)
- [x] NetworkX graph: degree centrality, betweenness centrality, community detection
- [x] FastAPI startup cache (full pipeline runs once on boot)
- [x] Cytoscape.js interactive graph with `fcose` community-aware layout
- [x] Dynamic sidebar: expanding navigation with Framer Motion transitions
- [x] "Ember Warm Shell" design system (Playfair Display, Source Sans 3, IBM Plex Mono)
- [x] Full sidebar interactivity (Flow Analysis, Recommender panel)
- [x] Enriched Node Inspector panel (degree, betweenness, community, neighbors)
- [x] Customer Segments view integration
- [x] Auto-pan "Discovery Tour" mode

## 🔒 Security

- **Never commit** `.env` files, raw `.csv` data, or `kaggle.json`
- All sensitive files are covered by `.gitignore`
