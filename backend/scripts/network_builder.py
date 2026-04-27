import pandas as pd
import networkx as nx
from networkx.algorithms.community import greedy_modularity_communities

def build_network(rules_df: pd.DataFrame):
    """
    Builds a topological graph from association rules and calculates centrality metrics.
    
    Args:
        rules_df: DataFrame containing Apriori rules (antecedents, consequents, lift)
        
    Returns:
        dict: Cytoscape-compatible JSON network and network metrics.
    """
    print("--- Building Topological Network (NetworkX) ---")
    
    # 1. Initialize Graph
    G = nx.Graph()
    
    if rules_df.empty:
        print("Warning: Empty rules dataframe. Returning empty network.")
        return {"network_json": {"nodes": [], "edges": []}, "metrics": {}}

    # Add edges from rules (nodes are added automatically)
    for _, row in rules_df.iterrows():
        source = row['antecedents']
        target = row['consequents']
        weight = row['lift']
        G.add_edge(source, target, weight=weight)
        
    # 2. Advanced Network Analysis (Centrality)
    print("Calculating centrality metrics...")
    degree_cent = nx.degree_centrality(G)
    betweenness_cent = nx.betweenness_centrality(G, weight='weight')
    
    # Find communities
    print("Running community detection...")
    try:
        communities = greedy_modularity_communities(G, weight='weight')
        community_centroids = []
        for comm in communities:
            # The node with the highest degree in the community is considered the centroid
            subgraph = G.subgraph(comm)
            centroid = max(nx.degree_centrality(subgraph).items(), key=lambda x: x[1])[0]
            community_centroids.append(centroid)
    except Exception as e:
        print(f"Community detection failed: {e}")
        community_centroids = []

    # Sort nodes to determine top 10% thresholds
    sorted_degree = sorted(degree_cent.values(), reverse=True)
    sorted_betweenness = sorted(betweenness_cent.values(), reverse=True)
    
    # Avoid index out of bounds if graph is very small
    deg_threshold_idx = max(0, int(len(sorted_degree) * 0.1) - 1)
    bet_threshold_idx = max(0, int(len(sorted_betweenness) * 0.1) - 1)
    
    deg_threshold = sorted_degree[deg_threshold_idx] if sorted_degree else 0
    bet_threshold = sorted_betweenness[bet_threshold_idx] if sorted_betweenness else 0

    # 3. Format for Cytoscape.js
    print("Formatting for Cytoscape UI...")
    cytoscape_json = {"nodes": [], "edges": []}
    
    for node in G.nodes():
        node_type = "transactional"
        
        # Classification Logic
        is_hub = degree_cent[node] >= deg_threshold and degree_cent[node] > 0
        is_bridge = betweenness_cent[node] >= bet_threshold and betweenness_cent[node] > 0
        
        if is_hub:
            node_type = "hub"
        elif is_bridge: # If it's a hub, it stays a hub. If not, it can be a bridge.
            node_type = "bridge"
        elif node in community_centroids:
            node_type = "community"
            
        cytoscape_json["nodes"].append({
            "data": {
                "id": str(node),
                "label": str(node),
                "type": node_type,
                "centrality": round(degree_cent[node], 4)
            }
        })
        
    for u, v, data in G.edges(data=True):
        cytoscape_json["edges"].append({
            "data": {
                "source": str(u),
                "target": str(v),
                "weight": round(data['weight'], 2)
            }
        })

    # Global Metrics
    density = nx.density(G)
    
    print(f"Network build complete. Nodes: {G.number_of_nodes()}, Edges: {G.number_of_edges()}")
    
    return {
        "network_json": cytoscape_json,
        "metrics": {
            "network_density": round(density, 4),
            "node_count": G.number_of_nodes(),
            "edge_count": G.number_of_edges()
        }
    }
