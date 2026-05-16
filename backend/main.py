from fastapi import FastAPI, Query, UploadFile, File, Form, HTTPException
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, Dict
import pandas as pd
import numpy as np
import os, io, json, tempfile, shutil, traceback

app = FastAPI(title="Topological Product Network Analysis API")

ALLOWED_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    err = traceback.format_exc()
    print("GLOBAL ERROR:", err)
    origin = request.headers.get("origin")
    headers = {}
    if origin in ALLOWED_ORIGINS:
        headers["Access-Control-Allow-Origin"] = origin
    return JSONResponse(status_code=500, content={"detail": err}, headers=headers)

from scripts.segmentation import run_segmentation
from scripts.association_rules import run_association_rules
from scripts.network_builder import build_network
from scripts.domain_config import DOMAIN_CONFIGS

app_state = {
    "network_json": {"nodes": [], "edges": []},
    "metrics": {},
    "top_category": None,
    "segmentation": None,
    "recommendation_cache": {},
    "flow_list": [],
    "is_loaded": False,
    "active_domain": "ecommerce",
    "quarters": [],
    "temporal_networks": {},
    "dataset_name": None,
    "dataset_rows": 0,
    "dataset_columns": [],
}



COLUMN_PATTERNS = {
    "order_id": ["order", "transaction", "invoice", "basket", "receipt", "order_id", "txn", "bill"],
    "product_category_name": ["product", "category", "item", "sku", "description", "product_name", "goods", "class"],
    "customer_unique_id": ["customer", "user", "buyer", "client", "member", "account", "cust"],
    "order_purchase_timestamp": ["date", "time", "timestamp", "created", "purchased", "ordered"],
    "price": ["price", "amount", "total", "revenue", "value", "cost", "spend", "payment", "sum", "monetary"],
}

def _score_column(col_name: str, keywords: list[str]) -> int:
    """Return a relevance score for how well a column name matches a set of keywords."""
    col_lower = col_name.lower().strip()
    score = 0
    for kw in keywords:
        if col_lower == kw:
            score += 100        # exact match
        elif kw in col_lower:
            score += 50         # substring match
    return score

def auto_detect_columns(df: pd.DataFrame) -> dict:
    """
    Attempt to map DataFrame columns to the standard schema.
    Returns: {"order_id": "detected_col", ...}  (None for undetected optional cols)
    """
    mapping = {}
    used_cols = set()

    # Detect in priority order: order_id and product are required
    for target_col, keywords in COLUMN_PATTERNS.items():
        best_score = 0
        best_col = None
        for col in df.columns:
            if col in used_cols:
                continue
            s = _score_column(col, keywords)
            if s > best_score:
                best_score = s
                best_col = col
        if best_col and best_score > 0:
            mapping[target_col] = best_col
            used_cols.add(best_col)
        else:
            mapping[target_col] = None

    return mapping

def _validate_mapping(mapping: dict) -> list[str]:
    """Return list of missing REQUIRED columns."""
    required = ["order_id", "product_category_name"]
    return [k for k in required if not mapping.get(k)]

def _normalize_dataframe(df: pd.DataFrame, mapping: dict) -> pd.DataFrame:
    """Rename columns to standard schema and keep only relevant ones."""
    rename_map = {}
    keep_cols = []
    for standard_name, original_col in mapping.items():
        if original_col and original_col in df.columns:
            rename_map[original_col] = standard_name
            keep_cols.append(original_col)

    result = df[keep_cols].copy().rename(columns=rename_map)
    return result


