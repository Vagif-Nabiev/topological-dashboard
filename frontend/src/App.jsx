import { useState, useEffect } from 'react'
import { Network, Activity, Users, Star, ChevronRight, ChevronLeft, X, Play } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import NetworkGraph from './NetworkGraph'

// Sidebar navigation items
const NAV_ITEMS = [
  { id: 'network', icon: Network, label: 'Network' },
  { id: 'flow', icon: Activity, label: 'Flow Analysis' },
  { id: 'segments', icon: Users, label: 'Segments' },
  { id: 'recommender', icon: Star, label: 'Recommender' },
];

// --- Rotating Headlines (driven by real data) ---
function useRotatingHeadline(clusters) {
  const [index, setIndex] = useState(0);

  const headlines = clusters ? [
    `${clusters.node_count} product categories form ${clusters.edge_count} cross-purchase connections.`,
    `${clusters.top_cross_sell?.replace(/_/g, ' ')} is the #1 cross-sell category in the marketplace.`,
    `Network density: ${clusters.network_density} — ${clusters.network_status}.`,
    `${clusters.hub_count || 0} hub nodes drive the majority of cross-category traffic.`,
  ] : ['Loading marketplace intelligence...'];

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex(i => (i + 1) % headlines.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [headlines.length]);

  return headlines[index];
}

