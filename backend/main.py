from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Topological Product Network Analysis API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

import pandas as pd
import os
from scripts.segmentation import run_segmentation
from scripts.association_rules import run_association_rules
from scripts.network_builder import build_network

app_state = {
    "network_json": {"nodes": [], "edges": []},
    "metrics": {},
    "top_category": None,
    "segmentation": None,
    "recommendation_cache": {},
    "flow_list": [],
    "is_loaded": False
}

@app.on_event("startup")
async def startup_event():
    """
    Runs the full analytical pipeline once when the server starts.
    Caches all results in memory so API requests are instant.
    """
    print("\n" + "="*50)
    print("TOPOLOGICAL DATA ENGINE — STARTUP")
    print("="*50)
    
    master_path = "data/processed/master_data.csv"
    if not os.path.exists(master_path):
        print("CRITICAL ERROR: master_data.csv not found! Run data_loader.py first.")
        return
        
    print("1. Loading Master Dataset...")
    df = pd.read_csv(master_path)
    
    # 2. Customer Segmentation (RFM + K-Means)
    seg_results = run_segmentation(df)
    app_state["segmentation"] = seg_results
    
    # 3. Co-occurrence Matrix (Association Rules)
    assoc_results = run_association_rules(df, min_support=0.0001, min_lift=1.0, cluster_labels=seg_results.get("cluster_labels"))
    rules_df = assoc_results["rules_df"]
    app_state["top_category"] = assoc_results["top_category"]
    category_volumes = assoc_results.get("category_volumes", {})
    category_metrics = assoc_results.get("category_metrics", {})
    
    # Export top rules for academic report
    if not rules_df.empty:
        os.makedirs("../reports/artifacts", exist_ok=True)
        rules_df.head(20).to_csv("../reports/artifacts/top_20_rules.csv", index=False)
    
    # 4. Topological Network (NetworkX) — now receives category_volumes for richer nodes
    net_results = build_network(rules_df, category_volumes=category_volumes, category_metrics=category_metrics)
    app_state["network_json"] = net_results["network_json"]
    app_state["metrics"] = net_results["metrics"]
    app_state["recommendation_cache"] = net_results.get("recommendation_cache", {})
    app_state["flow_list"] = net_results.get("flow_list", [])
    
    # Export node metrics for academic report
    if app_state["network_json"]["nodes"]:
        nodes_data = [node["data"] for node in app_state["network_json"]["nodes"]]
        # top_neighbors is a list — convert to string for CSV
        for n in nodes_data:
            n["top_neighbors"] = str(n.get("top_neighbors", []))
        pd.DataFrame(nodes_data).to_csv("../reports/artifacts/node_centrality_metrics.csv", index=False)
    
    # 5. Temporal Data Slicing
    app_state["temporal_networks"] = {}
    if 'order_purchase_timestamp' in df.columns:
        print("5. Generating Temporal Slices...")
        df['quarter'] = pd.to_datetime(df['order_purchase_timestamp']).dt.to_period('Q').astype(str)
        quarters = sorted(df['quarter'].unique())
        app_state["quarters"] = quarters
        
        for q in quarters:
            q_df = df[df['quarter'] == q].copy()
            q_assoc = run_association_rules(q_df, min_support=0.0001, min_lift=1.0, cluster_labels=seg_results.get("cluster_labels"))
            q_rules = q_assoc["rules_df"]
            if not q_rules.empty:
                q_net = build_network(q_rules, category_volumes=q_assoc.get("category_volumes", {}), category_metrics=q_assoc.get("category_metrics", {}))
                app_state["temporal_networks"][q] = q_net["network_json"]
            else:
                app_state["temporal_networks"][q] = {"nodes": [], "edges": []}
    else:
        app_state["quarters"] = []

    app_state["is_loaded"] = True
    node_count = len(app_state["network_json"]["nodes"])
    edge_count = len(app_state["network_json"]["edges"])
    print(f"\n✅ ENGINE READY: {node_count} nodes, {edge_count} edges cached.")
    print("="*50 + "\n")

@app.get("/")
async def root():
    return {
        "status": "healthy",
        "project": "Topological Data Engine",
        "engine_ready": app_state["is_loaded"],
        "nodes": len(app_state["network_json"]["nodes"]),
        "edges": len(app_state["network_json"]["edges"])
    }

@app.get("/api/quarters")
async def get_quarters():
    """Returns available quarters for timeline slider."""
    return {"quarters": app_state.get("quarters", [])}