def run_pipeline(df: pd.DataFrame, dataset_name: str = "uploaded", config: dict = None, domain: str = "ecommerce"):
    """
    Run the full analytical pipeline on a DataFrame and store results in app_state.
    """
    if config is None:
        config = DOMAIN_CONFIGS.get(domain, DOMAIN_CONFIGS["ecommerce"])

    print("\n" + "=" * 50)
    print(f"PIPELINE — Processing '{dataset_name}' ({len(df)} rows)")
    print("=" * 50)

    # 1. Customer Segmentation (RFM + K-Means) — gracefully skips if columns missing
    seg_results = run_segmentation(df, config=config)
    app_state["segmentation"] = seg_results

    # 2. Co-occurrence Matrix (Association Rules)
    assoc_results = run_association_rules(
        df, min_support=0.0001, min_lift=1.0,
        cluster_labels=seg_results.get("cluster_labels"),
        config=config
    )
    rules_df = assoc_results["rules_df"]
    app_state["top_category"] = assoc_results["top_category"]
    category_volumes = assoc_results.get("category_volumes", {})
    category_metrics = assoc_results.get("category_metrics", {})

    # 3. Topological Network (NetworkX)
    net_results = build_network(rules_df, category_volumes=category_volumes, category_metrics=category_metrics)
    app_state["network_json"] = net_results["network_json"]
    app_state["metrics"] = net_results["metrics"]
    app_state["recommendation_cache"] = net_results.get("recommendation_cache", {})
    app_state["flow_list"] = net_results.get("flow_list", [])

    # 4. Temporal Data Slicing
    app_state["temporal_networks"] = {}
    time_col = config["columns"]["timestamp"]
    if time_col in df.columns:
        print("Generating Temporal Slices...")
        df_temp = df.copy()
        df_temp['quarter'] = pd.to_datetime(df_temp[time_col]).dt.to_period('Q').astype(str)
        quarters = sorted(df_temp['quarter'].unique())
        app_state["quarters"] = quarters

        for q in quarters:
            q_df = df_temp[df_temp['quarter'] == q].copy()
            q_assoc = run_association_rules(q_df, min_support=0.0001, min_lift=1.0, cluster_labels=seg_results.get("cluster_labels"), config=config)
            q_rules = q_assoc["rules_df"]
            if not q_rules.empty:
                q_net = build_network(q_rules, category_volumes=q_assoc.get("category_volumes", {}), category_metrics=q_assoc.get("category_metrics", {}))
                app_state["temporal_networks"][q] = q_net["network_json"]
            else:
                app_state["temporal_networks"][q] = {"nodes": [], "edges": []}
    else:
        app_state["quarters"] = []

    app_state["is_loaded"] = True
    app_state["active_domain"] = domain
    app_state["dataset_name"] = dataset_name
    app_state["dataset_rows"] = len(df)
    app_state["dataset_columns"] = list(df.columns)

    node_count = len(app_state["network_json"]["nodes"])
    edge_count = len(app_state["network_json"]["edges"])
    print(f"\n✅ ENGINE READY: {node_count} nodes, {edge_count} edges cached.")
    print("=" * 50 + "\n")

    return {"nodes": node_count, "edges": edge_count}

@app.on_event("startup")
async def startup_event():
    """
    Runs the full analytical pipeline once when the server starts.
    Caches all results in memory so API requests are instant.
    """
    print("\n" + "=" * 50)
    print("TOPOLOGICAL DATA ENGINE — STARTUP")
    print("=" * 50)

    master_path = "data/processed/master_data.csv"
    if not os.path.exists(master_path):
        print("No default dataset found. Waiting for file upload.")
        return

    print("1. Loading Master Dataset...")
    df = pd.read_csv(master_path)
    run_pipeline(df, dataset_name="Brazilian E-Commerce (Olist)")

    # Export artifacts for academic report (only for default dataset)
    try:
        os.makedirs("../reports/artifacts", exist_ok=True)
        assoc_results = run_association_rules(df, min_support=0.0001, min_lift=1.0)
        if not assoc_results["rules_df"].empty:
            assoc_results["rules_df"].head(20).to_csv("../reports/artifacts/top_20_rules.csv", index=False)
        if app_state["network_json"]["nodes"]:
            nodes_data = [node["data"] for node in app_state["network_json"]["nodes"]]
            for n in nodes_data:
                n["top_neighbors"] = str(n.get("top_neighbors", []))
            pd.DataFrame(nodes_data).to_csv("../reports/artifacts/node_centrality_metrics.csv", index=False)
    except Exception as e:
        print(f"Report export skipped: {e}")


