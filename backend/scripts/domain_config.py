DOMAIN_CONFIGS = {
    "ecommerce": {
        "label": "E-Commerce",
        "description": "Analyze product co-purchase patterns",
        "columns": {
            "transaction_id": "order_id",
            "entity_id": "customer_unique_id",
            "item": "product_category_name",
            "timestamp": "order_purchase_timestamp",
            "value": "price"
        },
        "segmentation": {
            "name": "RFM",
            "dimensions": ["recency", "frequency", "monetary"],
            "dim_labels": ["Recency (days)", "Frequency (orders)", "Monetary ($)"],
            "segments": [
                {"name": "VIP Champions",   "color": "#3B82F6", "icon": "crown", "description": "High-value customers with strong purchase frequency and recent activity. These are the marketplace's most valuable buyers."},
                {"name": "Loyal Regulars",  "color": "#0D9488", "icon": "heart", "description": "Consistent buyers with moderate spending. They purchase regularly and form the stable revenue base of the platform."},
                {"name": "At-Risk",         "color": "#D97706", "icon": "alert-triangle", "description": "Previously active customers showing declining engagement. Their recency scores suggest they may be drifting away from the marketplace."},
                {"name": "Dormant",         "color": "#64748B", "icon": "moon", "description": "Low-activity customers with the longest time since last purchase. Re-engagement campaigns could reactivate this segment."},
            ]
        },
        "terminology": {
            "co_occurrence_label": "Co-Purchases",
            "flow_label": "Top Co-Purchase Pairs",
            "recommend_label": "Cross-Sell Recommendations",
            "node_label": "Product Category",
            "value_label": "Avg Order Value"
        },
        "example_rows": [
            {"order_id": "ORD001", "customer_unique_id": "CUST_A", "product_category_name": "electronics", "order_purchase_timestamp": "2024-01-15", "price": 299.99},
            {"order_id": "ORD001", "customer_unique_id": "CUST_A", "product_category_name": "accessories", "order_purchase_timestamp": "2024-01-15", "price": 49.99},
            {"order_id": "ORD002", "customer_unique_id": "CUST_B", "product_category_name": "electronics", "order_purchase_timestamp": "2024-02-20", "price": 599.00},
        ]
    },

    "healthcare": {
        "label": "Healthcare",
        "description": "Discover diagnosis co-occurrence (comorbidity) networks",
        "columns": {
            "transaction_id": "visit_id",
            "entity_id": "patient_id",
            "item": "diagnosis",
            "timestamp": "visit_date",
            "value": "severity_score"
        },
        "segmentation": {
            "name": "RFS",
            "dimensions": ["recency", "frequency", "severity"],
            "dim_labels": ["Recency (days)", "Frequency (visits)", "Severity (avg score)"],
            "segments": [
                {"name": "Critical",    "color": "#DC2626", "icon": "alert-triangle", "description": "Frequent recent visits with high severity."},
                {"name": "Chronic",     "color": "#D97706", "icon": "activity", "description": "Consistent visits with moderate severity."},
                {"name": "Recovering",  "color": "#0D9488", "icon": "trending-down", "description": "Past high severity, less frequent visits now."},
                {"name": "Stable",      "color": "#64748B", "icon": "check-circle", "description": "Infrequent visits, low severity."},
            ]
        },
        "terminology": {
            "co_occurrence_label": "Co-Diagnoses",
            "flow_label": "Top Co-Occurring Diagnoses",
            "recommend_label": "Comorbidity Predictions",
            "node_label": "Diagnosis",
            "value_label": "Avg Severity"
        },
        "example_rows": [
            {"visit_id": "V001", "patient_id": "PAT_A", "diagnosis": "diabetes_type2", "visit_date": "2024-03-10", "severity_score": 7},
            {"visit_id": "V001", "patient_id": "PAT_A", "diagnosis": "hypertension", "visit_date": "2024-03-10", "severity_score": 5},
            {"visit_id": "V002", "patient_id": "PAT_B", "diagnosis": "diabetes_type2", "visit_date": "2024-04-22", "severity_score": 8},
        ]
    },

    "education": {
        "label": "Education",
        "description": "Map course co-enrollment networks for curriculum planning",
        "columns": {
            "transaction_id": "semester_id",
            "entity_id": "student_id",
            "item": "course_name",
            "timestamp": "enrollment_date",
            "value": "grade"
        },
        "segmentation": {
            "name": "RFP",
            "dimensions": ["recency", "frequency", "performance"],
            "dim_labels": ["Recency (days)", "Frequency (courses)", "Performance (avg grade)"],
            "segments": [
                {"name": "Star Students",    "color": "#3B82F6", "icon": "star", "description": "High grades across many recent courses."},
                {"name": "Engaged Learners", "color": "#0D9488", "icon": "book-open", "description": "Consistent enrollment, average performance."},
                {"name": "At-Risk Students",  "color": "#D97706", "icon": "alert-circle", "description": "Recent enrollments but poor performance."},
                {"name": "Inactive",         "color": "#64748B", "icon": "user-minus", "description": "No recent enrollments."},
            ]
        },
        "terminology": {
            "co_occurrence_label": "Co-Enrollments",
            "flow_label": "Top Co-Enrolled Course Pairs",
            "recommend_label": "Course Recommendations",
            "node_label": "Course",
            "value_label": "Avg Grade"
        },
        "example_rows": [
            {"semester_id": "2024-S1", "student_id": "STU_001", "course_name": "calculus_1", "enrollment_date": "2024-01-10", "grade": 85},
            {"semester_id": "2024-S1", "student_id": "STU_001", "course_name": "physics_1", "enrollment_date": "2024-01-10", "grade": 78},
            {"semester_id": "2024-S1", "student_id": "STU_002", "course_name": "calculus_1", "enrollment_date": "2024-01-12", "grade": 92},
        ]
    }
}
