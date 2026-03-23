from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Topological Product Network Analysis API")

# Add CORS middleware to allow requests from the React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For development purposes
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
async def root():
    return {"status": "healthy", "project": "IKTMarket - Topological Product Network Analysis"}

@app.get("/api/network")
async def get_network():
    # Dummy network topography data for Monday's sprint task
    return {
        "nodes": [
            {"data": {"id": "n1", "label": "CYBER_WEAR", "type": "hub", "centrality": 0.9}},
            {"data": {"id": "n2", "label": "Tech Goggles", "type": "bridge", "centrality": 0.7}},
            {"data": {"id": "n3", "label": "Neon Jacket", "type": "transactional", "centrality": 0.4}},
            {"data": {"id": "n4", "label": "Data Glove", "type": "transactional", "centrality": 0.3}},
            {"data": {"id": "n5", "label": "Neural Link", "type": "transactional", "centrality": 0.5}},
            {"data": {"id": "n6", "label": "Hover Board", "type": "community", "centrality": 0.8}},
            {"data": {"id": "n7", "label": "Smart Boots", "type": "transactional", "centrality": 0.4}},
            {"data": {"id": "n8", "label": "AR Glasses", "type": "bridge", "centrality": 0.65}},
            {"data": {"id": "n9", "label": "Exo Suit", "type": "hub", "centrality": 0.88}},
            {"data": {"id": "n10", "label": "Power Cell", "type": "transactional", "centrality": 0.2}},
        ],
        "edges": [
            {"data": {"source": "n1", "target": "n2", "weight": 0.8}},
            {"data": {"source": "n1", "target": "n3", "weight": 0.5}},
            {"data": {"source": "n2", "target": "n4", "weight": 0.6}},
            {"data": {"source": "n2", "target": "n5", "weight": 0.4}},
            {"data": {"source": "n1", "target": "n6", "weight": 0.9}},
            {"data": {"source": "n6", "target": "n7", "weight": 0.7}},
            {"data": {"source": "n8", "target": "n9", "weight": 0.85}},
            {"data": {"source": "n9", "target": "n10", "weight": 0.55}},
            {"data": {"source": "n2", "target": "n8", "weight": 0.4}},
            {"data": {"source": "n6", "target": "n9", "weight": 0.3}}
        ]
    }

@app.get("/api/clusters")
async def get_clusters():
    # Dummy metric data
    return {
        "active_bridge_products": 1204,
        "active_bridge_growth": 12.4,
        "top_cross_sell": "CYBER_WEAR",
        "top_cross_sell_relevance": 0.82,
        "network_density": 0.684,
        "network_status": "OPTIMAL",
        "health_index": 84.2,
        "health_status": "NOMINAL"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
