import pandas as pd
import numpy as np

def run_association_rules(df: pd.DataFrame, min_support: float = 0.001, min_lift: float = 1.5):
    """
    Discovers frequently co-purchased product categories using a Co-occurrence Matrix.
    NOTE: Apriori is too strict for Olist data. We use raw co-occurrences instead.
    The min_support and min_lift parameters are kept for API compatibility,
    but we use a raw frequency threshold (e.g. 10 shared purchases).
    """
    print("--- Running Association Rules (Co-occurrence Matrix) ---")
    
    df_clean = df.dropna(subset=['product_category_name']).copy()
    
    print("Pivoting data to create transaction matrix...")
    basket = (df_clean.groupby(['order_id', 'product_category_name'])['product_id']
              .count().unstack().reset_index().fillna(0)
              .set_index('order_id'))
    
    # Convert counts to boolean values (1 if bought, 0 if not)
    basket_bool = (basket > 0).astype(int)
    
    print("Computing Product Co-occurrence Matrix (Dot Product)...")
    # This matrix multiplies the transposed basket by the basket to get counts
    co_matrix = basket_bool.T.dot(basket_bool)
    
    # Fill diagonal with 0s (ignore self-purchases)
    np.fill_diagonal(co_matrix.values, 0)
    
    print("Filtering for meaningful connections...")
    
    co_matrix.index.name = None
    co_matrix.columns.name = None
    
    # Stack the matrix to get pair lists
    edges = co_matrix.stack().reset_index()
    edges.columns = ['antecedents', 'consequents', 'weight']
    
    # Filter out 0s and apply raw frequency threshold.
    # To guarantee a rich graph, we'll use a threshold of 10.
    min_frequency = 10 
    rules = edges[edges['weight'] >= min_frequency].copy()
    
    if rules.empty:
        print("Warning: No co-occurrences found meeting the threshold.")
        return {"rules_df": pd.DataFrame(), "top_category": None}
    
    # Drop duplicates like (A, B) and (B, A) since this is an undirected graph
    rules['pair'] = rules.apply(lambda row: tuple(sorted([row['antecedents'], row['consequents']])), axis=1)
    rules = rules.drop_duplicates(subset=['pair']).drop(columns=['pair'])
    
    # Sort by weight descending
    rules = rules.sort_values('weight', ascending=False)
    
    # Rename 'weight' to 'lift' to maintain compatibility with network_builder.py
    rules = rules.rename(columns={'weight': 'lift'})
    
    # Find the top cross-sell category (most frequent consequent in strong rules)
    top_category = rules['consequents'].mode()[0] if not rules.empty else None
    
    print(f"Co-occurrence Matrix complete. Found {len(rules)} strong edges.")
    
    return {
        "rules_df": rules,
        "top_category": top_category
    }
