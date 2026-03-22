import os
import zipfile
from kaggle.api.kaggle_api_extended import KaggleApi

def download_data():
    """
    Downloads the Olist Brazilian E-Commerce dataset from Kaggle.
    Requires kaggle.json in ~/.kaggle/ or KAGGLE_CONFIG_DIR env var.
    """
    dataset = "olistbr/brazilian-ecommerce"
    raw_dir = "data/raw"
    
    if not os.path.exists(raw_dir):
        os.makedirs(raw_dir)
    
    print(f"--- Starting Download: {dataset} ---")
    
    try:
        # Check if environment variables are set (standard for Docker)
        if not os.getenv('KAGGLE_USERNAME') or not os.getenv('KAGGLE_KEY'):
            print("Warning: KAGGLE_USERNAME or KAGGLE_KEY environment variables not found.")
            print("Falling back to ~/.kaggle/kaggle.json check...")

        api = KaggleApi()
        api.authenticate()
        
        # Download files
        api.dataset_download_files(dataset, path=raw_dir, unzip=True)
        print(f"--- Successfully downloaded and unzipped to {raw_dir} ---")
        
        # List downloaded files
        files = os.listdir(raw_dir)
        print(f"Files available: {files}")
        
    except Exception as e:
        print(f"Error downloading dataset: {e}")
        print("\nNOTE: Ensure you have your 'kaggle.json' file in ~/.kaggle/ (Linux/Mac) or %USERPROFILE%/.kaggle/ (Windows).")
        print("You can get it from Kaggle -> Account -> Create New API Token.")

if __name__ == "__main__":
    download_data()