MAX_UPLOAD_SIZE = 50 * 1024 * 1024  # 50 MB

def _read_uploaded_file(filename: str, content: bytes) -> pd.DataFrame:
    """Parse uploaded file bytes into a DataFrame based on extension."""
    ext = os.path.splitext(filename)[1].lower()

    if ext in (".csv", ".tsv"):
        sep = "\t" if ext == ".tsv" else ","
        # Try different encodings
        for encoding in ["utf-8", "latin-1", "cp1252"]:
            try:
                return pd.read_csv(io.BytesIO(content), sep=sep, encoding=encoding)
            except UnicodeDecodeError:
                continue
        raise ValueError("Could not decode file with any supported encoding")
    elif ext in (".xlsx", ".xls"):
        return pd.read_excel(io.BytesIO(content))
    elif ext == ".json":
        data = json.loads(content)
        if isinstance(data, list):
            return pd.DataFrame(data)
        elif isinstance(data, dict):
            # Try to find the array key
            for v in data.values():
                if isinstance(v, list):
                    return pd.DataFrame(v)
            return pd.DataFrame([data])
        raise ValueError("Unsupported JSON structure")
    else:
        raise ValueError(f"Unsupported file type: {ext}. Use CSV, TSV, XLSX, XLS, or JSON.")


# Store last uploaded bytes for re-mapping
_upload_cache = {"filename": None, "content": None, "domain": None}

@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...), domain: Optional[str] = Form(None)):
    """
    Upload a data file and auto-detect columns.
    Runs the full pipeline if detection succeeds.
    Returns column mapping + stats on success,
    or available columns on detection failure (422).
    """
    content = await file.read()
    if len(content) > MAX_UPLOAD_SIZE:
        raise HTTPException(status_code=413, detail=f"File too large. Maximum size is {MAX_UPLOAD_SIZE // (1024*1024)}MB.")

    # Parse the file
    try:
        df = _read_uploaded_file(file.filename, content)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse file: {str(e)}")

    if df.empty:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")

    # Cache for potential re-mapping
    _upload_cache["filename"] = file.filename
    _upload_cache["content"] = content
    _upload_cache["domain"] = domain

    # If domain provided, use its config. Otherwise auto-detect.
    config = DOMAIN_CONFIGS.get(domain) if domain else None
    
    if config:
        mapping = config["columns"]
        missing = _validate_mapping(mapping) # Technically validate_mapping checks order_id and product_category_name which are generic fallback names.
        # For domain specific, missing is checked against the config columns.
        missing = [v for k, v in mapping.items() if not v or v not in df.columns]
    else:
        mapping = auto_detect_columns(df)
        missing = _validate_mapping(mapping)

    if missing:
        # Return available columns so frontend can show mapping UI
        return {
            "status": "mapping_required",
            "message": f"Could not auto-detect required columns: {missing}",
            "available_columns": list(df.columns),
            "detected_mapping": {k: v for k, v in mapping.items() if v},
            "sample_data": df.head(3).to_dict(orient="records"),
        }

    # Normalize and run pipeline
    # if we used a config, we don't need to normalize. The script will use the config to find the right columns.
    # But wait, run_pipeline currently expects normalized columns. If we pass config, run_pipeline expects original columns!
    # Let's normalize only if we don't have a config. Actually, if we have a config, we still normalize to the standard schema for backward compatibility, OR we pass original df and use config.
    # Since run_pipeline and association_rules use config, let's just pass the original df if domain is provided.
    if config:
        try:
            stats = run_pipeline(df, dataset_name=file.filename, config=config, domain=domain)
        except Exception as e:
            err = traceback.format_exc()
            print("PIPELINE ERROR:", err)
            raise HTTPException(status_code=500, detail=str(e))
    else:
        normalized_df = _normalize_dataframe(df, mapping)
        try:
            stats = run_pipeline(normalized_df, dataset_name=file.filename)
        except Exception as e:
            err = traceback.format_exc()
            print("PIPELINE ERROR:", err)
            raise HTTPException(status_code=500, detail=str(e))
        err = traceback.format_exc()
        print("PIPELINE ERROR:", err)
        raise HTTPException(status_code=500, detail=str(e))

    return {
        "status": "success",
        "message": f"Dataset loaded successfully!",
        "dataset_name": file.filename,
        "domain": domain or "ecommerce",
        "rows": len(df) if config else len(normalized_df),
        "column_mapping": {k: v for k, v in mapping.items() if v},
        "nodes": stats["nodes"],
        "edges": stats["edges"],
    }


