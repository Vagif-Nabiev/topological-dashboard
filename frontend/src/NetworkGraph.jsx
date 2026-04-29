import { useState, useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import CytoscapeComponent from 'react-cytoscapejs';
import cytoscape from 'cytoscape';
import fcose from 'cytoscape-fcose';

// Register the fcose layout extension once
cytoscape.use(fcose);

const COLORS = {
  hub: '#3B82F6',
  hubBorder: '#60A5FA',
  bridge: '#0D9488',
  bridgeBorder: '#2DD4BF',
  community: '#D97706',
  commBorder: '#FBBF24',
  transactional: '#64748B',
  transBorder: '#94A3B8',
  edgeBase: 'rgba(255,255,255,0.15)',
  edgeStrong: 'rgba(255,255,255,0.50)',
  label: 'rgba(255,255,255,0.75)',
};

const NetworkGraph = forwardRef(({ onNodeClick, quarter }, ref) => {
  const [elements, setElements] = useState([]);
  const onNodeClickRef = useRef(onNodeClick);
  onNodeClickRef.current = onNodeClick;

  // Expose the cy instance to parent via ref
  const cyInstanceRef = useRef(null);
  useImperativeHandle(ref, () => ({
    getCy: () => cyInstanceRef.current,
  }));

  useEffect(() => {
    const url = quarter
      ? `http://localhost:8000/api/network?quarter=${quarter}`
      : 'http://localhost:8000/api/network';
      
    fetch(url)
      .then(res => res.json())
      .then(data => {
        const cytoscapeElements = [
          ...data.nodes.map(n => ({ data: n.data })),
          ...data.edges.map(e => ({ data: e.data }))
        ];
        setElements(cytoscapeElements);
        
        // If it's not the initial load (we already bound events), re-run layout explicitly
        const cy = cyInstanceRef.current;
        if (cy && cy._tdeBound) {
          cy.layout({
            name: 'fcose',
            animate: true,
            animationDuration: 800,
            randomize: false,
            fit: true,
            padding: 50,
            nodeSeparation: 120,
            idealEdgeLength: 140,
            edgeElasticity: 0.1,
            nodeRepulsion: 8500,
            gravity: 0.3,
          }).run();
        }
      })
      .catch(err => console.error("Error fetching network:", err));
  }, [quarter]);

  const stylesheet = [
    {
      selector: 'node',
      style: {
        'label': 'data(label)',
        'color': COLORS.label,
        'font-family': '"IBM Plex Mono", monospace',
        'font-size': '9px',
        'font-weight': '600',
        'text-transform': 'uppercase',
        'text-wrap': 'wrap',
        'text-max-width': '70px',
        'text-valign': 'bottom',
        'text-halign': 'center',
        'text-margin-y': 8,
        'text-outline-color': '#1C1917',
        'text-outline-width': 2,
        'background-color': COLORS.transactional,
        'border-width': 1.5,
        'border-color': COLORS.transBorder,
        'width': 'data(size)',
        'height': 'data(size)',
        'transition-property': 'opacity, border-width',
        'transition-duration': '0.25s',
      }
    },
    {
      selector: 'node[type = "hub"]',
      style: {
        'background-color': COLORS.hub,
        'border-color': COLORS.hubBorder,
        'border-width': 2.5,
        'font-size': '11px',
        'text-outline-width': 3,
      }
    },
    {
      selector: 'node[type = "bridge"]',
      style: {
        'background-color': COLORS.bridge,
        'border-color': COLORS.bridgeBorder,
        'border-width': 2,
        'font-size': '10px',
      }
    },
    {
      selector: 'node[type = "community"]',
      style: {
        'background-color': COLORS.community,
        'border-color': COLORS.commBorder,
        'border-width': 2,
        'font-size': '10px',
      }
    },
    {
      selector: 'node[type = "transactional"]',
      style: {
        'background-color': COLORS.transactional,
        'border-color': COLORS.transBorder,
        'font-size': '8px',
        'text-opacity': 0.5,
      }
    },
    {
      selector: 'edge',
      style: {
        'width': function (ele) {
          return Math.max(0.5, ele.data('weight') * 0.8);
        },
        'line-color': COLORS.edgeBase,
        'curve-style': 'bezier',
        'opacity': 0.7,
        'transition-property': 'opacity, line-color, width',
        'transition-duration': '0.25s',
      }
    },
    { selector: '.dimmed', style: { 'opacity': 0.08 } },
    { selector: '.highlighted', style: { 'opacity': 1 } },
    { selector: 'node.highlighted', style: { 'border-width': 4 } },
    {
      selector: 'edge.highlighted',
      style: {
        'line-color': COLORS.edgeStrong,
        'width': function (ele) { return Math.max(2, ele.data('weight') * 1.2); },
        'opacity': 1,
      }
    },
    // Tour spotlight: focal node gets a bright glow ring
    {
      selector: '.tour-focus',
      style: {
        'border-width': 6,
        'border-color': '#FBBF24',
        'opacity': 1,
      }
    },
    { selector: '.recommend-source', style: { 'border-color': '#06B6D4', 'border-width': 5, 'background-color': COLORS.hub } },
    { selector: '.recommend-target', style: { 'background-color': '#06B6D4', 'border-color': '#22D3EE', 'border-width': 3 } },
    { selector: '.recommend-edge', style: { 'line-color': '#06B6D4', 'opacity': 1, 'width': 4 } },
  ];

  const layoutConfig = {
    name: 'fcose',
    quality: 'proof',
    animate: false,
    randomize: true,
    fit: true,
    padding: 50,
    nodeSeparation: 120,
    idealEdgeLength: 140,
    edgeElasticity: 0.1,
    nodeRepulsion: 8500,
    gravity: 0.3,
    gravityRange: 1.8,
    numIter: 2500,
    tile: true,
  };

  const handleCy = (cy) => {
    cyInstanceRef.current = cy;

    if (cy._tdeBound) return;
    cy._tdeBound = true;

    cy.on('tap', 'node', function (evt) {
      const data = evt.target.data();
      if (onNodeClickRef.current) onNodeClickRef.current(data);
    });

    cy.on('tap', function (evt) {
      if (evt.target === cy) {
        if (onNodeClickRef.current) onNodeClickRef.current(null);
        cy.elements().removeClass('dimmed highlighted tour-focus');
      }
    });

    cy.on('mouseover', 'node', function (evt) {
      const node = evt.target;
      const neighborhood = node.neighborhood().add(node);
      cy.elements().not(neighborhood).addClass('dimmed');
      neighborhood.addClass('highlighted');
    });

    cy.on('mouseout', 'node', function () {
      cy.elements().removeClass('dimmed highlighted');
    });

    // === ENTRANCE ANIMATION (Phase 3A) ===
    // Hide everything immediately, then reveal after layout positions are computed
    cy.elements().style('opacity', 0);
    cy.nodes().style({ 'width': 1, 'height': 1 });

    // Poll until nodes have valid positions (meaning fcose layout finished)
    const waitForLayout = () => {
      const firstNode = cy.nodes()[0];
      if (!firstNode || (firstNode.position().x === 0 && firstNode.position().y === 0)) {
        // Layout hasn't finished yet — wait and retry
        setTimeout(waitForLayout, 50);
        return;
      }

      // Layout is done — run the entrance sequence
      runEntranceAnimation(cy);
    };
    setTimeout(waitForLayout, 100);
  };

  // Entrance animation sequence (extracted so it's callable)
  const runEntranceAnimation = (cy) => {
    // 1. Sort nodes by type priority: hub first, then bridge, community, transactional
    const typePriority = { hub: 0, bridge: 1, community: 2, transactional: 3 };
    const sortedNodes = cy.nodes().sort((a, b) => {
      const pA = typePriority[a.data('type')] ?? 3;
      const pB = typePriority[b.data('type')] ?? 3;
      return pA - pB;
    });

    // 2. Stagger-animate nodes in
    const staggerDelay = 80; // ms between each node
    const nodeAnimDuration = 800; // ms per node animation

    sortedNodes.forEach((node, index) => {
      const targetSize = node.data('size') || 30;
      setTimeout(() => {
        node.animate({
          style: { 'opacity': 1, 'width': targetSize, 'height': targetSize },
        }, {
          duration: nodeAnimDuration,
          easing: 'ease-out-cubic',
        });
      }, index * staggerDelay);
    });

    // 3. After all nodes appear, draw edges in
    const totalNodeTime = sortedNodes.length * staggerDelay + nodeAnimDuration;
    setTimeout(() => {
      cy.edges().forEach((edge, i) => {
        setTimeout(() => {
          edge.animate({
            style: { 'opacity': 0.7 },
          }, {
            duration: 600,
            easing: 'ease-in-sine',
          });
        }, i * 30); // 30ms stagger per edge
      });
    }, totalNodeTime);

    // === HUB PULSE EFFECT (Phase 3B) ===
    // After entrance completes, start pulse on top 3 betweenness hubs
    const pulseStart = totalNodeTime + (cy.edges().length * 15) + 400;
    setTimeout(() => {
      const hubs = cy.nodes().filter(n => n.data('type') === 'hub');
      const topHubs = hubs.sort((a, b) => {
        return (parseFloat(b.data('betweenness')) || 0) - (parseFloat(a.data('betweenness')) || 0);
      }).slice(0, 3);

      // Store original border widths
      topHubs.forEach(hub => {
        hub._pulseBase = parseFloat(hub.style('border-width')) || 2.5;
      });

      // Recurring pulse animation
      const runPulse = () => {
        topHubs.forEach((hub, i) => {
          setTimeout(() => {
            if (!cy.container()) return; // bail if unmounted
            const base = hub._pulseBase || 2.5;
            // Expand
            hub.animate({
              style: { 'border-width': base + 6, 'border-opacity': 0.6 },
            }, {
              duration: 800,
              easing: 'ease-out-sine',
              complete: () => {
                // Contract back
                hub.animate({
                  style: { 'border-width': base, 'border-opacity': 1 },
                }, {
                  duration: 800,
                  easing: 'ease-in-sine',
                });
              }
            });
          }, i * 200); // slight offset between the 3 hubs
        });
      };

      // Run first pulse, then repeat every 3 seconds
      runPulse();
      cy._pulseInterval = setInterval(runPulse, 3000);
    }, pulseStart);
  };

  // Cleanup pulse interval on unmount
  useEffect(() => {
    return () => {
      if (cyInstanceRef.current?._pulseInterval) {
        clearInterval(cyInstanceRef.current._pulseInterval);
      }
    };
  }, []);

  return (
    <div className="w-full h-full relative bg-canvas canvas-dots">
      {/* Legend */}
      <div className="absolute top-4 right-4 z-10 bg-canvas/80 backdrop-blur-sm border border-white/10 p-3 flex flex-col gap-2 rounded-md">
        {[
          { color: COLORS.hub, label: 'Hub' },
          { color: COLORS.bridge, label: 'Bridge' },
          { color: COLORS.community, label: 'Community' },
          { color: COLORS.transactional, label: 'Transactional' },
        ].map(item => (
          <div key={item.label} className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }}></div>
            <span className="text-[10px] font-data font-semibold text-white/60 uppercase tracking-wider">{item.label}</span>
          </div>
        ))}
      </div>

      {elements.length > 0 && (
        <CytoscapeComponent
          elements={elements}
          stylesheet={stylesheet}
          className="w-full h-full"
          cy={handleCy}
          layout={layoutConfig}
        />
      )}
    </div>
  );
});

NetworkGraph.displayName = 'NetworkGraph';

export default NetworkGraph;
