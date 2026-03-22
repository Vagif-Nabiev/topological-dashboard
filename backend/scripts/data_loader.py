import pandas as pd
import os

def load_and_clean_data():
    """
    Loads raw Olist CSVs, merges them into a master DataFrame, 
    and saves to processed data folder.
    """
    raw_dir = "data/raw"
    processed_dir = "data/processed"
    
    if not os.path.exists(processed_dir):
        os.makedirs(processed_dir)
    
    print("--- Loading Raw CSVs ---")
    try:
        orders = pd.read_csv(f"{raw_dir}/olist_orders_dataset.csv")
        order_items = pd.read_csv(f"{raw_dir}/olist_order_items_dataset.csv")
        products = pd.read_csv(f"{raw_dir}/olist_products_dataset.csv")
        customers = pd.read_csv(f"{raw_dir}/olist_customers_dataset.csv")
        
        # Convert timestamps
        orders['order_purchase_timestamp'] = pd.to_datetime(orders['order_purchase_timestamp'])
        
        print("--- Merging Data ---")
        # Merge orders and order_items
        df = pd.merge(orders, order_items, on="order_id")
        # Merge with customers
        df = pd.merge(df, customers, on="customer_id")
        # Merge with products
        df = pd.merge(df, products, on="product_id")
        
        # Select relevant columns for our analysis
        master_df = df[[
            'order_id', 'customer_id', 'customer_unique_id', 
            'order_purchase_timestamp', 'product_id', 
            'product_category_name', 'price', 'freight_value'
        ]].copy()
        
        # Summary for screenshot (Traceable Transformation rule)
        print("\n--- MASTER DATA SUMMARY ---")
        print(master_df.info())
        print("\n--- SAMPLE DATA ---")
        print(master_df.head())
        
        # Save to processed
        output_path = f"{processed_dir}/master_data.csv"
        master_df.to_csv(output_path, index=False)
        print(f"\n--- Master dataset saved to: {output_path} ---")
        
        return master_df
        
    except FileNotFoundError as e:
        print(f"Error: Could not find raw files. Did you run download_data.py? {e}")
        return None

if __name__ == "__main__":
    load_and_clean_data()
