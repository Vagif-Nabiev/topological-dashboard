import pandas as pd
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans
import numpy as np

def run_segmentation(df: pd.DataFrame, n_clusters: int = 4, config: dict = None):
    """
    Performs Customer Segmentation using RFM Analysis and K-Means clustering.
    
    Args:
        df: Master dataframe containing order_purchase_timestamp, customer_unique_id, order_id, price
        n_clusters: The number of clusters to form. We default to 4 for simplicity, 
                    but in a full pipeline this could be chosen via the Elbow Method.
                    
    Returns:
        dict: Containing 'cluster_summary' and 'cluster_labels'
    """
    print("--- Running Customer Segmentation (RFM + K-Means) ---")
    
    cols = config["columns"] if config else {
        "entity_id": "customer_unique_id",
        "timestamp": "order_purchase_timestamp", 
        "transaction_id": "order_id",
        "value": "price"
    }
    
    entity_col = cols["entity_id"]
    time_col = cols["timestamp"]
    txn_col = cols["transaction_id"]
    value_col = cols["value"]

    dims = config["segmentation"]["dimensions"] if config else ["recency", "frequency", "monetary"]
    dim1, dim2, dim3 = dims

    # Check for required columns — gracefully skip if missing
    required_cols = [time_col, entity_col, value_col]
    missing = [c for c in required_cols if c not in df.columns]
    if missing:
        print(f"Segmentation skipped — missing columns: {missing}")
        return {"cluster_summary": [], "cluster_labels": {}, "rfm_df": pd.DataFrame()}
    
    if not pd.api.types.is_datetime64_any_dtype(df[time_col]):
        df[time_col] = pd.to_datetime(df[time_col])

    # Calculate current date for Recency
    now = df[time_col].max() + pd.Timedelta(days=1)
    
    # 1. Calculate segment features
    agg_func = 'mean' if config else 'sum'
    rfm = df.groupby(entity_col).agg({
        time_col: lambda x: (now - x.max()).days,
        txn_col: 'nunique',
        value_col: agg_func
    }).rename(columns={
        time_col: dim1,
        txn_col: dim2,
        value_col: dim3
    })
    
    # 2. Scale the Data (Crucial for K-Means as it uses Euclidean distance)
    #aralardaki fark çok farklıdır 
    scaler = StandardScaler()
    rfm_scaled = scaler.fit_transform(rfm)
    
    # 3. Apply K-Means Clustering
    actual_clusters = min(n_clusters, len(rfm))
    if actual_clusters == 0:
        return {"cluster_summary": [], "cluster_labels": {}, "rfm_df": pd.DataFrame()}

    kmeans = KMeans(n_clusters=actual_clusters, random_state=42, n_init=10)
    rfm['cluster'] = kmeans.fit_predict(rfm_scaled)
    
    # 4. Generate Summary
    cluster_summary = rfm.groupby('cluster').agg({
        dim1: 'mean',
        dim2: 'mean',
        dim3: ['mean', 'count']
    }).round(2)
    
    # Flatten multi-level columns for easier consumption
    cluster_summary.columns = [f'avg_{dim1}', f'avg_{dim2}', f'avg_{dim3}', 'customer_count']
    cluster_summary = cluster_summary.reset_index()
    
    # We'll sort by the third dimension (e.g. monetary/severity/performance)
    cluster_summary = cluster_summary.sort_values(by=f'avg_{dim3}', ascending=False)
    
    # Map back to dicts for API return
    summary_list = cluster_summary.to_dict('records')
    labels_dict = rfm['cluster'].to_dict() # {customer_id: cluster_id}
    
    print(f"Segmentation complete. Found {n_clusters} clusters across {len(rfm)} customers.")
    
    return {
        "cluster_summary": summary_list,
        "cluster_labels": labels_dict,
        "rfm_df": rfm # Returning the dataframe as well in case other scripts need it
    }
