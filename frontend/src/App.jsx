import { useState, useEffect, useRef, useCallback } from 'react'
import { Network, Activity, Users, Star, ChevronRight, ChevronLeft, X, Play, Square, SkipForward, Sun, Moon, Upload, RefreshCw, CheckCircle, AlertTriangle, Loader } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import NetworkGraph from './NetworkGraph'

// Sidebar navigation items
const NAV_ITEMS = [
  { id: 'network', icon: Network, label: 'Network' },
  { id: 'upload', icon: Upload, label: 'Upload Data' },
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

// --- Animated Counter ---
function AnimatedCounter({ value, duration = 1 }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (value === undefined || value === null) return;
    let start = 0;
    const end = parseFloat(value);
    if (isNaN(end)) {
      setCount(value);
      return;
    }
    
    const isFloat = value.toString().includes('.');
    
    // Ensure duration is smooth
    const totalFrames = Math.round(duration * 60);
    let frame = 0;
    
    const counter = setInterval(() => {
      frame++;
      const progress = frame / totalFrames;
      // easeOutExpo
      const easeProgress = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const currentCount = start + (end - start) * easeProgress;
      
      setCount(isFloat ? currentCount : Math.round(currentCount));
      
      if (frame === totalFrames) {
        clearInterval(counter);
        setCount(end); // Ensure exact final value
      }
    }, 1000 / 60);
    
    return () => clearInterval(counter);
  }, [value, duration]);

  return <span>{typeof count === 'number' ? (count % 1 !== 0 ? count.toFixed(4) : count.toLocaleString()) : count}</span>;
}

