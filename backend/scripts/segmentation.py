import pandas as pd
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans
import numpy as np

def run_segmentation(df: pd.DataFrame, n_clusters: int = 4):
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
    
    # Check for required columns — gracefully skip if missing
    required_cols = ['order_purchase_timestamp', 'customer_unique_id', 'price']
    missing = [c for c in required_cols if c not in df.columns]
    if missing:
        print(f"Segmentation skipped — missing columns: {missing}")
        return {"cluster_summary": [], "cluster_labels": {}, "rfm_df": pd.DataFrame()}
    
    #date bazen date tipinde olmuyor bu yüzden date tipine çeviriyoruz
    if not pd.api.types.is_datetime64_any_dtype(df['order_purchase_timestamp']):
        df['order_purchase_timestamp'] = pd.to_datetime(df['order_purchase_timestamp'])

    # Calculate current date for Recency (usually latest date in dataset + 1 day)
    # receny hesabında en son satın alma tarihinden bugüne kaç gün geçti?
    now = df['order_purchase_timestamp'].max() + pd.Timedelta(days=1)
    
    # 1. Calculate RFM features
    #column adlarını değiştiriyoruz kısaca
    rfm = df.groupby('customer_unique_id').agg({
        'order_purchase_timestamp': lambda x: (now - x.max()).days, # Recency
        'order_id': 'nunique', # Frequency
        'price': 'sum' # Monetary
    }).rename(columns={
        'order_purchase_timestamp': 'recency',
        'order_id': 'frequency',
        'price': 'monetary'
    })
    
    # 2. Scale the Data (Crucial for K-Means as it uses Euclidean distance)
    #aralardaki fark çok farklıdır 
    scaler = StandardScaler()
    rfm_scaled = scaler.fit_transform(rfm)
    
    # 3. Apply K-Means Clustering
    kmeans = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
    rfm['cluster'] = kmeans.fit_predict(rfm_scaled)
    
    # 4. Generate Summary
    cluster_summary = rfm.groupby('cluster').agg({
        'recency': 'mean',
        'frequency': 'mean',
        'monetary': ['mean', 'count']
    }).round(2)
    
    # Flatten multi-level columns for easier consumption
    cluster_summary.columns = ['avg_recency', 'avg_frequency', 'avg_monetary', 'customer_count']
    cluster_summary = cluster_summary.reset_index()
    
    # Basic logic to name clusters based on characteristics (can be tuned)
    # We'll just sort by monetary value for a simple "tier" mapping
    cluster_summary = cluster_summary.sort_values(by='avg_monetary', ascending=False)
    
    # Map back to dicts for API return
    summary_list = cluster_summary.to_dict('records')
    labels_dict = rfm['cluster'].to_dict() # {customer_id: cluster_id}
    
    print(f"Segmentation complete. Found {n_clusters} clusters across {len(rfm)} customers.")
    
    return {
        "cluster_summary": summary_list,
        "cluster_labels": labels_dict,
        "rfm_df": rfm # Returning the dataframe as well in case other scripts need it
    }