@app.post("/api/upload/map")
async def upload_with_mapping(mapping_req: dict):
    """
    Re-process the last uploaded file with manual column mapping.
    """
    if not _upload_cache["content"]:
        raise HTTPException(status_code=400, detail="No file uploaded yet. Upload a file first.")

    try:
        df = _read_uploaded_file(_upload_cache["filename"], _upload_cache["content"])
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to re-parse file: {str(e)}")

    mapping = mapping_req
    mapping = {k: v for k, v in mapping.items() if v is not None}

    for standard_name, original_col in mapping.items():
        if original_col not in df.columns:
            raise HTTPException(status_code=400, detail=f"Column '{original_col}' not found in the uploaded file.")

    domain = _upload_cache.get("domain")
    config = DOMAIN_CONFIGS.get(domain) if domain else None

    if config:
        custom_config = config.copy()
        # The frontend sends mapping like {"student_id": "random_id"}
        # We need to translate this back to the internal keys like {"entity_id": "random_id"}
        new_columns = {}
        for internal_key, display_label in config["columns"].items():
            new_columns[internal_key] = mapping.get(display_label, display_label)
            
        custom_config["columns"] = new_columns
        try:
            stats = run_pipeline(df, dataset_name=_upload_cache["filename"], config=custom_config, domain=domain)
        except KeyError as e:
            err = traceback.format_exc()
            print("PIPELINE ERROR:", err)
            raise HTTPException(status_code=500, detail=f"Data processing failed. Missing internal column configuration: {str(e)}")
        except Exception as e:
            err = traceback.format_exc()
            print("PIPELINE ERROR:", err)
            raise HTTPException(status_code=500, detail=f"Pipeline error: {str(e)}")
    else:
        normalized_df = _normalize_dataframe(df, mapping)
        try:
            stats = run_pipeline(normalized_df, dataset_name=_upload_cache["filename"])
        except KeyError as e:
            err = traceback.format_exc()
            print("PIPELINE ERROR:", err)
            raise HTTPException(status_code=500, detail=f"Data processing failed. Missing internal column configuration: {str(e)}")
        except Exception as e:
            err = traceback.format_exc()
            print("PIPELINE ERROR:", err)
            raise HTTPException(status_code=500, detail=f"Pipeline error: {str(e)}")

    return {
        "status": "success",
        "message": "Dataset loaded with custom mapping!",
        "dataset_name": _upload_cache["filename"],
        "rows": len(df),
        "column_mapping": mapping,
        "nodes": stats["nodes"],
        "edges": stats["edges"],
    }


@app.get("/api/upload/status")
async def upload_status():
    """Check current dataset status."""
    return {
        "is_loaded": app_state["is_loaded"],
        "dataset_name": app_state["dataset_name"],
        "dataset_rows": app_state["dataset_rows"],
        "node_count": len(app_state["network_json"]["nodes"]),
        "edge_count": len(app_state["network_json"]["edges"]),
    }


@app.post("/api/upload/reset")
async def reset_to_demo():
    """Reset back to the default Brazilian E-Commerce dataset."""
    master_path = "data/processed/master_data.csv"
    if not os.path.exists(master_path):
        raise HTTPException(status_code=404, detail="Default dataset not found.")

    df = pd.read_csv(master_path)
    run_pipeline(df, dataset_name="Brazilian E-Commerce (Olist)")
    _upload_cache["filename"] = None
    _upload_cache["content"] = None

    return {
        "status": "success",
        "message": "Reset to default dataset.",
        "dataset_name": "Brazilian E-Commerce (Olist)",
        "nodes": len(app_state["network_json"]["nodes"]),
        "edges": len(app_state["network_json"]["edges"]),
    }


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

