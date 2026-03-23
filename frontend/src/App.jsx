import { useState, useEffect } from 'react'
import { Activity, Network, Users, Settings, Database, Server, HelpCircle, Download } from 'lucide-react'
import NetworkGraph from './NetworkGraph'

function App() {
  const [clusters, setClusters] = useState(null)

  useEffect(() => {
    // Fetch cluster metrics
    fetch('http://localhost:8000/api/clusters')
      .then(res => res.json())
      .then(data => setClusters(data))
      .catch(err => console.error("Error fetching clusters:", err))
  }, [])

  return (
    <div className="flex h-screen w-full overflow-hidden">
      {/* SIDEBAR */}
      <aside className="w-[300px] border-r border-white/10 glass-panel flex flex-col justify-between m-4 mr-2">
        <div>
          {/* Logo Area */}
          <div className="p-6 border-b border-white/10">
            <h1 className="font-display font-bold text-xl tracking-wider neon-text-primary">
              ECOMM_NEURAL_ENGINE
            </h1>
          </div>

          {/* Navigation */}
          <nav className="p-4 space-y-1">
            <a href="#" className="flex items-center gap-3 px-4 py-3 bg-primary/10 text-primary border-l-2 border-primary">
              <Network size={18} />
              <span className="font-mono text-sm">Neural Map</span>
            </a>
            <a href="#" className="flex items-center gap-3 px-4 py-3 text-gray-400 hover:text-white hover:bg-white/5 transition-colors">
              <Activity size={18} />
              <span className="font-mono text-sm">Flow Analysis</span>
            </a>
            <a href="#" className="flex items-center gap-3 px-4 py-3 text-gray-400 hover:text-white hover:bg-white/5 transition-colors">
              <Users size={18} />
              <span className="font-mono text-sm">Segmentation</span>
            </a>
            <a href="#" className="flex items-center gap-3 px-4 py-3 text-gray-400 hover:text-white hover:bg-white/5 transition-colors">
              <Database size={18} />
              <span className="font-mono text-sm">Market Basket</span>
            </a>
          </nav>

          {/* Parameters Config */}
          <div className="p-6">
            <h2 className="text-xs font-mono text-gray-500 mb-4 uppercase tracking-widest">Parameters_Config</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-gray-400 mb-2">Customer Segment</label>
                <select className="w-full bg-[#0A0E14] border border-white/10 rounded px-3 py-2 text-sm font-mono focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary appearance-none">
                  <option>VIPs</option>
                  <option>At Risk</option>
                  <option>Recent</option>
                </select>
              </div>
              
              <div>
                <label className="block text-xs font-mono text-gray-400 mb-2">Algorithm Toggles</label>
                <div className="flex items-center justify-between bg-[#0A0E14] border border-white/10 rounded px-4 py-3">
                  <span className="text-sm font-mono">Apriori (Rules)</span>
                  <div className="w-8 h-4 bg-primary rounded-full relative shadow-[0_0_8px_rgba(34,211,238,0.4)]">
                    <div className="absolute right-1 top-0.5 w-3 h-3 bg-white rounded-full"></div>
                  </div>
                </div>
              </div>

              <button className="w-full mt-6 bg-primary text-[#0A0E14] font-mono font-bold py-3 px-4 flex items-center justify-center gap-2 hover:bg-cyan-300 transition-colors rounded shadow-[0_0_15px_rgba(34,211,238,0.3)]">
                <Download size={16} />
                EXPORT_DATASET
              </button>
            </div>
          </div>
        </div>

        {/* System State */}
        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3 text-gray-400 mb-2">
            <Server size={14} />
            <span className="text-xs font-mono">System State: {clusters?.health_status || 'LOADING'}</span>
          </div>
          <div className="w-full bg-neutral-800 h-1 rounded-full overflow-hidden">
            <div className={`h-full ${clusters?.health_index > 80 ? 'bg-tertiary' : 'bg-secondary'}`} style={{ width: `${clusters?.health_index || 0}%` }}></div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col p-4 pl-2">
        {/* KPI Header Cards */}
        <header className="flex w-full gap-4 mb-4 h-[100px]">
          <div className="flex-1 glass-panel p-5 relative overflow-hidden">
            <h3 className="text-xs font-mono text-gray-400 mb-2 tracking-wider">ACTIVE BRIDGE PRODUCTS</h3>
            <div className="flex items-end justify-between">
              <span className="text-3xl font-display font-bold neon-text-primary">
                {clusters ? clusters.active_bridge_products.toLocaleString() : '---'}
              </span>
              <span className="text-tertiary font-mono text-sm">+{clusters?.active_bridge_growth}%</span>
            </div>
          </div>

          <div className="flex-1 glass-panel p-5 relative overflow-hidden">
            <h3 className="text-xs font-mono text-gray-400 mb-2 tracking-wider">TOP CROSS-SELL CATEGORY</h3>
            <div className="flex items-end justify-between">
              <span className="text-3xl font-display font-bold neon-text-secondary">
                {clusters?.top_cross_sell || '---'}
              </span>
              <span className="text-gray-500 font-mono text-sm">{clusters?.top_cross_sell_relevance} REL</span>
            </div>
          </div>

          <div className="flex-1 glass-panel p-5 relative overflow-hidden border-t-2 border-t-tertiary">
            <h3 className="text-xs font-mono text-gray-400 mb-2 tracking-wider">NETWORK DENSITY SCORE</h3>
            <div className="flex items-end justify-between">
              <span className="text-3xl font-display font-bold text-white">
                {clusters?.network_density || '---'}
              </span>
              <span className="text-tertiary font-mono text-xs border border-tertiary px-2 py-1 rounded">
                {clusters?.network_status || '---'}
              </span>
            </div>
          </div>
        </header>

        {/* Canvas Area */}
        <div className="flex-1 glass-panel relative overflow-hidden">
           <NetworkGraph />
        </div>
      </main>
    </div>
  )
}

export default App