// --- Flow Analysis Panel ---
function FlowPanel({ graphRef, terminology }) {
  const [flowData, setFlowData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activePair, setActivePair] = useState(null);

  useEffect(() => {
    fetch('http://localhost:8000/api/flow')
      .then(res => res.json())
      .then(data => { setFlowData(data.flow || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const handlePairClick = (item) => {
    setActivePair(item.pair.join('-'));
    const cy = graphRef?.current?.getCy();
    if (!cy) return;

    cy.elements().removeClass('dimmed recommend-source recommend-target recommend-edge');
    cy.elements().addClass('dimmed');

    const nodeA = cy.getElementById(item.pair[0]);
    const nodeB = cy.getElementById(item.pair[1]);
    
    let elesToFit = cy.collection();

    if (!nodeA.empty()) {
      nodeA.removeClass('dimmed').addClass('recommend-source');
      elesToFit = elesToFit.add(nodeA);
    }
    if (!nodeB.empty()) {
      nodeB.removeClass('dimmed').addClass('recommend-target');
      elesToFit = elesToFit.add(nodeB);
    }
    
    if (!nodeA.empty() && !nodeB.empty()) {
      const edges = nodeA.edgesWith(nodeB);
      edges.removeClass('dimmed').addClass('recommend-edge');
      elesToFit = elesToFit.add(edges);
    }

    if (elesToFit.length > 0) {
      cy.animate({ fit: { eles: elesToFit, padding: 80 } }, { duration: 600, easing: 'ease-out-cubic' });
    }
  };

  // Clear when unmounted
  useEffect(() => {
    return () => {
      const cy = graphRef?.current?.getCy();
      if (cy) {
        cy.elements().removeClass('dimmed recommend-source recommend-target recommend-edge');
        cy.animate({ fit: { eles: cy.elements(), padding: 50 } }, { duration: 600 });
      }
    };
  }, [graphRef]);

  if (loading) return <div className="p-4 text-muted text-sm">Loading flow data...</div>;
  if (!flowData.length) return <div className="p-4 text-muted text-sm">No flow data available.</div>;

  const maxCount = flowData[0]?.co_purchase_count || 1;

  return (
    <div className="p-4 space-y-1">
      <h3 className="data-label mb-3">{terminology?.flow_label || 'Top Co-Purchase Pairs'}</h3>
      {flowData.map((item, i) => {
        const isSelected = activePair === item.pair.join('-');
        return (
          <div 
            key={i} 
            onClick={() => handlePairClick(item)}
            className={`py-2 border-b border-border/50 last:border-0 cursor-pointer transition-colors hover:bg-black/5 ${isSelected ? 'bg-terra/10' : ''}`}
          >
            <div className="flex justify-between items-center mb-1">
              <span className={`text-xs font-body truncate max-w-[65%] ${isSelected ? 'text-terra font-semibold' : 'text-ink'}`}>
                {item.pair[0].replace(/_/g, ' ')} → {item.pair[1].replace(/_/g, ' ')}
              </span>
              <span className="text-xs font-data text-muted">{item.co_purchase_count}</span>
            </div>
            <div className="flow-bar">
              <div
                className={`flow-bar-fill ${isSelected ? 'bg-terra' : ''}`}
                style={{ width: `${(item.co_purchase_count / maxCount) * 100}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// --- Recommender Panel ---
function RecommenderPanel({ graphRef, terminology }) {
  const [categories, setCategories] = useState([]);
  const [selected, setSelected] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('http://localhost:8000/api/categories')
      .then(res => res.json())
      .then(data => setCategories(data.categories || []));
  }, []);

  // Clear recommendations from graph
  const clearHighlights = useCallback(() => {
    const cy = graphRef?.current?.getCy();
    if (!cy) return;
    cy.elements().removeClass('dimmed recommend-source recommend-target recommend-edge');
    cy.animate({ fit: { eles: cy.elements(), padding: 50 } }, { duration: 600 });
  }, [graphRef]);

  // Clean up when panel closes
  useEffect(() => {
    return () => clearHighlights();
  }, [clearHighlights]);

  const handleSearch = () => {
    if (!selected) return;
    setLoading(true);
    fetch(`http://localhost:8000/api/recommend?category=${encodeURIComponent(selected)}`)
      .then(res => res.json())
      .then(data => {
        const recs = data.recommendations || [];
        setResults(recs);
        setLoading(false);

        // --- Graph Integration (Phase 5C) ---
        const cy = graphRef?.current?.getCy();
        if (cy && recs.length > 0) {
          cy.elements().removeClass('dimmed recommend-source recommend-target recommend-edge');
          cy.elements().addClass('dimmed');

          const sourceNode = cy.getElementById(selected);
          if (sourceNode.empty()) return;

          sourceNode.removeClass('dimmed').addClass('recommend-source');
          let elesToFit = cy.collection().add(sourceNode);

          recs.forEach(rec => {
            const targetNode = cy.getElementById(rec.id);
            if (!targetNode.empty()) {
              targetNode.removeClass('dimmed').addClass('recommend-target');
              elesToFit = elesToFit.add(targetNode);
              // Find edges between source and target
              const edges = sourceNode.edgesWith(targetNode);
              edges.removeClass('dimmed').addClass('recommend-edge');
              elesToFit = elesToFit.add(edges);
            }
          });

          // Focus on the recommendation cluster
          cy.animate({ fit: { eles: elesToFit, padding: 80 } }, { duration: 800, easing: 'ease-out-cubic' });
        }
      })
      .catch(() => setLoading(false));
  };

  const handleClear = () => {
    setSelected('');
    setResults([]);
    clearHighlights();
  };

  const maxRec = results[0]?.co_purchase_count || 1;

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="data-label">{terminology?.recommend_label || 'Market Basket Recommender'}</h3>
        {results.length > 0 && (
          <button onClick={handleClear} className="text-xs text-terra hover:text-terra/80 font-semibold transition-colors">
            Clear
          </button>
        )}
      </div>
      
      <div className="space-y-2">
        <select
          value={selected}
          onChange={e => setSelected(e.target.value)}
          className="w-full bg-surface border border-border rounded-md text-sm text-ink font-body px-2 py-2 focus:outline-none focus:ring-1 focus:ring-terra"
        >
          <option value="">Select a {terminology?.node_label?.toLowerCase() || 'category'}</option>
          {categories.map(c => (
            <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
          ))}
        </select>
        <button onClick={handleSearch} className="btn-terra w-full py-2">Find Recommendations</button>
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

// --- Customer Segments Panel ---
function SegmentsPanel({ segmentsData, terminology }) {
  const [segments, setSegments] = useState([]);
  const [totalCustomers, setTotalCustomers] = useState(0);

  useEffect(() => {
    if (segmentsData) {
      setSegments(segmentsData);
      setTotalCustomers(segmentsData.reduce((sum, s) => sum + s.customer_count, 0));
    }
  }, [segmentsData]);

  if (!segmentsData) return <div className="p-4 text-muted text-sm">Loading segments...</div>;
  if (!segments.length) return <div className="p-4 text-muted text-sm">No segment data available.</div>;

  // SVG donut chart calculations
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  return (
    <div className="p-4 space-y-4">
      <h3 className="data-label">{terminology?.node_label || 'Customer'} Segments</h3>
      <p className="text-[11px] text-muted font-body">
        Segmentation Analysis across {totalCustomers.toLocaleString()} {terminology?.node_label?.toLowerCase() || 'customers'}
      </p>

      {/* Donut Chart */}
      <div className="flex justify-center py-2">
        <div className="relative">
          <svg width="140" height="140" viewBox="0 0 140 140">
            {segments.map((seg, i) => {
              const segmentLength = (seg.percentage / 100) * circumference;
              const offset = cumulativeOffset;
              cumulativeOffset += segmentLength;
              return (
                <circle
                  key={i}
                  cx="70" cy="70" r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="16"
                  strokeDasharray={`${segmentLength} ${circumference - segmentLength}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                  className="transition-all duration-500"
                  style={{ transformOrigin: 'center', transform: 'rotate(-90deg)' }}
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-data text-lg font-bold text-ink">{segments.length}</span>
            <span className="text-[9px] text-muted font-data uppercase">Clusters</span>
          </div>
        </div>
      </div>

      {/* Segment Cards */}
      <div className="space-y-2">
        {segments.map((seg, i) => (
          <div key={i} className="card p-3">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
              <span className="text-sm font-body font-semibold text-ink flex-1">{seg.name}</span>
              <span className="text-xs font-data text-muted">{seg.percentage}%</span>
            </div>
            <div className="text-[11px] text-muted font-body mb-2">{seg.description}</div>
            <div className="grid grid-cols-3 gap-1 text-center">
              <div>
                <div className="text-[9px] text-muted font-data uppercase">{terminology?.node_label || 'Customers'}</div>
                <div className="font-data text-xs font-semibold text-ink">{seg.customer_count.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-[9px] text-muted font-data uppercase">{seg.dim3_label || 'Value'}</div>
                <div className="font-data text-xs font-semibold text-ink">
                  {seg.dim3_val !== undefined ? seg.dim3_val : (seg.avg_monetary ? seg.avg_monetary : '—')}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-muted font-data uppercase">{seg.dim1_label || 'Recency'}</div>
                <div className="font-data text-xs font-semibold text-ink">
                  {seg.dim1_val !== undefined ? `${seg.dim1_val}d` : (seg.avg_recency ? `${seg.avg_recency}d` : '—')}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Upload Panel ---
function UploadPanel({ onUploadSuccess }) {
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null); // {status, message, ...}
  const [error, setError] = useState(null);
  const [mapping, setMapping] = useState({});
  const [availableCols, setAvailableCols] = useState([]);
  
  // Phase 3: Domain Selection State
  const [domains, setDomains] = useState({});
  const [selectedDomain, setSelectedDomain] = useState('');
  const fileInputRef = useRef(null);

  const ACCEPTED = '.csv,.tsv,.xlsx,.xls,.json';

  useEffect(() => {
    fetch('http://localhost:8000/api/domains')
      .then(res => res.json())
      .then(data => {
        setDomains(data.domains || {});
      })
      .catch(() => {});
  }, []);

  const handleFile = async (file) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    setResult(null);

    const formData = new FormData();
    formData.append('file', file);
    if (selectedDomain) {
      formData.append('domain', selectedDomain);
    }

    try {
      const res = await fetch('http://localhost:8000/api/upload', { method: 'POST', body: formData });
      const data = await res.json();

      if (!res.ok) {
        setError(data.detail || 'Upload failed');
        setUploading(false);
        return;
      }

      if (data.status === 'mapping_required') {
        setAvailableCols(data.available_columns || []);
        const detected = data.detected_mapping || {};
        setMapping({
          order_id: detected.order_id || '',
          product_category_name: detected.product_category_name || '',
          customer_unique_id: detected.customer_unique_id || '',
          order_purchase_timestamp: detected.order_purchase_timestamp || '',
          price: detected.price || '',
        });
        setResult(data);
        setUploading(false);
        return;
      }

      setResult(data);
      setUploading(false);
      if (data.status === 'success' && onUploadSuccess) onUploadSuccess();
    } catch (e) {
      setError('Connection error. Is the backend running?');
      setUploading(false);
    }
  };

  const handleMapSubmit = async () => {
    setUploading(true);
    setError(null);
    try {
      const body = {};
      for (const [k, v] of Object.entries(mapping)) {
        if (v) body[k] = v;
      }
      const res = await fetch('http://localhost:8000/api/upload/map', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || 'Mapping failed');
        setUploading(false);
        return;
      }
      setResult(data);
      setAvailableCols([]);
      setUploading(false);
      if (data.status === 'success' && onUploadSuccess) onUploadSuccess();
    } catch (e) {
      setError('Connection error.');
      setUploading(false);
    }
  };

  const handleReset = async () => {
    setUploading(true);
    setError(null);
    try {
      const res = await fetch('http://localhost:8000/api/upload/reset', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) { setError(data.detail || 'Reset failed'); setUploading(false); return; }
      setResult(data);
      setUploading(false);
      if (onUploadSuccess) onUploadSuccess();
    } catch (e) {
      setError('Connection error.');
      setUploading(false);
    }
  };

  const onDrop = (e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]); };
  const onDragOver = (e) => { e.preventDefault(); setDragOver(true); };
  const onDragLeave = () => setDragOver(false);

  return (
    <div className="p-4 space-y-6">
      
      {/* 1. Domain Selection */}
      <div>
        <h3 className="data-label mb-3">1. Select Domain</h3>
        <div className="grid grid-cols-1 gap-2">
          {Object.entries(domains).map(([key, config]) => (
            <button
              key={key}
              onClick={() => setSelectedDomain(key)}
              className={`p-3 rounded-md border text-left transition-all ${selectedDomain === key ? 'border-terra bg-terra/5 ring-1 ring-terra' : 'border-border bg-surface hover:border-terra/50'}`}
            >
              <div className="font-body text-sm font-semibold text-ink mb-1">{config.label}</div>
              <div className="text-xs text-muted font-body">{config.description}</div>
            </button>
          ))}
        </div>
      </div>

      {selectedDomain && domains[selectedDomain] && (
        <div className="space-y-6 animate-in fade-in slide-in-from-top-2 duration-300">
          
          {/* 2. Schema Preview */}
          <div>
            <h3 className="data-label mb-2">2. Schema Requirements</h3>
            <p className="text-[11px] text-muted font-body mb-3">Your CSV must contain these exact column headers:</p>
            
            <div className="overflow-x-auto bg-surface border border-border rounded-md mb-3">
              <table className="w-full text-left border-collapse text-[10px] font-data">
                <thead>
                  <tr className="bg-black/5 border-b border-border text-muted">
                    {Object.values(domains[selectedDomain].columns).map(c => <th key={c} className="p-2 font-semibold whitespace-nowrap border-r border-border last:border-0">{c}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {domains[selectedDomain].example_rows?.map((row, i) => (
                    <tr key={i} className="border-b border-border/50 last:border-0 text-ink">
                      {Object.values(domains[selectedDomain].columns).map(c => <td key={c} className="p-2 whitespace-nowrap border-r border-border last:border-0">{row[c]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <button
              onClick={() => {
                const cols = Object.values(domains[selectedDomain].columns).join(',');
                const blob = new Blob([cols + '\n'], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${selectedDomain}_template.csv`;
                a.click();
              }}
              className="text-xs text-terra font-semibold hover:underline flex items-center gap-1"
            >
              <Upload size={12} className="rotate-180" /> Download Template CSV
            </button>
          </div>

          {/* 3. Upload File */}
          <div>
            <h3 className="data-label mb-3">3. Upload File</h3>
            <div
              className={`upload-zone ${dragOver ? 'drag-over' : ''} ${uploading ? 'processing' : ''}`}
              onDrop={onDrop}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onClick={() => !uploading && fileInputRef.current?.click()}
            >
              {uploading && <div className="upload-shimmer" />}
              {uploading ? (
                <Loader size={28} className="text-terra animate-spin-slow" />
              ) : (
                <Upload size={28} className="text-muted" />
              )}
              <span className="text-xs font-body text-muted text-center mt-2 block">
                {uploading ? 'Processing...' : 'Drag & drop or click to upload'}
              </span>
              <div className="flex gap-1.5 flex-wrap justify-center mt-2">
                {['CSV', 'XLSX', 'TSV', 'JSON'].map(t => (
                  <span key={t} className="file-badge">{t}</span>
                ))}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED}
                className="hidden"
                onChange={(e) => handleFile(e.target.files[0])}
              />
            </div>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-lg p-3">
          <AlertTriangle size={14} className="text-red-400 mt-0.5 shrink-0" />
          <span className="text-xs text-red-400 font-body">{error}</span>
        </div>
      )}

      {/* Mapping required */}
      {result?.status === 'mapping_required' && availableCols.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
            <AlertTriangle size={14} className="text-amber-400 mt-0.5 shrink-0" />
            <span className="text-xs text-amber-400 font-body">Auto-detection couldn't find all required columns. Please map them manually.</span>
          </div>

          {[
            { key: 'order_id', label: 'Order / Transaction ID', required: true },
            { key: 'product_category_name', label: 'Product / Category', required: true },
            { key: 'customer_unique_id', label: 'Customer ID', required: false },
            { key: 'order_purchase_timestamp', label: 'Date / Timestamp', required: false },
            { key: 'price', label: 'Price / Amount', required: false },
          ].map(field => (
            <div key={field.key}>
              <label className="text-[10px] font-data text-muted uppercase tracking-wider block mb-1">
                {field.label} {field.required && <span className="text-terra">*</span>}
              </label>
              <select
                value={mapping[field.key] || ''}
                onChange={(e) => setMapping(m => ({ ...m, [field.key]: e.target.value }))}
                className="w-full bg-surface border border-border rounded-md text-sm text-ink font-body px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-terra"
              >
                <option value="">— Select —</option>
                {availableCols.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          ))}

          <button
            onClick={handleMapSubmit}
            disabled={!mapping.order_id || !mapping.product_category_name}
            className="btn-terra w-full py-2 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Apply Mapping & Analyze
          </button>
        </div>
      )}

      {/* Success */}
      {result?.status === 'success' && (
        <div className="upload-success space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle size={16} className="text-emerald-400" />
            <span className="text-sm font-body font-semibold text-emerald-400">Dataset Loaded</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Rows', value: result.rows?.toLocaleString() },
              { label: 'Nodes', value: result.nodes },
              { label: 'Edges', value: result.edges },
              { label: 'File', value: result.dataset_name?.split(/[/\\]/).pop() },
            ].map(item => (
              <div key={item.label} className="text-center">
                <div className="text-[9px] text-emerald-400/70 font-data uppercase">{item.label}</div>
                <div className="text-xs font-data font-semibold text-emerald-300">{item.value ?? '—'}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reset button */}
      <button onClick={handleReset} disabled={uploading} className="btn-ghost w-full py-2 flex items-center justify-center gap-2 text-xs">
        <RefreshCw size={12} /> Reset to Demo Dataset
      </button>
    </div>
  );
}

// --- Node Inspector Panel (slides from right) ---
function InspectorPanel({ node, segments, terminology, onClose }) {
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
            <div className="data-label mb-1">Frequency</div>
            <div className="data-value text-xl">{typeof node.purchase_count === 'number' ? node.purchase_count.toLocaleString() : '—'}</div>
          </div>
          <div className="card p-3">
            <div className="data-label mb-1">{terminology?.value_label || 'Value'}</div>
            <div className="data-value text-xl">
              {node.avg_order_value != null 
                ? (typeof node.avg_order_value === 'number' ? node.avg_order_value.toFixed(2) : node.avg_order_value) 
                : '—'}
            </div>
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
                  <span className="font-data text-muted text-xs">{n.co_purchase_count} {terminology?.co_occurrence_label?.toLowerCase() || 'co-occurrences'}</span>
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

        {/* Customer Mix (Real Data) */}
        {segments && node.segment_distribution && Object.keys(node.segment_distribution).length > 0 && (
          <div className="card p-4">
            <h3 className="data-label mb-3">Customer Mix</h3>
            <div className="flex w-full h-2 rounded-full overflow-hidden mb-3">
              {(() => {
                let segmentDist = node.segment_distribution;
                // Parse it if Cytoscape turned it into a string
                if (typeof segmentDist === 'string') {
                  try {
                    segmentDist = JSON.parse(segmentDist.replace(/'/g, '"'));
                  } catch(e) { segmentDist = {}; }
                }

                const total = Object.values(segmentDist).reduce((a, b) => a + Number(b), 0);
                if (total === 0) return null;
                
                return segments.map((seg) => {
                  const count = Number(segmentDist[seg.cluster_id]) || 0;
                  const pct = (count / total) * 100;
                  if (pct === 0) return null;
                  return (
                    <div 
                      key={seg.cluster_id}
                      style={{ width: `${pct}%`, backgroundColor: seg.color }} 
                      title={`${seg.name}: ${pct.toFixed(1)}%`} 
                    />
                  );
                });
              })()}
            </div>
            <div className="flex justify-between text-[9px] font-data text-muted uppercase tracking-wider">
              {segments.map((seg) => (
                <div key={seg.cluster_id} className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: seg.color }}></span> 
                  {seg.name.split(' ')[0]}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// --- Timeline Slider Component ---
function TimelineSlider({ activeQuarter, onQuarterChange }) {
  const [quarters, setQuarters] = useState([]);
  const [playing, setPlaying] = useState(false);
  const playTimerRef = useRef(null);

  useEffect(() => {
    fetch('http://localhost:8000/api/quarters')
      .then(res => res.json())
      .then(data => {
        const qs = data.quarters || [];
        setQuarters(qs);
        // If we have quarters and no active one, default to "All Time"
      })
      .catch(err => console.error("Error fetching quarters:", err));
  }, []);

  const handlePlayPause = () => {
    if (playing) {
      setPlaying(false);
      clearInterval(playTimerRef.current);
    } else {
      if (quarters.length === 0) return;
      setPlaying(true);
      
      // Start from beginning if at the end or "All Time"
      let currentIdx = quarters.indexOf(activeQuarter);
      if (currentIdx === -1 || currentIdx === quarters.length - 1) {
        currentIdx = 0;
        onQuarterChange(quarters[0]);
      } else {
        currentIdx += 1;
        onQuarterChange(quarters[currentIdx]);
      }

      playTimerRef.current = setInterval(() => {
        currentIdx += 1;
        if (currentIdx >= quarters.length) {
          setPlaying(false);
          clearInterval(playTimerRef.current);
        } else {
          onQuarterChange(quarters[currentIdx]);
        }
      }, 2500); // 2.5s per quarter
    }
  };

  useEffect(() => {
    return () => clearInterval(playTimerRef.current);
  }, []);

  if (quarters.length === 0) return null;

  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-shell/90 backdrop-blur-md border border-border shadow-xl rounded-full px-6 py-3 flex items-center gap-4 z-10 w-max max-w-[90%]">
      <button 
        onClick={handlePlayPause}
        className="flex items-center justify-center w-8 h-8 rounded-full bg-terra text-white hover:bg-terra/90 transition-colors shrink-0"
      >
        {playing ? <Square size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" className="ml-0.5" />}
      </button>

      <button
        onClick={() => onQuarterChange(null)}
        className={`text-[10px] font-bold tracking-wider uppercase px-3 py-1.5 rounded-full transition-colors ${!activeQuarter ? 'bg-ink text-white' : 'text-muted hover:bg-black/5'}`}
      >
        All Time
      </button>

      <div className="w-px h-6 bg-border mx-1 hidden sm:block"></div>

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth">
        {quarters.map((q) => (
          <button
            key={q}
            onClick={() => {
              if (playing) {
                setPlaying(false);
                clearInterval(playTimerRef.current);
              }
              onQuarterChange(q);
            }}
            className={`text-xs font-data px-3 py-1.5 rounded-full whitespace-nowrap transition-all ${activeQuarter === q ? 'bg-terra text-white shadow-md' : 'text-ink hover:bg-black/5'}`}
          >
            {q.replace('-', ' ')}
          </button>
        ))}
      </div>
    </div>
  );
}

// --- Tour Narration Generator ---
// Each hub gets a unique story built from its real metrics
function generateTourStory(nodeData) {
  const label = (nodeData.label || nodeData.id || '').replace(/_/g, ' ');
  const degree = nodeData.degree || 0;
  const betweenness = nodeData.betweenness || 0;
  const purchases = typeof nodeData.purchase_count === 'number' ? nodeData.purchase_count.toLocaleString() : '—';

  // Parse top_neighbors safely
  let neighbors = [];
  try {
    if (Array.isArray(nodeData.top_neighbors)) neighbors = nodeData.top_neighbors;
    else if (typeof nodeData.top_neighbors === 'string') neighbors = JSON.parse(nodeData.top_neighbors.replace(/'/g, '"'));
  } catch (e) { /* silent */ }

  const topNeighbor = neighbors[0] ? String(neighbors[0].label || neighbors[0].id || '').replace(/_/g, ' ') : null;

  // Build a contextual narrative based on the node's network role
  // Use character code of the label to pseudo-randomly pick a template so it's deterministic
  const templateIdx = label.charCodeAt(0) % 3;

  if (betweenness > 0.3) {
    const templates = [
      `The backbone of the marketplace. This category connects to ${degree} other product clusters and acts as the primary gateway for cross-category discovery — with ${purchases} total purchases driving the ecosystem.`,
      `A structural pillar of the network. Scoring an immense ${betweenness.toFixed(2)} in betweenness, it effectively bridges ${degree} distinct product categories, handling ${purchases} total transactions.`,
      `The ultimate cross-pollinator. With ${purchases} purchases, this super-hub links ${degree} separate communities, making it indispensable for marketplace flow.`
    ];
    return templates[templateIdx];
  } else if (degree >= 7) {
    const templates = [
      `A major hub with ${degree} direct connections. ${purchases} purchases flow through this category, making it highly interconnected${topNeighbor ? `. Strongest affinity: ${topNeighbor}.` : '.'}`,
      `A high-gravity center. It pulls in ${purchases} purchases and radiates out to ${degree} other clusters${topNeighbor ? `, most notably ${topNeighbor}.` : '.'}`,
      `Highly social category. With a degree of ${degree}, it sits at the intersection of many customer journeys, generating ${purchases} transactions${topNeighbor ? `. Often paired with ${topNeighbor}.` : '.'}`
    ];
    return templates[templateIdx];
  } else if (betweenness > 0.15) {
    const templates = [
      `A critical bridge node. Despite only ${degree} connections, it scores ${betweenness.toFixed(2)} in centrality — meaning it controls key pathways between otherwise disconnected product communities.`,
      `An essential network shortcut. While having just ${degree} links, its betweenness of ${betweenness.toFixed(2)} proves it acts as a vital stepping stone across the graph.`,
      `A strategic connector. It may only connect to ${degree} nodes, but its ${betweenness.toFixed(2)} centrality indicates it bridges structural holes in the marketplace.`
    ];
    return templates[templateIdx];
  } else {
    return `With ${purchases} purchases across ${degree} category connections, this node represents a significant cluster in the marketplace topology${topNeighbor ? `. Most frequently co-purchased with ${topNeighbor}.` : '.'}`;
  }
}

// --- Tour Overlay Panel ---
function TourOverlay({ node, step, total, onNext, onStop }) {
  if (!node) return null;

  const label = (node.label || node.id || '').replace(/_/g, ' ');
  const typeLabel = (node.type || 'unknown').toUpperCase();
  const degree = node.degree ?? '—';
  const betweenness = node.betweenness ?? '—';
  const story = generateTourStory(node);

  return (
    <motion.div
      key={`tour-${step}`}
      initial={{ x: 340, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 340, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      className="w-[340px] bg-shell border-l border-border flex flex-col z-30 shadow-2xl absolute right-0 top-0 bottom-0"
    >
      {/* Tour header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-data text-terra font-bold uppercase tracking-wider">Discovery Tour</span>
          <span className="text-[10px] font-data text-muted">{step + 1} / {total}</span>
        </div>
        {/* Progress dots */}
        <div className="flex gap-1.5">
          {Array.from({ length: total }).map((_, i) => (
            <div
              key={i}
              className={`h-1 rounded-full transition-all duration-300 ${i === step ? 'bg-terra flex-[2]' : i < step ? 'bg-terra/40 flex-1' : 'bg-border flex-1'
                }`}
            />
          ))}
        </div>
      </div>

      {/* Narration content */}
      <div className="p-5 flex-1 overflow-y-auto space-y-4">
        <div>
          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold tracking-wider mb-3 uppercase bg-blue-500/15 text-blue-400">
            {typeLabel} Node
          </span>
          <h1 className="font-editorial font-bold text-[28px] leading-tight text-ink">
            {label}
          </h1>
        </div>

        <div className="text-xs font-data text-muted uppercase tracking-wider">
          {typeLabel} Node&nbsp;&nbsp;·&nbsp;&nbsp;Degree: {degree}&nbsp;&nbsp;·&nbsp;&nbsp;Betweenness: {betweenness}
        </div>

        <p className="text-[15px] leading-relaxed font-body text-ink/80">
          "{story}"
        </p>
      </div>

      {/* Tour controls */}
      <div className="p-4 border-t border-border flex gap-2">
        <button
          onClick={onStop}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md border border-border text-sm text-muted hover:bg-raised transition-colors"
        >
          <Square size={12} />
          Stop
        </button>
        <button
          onClick={onNext}
          className="flex-1 btn-terra flex items-center justify-center gap-1.5 py-2"
        >
          <SkipForward size={12} />
          {step < total - 1 ? 'Next' : 'Finish'}
        </button>
      </div>
    </motion.div>
  );
}


// === MAIN APP ===
function App() {
  const [clusters, setClusters] = useState(null)
  const [segments, setSegments] = useState(null)
  const [selectedNode, setSelectedNode] = useState(null)
  const [activePanel, setActivePanel] = useState('network')
  const [sidebarExpanded, setSidebarExpanded] = useState(false)
  const [activeQuarter, setActiveQuarter] = useState(null)
  const [graphTheme, setGraphTheme] = useState('light')
  const [dataVersion, setDataVersion] = useState(0)
  const [datasetName, setDatasetName] = useState(null)

  // Tour state
  const [touring, setTouring] = useState(false)
  const [tourStep, setTourStep] = useState(0)
  const [tourNodes, setTourNodes] = useState([])
  const tourTimerRef = useRef(null)
  const graphRef = useRef(null)

  const [terminology, setTerminology] = useState(null)
  const [activeDomain, setActiveDomain] = useState('ecommerce')

  const headline = useRotatingHeadline(clusters);

  const refreshAllData = useCallback(() => {
    const url = activeQuarter 
      ? `http://localhost:8000/api/clusters?quarter=${activeQuarter}`
      : 'http://localhost:8000/api/clusters';
    fetch(url)
      .then(res => res.json())
      .then(data => setClusters(data))
      .catch(err => console.error("Error fetching clusters:", err));
      
    fetch('http://localhost:8000/api/active-domain')
      .then(res => res.json())
      .then(data => {
         setActiveDomain(data.domain);
         setTerminology(data.config.terminology);
      })
      .catch(() => {});

    fetch('http://localhost:8000/api/segments')
      .then(res => res.json())
      .then(data => setSegments(data.segments))
      .catch(err => console.error("Error fetching segments:", err));
      
    fetch('http://localhost:8000/api/upload/status')
      .then(res => res.json())
      .then(data => setDatasetName(data.dataset_name))
      .catch(() => {});
  }, [activeQuarter]);

  useEffect(() => {
    refreshAllData();
  }, [activeQuarter, dataVersion, refreshAllData]);

  const handleUploadSuccess = useCallback(() => {
    setDataVersion(v => v + 1);
    setActiveQuarter(null);
    setSelectedNode(null);
  }, []);

  const handleNodeClick = (nodeData) => {
    if (touring) return; // Don't interrupt tour with manual clicks
    setSelectedNode(nodeData)
  }

  // --- Tour: animate camera to a specific node ---
  const focusNode = useCallback((nodeId) => {
    const cy = graphRef.current?.getCy();
    if (!cy) return;

    const node = cy.getElementById(nodeId);
    if (!node || node.empty()) return;

    // Clear previous classes, spotlight the focal node + neighbors
    cy.elements().removeClass('dimmed highlighted tour-focus');
    const neighborhood = node.neighborhood().add(node);
    cy.elements().not(neighborhood).addClass('dimmed');
    node.addClass('tour-focus');
    neighborhood.addClass('highlighted');

    // Smooth pan + zoom to the node
    cy.animate({
      center: { eles: node },
      zoom: 2.2,
    }, {
      duration: 800,
      easing: 'ease-in-out-cubic',
    });
  }, []);

  // --- Tour: start ---
  const startTour = useCallback(() => {
    const cy = graphRef.current?.getCy();
    if (!cy) return;

    // Collect hub nodes sorted by betweenness (most important first)
    const hubs = cy.nodes().filter(n => n.data('type') === 'hub');
    if (hubs.empty()) return;

    const sorted = hubs.sort((a, b) => {
      const bA = parseFloat(a.data('betweenness')) || 0;
      const bB = parseFloat(b.data('betweenness')) || 0;
      return bB - bA;
    });

    // Take top 5 hub nodes
    const tourData = sorted.slice(0, 5).map(n => n.data());
    setTourNodes(tourData);
    setTourStep(0);
    setTouring(true);
    setSelectedNode(null); // Close inspector if open

    // Focus on first node
    setTimeout(() => focusNode(tourData[0].id), 100);
  }, [focusNode]);

  // --- Tour: advance to next node ---
  const advanceTour = useCallback(() => {
    const nextStep = tourStep + 1;
    if (nextStep >= tourNodes.length) {
      // Tour complete — reset
      stopTour();
      return;
    }
    setTourStep(nextStep);
    focusNode(tourNodes[nextStep].id);
  }, [tourStep, tourNodes, focusNode]);

  // --- Tour: stop ---
  const stopTour = useCallback(() => {
    setTouring(false);
    setTourStep(0);
    setTourNodes([]);
    if (tourTimerRef.current) clearTimeout(tourTimerRef.current);

    const cy = graphRef.current?.getCy();
    if (cy) {
      cy.elements().removeClass('dimmed highlighted tour-focus');
      cy.animate({ fit: { eles: cy.elements(), padding: 50 } }, { duration: 600 });
    }
  }, []);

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
            {activePanel === 'upload' && <UploadPanel onUploadSuccess={handleUploadSuccess} />}
            {activePanel === 'flow' && <FlowPanel graphRef={graphRef} terminology={terminology} />}
            {activePanel === 'recommender' && <RecommenderPanel graphRef={graphRef} terminology={terminology} />}
            {activePanel === 'segments' && (
              <SegmentsPanel segmentsData={segments} terminology={terminology} />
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
            {datasetName && (
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-terra/10 text-terra text-[10px] font-data font-bold tracking-wider uppercase">
                {datasetName.length > 25 ? datasetName.slice(0, 25) + '…' : datasetName}
              </span>
            )}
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
                <div className="font-data text-sm font-semibold text-ink">
                  {clusters?.node_count ? <AnimatedCounter value={clusters.node_count} duration={1.5} /> : '—'}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-muted uppercase tracking-wider font-body">Edges</div>
                <div className="font-data text-sm font-semibold text-ink">
                  {clusters?.edge_count ? <AnimatedCounter value={clusters.edge_count} duration={1.5} /> : '—'}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-muted uppercase tracking-wider font-body">Density</div>
                <div className="font-data text-sm font-semibold text-ink">
                  {clusters?.network_density ? <AnimatedCounter value={clusters.network_density} duration={1.5} /> : '—'}
                </div>
              </div>
            </div>
            <button
              onClick={() => setGraphTheme(t => t === 'light' ? 'dark' : 'light')}
              className="flex items-center justify-center p-1.5 rounded-md border border-border text-muted hover:bg-raised transition-colors mr-2"
              title="Toggle Graph Theme"
            >
              {graphTheme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
            </button>

            <button
              onClick={touring ? stopTour : startTour}
              className={`flex items-center gap-1.5 text-xs ${touring ? 'bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-md font-semibold transition-colors' : 'btn-terra'}`}
            >
              {touring ? <><Square size={12} /> Stop</> : <><Play size={12} /> Tour</>}
            </button>
          </div>
        </header>

        {/* Graph Canvas */}
        <div className="flex-1 relative overflow-hidden">
          <NetworkGraph ref={graphRef} onNodeClick={handleNodeClick} quarter={activeQuarter} theme={graphTheme} dataVersion={dataVersion} />

          {/* Timeline Slider */}
          <TimelineSlider 
            activeQuarter={activeQuarter} 
            onQuarterChange={(q) => setActiveQuarter(q)} 
          />

          {/* Right-side Inspector (hidden during tour) */}
          <AnimatePresence>
            {selectedNode && !touring && (
              <InspectorPanel
                node={selectedNode}
                segments={segments}
                terminology={terminology}
                onClose={() => setSelectedNode(null)}
              />
            )}
          </AnimatePresence>

          {/* Tour Overlay (replaces inspector during tour) */}
          <AnimatePresence>
            {touring && tourNodes[tourStep] && (
              <TourOverlay
                node={tourNodes[tourStep]}
                step={tourStep}
                total={tourNodes.length}
                onNext={advanceTour}
                onStop={stopTour}
              />
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  )
}
export default App
