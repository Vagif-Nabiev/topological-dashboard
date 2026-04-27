import { useState, useEffect } from 'react'
import { Activity, Network, Users, ArrowLeft, Download, Info } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import NetworkGraph from './NetworkGraph'

function App() {
  const [clusters, setClusters] = useState(null)
  const [selectedNode, setSelectedNode] = useState(null)

  useEffect(() => {
    fetch('http://localhost:8000/api/clusters')
      .then(res => res.json())
      .then(data => setClusters(data))
      .catch(err => console.error("Error fetching clusters:", err))
  }, [])

  return (
    <div className="flex h-screen w-full bg-neutral-100 overflow-hidden">
      
      {/* LEFT SIDEBAR (Dynamic: Menu or Inspector) */}
      <AnimatePresence mode="wait">
        {!selectedNode ? (
          <motion.aside 
            key="menu"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="w-[320px] bg-white border-r border-neutral-200 flex flex-col justify-between z-10 shadow-sm"
          >
            <div>
              <div className="p-6 border-b border-neutral-200">
                <h1 className="font-sans font-bold text-lg text-neutral-900 tracking-tight">
                  Topological Data Engine
                </h1>
                <p className="text-xs text-neutral-500 mt-1">Olist Marketplace Analysis</p>
              </div>

              <nav className="p-4 space-y-1">
                <a href="#" className="flex items-center gap-3 px-4 py-3 bg-neutral-50 text-primary border-l-2 border-primary font-medium text-sm">
                  <Network size={18} />
                  <span>Network Topology</span>
                </a>
                <a href="#" className="flex items-center gap-3 px-4 py-3 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50 transition-colors text-sm">
                  <Activity size={18} />
                  <span>Flow Analysis</span>
                </a>
                <a href="#" className="flex items-center gap-3 px-4 py-3 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50 transition-colors text-sm">
                  <Users size={18} />
                  <span>Customer Segments</span>
                </a>
              </nav>

              <div className="p-6 border-t border-neutral-100 mt-4">
                <h2 className="data-label mb-4">Configuration</h2>
                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-600 mb-2">Algorithm</label>
                    <div className="flex items-center justify-between bg-neutral-50 border border-neutral-200 rounded px-4 py-2.5">
                      <span className="text-sm font-medium text-neutral-700">Co-occurrence</span>
                      <div className="w-8 h-4 bg-primary rounded-full relative">
                        <div className="absolute right-1 top-0.5 w-3 h-3 bg-white rounded-full shadow-sm"></div>
                      </div>
                    </div>
                  </div>
                  <button className="w-full bg-white border border-neutral-300 text-neutral-700 font-medium py-2.5 px-4 flex items-center justify-center gap-2 hover:bg-neutral-50 transition-colors rounded text-sm shadow-sm">
                    <Download size={16} />
                    Export Graph Data
                  </button>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-neutral-200 bg-neutral-50">
               <div className="flex justify-between items-center mb-2">
                 <span className="data-label">System State</span>
                 <span className="text-xs font-mono font-medium text-secondary">OPTIMAL</span>
               </div>
            </div>
          </motion.aside>
        ) : (
          <motion.aside 
            key="inspector"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="w-[320px] bg-white border-r border-neutral-200 flex flex-col z-10 shadow-xl"
          >
            <div className="p-4 border-b border-neutral-200 flex items-center gap-3">
              <button onClick={() => setSelectedNode(null)} className="p-1.5 hover:bg-neutral-100 rounded text-neutral-500 transition-colors">
                 <ArrowLeft size={18} />
              </button>
              <h2 className="font-semibold text-sm text-neutral-900">Node Inspector</h2>
            </div>
            
            <div className="p-6 flex-1 overflow-y-auto">
               <div className="mb-6">
                 <span className={`inline-block px-2 py-1 rounded text-[10px] font-bold tracking-wider mb-3 uppercase ${selectedNode.type === 'hub' ? 'bg-primary/10 text-primary' : selectedNode.type === 'bridge' ? 'bg-secondary/10 text-secondary' : 'bg-tertiary/10 text-tertiary'}`}>
                   {selectedNode.type} Node
                 </span>
                 <h1 className="text-2xl font-bold text-neutral-900 mb-1">{selectedNode.label}</h1>
                 <p className="text-sm text-neutral-500">Central category forming {selectedNode.type === 'hub' ? 'a major cluster core' : 'connections between clusters'}.</p>
               </div>

               <div className="space-y-4">
                 <div className="bg-neutral-50 border border-neutral-200 p-4 rounded-md">
                   <h3 className="data-label mb-1">Centrality Score</h3>
                   <div className="data-value text-xl">{selectedNode.centrality}</div>
                 </div>
                 
                 <div className="bg-neutral-50 border border-neutral-200 p-4 rounded-md">
                   <h3 className="data-label mb-3 flex items-center gap-2"><Info size={14}/> Node Insights</h3>
                   <ul className="space-y-3">
                     <li className="text-sm text-neutral-600 flex justify-between border-b border-neutral-200 pb-2">
                       <span>Betweenness Rank</span>
                       <span className="font-mono font-medium text-neutral-900">Top 15%</span>
                     </li>
                   </ul>
                 </div>
               </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col bg-neutral-100 relative">
        {/* KPI Top Bar */}
        <header className="h-[80px] bg-white border-b border-neutral-200 flex px-8 items-center gap-12 z-10 shadow-sm">
          <div>
            <h3 className="data-label mb-1">Network Density</h3>
            <div className="flex items-baseline gap-2">
              <span className="data-value text-2xl">{clusters?.network_density || '---'}</span>
              <span className="text-xs font-medium text-secondary bg-secondary/10 px-1.5 py-0.5 rounded">{clusters?.network_status || '---'}</span>
            </div>
          </div>
          <div className="w-px h-10 bg-neutral-200"></div>
          <div>
            <h3 className="data-label mb-1">Top Cross-Sell</h3>
            <div className="flex items-baseline gap-2">
              <span className="data-value text-xl">{clusters?.top_cross_sell || '---'}</span>
            </div>
          </div>
          <div className="w-px h-10 bg-neutral-200"></div>
          <div>
             <h3 className="data-label mb-1">Node Count</h3>
             <div className="flex items-baseline gap-2">
               <span className="data-value text-2xl">{clusters?.node_count || '13'}</span>
             </div>
          </div>
        </header>

        {/* Canvas Area */}
        <div className="flex-1 relative overflow-hidden bg-neutral-100">
           {/* Subtle dot grid */}
           <div className="absolute inset-0 z-0 opacity-40 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#d4d4d8 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
           <NetworkGraph onNodeClick={setSelectedNode} />
        </div>
      </main>
    </div>
  )
}

export default App
