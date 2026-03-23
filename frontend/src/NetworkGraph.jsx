import { useState, useEffect } from 'react';
import CytoscapeComponent from 'react-cytoscapejs';

const NetworkGraph = () => {
  const [elements, setElements] = useState([]);

  useEffect(() => {
    fetch('http://localhost:8000/api/network')
      .then(res => res.json())
      .then(data => {
        // Transform backend response into cytoscape elements format
        const cytoscapeElements = [
          ...data.nodes.map(n => ({ data: n.data })),
          ...data.edges.map(e => ({ data: e.data }))
        ];
        setElements(cytoscapeElements);
      })
      .catch(err => console.error("Error fetching network:", err));
  }, []);

  // UI styling based on "Command Center" aesthetic
  const stylesheet = [
    {
      selector: 'node',
      style: {
        'label': 'data(label)',
        'color': '#fff',
        'font-family': 'JetBrains Mono, monospace',
        'font-size': '10px',
        'text-valign': 'center',
        'text-halign': 'center',
        // Default color if type isn't matched
        'background-color': '#1F2937',
        'border-width': 2,
        'border-color': '#374151'
      }
    },
    {
      selector: 'node[type = "hub"]',
      style: {
        'background-color': '#22D3EE', // Primary
        'width': 60,
        'height': 60,
        // Simulate a glow using underlay
        'underlay-color': '#22D3EE',
        'underlay-padding': 10,
        'underlay-opacity': 0.3,
        'underlay-shape': 'ellipse',
        'font-size': '12px',
        'font-weight': 'bold'
      }
    },
    {
      selector: 'node[type = "bridge"]',
      style: {
        'background-color': '#F472B6', // Secondary
        'width': 45,
        'height': 45,
        'underlay-color': '#F472B6',
        'underlay-padding': 8,
        'underlay-opacity': 0.3,
        'underlay-shape': 'ellipse'
      }
    },
    {
      selector: 'node[type = "community"]',
      style: {
        'background-color': '#34D399', // Tertiary
        'width': 50,
        'height': 50,
        'underlay-color': '#34D399',
        'underlay-padding': 8,
        'underlay-opacity': 0.2,
        'underlay-shape': 'ellipse'
      }
    },
    {
      selector: 'node[type = "transactional"]',
      style: {
        'background-color': '#111827',
        'border-color': '#22D3EE',
        'border-opacity': 0.5,
        'border-width': 2,
        'width': 35,
        'height': 35,
        'label': '' // hide label to reduce clutter
      }
    },
    {
      selector: 'node:hover',
      style: {
        'underlay-opacity': 0.8,
        'transition-property': 'underlay-opacity',
        'transition-duration': '0.2s',
        'cursor': 'pointer'
      }
    },
    {
      selector: 'edge',
      style: {
        'width': 'data(weight)',
        'line-color': 'rgba(255, 255, 255, 0.1)',
        'curve-style': 'bezier',
        'target-arrow-shape': 'none'
      }
    }
  ];

  return (
    <div className="w-full h-full relative">
      <div className="absolute top-4 right-4 z-10 glass-panel p-3 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-primary shadow-[0_0_8px_rgba(34,211,238,0.6)]"></div>
          <span className="text-xs font-mono">Hub Node</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-secondary shadow-[0_0_8px_rgba(244,114,182,0.6)]"></div>
          <span className="text-xs font-mono">Bridge Node</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-tertiary shadow-[0_0_8px_rgba(52,211,153,0.6)]"></div>
          <span className="text-xs font-mono">Community</span>
        </div>
      </div>

      <CytoscapeComponent
        elements={elements}
        stylesheet={stylesheet}
        className="w-full h-full"
        layout={{
          name: 'concentric',
          fit: true,
          padding: 50,
          startAngle: 3 / 2 * Math.PI,
          sweep: undefined,
          clockwise: true,
          equidistant: false,
          minNodeSpacing: 50,
          boundingBox: undefined,
          avoidOverlap: true,
          nodeDimensionsIncludeLabels: false,
          concentric: function (node) {
            // Place hubs in center, bridges next, transactional outer
            if (node.data('type') === 'hub') return 3;
            if (node.data('type') === 'community') return 2;
            if (node.data('type') === 'bridge') return 1;
            return 0; // transactional on outermost
          },
          levelWidth: function (nodes) {
            return 1;
          },
          animate: true,
          animationDuration: 500
        }}
      />
    </div>
  );
};

export default NetworkGraph;
