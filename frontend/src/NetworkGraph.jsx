import { useState, useEffect } from 'react';
import CytoscapeComponent from 'react-cytoscapejs';

const NetworkGraph = ({ onNodeClick }) => {
  const [elements, setElements] = useState([]);

  useEffect(() => {
    fetch('http://localhost:8000/api/network')
      .then(res => res.json())
      .then(data => {
        const cytoscapeElements = [
          ...data.nodes.map(n => ({ data: n.data })),
          ...data.edges.map(e => ({ data: e.data }))
        ];
        setElements(cytoscapeElements);
      })
      .catch(err => console.error("Error fetching network:", err));
  }, []);

  // Clean Industrial Aesthetic
  const stylesheet = [
    {
      selector: 'node',
      style: {
        'label': 'data(label)',
        'color': '#18181B', // Dark Slate
        'font-family': '"IBM Plex Mono", monospace',
        'font-size': '10px',
        'font-weight': '600',
        'text-valign': 'bottom',
        'text-halign': 'center',
        'text-margin-y': '6px',
        'background-color': '#E4E4E7', // Light border color
        'border-width': 1,
        'border-color': '#A1A1AA' // Gray-400
      }
    },
    {
      selector: 'node[type = "hub"]',
      style: {
        'background-color': '#3B82F6', // Corporate blue
        'border-color': '#1D4ED8',
        'border-width': 2,
        'width': 45,
        'height': 45,
        'font-size': '12px',
      }
    },
    {
      selector: 'node[type = "bridge"]',
      style: {
        'background-color': '#10B981', // Clean green
        'border-color': '#047857',
        'border-width': 2,
        'width': 35,
        'height': 35,
      }
    },
    {
      selector: 'node[type = "community"]',
      style: {
        'background-color': '#F59E0B', // Amber
        'border-color': '#B45309',
        'border-width': 2,
        'width': 40,
        'height': 40,
      }
    },
    {
      selector: 'node[type = "transactional"]',
      style: {
        'background-color': '#FAFAFA',
        'border-color': '#D4D4D8',
        'width': 20,
        'height': 20,
        'label': '' // hide label to reduce clutter
      }
    },
    {
      selector: 'node:hover',
      style: {
        'border-width': 4,
        'border-color': '#18181B',
        'cursor': 'pointer'
      }
    },
    {
      selector: 'edge',
      style: {
        'width': 'data(weight)',
        'line-color': '#E4E4E7', // very subtle gray edges
        'curve-style': 'bezier',
        'opacity': 0.6
      }
    }
  ];

  return (
    <div className="w-full h-full relative">
      <div className="absolute top-4 right-4 z-10 bg-white border border-neutral-200 shadow-sm p-3 flex flex-col gap-2 rounded-sm">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-[#3B82F6]"></div>
          <span className="text-xs font-mono font-medium text-neutral-700">Hub Node</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-[#10B981]"></div>
          <span className="text-xs font-mono font-medium text-neutral-700">Bridge Node</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-[#F59E0B]"></div>
          <span className="text-xs font-mono font-medium text-neutral-700">Community</span>
        </div>
      </div>

      <CytoscapeComponent
        elements={elements}
        stylesheet={stylesheet}
        className="w-full h-full"
        cy={(cy) => {
          cy.on('tap', 'node', function(evt){
            var node = evt.target;
            if (onNodeClick) onNodeClick(node.data());
          });
        }}
        layout={{
          name: 'cose',
          idealEdgeLength: 100,
          nodeOverlap: 20,
          refresh: 20,
          fit: true,
          padding: 30,
          randomize: false,
          componentSpacing: 100,
          nodeRepulsion: 400000,
          edgeElasticity: 100,
          nestingFactor: 5,
          gravity: 80,
          numIter: 1000,
          initialTemp: 200,
          coolingFactor: 0.95,
          minTemp: 1.0,
          animate: true
        }}
      />
    </div>
  );
};

export default NetworkGraph;
