import pandas as pd
import numpy as np

def run_association_rules(df: pd.DataFrame, min_support: float = 0.001, min_lift: float = 1.5, cluster_labels: dict = None):
    """
    Discovers frequently co-purchased product categories using a Co-occurrence Matrix.
    
    Returns:
        rules_df: DataFrame with (antecedents, consequents, co_purchase_count, lift)
        top_category: Most frequently appearing category in strong rules
        category_volumes: Dict of {category_name: unique_order_count} for node sizing
        category_metrics: Dict of detailed metrics for node enrichment
    """
    print("--- Running Association Rules (Co-occurrence Matrix) ---")
    
    df_clean = df.dropna(subset=['product_category_name']).copy()
    
    print("Pivoting data to create transaction matrix...")
    # Use groupby size so we do not require a product_id column
    basket = (df_clean.groupby(['order_id', 'product_category_name'])
              .size().unstack().reset_index().fillna(0)
              .set_index('order_id'))
    
    basket_bool = (basket > 0).astype(int)
    
    print("Computing Product Co-occurrence Matrix (Dot Product)...")
    co_matrix = basket_bool.T.dot(basket_bool)
    
    co_matrix_vals = co_matrix.to_numpy(copy=True)
    np.fill_diagonal(co_matrix_vals, 0)
    co_matrix = pd.DataFrame(co_matrix_vals, index=co_matrix.index, columns=co_matrix.columns)
    
    print("Filtering for meaningful connections...")
    co_matrix.index.name = None
    co_matrix.columns.name = None
    
    edges = co_matrix.stack().reset_index()
    edges.columns = ['antecedents', 'consequents', 'weight']
    
    # Lowered to 2 co-purchases to surface more edges on small datasets
    min_frequency = 2
    rules = edges[edges['weight'] >= min_frequency].copy()
    
    if rules.empty:
        print("Warning: No co-occurrences found meeting the threshold.")
        return {"rules_df": pd.DataFrame(), "top_category": None, "category_volumes": {}, "category_metrics": {}}
    
    # Deduplicate undirected pairs (A,B) == (B,A)
    rules['pair'] = rules.apply(
        lambda row: tuple(sorted([row['antecedents'], row['consequents']])), axis=1
    )
    rules = rules.drop_duplicates(subset=['pair']).drop(columns=['pair'])
    rules = rules.sort_values('weight', ascending=False)

    # Per-category purchase volume (unique orders) — used for node sizing
    category_volumes = df_clean.groupby('product_category_name')['order_id'].nunique()
    
    # Calculate additional metrics for nodes (AOV and Segments)
    if 'price' in df_clean.columns and df_clean['price'].notna().any():
        aov_series = df_clean.groupby('product_category_name')['price'].mean()
    else:
        aov_series = pd.Series(0, index=category_volumes.index)

    if cluster_labels and 'customer_unique_id' in df_clean.columns:
        df_clean['cluster'] = df_clean['customer_unique_id'].map(cluster_labels)
        segment_counts = df_clean.groupby(['product_category_name', 'cluster']).size().unstack(fill_value=0)
    else:
        segment_counts = pd.DataFrame()
    
    # Cap at top 40 categories by purchase volume to avoid visual noise
    top_cats = (category_volumes
                .sort_values(ascending=False)
                .head(40)
                .index.tolist())
    
    rules = rules[
        rules['antecedents'].isin(top_cats) & rules['consequents'].isin(top_cats)
    ]
    
    # Preserve raw count on both column names for downstream consumers
    rules = rules.rename(columns={'weight': 'co_purchase_count'})
    rules['lift'] = rules['co_purchase_count']  # network_builder reads 'lift'
    
    top_category = rules['consequents'].mode()[0] if not rules.empty else None
    cat_vol_dict = category_volumes[category_volumes.index.isin(top_cats)].to_dict()
    
    # Build detailed metrics dictionary
    category_metrics = {}
    for cat in top_cats:
        metrics = {"volume": int(category_volumes.get(cat, 0))}
        if cat in aov_series:
            metrics["avg_order_value"] = float(aov_series[cat])
        if not segment_counts.empty and cat in segment_counts.index:
            metrics["segment_distribution"] = {str(int(k)): int(v) for k, v in segment_counts.loc[cat].to_dict().items()}
        else:
            metrics["segment_distribution"] = {}
        category_metrics[cat] = metrics
    
    print(f"Co-occurrence complete. {len(rules)} edges across {len(top_cats)} categories.")
    
    return {
        "rules_df": rules,
        "top_category": top_category,
        "category_volumes": cat_vol_dict,
        "category_metrics": category_metrics
    }
