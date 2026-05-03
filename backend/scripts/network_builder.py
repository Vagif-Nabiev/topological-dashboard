import pandas as pd
import numpy as np
import networkx as nx
from networkx.algorithms.community import greedy_modularity_communities

def build_network(rules_df: pd.DataFrame, category_volumes: dict = None, category_metrics: dict = None):
    """
    Builds a topological graph from co-occurrence rules and calculates rich centrality metrics.
    
    Args:
        rules_df: DataFrame with (antecedents, consequents, co_purchase_count, lift)
        category_volumes: Dict of {category_name: order_count} for node sizing
        category_metrics: Dict of detailed metrics for node enrichment
        
    Returns:
        dict containing:
          - network_json: Cytoscape-compatible nodes + edges with full metadata
          - metrics: Global network stats
          - recommendation_cache: {category -> top 5 recommendations}
          - flow_list: Top 20 co-purchase pairs for the Flow Analysis panel
    """
    print("--- Building Topological Network (NetworkX) ---")
    
    if category_volumes is None:
        category_volumes = {}
    
    G = nx.Graph()
    
    if rules_df.empty:
        print("Warning: Empty rules dataframe. Building node-only network.")
        category_volumes = category_volumes or {}
        category_metrics = category_metrics or {}

        nodes = []
        for cat, vol in category_volumes.items():
            metrics = category_metrics.get(cat, {})
            nodes.append({
                "data": {
                    "id": str(cat),
                    "label": str(cat).replace("_", " ").title(),
                    "type": "transactional",
                    "centrality": 0,
                    "betweenness": 0,
                    "degree": 0,
                    "purchase_count": int(vol),
                    "size": 20,
                    "community": -1,
                    "top_neighbors": [],
                    "avg_order_value": metrics.get("avg_order_value"),
                    "segment_distribution": metrics.get("segment_distribution"),
                }
            })

        return {
            "network_json": {"nodes": nodes, "edges": []},
            "metrics": {
                "network_density": 0,
                "node_count": len(nodes),
                "edge_count": 0,
            },
            "recommendation_cache": {},
            "flow_list": []
        }

    # --- 1. Build the graph with raw co_purchase_count as edge weight ---
    for _, row in rules_df.iterrows():
        source = str(row['antecedents'])
        target = str(row['consequents'])
        count = int(row['co_purchase_count'])
        G.add_edge(source, target, co_purchase_count=count, weight=count)

    # --- 2. Centrality Metrics ---
    print("Calculating centrality metrics...")
    degree_cent = nx.degree_centrality(G)
    betweenness_cent = nx.betweenness_centrality(G, weight='weight', normalized=True)
    
    # Raw degree count (number of connections)
    degree_count = dict(G.degree())
    
    # --- 3. Community Detection ---
    print("Running community detection...")
    try:
        communities = greedy_modularity_communities(G, weight='weight')
        community_map = {}  # node -> community index
        community_centroids = []
        for i, comm in enumerate(communities):
            subgraph = G.subgraph(comm)
            centroid = max(nx.degree_centrality(subgraph).items(), key=lambda x: x[1])[0]
            community_centroids.append(centroid)
            for node in comm:
                community_map[node] = i
    except Exception as e:
        print(f"Community detection failed: {e}")
        community_centroids = []
        community_map = {}

    # --- 4. Classification Thresholds ---
    sorted_degree = sorted(degree_cent.values(), reverse=True)
    sorted_betweenness = sorted(betweenness_cent.values(), reverse=True)
    
    n = len(sorted_degree)
    deg_threshold_idx = max(0, int(n * 0.15) - 1)   # Top 15%
    bet_threshold_idx = max(0, int(n * 0.25) - 1)   # Top 25%
    
    deg_threshold = sorted_degree[deg_threshold_idx] if sorted_degree else 0
    bet_threshold = sorted_betweenness[bet_threshold_idx] if sorted_betweenness else 0

    # --- 5. Log-normalized edge weight (for visual thickness, 0-10 scale) ---
    all_counts = [G[u][v]['co_purchase_count'] for u, v in G.edges()]
    max_log = np.log1p(max(all_counts)) if all_counts else 1.0

    def log_normalized_weight(count, max_log):
        return round((np.log1p(count) / max_log) * 10, 2)

    # --- 6. Top neighbors per node (for Inspector panel) ---
    def get_top_neighbors(node, n=5):
        neighbors = [
            {
                "id": neighbor,
                "label": neighbor,
                "co_purchase_count": G[node][neighbor]['co_purchase_count']
            }
            for neighbor in G.neighbors(node)
        ]
        return sorted(neighbors, key=lambda x: x['co_purchase_count'], reverse=True)[:n]

    # --- 7. Node size from purchase volume (14–65px range) ---
    max_vol = max(category_volumes.values()) if category_volumes else 1
    def node_size(cat):
        vol = category_volumes.get(cat, 1)
        return round(14 + (vol / max_vol) * 51, 1)

    # --- 8. Format for Cytoscape.js ---
    print("Formatting for Cytoscape UI...")
    cytoscape_json = {"nodes": [], "edges": []}

    for node in G.nodes():
        node_str = str(node)
        is_hub = degree_cent[node_str] >= deg_threshold and degree_cent[node_str] > 0
        is_bridge = betweenness_cent[node_str] >= bet_threshold and betweenness_cent[node_str] > 0

        if is_hub:
            node_type = "hub"
        elif is_bridge:
            node_type = "bridge"
        elif node_str in community_centroids:
            node_type = "community"
        else:
            node_type = "transactional"

        node_metrics = category_metrics.get(node_str, {}) if category_metrics else {}

        cytoscape_json["nodes"].append({
            "data": {
                "id": node_str,
                "label": node_str.replace("_", " ").title(),
                "type": node_type,
                "centrality": round(degree_cent[node_str], 4),
                "betweenness": round(betweenness_cent[node_str], 4),
                "degree": degree_count[node_str],
                "purchase_count": category_volumes.get(node_str, 0),
                "size": node_size(node_str),
                "community": community_map.get(node_str, -1),
                "top_neighbors": get_top_neighbors(node_str),
                "avg_order_value": node_metrics.get("avg_order_value"),
                "segment_distribution": node_metrics.get("segment_distribution")
            }
        })

    for u, v, data in G.edges(data=True):
        count = data['co_purchase_count']
        cytoscape_json["edges"].append({
            "data": {
                "source": str(u),
                "target": str(v),
                "co_purchase_count": count,
                "weight": log_normalized_weight(count, max_log),
            }
        })

    # --- 9. Recommendation Cache: {category -> top 5 by co_purchase_count} ---
    recommendation_cache = {}
    for node in G.nodes():
        node_str = str(node)
        neighbors = get_top_neighbors(node_str, n=5)
        recommendation_cache[node_str] = neighbors

    # --- 10. Flow List: Top 20 co-purchase pairs ---
    edge_list = [
        {
            "pair": [str(u), str(v)],
            "co_purchase_count": G[u][v]['co_purchase_count'],
            "normalized": round(G[u][v]['co_purchase_count'] / max(all_counts) if all_counts else 0, 4)
        }
        for u, v in G.edges()
    ]
    flow_list = sorted(edge_list, key=lambda x: x['co_purchase_count'], reverse=True)[:20]

    density = nx.density(G)
    print(f"Network build complete. Nodes: {G.number_of_nodes()}, Edges: {G.number_of_edges()}")

    return {
        "network_json": cytoscape_json,
        "metrics": {
            "network_density": round(density, 4),
            "node_count": G.number_of_nodes(),
            "edge_count": G.number_of_edges()
        },
        "recommendation_cache": recommendation_cache,
        "flow_list": flow_list
    }

