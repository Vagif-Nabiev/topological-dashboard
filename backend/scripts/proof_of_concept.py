import pandas as pd
from mlxtend.frequent_patterns import apriori, association_rules
import os

def run_proof_of_concept():
    """
    Runs a quick RFM and Apriori on the master dataset for 
    the Tuesday progress report artifacts.
    """
    master_path = "data/processed/master_data.csv"
    
    if not os.path.exists(master_path):
        print("Error: Master data not found. Please run data_loader.py first.")
        return

    df = pd.read_csv(master_path)
    df['order_purchase_timestamp'] = pd.to_datetime(df['order_purchase_timestamp'])

    # --- 1. QUICK RFM PROOF ---
    print("\n--- [POC] RUNNING RFM CALCULATION ---")
    now = df['order_purchase_timestamp'].max()
    
    rfm = df.groupby('customer_unique_id').agg({
        'order_purchase_timestamp': lambda x: (now - x.max()).days, # Recency
        'order_id': 'nunique', # Frequency
        'price': 'sum' # Monetary
    }).rename(columns={
        'order_purchase_timestamp': 'recency',
        'order_id': 'frequency',
        'price': 'monetary'
    })
    
    print("\n--- RFM SUMMARY FOR SCREENSHOT ---")
    print(rfm.describe())
    print("\n--- RFM HEAD ---")
    print(rfm.head(10))

    # --- 2. QUICK APRIORI PROOF ---
    print("\n--- [POC] RUNNING APRIORI ASSOCIATION RULES ---")
    
    # Check for multi-item orders (essential for Apriori)
    multi_item_orders = df.groupby('order_id')['product_id'].count()
    multi_item_count = (multi_item_orders > 1).sum()
    print(f"DEBUG: Total orders: {len(multi_item_orders)}")
    print(f"DEBUG: Orders with >1 item: {multi_item_count}")
    
    # Simplify for speed (use categories instead of product IDs if product IDs are too numerous)
    basket = (df.groupby(['order_id', 'product_category_name'])['product_id']
              .count().unstack().reset_index().fillna(0)
              .set_index('order_id'))
    
    # Convert to boolean (using .map instead of .applymap to avoid FutureWarnings)
    def encode_units(x):
        return x > 0
    
    basket_sets = basket.map(encode_units)
    
    # Run Apriori with an extremely low threshold for Olist sparsity
    print("DEBUG: Calculating frequent itemsets (min_support=0.0001)...")
    frequent_itemsets = apriori(basket_sets, min_support=0.0001, use_colnames=True)
    
    # Filter for itemsets with length > 1 (actual associations)
    frequent_itemsets['length'] = frequent_itemsets['itemsets'].apply(lambda x: len(x))
    pairs = frequent_itemsets[frequent_itemsets['length'] > 1]
    
    print(f"DEBUG: Found {len(frequent_itemsets)} frequent itemsets total.")
    print(f"DEBUG: Found {len(pairs)} association pairs.")
    
    if len(pairs) > 0:
        # Generate Rules
        rules = association_rules(frequent_itemsets, metric="lift", min_threshold=1)
        
        print("\n--- TOP 10 ASSOCIATION RULES FOR SCREENSHOT ---")
        if not rules.empty:
            print(rules[['antecedents', 'consequents', 'support', 'confidence', 'lift']]
                .sort_values('lift', ascending=False).head(10))
        else:
            print("No rules found with lift > 1 even with frequent itemsets.")
    else:
        print("No frequent itemsets found. Try even lower support or check if orders contain multiple categories.")

if __name__ == "__main__":
    run_proof_of_concept()