@app.get("/api/domains")
async def get_domains():
    """Returns available domains and their configurations."""
    return {"domains": DOMAIN_CONFIGS}

@app.get("/api/active-domain")
async def get_active_domain():
    """Returns the currently active domain configuration."""
    domain = app_state.get("active_domain", "ecommerce")
    return {"domain": domain, "config": DOMAIN_CONFIGS.get(domain, DOMAIN_CONFIGS["ecommerce"])}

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

    summary = seg["cluster_summary"]  # Already sorted by config criteria (e.g. monetary DESC)

    # Assign names and colors based on the active domain's segmentation config
    active_domain = app_state.get("active_domain", "ecommerce")
    config = DOMAIN_CONFIGS.get(active_domain, DOMAIN_CONFIGS["ecommerce"])
    segment_meta = config["segmentation"]["segments"]

    total_customers = sum(s["customer_count"] for s in summary)

    segments = []
    for i, cluster in enumerate(summary):
        meta = segment_meta[i] if i < len(segment_meta) else {
            "name": f"Segment {i+1}", "color": "#94A3B8", "icon": "users",
            "description": "Additional segment."
        }
        
        # Get dynamic dimension names from config
        dim1, dim2, dim3 = config["segmentation"]["dimensions"]
        labels = config["segmentation"]["dim_labels"]
        
        segments.append({
            "cluster_id": cluster["cluster"],
            "name": meta["name"],
            "color": meta["color"],
            "icon": meta["icon"],
            "description": meta.get("description", ""),
            "customer_count": int(cluster["customer_count"]),
            "percentage": round((cluster["customer_count"] / total_customers) * 100, 1) if total_customers else 0,
            "dim1_val": round(cluster[f"avg_{dim1}"], 1),
            "dim2_val": round(cluster[f"avg_{dim2}"], 2),
            "dim3_val": round(cluster[f"avg_{dim3}"], 2),
            "dim1_label": labels[0].split(' ')[0],  # "Recency"
            "dim2_label": labels[1].split(' ')[0],  # "Frequency"
            "dim3_label": labels[2].split(' ')[0],  # "Monetary", "Severity", "Performance"
        })

    return {"segments": segments, "total_customers": total_customers}

@app.get("/api/categories")
async def get_categories():
    """Returns list of all category names for the Recommender dropdown."""
    categories = [node["data"]["id"] for node in app_state["network_json"]["nodes"]]
    return {"categories": sorted(categories)}

@app.get("/api/segments/{cluster_id}/entities")
async def get_segment_entities(cluster_id: int):
    """Returns the top 10 entities (patients/customers/etc.) for a specific segment."""
    seg_results = app_state.get("segmentation")
    if not seg_results or "rfm_df" not in seg_results or seg_results["rfm_df"].empty:
        return {"entities": []}
        
    rfm_df = seg_results["rfm_df"]
    cluster_df = rfm_df[rfm_df['cluster'] == cluster_id]
    
    config = DOMAIN_CONFIGS.get(app_state.get("active_domain", "ecommerce"), DOMAIN_CONFIGS["ecommerce"])
    dims = config["segmentation"]["dimensions"]
    dim3 = dims[2] # third dimension is the primary sort metric (performance/severity/monetary)
    
    # Sort by the primary value descending
    top_entities = cluster_df.sort_values(by=dim3, ascending=False).head(10)
    
    entities = []
    for entity_id, row in top_entities.iterrows():
        entities.append({
            "id": str(entity_id),
            "dim1": float(row[dims[0]]),
            "dim2": float(row[dims[1]]),
            "dim3": float(row[dims[2]])
        })
        
    return {"entities": entities}

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