// --- Flow Analysis Panel ---
function FlowPanel() {
  const [flowData, setFlowData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('http://localhost:8000/api/flow')
      .then(res => res.json())
      .then(data => { setFlowData(data.flow || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-4 text-muted text-sm">Loading flow data...</div>;
  if (!flowData.length) return <div className="p-4 text-muted text-sm">No flow data available.</div>;

  const maxCount = flowData[0]?.co_purchase_count || 1;

  return (
    <div className="p-4 space-y-1">
      <h3 className="data-label mb-3">Top Co-Purchase Pairs</h3>
      {flowData.map((item, i) => (
        <div key={i} className="py-2 border-b border-border/50 last:border-0">
          <div className="flex justify-between items-center mb-1">
            <span className="text-xs font-body text-ink truncate max-w-[65%]">
              {item.pair[0].replace(/_/g, ' ')} → {item.pair[1].replace(/_/g, ' ')}
            </span>
            <span className="text-xs font-data text-muted">{item.co_purchase_count}</span>
          </div>
          <div className="flow-bar">
            <div
              className="flow-bar-fill"
              style={{ width: `${(item.co_purchase_count / maxCount) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

// --- Recommender Panel ---
function RecommenderPanel() {
  const [categories, setCategories] = useState([]);
  const [selected, setSelected] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('http://localhost:8000/api/categories')
      .then(res => res.json())
      .then(data => setCategories(data.categories || []));
  }, []);

  const handleSearch = () => {
    if (!selected) return;
    setLoading(true);
    fetch(`http://localhost:8000/api/recommend?category=${encodeURIComponent(selected)}`)
      .then(res => res.json())
      .then(data => { setResults(data.recommendations || []); setLoading(false); })
      .catch(() => setLoading(false));
  };

  const maxRec = results[0]?.co_purchase_count || 1;

  return (
    <div className="p-4 space-y-4">
      <h3 className="data-label">Market Basket Recommender</h3>
      <div className="space-y-2">
        <select
          value={selected}
          onChange={e => setSelected(e.target.value)}
          className="w-full bg-surface border border-border rounded-md text-sm text-ink font-body px-2 py-2 focus:outline-none focus:ring-1 focus:ring-terra"
        >
          <option value="">Select a category</option>
          {categories.map(c => (
            <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
          ))}
        </select>
        <button onClick={handleSearch} className="btn-terra w-full py-2">Search</button>
      </div>

      {loading && <div className="text-muted text-sm">Searching...</div>}

      {results.length > 0 && (
        <div className="space-y-1 mt-2">
          <h4 className="data-label mb-2">Top 5 Recommendations</h4>
          {results.map((r, i) => (
            <div key={i} className="py-2 border-b border-border/50 last:border-0">
              <div className="flex justify-between items-center mb-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-data text-terra font-bold w-4">#{i + 1}</span>
                  <span className="text-xs font-body text-ink">{r.label?.replace(/_/g, ' ') || r.id?.replace(/_/g, ' ')}</span>
                </div>
                <span className="text-xs font-data text-muted">{r.co_purchase_count}</span>
              </div>
              <div className="flow-bar ml-6">
                <div className="flow-bar-fill" style={{ width: `${(r.co_purchase_count / maxRec) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// --- Node Inspector Panel (slides from right) ---
function InspectorPanel({ node, onClose }) {
  if (!node) return null;

  // Cytoscape.js serializes arrays/objects in data() to strings.
  // Parse top_neighbors back safely.
  let neighbors = [];
  try {
    if (Array.isArray(node.top_neighbors)) {
      neighbors = node.top_neighbors;
    } else if (typeof node.top_neighbors === 'string') {
      // Cytoscape serializes Python dicts with single quotes — replace to valid JSON
      neighbors = JSON.parse(node.top_neighbors.replace(/'/g, '"'));
    }
  } catch (e) {
    console.warn('[TDE] Could not parse top_neighbors:', e);
  }

  const badge = {
    hub: 'bg-blue-500/15 text-blue-400',
    bridge: 'bg-teal-500/15 text-teal-400',
    community: 'bg-amber-500/15 text-amber-400',
    transactional: 'bg-slate-500/15 text-slate-400',
  };

  return (
    <motion.div
      initial={{ x: 320, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 320, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className="w-[320px] bg-shell border-l border-border flex flex-col z-20 shadow-xl absolute right-0 top-0 bottom-0"
    >
      {/* Header */}
      <div className="p-4 border-b border-border flex items-center justify-between">
        <h2 className="data-label">Node Inspector</h2>
        <button onClick={onClose} className="p-1 hover:bg-raised rounded text-muted transition-colors">
          <X size={16} />
        </button>
      </div>

      <div className="p-5 flex-1 overflow-y-auto space-y-5">
        {/* Node Title */}
        <div>
          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold tracking-wider mb-2 uppercase ${badge[node.type] || badge.transactional}`}>
            {node.type || 'unknown'} Node
          </span>
          <h1 className="headline text-2xl leading-tight">{node.label || node.id}</h1>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 gap-3">
          <div className="card p-3">
            <div className="data-label mb-1">Degree</div>
            <div className="data-value text-xl">{node.degree ?? '—'}</div>
          </div>
          <div className="card p-3">
            <div className="data-label mb-1">Betweenness</div>
            <div className="data-value text-xl">{node.betweenness ?? '—'}</div>
          </div>
          <div className="card p-3">
            <div className="data-label mb-1">Centrality</div>
            <div className="data-value text-xl">{node.centrality ?? '—'}</div>
          </div>
          <div className="card p-3">
            <div className="data-label mb-1">Purchases</div>
            <div className="data-value text-xl">{typeof node.purchase_count === 'number' ? node.purchase_count.toLocaleString() : '—'}</div>
          </div>
        </div>

        {/* Top Neighbors */}
        {neighbors.length > 0 && (
          <div className="card p-4">
            <h3 className="data-label mb-3">Top Neighbors</h3>
            <div className="space-y-2">
              {neighbors.map((n, i) => (
                <div key={i} className="flex justify-between items-center text-sm">
                  <span className="font-body text-ink truncate max-w-[60%]">
                    {String(n.label || n.id || '').replace(/_/g, ' ')}
                  </span>
                  <span className="font-data text-muted text-xs">{n.co_purchase_count} co-purchases</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Community */}
        <div className="card p-3">
          <div className="data-label mb-1">Community Cluster</div>
          <div className="data-value text-lg">
            {node.community != null && node.community >= 0 ? `Cluster ${node.community}` : 'Unclustered'}
          </div>
        </div>
      </div>
    </motion.div>
  );
}


// === MAIN APP ===
function App() {
  const [clusters, setClusters] = useState(null)
  const [selectedNode, setSelectedNode] = useState(null)
  const [activePanel, setActivePanel] = useState('network')
  const [sidebarExpanded, setSidebarExpanded] = useState(false)

  const headline = useRotatingHeadline(clusters);

  useEffect(() => {
    fetch('http://localhost:8000/api/clusters')
      .then(res => res.json())
      .then(data => setClusters(data))
      .catch(err => console.error("Error fetching clusters:", err))
  }, [])

  const handleNodeClick = (nodeData) => {
    setSelectedNode(nodeData)
  }

  return (
    <div className="flex h-screen w-full bg-shell overflow-hidden">

      {/* === LEFT SIDEBAR (Icon-only default, expands to 280px) === */}
      <motion.aside
        animate={{ width: sidebarExpanded ? 260 : 56 }}
        transition={{ type: 'spring', stiffness: 400, damping: 35 }}
        className="bg-shell border-r border-border flex flex-col z-20 relative overflow-hidden shrink-0"
      >
        {/* Expand/Collapse toggle */}
        <button
          onClick={() => setSidebarExpanded(!sidebarExpanded)}
          className="absolute top-3 right-2 p-1 hover:bg-raised rounded text-muted z-30"
        >
          {sidebarExpanded ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
        </button>

        {/* Logo area */}
        <div className="p-3 pt-4 min-h-[48px]">
          {sidebarExpanded && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-xs font-data text-muted tracking-wider uppercase"
            >
              T.D.E.
            </motion.span>
          )}
        </div>

        {/* Nav items */}
        <nav className="flex-1 px-2 py-2 space-y-1">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const isActive = activePanel === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActivePanel(item.id)}
                className={`nav-item w-full ${isActive ? 'active' : ''}`}
                title={item.label}
              >
                <Icon size={18} className="shrink-0" />
                {sidebarExpanded && (
                  <motion.span
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="whitespace-nowrap"
                  >
                    {item.label}
                  </motion.span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Status footer */}
        {sidebarExpanded && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="p-3 border-t border-border"
          >
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-data text-muted uppercase">Status</span>
              <span className="text-[10px] font-data text-bridge font-semibold">
                {clusters?.health_status || '...'}
              </span>
            </div>
          </motion.div>
        )}
      </motion.aside>

      {/* === EXPANDED SIDEBAR PANEL (only when sidebar is expanded) === */}
      <AnimatePresence>
        {sidebarExpanded && activePanel !== 'network' && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 35 }}
            className="bg-shell border-r border-border overflow-y-auto overflow-x-hidden z-10 shrink-0"
          >
            {activePanel === 'flow' && <FlowPanel />}
            {activePanel === 'recommender' && <RecommenderPanel />}
            {activePanel === 'segments' && (
              <div className="p-4">
                <h3 className="data-label mb-3">Customer Segments</h3>
                <p className="text-sm text-muted">Segment distribution will appear here.</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* === MAIN CONTENT AREA === */}
      <main className="flex-1 flex flex-col relative min-w-0">
        {/* Top Bar */}
        <header className="h-14 bg-shell border-b border-border flex px-5 items-center justify-between z-10 shrink-0">
          <div className="flex items-center gap-4">
            <h1 className="font-editorial font-bold text-lg text-ink tracking-tight">
              Topological Data Engine
            </h1>
            <div className="hidden md:block w-px h-6 bg-border"></div>
            <AnimatePresence mode="wait">
              <motion.p
                key={headline}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.4 }}
                className="hidden md:block text-xs text-muted font-body max-w-md truncate"
              >
                {headline}
              </motion.p>
            </AnimatePresence>
          </div>

          <div className="flex items-center gap-3">
            {/* Quick KPIs */}
            <div className="hidden lg:flex items-center gap-4 mr-4">
              <div className="text-right">
                <div className="text-[10px] text-muted uppercase tracking-wider font-body">Nodes</div>
                <div className="font-data text-sm font-semibold text-ink">{clusters?.node_count || '—'}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-muted uppercase tracking-wider font-body">Edges</div>
                <div className="font-data text-sm font-semibold text-ink">{clusters?.edge_count || '—'}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-muted uppercase tracking-wider font-body">Density</div>
                <div className="font-data text-sm font-semibold text-ink">{clusters?.network_density || '—'}</div>
              </div>
            </div>
            <button className="btn-terra flex items-center gap-1.5 text-xs">
              <Play size={12} />
              Tour
            </button>
          </div>
        </header>

        {/* Graph Canvas */}
        <div className="flex-1 relative overflow-hidden">
          <NetworkGraph onNodeClick={handleNodeClick} />

          {/* Right-side Inspector */}
          <AnimatePresence>
            {selectedNode && (
              <InspectorPanel
                node={selectedNode}
                onClose={() => setSelectedNode(null)}
              />
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  )
}

export default App
