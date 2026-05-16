import { useState, useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import CytoscapeComponent from 'react-cytoscapejs';
import cytoscape from 'cytoscape';
import fcose from 'cytoscape-fcose';

// Register the fcose layout extension once
cytoscape.use(fcose);

const LIGHT_COLORS = {
  hub: '#3B82F6', hubBorder: '#2563EB',
  bridge: '#0D9488', bridgeBorder: '#0F766E',
  community: '#D97706', commBorder: '#B45309',
  transactional: '#94A3B8', transBorder: '#64748B',
  edgeBase: '#CBD5E1', edgeStrong: '#0F172A',
  labelLight: '#FFFFFF', labelDark: '#0F172A',
};

const DARK_COLORS = {
  hub: '#3B82F6', hubBorder: '#60A5FA',
  bridge: '#0D9488', bridgeBorder: '#2DD4BF',
  community: '#D97706', commBorder: '#FBBF24',
  transactional: '#64748B', transBorder: '#94A3B8',
  edgeBase: 'rgba(255,255,255,0.15)', edgeStrong: 'rgba(255,255,255,0.50)',
  labelLight: '#FFFFFF', labelDark: 'rgba(255,255,255,0.75)',
};

const getConcentricLevel = (node) => {
  const type = node.data('type');
  if (type === 'hub') return 4;
  if (type === 'bridge') return 3;
  if (type === 'community') return 2;
  return 1;
};

const lightLayoutConfig = {
  name: 'concentric',
  concentric: getConcentricLevel,
  levelWidth: () => 1,
  padding: 80,
  minNodeSpacing: 60,
  animate: true,
  animationDuration: 800,
  animationEasing: 'ease-out-cubic'
};

const darkLayoutConfig = {
  name: 'fcose',
  quality: 'proof',
  animate: true,
  animationDuration: 800,
  animationEasing: 'ease-out-cubic',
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

const getStylesheet = (theme) => {
  const C = theme === 'light' ? LIGHT_COLORS : DARK_COLORS;

  const edgeStyleLight = {
    'width': function (ele) {
      const w = ele.data('weight') || 1;
      return Math.max(0.5, Math.log10(w + 1) * 1.8);
    },
    'line-color': function (ele) {
      const w = ele.data('weight') || 1;
      if (w > 8) return '#334155';
      if (w > 3) return '#64748B';
      return '#CBD5E1';
    },
    'curve-style': 'unbundled-bezier',
    'control-point-distances': 40,
    'control-point-weights': 0.5,
    'opacity': 0.8,
    'transition-property': 'opacity, line-color, width',
    'transition-duration': '0.25s',
  };

  const edgeStyleDark = {
    'width': function (ele) { return Math.max(0.5, ele.data('weight') * 0.8); },
    'line-color': C.edgeBase,
    'curve-style': 'bezier', // Or unbundled-bezier, let's stick to simple bezier for dark mode classic look
    'opacity': 0.8,
    'transition-property': 'opacity, line-color, width',
    'transition-duration': '0.25s',
  };

  return [
    {
      selector: 'node',
      style: {
        'label': 'data(label)',
        'color': C.labelDark,
        'font-family': '"IBM Plex Mono", monospace',
        'font-size': '10px',
        'font-weight': '600',
        'text-transform': 'uppercase',
        'text-wrap': 'wrap',
        'text-max-width': '80px',
        'text-valign': 'bottom',
        'text-halign': 'center',
        'text-margin-y': 6,
        'text-outline-width': 0,
        'background-color': C.transactional,
        'border-width': 1.5,
        'border-color': C.transBorder,
        'width': 'data(size)',
        'height': 'data(size)',
        'transition-property': 'opacity, border-width, box-shadow',
        'transition-duration': '0.25s',
      }
    },
    {
      selector: 'node[type = "hub"]',
      style: {
        'background-color': C.hub,
        'border-color': C.hubBorder,
        'border-width': 2,
        'font-size': '12px',
        'color': C.labelLight,
        'text-valign': 'center',
        'text-margin-y': 0,
        'shadow-blur': theme === 'light' ? 0 : 30, // Pulse underlay handles it in light
        'shadow-color': C.hub,
        'shadow-opacity': theme === 'light' ? 0 : 0.6,
      }
    },
    {
      selector: 'node[type = "bridge"]',
      style: {
        'background-color': C.bridge,
        'border-color': C.bridgeBorder,
        'border-width': 2,
      }
    },
    {
      selector: 'node[type = "community"]',
      style: {
        'background-color': C.community,
        'border-color': C.commBorder,
        'border-width': 2,
      }
    },
    {
      selector: 'node[type = "transactional"]',
      style: {
        'background-color': C.transactional,
        'border-color': C.transBorder,
        'font-size': '8px',
      }
    },
    {
      selector: 'edge',
      style: theme === 'light' ? edgeStyleLight : edgeStyleDark
    },
    {
      // Thicker dashed edges only between connected Hubs (only applied in light mode via class)
      selector: 'edge.hub-edge',
      style: {
        'line-style': 'dashed',
        'line-dash-pattern': [8, 4],
        'label': function (ele) { return ele.data('co_purchase_count') + ' co-purchases'; },
        'font-size': '8px',
        'font-family': '"IBM Plex Mono", monospace',
        'color': '#0F172A',
        'text-background-color': '#F8FAFC',
        'text-background-opacity': 0.9,
        'text-background-padding': '3px',
        'text-background-shape': 'roundrectangle',
        'text-border-radius': 4,
        'edge-text-rotation': 'autorotate',
      }
    },
    { selector: '.dimmed', style: { 'opacity': 0.1 } },
    { selector: '.highlighted', style: { 'opacity': 1 } },
    { selector: 'node.highlighted', style: { 'border-width': 4 } },
    {
      selector: 'edge.highlighted',
      style: {
        'line-color': C.edgeStrong,
        'width': function (ele) { return Math.max(1.5, ele.data('weight') * 0.4); },
        'opacity': 1,
        'line-style': 'solid', // Solid on hover
      }
    },
    // Tour spotlight
    {
      selector: '.tour-focus',
      style: {
        'border-width': 6,
        'border-color': '#FBBF24',
        'opacity': 1,
      }
    },
    { selector: '.recommend-source', style: { 'border-color': '#06B6D4', 'border-width': 5, 'background-color': C.hub } },
    { selector: '.recommend-target', style: { 'background-color': '#06B6D4', 'border-color': '#22D3EE', 'border-width': 3 } },
    { selector: '.recommend-edge', style: { 'line-color': '#06B6D4', 'opacity': 1, 'width': 4 } },
  ];
};

const NetworkGraph = forwardRef(({ onNodeClick, quarter, theme = 'light', dataVersion = 0 }, ref) => {
  const [elements, setElements] = useState([]);
  const onNodeClickRef = useRef(onNodeClick);
  onNodeClickRef.current = onNodeClick;
  const themeRef = useRef(theme);
  themeRef.current = theme;

  // Expose the cy instance to parent via ref
  const cyInstanceRef = useRef(null);
  useImperativeHandle(ref, () => ({
    getCy: () => cyInstanceRef.current,
  }));

  const startPulse = (cy, currentTheme) => {
    if (cy._pulseInterval) {
      clearInterval(cy._pulseInterval);
    }

    // Clear old underlays
    cy.nodes().style({ 'underlay-padding': 0, 'underlay-opacity': 0 });

    if (currentTheme === 'light') {
      const hubsAndComms = cy.nodes().filter(n => n.data('type') === 'hub' || n.data('type') === 'community');
      hubsAndComms.forEach(node => node.style({ 'underlay-padding': 0, 'underlay-opacity': 0.8, 'border-width': 2 }));

      const runPulse = () => {
        hubsAndComms.forEach((node, i) => {
          setTimeout(() => {
            if (!cy.container()) return;
            const isHub = node.data('type') === 'hub';
            node.style({ 'underlay-color': isHub ? '#1E3A8A' : '#EA580C', 'underlay-shape': 'ellipse' });
            node.animate({
              style: { 'underlay-padding': isHub ? 35 : 20, 'underlay-opacity': 0.01 }
            }, {
              duration: 1200, easing: 'ease-out-cubic', complete: () => {
                node.style({ 'underlay-padding': 0, 'underlay-opacity': 0.8 });
              }
            });
          }, i * 150);
        });
      };
      runPulse();
      cy._pulseInterval = setInterval(runPulse, 2500);
    } else {
      const hubs = cy.nodes().filter(n => n.data('type') === 'hub');
      const topHubs = hubs.sort((a, b) => (parseFloat(b.data('betweenness')) || 0) - (parseFloat(a.data('betweenness')) || 0)).slice(0, 3);
      topHubs.forEach(hub => { hub._pulseBase = 2; });

      const runPulse = () => {
        topHubs.forEach((hub, i) => {
          setTimeout(() => {
            if (!cy.container()) return;
            const base = hub._pulseBase || 2;
            hub.animate({ style: { 'border-width': base + 6, 'border-opacity': 0.6 } }, {
              duration: 800, easing: 'ease-out-sine', complete: () => {
                hub.animate({ style: { 'border-width': base, 'border-opacity': 1 } }, { duration: 800, easing: 'ease-in-sine' });
              }
            });
          }, i * 200);
        });
      };
      runPulse();
      cy._pulseInterval = setInterval(runPulse, 3000);
    }
  };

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

        // If it's not the initial load, re-run layout
        const cy = cyInstanceRef.current;
        if (cy && cy._tdeBound) {
          applyThemeConfigs(cy, themeRef.current);
          cy.layout(themeRef.current === 'light' ? lightLayoutConfig : darkLayoutConfig).run();
        }
      })
      .catch(err => console.error("Error fetching network:", err));
  }, [quarter, dataVersion]);

  // Handle Theme Change Dynamically
  useEffect(() => {
    const cy = cyInstanceRef.current;
    if (cy && cy._tdeBound && elements.length > 0) {
      applyThemeConfigs(cy, theme);
      cy.layout(theme === 'light' ? lightLayoutConfig : darkLayoutConfig).run();
      startPulse(cy, theme);
    }
  }, [theme, elements.length]);

  const applyThemeConfigs = (cy, currentTheme) => {
    cy.style(getStylesheet(currentTheme));
    if (currentTheme === 'light') {
      cy.edges().forEach(e => {
        if (e.source().data('type') === 'hub' && e.target().data('type') === 'hub') {
          e.addClass('hub-edge');
        }
      });
    } else {
      cy.edges().removeClass('hub-edge');
    }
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

    // === ENTRANCE ANIMATION ===
    cy.elements().style('opacity', 0);
    cy.nodes().style({ 'width': 1, 'height': 1 });

    const waitForLayout = () => {
      const firstNode = cy.nodes()[0];
      if (!firstNode || (firstNode.position().x === 0 && firstNode.position().y === 0)) {
        setTimeout(waitForLayout, 50);
        return;
      }
      runEntranceAnimation(cy);
    };
    setTimeout(waitForLayout, 100);
  };

  const runEntranceAnimation = (cy) => {
    const typePriority = { hub: 0, bridge: 1, community: 2, transactional: 3 };
    const sortedNodes = cy.nodes().sort((a, b) => {
      const pA = typePriority[a.data('type')] ?? 3;
      const pB = typePriority[b.data('type')] ?? 3;
      return pA - pB;
    });

    const staggerDelay = 80;
    const nodeAnimDuration = 800;

    applyThemeConfigs(cy, themeRef.current);

    sortedNodes.forEach((node, index) => {
      const targetSize = node.data('size') || 30;
      setTimeout(() => {
        node.animate({
          style: { 'opacity': 1, 'width': targetSize, 'height': targetSize },
        }, { duration: nodeAnimDuration, easing: 'ease-out-cubic' });
      }, index * staggerDelay);
    });

    const totalNodeTime = sortedNodes.length * staggerDelay + nodeAnimDuration;
    setTimeout(() => {
      cy.edges().forEach((edge, i) => {
        setTimeout(() => {
          edge.animate({ style: { 'opacity': 0.7 } }, { duration: 600, easing: 'ease-in-sine' });
        }, i * 30);
      });
    }, totalNodeTime);

    const pulseStart = totalNodeTime + (cy.edges().length * 15) + 400;
    setTimeout(() => {
      startPulse(cy, themeRef.current);
    }, pulseStart);
  };

  useEffect(() => {
    return () => {
      if (cyInstanceRef.current?._pulseInterval) {
        clearInterval(cyInstanceRef.current._pulseInterval);
      }
    };
  }, []);

  const C = theme === 'light' ? LIGHT_COLORS : DARK_COLORS;

  return (
    <div className={`w-full h-full relative ${theme === 'dark' ? 'bg-[#1C1917] canvas-dots-dark' : 'bg-shell canvas-dots-light'}`}>
      {/* Legend */}
      <div className={`absolute top-4 right-4 z-10 backdrop-blur-sm border p-3 flex flex-col gap-2 rounded-md ${theme === 'dark' ? 'bg-[#1C1917]/80 border-white/10' : 'bg-shell/80 border-border'}`}>
        {[
          { color: C.hub, label: 'Hub' },
          { color: C.bridge, label: 'Bridge' },
          { color: C.community, label: 'Community' },
          { color: C.transactional, label: 'Transactional' },
        ].map(item => (
          <div key={item.label} className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
            <span className={`text-[10px] font-body font-medium tracking-wider uppercase ${theme === 'dark' ? 'text-white/60' : 'text-ink'}`}>
              {item.label}
            </span>
          </div>
        ))}
      </div>

      {elements.length > 0 && (
        <CytoscapeComponent
          elements={elements}
          stylesheet={getStylesheet(theme)}
          className="w-full h-full"
          cy={handleCy}
          layout={theme === 'light' ? lightLayoutConfig : darkLayoutConfig}
        />
      )}

      {/* Empty state */}
      {elements.length === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-[5]">
          <div className={`text-center max-w-md px-8 ${theme === 'dark' ? '' : ''}`}>
            <svg className={`w-16 h-16 mx-auto mb-4 ${theme === 'dark' ? 'text-white/20' : 'text-slate-300'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
            <h3 className={`font-editorial font-bold text-lg mb-2 ${theme === 'dark' ? 'text-white/50' : 'text-slate-400'}`}>No Network Data</h3>
            <p className={`text-sm font-body leading-relaxed ${theme === 'dark' ? 'text-white/30' : 'text-slate-400'}`}>
              {quarter ? `There is no relationship data available specifically for the time period ${quarter.replace('-', ' ')}. Try expanding your view to All Time or select a different period.` : 'Upload a dataset to visualize relationships. Select a domain, download a sample CSV, and upload it to see the topological network come to life.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
});

NetworkGraph.displayName = 'NetworkGraph';

export default NetworkGraph;
