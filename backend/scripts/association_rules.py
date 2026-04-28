import pandas as pd
import numpy as np

def run_association_rules(df: pd.DataFrame, min_support: float = 0.001, min_lift: float = 1.5):
    """
    Discovers frequently co-purchased product categories using a Co-occurrence Matrix.
    
    Returns:
        rules_df: DataFrame with (antecedents, consequents, co_purchase_count, lift)
        top_category: Most frequently appearing category in strong rules
        category_volumes: Dict of {category_name: unique_order_count} for node sizing
    """
    print("--- Running Association Rules (Co-occurrence Matrix) ---")
    
    df_clean = df.dropna(subset=['product_category_name']).copy()
    
    print("Pivoting data to create transaction matrix...")
    basket = (df_clean.groupby(['order_id', 'product_category_name'])['product_id']
              .count().unstack().reset_index().fillna(0)
              .set_index('order_id'))
    
    basket_bool = (basket > 0).astype(int)
    
    print("Computing Product Co-occurrence Matrix (Dot Product)...")
    co_matrix = basket_bool.T.dot(basket_bool)
    np.fill_diagonal(co_matrix.values, 0)
    
    print("Filtering for meaningful connections...")
    co_matrix.index.name = None
    co_matrix.columns.name = None
    
    edges = co_matrix.stack().reset_index()
    edges.columns = ['antecedents', 'consequents', 'weight']
    
    # Lowered to 5 co-purchases to capture 25-35 nodes (was 10)
    min_frequency = 5
    rules = edges[edges['weight'] >= min_frequency].copy()
    
    if rules.empty:
        print("Warning: No co-occurrences found meeting the threshold.")
        return {"rules_df": pd.DataFrame(), "top_category": None, "category_volumes": {}}
    
    # Deduplicate undirected pairs (A,B) == (B,A)
    rules['pair'] = rules.apply(
        lambda row: tuple(sorted([row['antecedents'], row['consequents']])), axis=1
    )
    rules = rules.drop_duplicates(subset=['pair']).drop(columns=['pair'])
    rules = rules.sort_values('weight', ascending=False)

    # Per-category purchase volume (unique orders) — used for node sizing
    category_volumes = df_clean.groupby('product_category_name')['order_id'].nunique()
    
    # Cap at top 40 categories by purchase volume to avoid visual noise
    all_cats = set(rules['antecedents'].tolist() + rules['consequents'].tolist())
    top_cats = (category_volumes[category_volumes.index.isin(all_cats)]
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
    
    print(f"Co-occurrence complete. {len(rules)} edges across {len(top_cats)} categories.")
    
    return {
        "rules_df": rules,
        "top_category": top_category,
        "category_volumes": cat_vol_dict
    }