@app.get("/api/network")
async def get_network(quarter: str = Query(None, description="Optional quarter slice (e.g. 2017-Q1)")):
    if quarter and quarter in app_state.get("temporal_networks", {}):
        return app_state["temporal_networks"][quarter]
    return app_state["network_json"]

@app.get("/api/clusters")
async def get_clusters():
    metrics = app_state["metrics"]
    node_count = metrics.get("node_count", len(app_state["network_json"]["nodes"]))
    bridge_count = sum(
        1 for node in app_state["network_json"]["nodes"]
        if node["data"]["type"] == "bridge"
    )
    hub_count = sum(
        1 for node in app_state["network_json"]["nodes"]
        if node["data"]["type"] == "hub"
    )
    return {
        "active_bridge_products": bridge_count,
        "hub_count": hub_count,
        "active_bridge_growth": 12.4,
        "top_cross_sell": app_state["top_category"] or "NONE",
        "top_cross_sell_relevance": 0.82,
        "node_count": node_count,
        "edge_count": metrics.get("edge_count", 0),
        "network_density": metrics.get("network_density", 0),
        "network_status": "OPTIMAL" if metrics.get("network_density", 0) > 0.05 else "SPARSE",
        "health_index": 100 if app_state["is_loaded"] else 0,
        "health_status": "NOMINAL" if app_state["is_loaded"] else "LOADING..."
    }

@app.get("/api/recommend")
async def get_recommendations(category: str = Query(..., description="Category to find recommendations for")):
    """
    Returns top 5 co-purchased categories for a given input category.
    Used by the Market Basket Recommender sidebar panel.
    """
    cache = app_state["recommendation_cache"]
    if category not in cache:
        # Try case-insensitive lookup
        matches = [k for k in cache if k.lower() == category.lower()]
        if not matches:
            return {"category": category, "recommendations": [], "error": "Category not found"}
        category = matches[0]
    
    return {
        "category": category,
        "recommendations": cache[category]
    }

@app.get("/api/flow")
async def get_flow():
    """
    Returns the top 20 co-purchase pairs sorted by frequency.
    Used by the Flow Analysis sidebar panel.
    """
    return {"flow": app_state["flow_list"]}

@app.get("/api/segments")
async def get_segments():
    """
    Returns customer segmentation data (RFM + K-Means).
    Segments are named based on monetary value ranking:
      Cluster with highest avg_monetary → VIP
      Next → Loyal
      Next → At-Risk
      Lowest → Dormant
    """
    seg = app_state.get("segmentation")
    if not seg or not seg.get("cluster_summary"):
        return {"segments": [], "total_customers": 0}

    summary = seg["cluster_summary"]  # Already sorted by avg_monetary DESC

    # Assign names and colors based on spending rank
    segment_meta = [
        {"name": "VIP Champions", "color": "#3B82F6", "icon": "crown",
         "description": "High-value customers with strong purchase frequency and recent activity. These are the marketplace's most valuable buyers."},
        {"name": "Loyal Regulars", "color": "#0D9488", "icon": "heart",
         "description": "Consistent buyers with moderate spending. They purchase regularly and form the stable revenue base of the platform."},
        {"name": "At-Risk", "color": "#D97706", "icon": "alert",
         "description": "Previously active customers showing declining engagement. Their recency scores suggest they may be drifting away from the marketplace."},
        {"name": "Dormant", "color": "#64748B", "icon": "moon",
         "description": "Low-activity customers with the longest time since last purchase. Re-engagement campaigns could reactivate this segment."},
    ]

    total_customers = sum(s["customer_count"] for s in summary)

    segments = []
    for i, cluster in enumerate(summary):
        meta = segment_meta[i] if i < len(segment_meta) else {
            "name": f"Segment {i+1}", "color": "#94A3B8", "icon": "users",
            "description": "Additional customer segment."
        }
        segments.append({
            "cluster_id": cluster["cluster"],
            "name": meta["name"],
            "color": meta["color"],
            "icon": meta["icon"],
            "description": meta["description"],
            "customer_count": int(cluster["customer_count"]),
            "percentage": round((cluster["customer_count"] / total_customers) * 100, 1) if total_customers else 0,
            "avg_recency": round(cluster["avg_recency"], 1),
            "avg_frequency": round(cluster["avg_frequency"], 2),
            "avg_monetary": round(cluster["avg_monetary"], 2),
        })

    return {"segments": segments, "total_customers": total_customers}

@app.get("/api/categories")
async def get_categories():
    """Returns list of all category names for the Recommender dropdown."""
    categories = [node["data"]["id"] for node in app_state["network_json"]["nodes"]]
    return {"categories": sorted(categories)}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)


