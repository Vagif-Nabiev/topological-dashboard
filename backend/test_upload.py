"""Quick script to test the /api/upload endpoint."""
import requests, sys, os

# Create a tiny test CSV in memory
csv_content = b"""order_id,product_category_name,customer_unique_id,order_purchase_timestamp,price
ORD-001,Electronics,CUST-A,2023-10-01 10:00:00,599.99
ORD-001,Accessories,CUST-A,2023-10-01 10:00:00,29.99
ORD-002,Clothing,CUST-B,2023-10-01 11:30:00,45.00
ORD-002,Shoes,CUST-B,2023-10-01 11:30:00,89.99
ORD-003,Electronics,CUST-C,2023-10-01 14:15:00,1200.00
ORD-003,Software,CUST-C,2023-10-01 14:15:00,150.00
"""

print("Testing upload endpoint...")
try:
    r = requests.post(
        "http://localhost:8000/api/upload",
        files={"file": ("test.csv", csv_content, "text/csv")},
        timeout=30,
    )
    print(f"Status: {r.status_code}")
    print(f"Response: {r.text}")
except Exception as e:
    print(f"ERROR: {type(e).__name__}: {e}")
