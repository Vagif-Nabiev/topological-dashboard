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

import pandas as pd
import os
from scripts.segmentation import run_segmentation
from scripts.association_rules import run_association_rules
from scripts.network_builder import build_network

# In-memory cache for our analytics results
app_state = {
    "network_json": {"nodes": [], "edges": []},
    "metrics": {},
    "top_category": None,
    "segmentation": None,
    "is_loaded": False
}

@app.on_event("startup")
async def startup_event():
    """
    Runs the full analytical pipeline once when the server starts.
    This avoids re-running heavy Pandas/Apriori operations on every API request.
    """
    print("\n" + "="*50)
    print("NEURAL ENGINE STARTUP SEQUENCE INITIATED")
    print("="*50)
    
    master_path = "data/processed/master_data.csv"
    if not os.path.exists(master_path):
        print("CRITICAL ERROR: master_data.csv not found! Run data_loader.py first.")
        return
        
    print("1. Loading Master Dataset...")
    df = pd.read_csv(master_path)
    
    # 2. Segmentation (RFM + K-Means)
    seg_results = run_segmentation(df)
    app_state["segmentation"] = seg_results
    
    # 3. Association Rules (Apriori)
    assoc_results = run_association_rules(df, min_support=0.0001, min_lift=1.0)
    rules_df = assoc_results["rules_df"]
    app_state["top_category"] = assoc_results["top_category"]
    
    # Export rules for academic report
    if not rules_df.empty:
        os.makedirs("../reports/artifacts", exist_ok=True)
        rules_df.head(20).to_csv("../reports/artifacts/top_20_rules.csv", index=False)
        print("Exported top 20 rules to reports/artifacts/top_20_rules.csv")
    
    # 4. Topological Network (NetworkX)
    net_results = build_network(rules_df)
    app_state["network_json"] = net_results["network_json"]
    app_state["metrics"] = net_results["metrics"]
    
    # Export Node Centrality Metrics for academic report
    if app_state["network_json"]["nodes"]:
        nodes_data = [node["data"] for node in app_state["network_json"]["nodes"]]
        pd.DataFrame(nodes_data).to_csv("../reports/artifacts/node_centrality_metrics.csv", index=False)
        print("Exported node metrics to reports/artifacts/node_centrality_metrics.csv")
    
    app_state["is_loaded"] = True
    print("\n✅ NEURAL ENGINE READY: All analytics cached in memory.")
    print("="*50 + "\n")

@app.get("/")
async def root():
    return {"status": "healthy", "project": "IKTMarket - Topological Product Network Analysis", "engine_ready": app_state["is_loaded"]}

@app.get("/api/network")
async def get_network():
    # Return the real graph calculated on startup
    return app_state["network_json"]

@app.get("/api/clusters")
async def get_clusters():
    # Construct KPIs from the cached metrics
    metrics = app_state["metrics"]
    
    # Count the number of 'bridge' nodes in our network
    bridge_count = sum(1 for node in app_state["network_json"]["nodes"] if node["data"]["type"] == "bridge")
    
    return {
        "active_bridge_products": bridge_count,
        "active_bridge_growth": 12.4, # Mock growth stat for UI flair
        "top_cross_sell": app_state["top_category"] or "NONE",
        "top_cross_sell_relevance": 0.82, # Mock relevance score for UI
        "node_count": len(app_state["network_json"]["nodes"]),
        "network_density": metrics.get("network_density", 0),
        "network_status": "OPTIMAL" if metrics.get("network_density", 0) > 0.05 else "SPARSE",
        "health_index": 100 if app_state["is_loaded"] else 0,
        "health_status": "NOMINAL" if app_state["is_loaded"] else "LOADING..."
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
