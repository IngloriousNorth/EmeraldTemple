function initializeGraph() {
    if (TEMPEST.pageREC() === "sources" && TEMPEST.paramREC().search) {
        $.post("/graph_search", TEMPEST.paramREC(), function(data) {
            graph(data);
        });
    } else if (TEMPEST.pageREC() === "node") {
        $.post("/node_graph/" + TEMPEST.paramREC().label, { uuid: TEMPEST.paramREC().uuid }, function(data) {
            graph(data);
        });
    }
}

function graph(data) {
    nodeUUIDs = [];
    renewObelisk();

    var titles = [];
    if (TEMPEST.paramREC() && TEMPEST.paramREC().title) {
        let cleanedTitleStr = remove_stopwords(decodeEntities(decodeEntities(TEMPEST.paramREC().title)));
        titles = cleanedTitleStr.split(" ").filter(t => t.length > 0).map(t => t.trim().toLowerCase().replace(/\s/g, '').replace(/[!,:]/g, ""));
    }

    var classes = [];
    if (TEMPEST.paramREC() && TEMPEST.paramREC().classes) {
        try {
            classes = JSON.parse(decodeEntities(decodeEntities(TEMPEST.paramREC().classes))).split(",");
            classes = classes.map(c => decodeEntities(decodeEntities(c.trim().toLowerCase())).replace(/\s/g, ''));
        } catch (e) { classes = []; }
    }

    var publishers = [];
    if (TEMPEST.paramREC() && TEMPEST.paramREC().publisher) {
        let cleanedPubStr = remove_publisher_stopwords(decodeEntities(decodeEntities(TEMPEST.paramREC().publisher)));
        publishers = cleanedPubStr.split(" ").filter(p => p.length > 0).map(t => t.trim().toLowerCase().replace(/\s/g, '').replace(/[!,:]/g, ""));
    }

    const addedNodeIds = new Set();

    const addUniqueNode = (field) => {
        if (!field) return;
        if (Array.isArray(field)) {
            field.forEach(item => addUniqueNode(item));
            return;
        }

        if (typeof field === 'object' && !field.properties && !field.labels) {
            Object.values(field).forEach(item => addUniqueNode(item));
            return;
        }

        if (!field.properties) return;

        let isHieroglyph = field.labels && field.labels.includes("Hieroglyph");
        let id = field.properties.uuid;
        if (!id) return;

        if (!addedNodeIds.has(id)) {
            addedNodeIds.add(id);
            let label = (field.labels && field.labels.length > 0) ? field.labels[0] : "";
            let rawName = decodeEntities(decodeEntities(field.properties.name || ""));

            if (isHieroglyph) {
                let tempDiv = document.createElement('div');
                tempDiv.innerHTML = field.properties.html_entity || "";
                let glyphSymbol = tempDiv.textContent || tempDiv.innerText || rawName;

                Obelisk.nodes.push({
                    id: id,
                    group: "Hieroglyph",
                    html_entity: glyphSymbol,
                    name: field.properties.name,
                    count: 0,
                    color: "darkgoldenrod",
                    val: 4
                });
            } else if (label === "Source") {
                nodeUUIDs.push(id);
                var isMatch = (TEMPEST.pageREC() === "torrents") ? titles.some(t => rawName.toLowerCase().includes(t)) : (id === TEMPEST.paramREC().uuid);
                Obelisk.nodes.push({ id: id, group: isMatch ? "Find Source" : "Source", name: rawName, count: 0, color: "#000" });
            } else if (label === "Author") {
                var isMatch = (TEMPEST.pageREC() === "node") && (id === TEMPEST.paramREC().uuid);
                Obelisk.nodes.push({ id: id, group: isMatch ? "Find Author" : "Author", name: rawName, count: 0, color: "goldenrod" });
            } else if (label === "Class") {
                var isMatch = (TEMPEST.pageREC() === "node") && (id === TEMPEST.paramREC().uuid);
                Obelisk.nodes.push({ id: id, group: isMatch ? "Find Class" : "Class", name: rawName, count: 0, color: "darkcyan" });
            } else if (label === "Publisher") {
                var isMatch = (TEMPEST.pageREC() === "node") && (id === TEMPEST.paramREC().uuid);
                Obelisk.nodes.push({ id: id, group: isMatch ? "Find Publisher" : "Publisher", name: toTitleCase(rawName), count: 0, color: "mediumvioletred" });
            }
        }
    };

    if (data && data.gData) {
        data.gData.forEach(function(record) {
            record._fields.forEach(addUniqueNode);
        });
    }

    const addedLinkKeys = new Set();
    const targetSourceUuid = (TEMPEST.paramREC && TEMPEST.paramREC().uuid) || null;

    const isGoldLink = (idA, idB) => {
        const findLabels = ["Find Source", "Find Author", "Find Class", "Find Publisher"];
        const node1 = Obelisk.nodes.find(n => n.id === idA);
        const node2 = Obelisk.nodes.find(n => n.id === idB);
        return (node1 && findLabels.includes(node1.group)) || (node2 && findLabels.includes(node2.group));
    };

    const isTargetSourceLink = (idA, idB) => {
        if (!targetSourceUuid) return false;
        const node1 = Obelisk.nodes.find(n => n.id === idA);
        const node2 = Obelisk.nodes.find(n => n.id === idB);
        const match1 = node1 && node1.id === targetSourceUuid && (node1.group === "Source" || node1.group === "Find Source");
        const match2 = node2 && node2.id === targetSourceUuid && (node2.group === "Source" || node2.group === "Find Source");
        return Boolean(match1 || match2);
    };

    const getIdFromNode = (node) => {
        if (!node || !node.properties) return null;
        return node.properties.uuid;
    };

    const addSafeLinkEntity = (nodeA, nodeB) => {
        if (!nodeA || !nodeB) return;
        if (Array.isArray(nodeA)) {
            nodeA.forEach(itemA => addSafeLinkEntity(itemA, nodeB));
            return;
        }
        if (Array.isArray(nodeB)) {
            nodeB.forEach(itemB => addSafeLinkEntity(nodeA, itemB));
            return;
        }

        let idA = getIdFromNode(nodeA);
        let idB = getIdFromNode(nodeB);

        if (!idA || !idB || idA === idB) return;

        let linkKey = idA < idB ? `${idA}_${idB}` : `${idB}_${idA}`;

        if (!addedLinkKeys.has(linkKey)) {
            addedLinkKeys.add(linkKey);
            Obelisk.links.push({
                source: idA,
                target: idB,
                isGold: isGoldLink(idA, idB),
                isTargetSource: isTargetSourceLink(idA, idB)
            });

            let idxA = Obelisk.nodes.findIndex(n => n.id === idA);
            let idxB = Obelisk.nodes.findIndex(n => n.id === idB);
            if (idxA !== -1) Obelisk.nodes[idxA].count++;
            if (idxB !== -1) Obelisk.nodes[idxB].count++;
        }
    };

    const processPairs = (pairs, parentNode, isParentToNode = true) => {
        if (!Array.isArray(pairs)) return;
        pairs.forEach(pair => {
            if (!pair || !pair.node) return;
            if (isParentToNode) {
                addSafeLinkEntity(parentNode, pair.node);
            } else {
                addSafeLinkEntity(pair.node, parentNode);
            }
            if (pair.hieroglyph) {
                addSafeLinkEntity(pair.node, pair.hieroglyph);
            }
        });
    };

    if (data && data.gData) {
        data.gData.forEach(function(record) {
            var s                = record._fields[0];
            var h                = record._fields[1];
            var authorPairs      = record._fields[2];
            var classPairs       = record._fields[3];
            var publisherPairs   = record._fields[4];
            var connectedSources = record._fields[5];

            if (h) addSafeLinkEntity(s, h);
            processPairs(authorPairs, s, false);
            processPairs(classPairs, s, true);
            processPairs(publisherPairs, s, true);

            if (Array.isArray(connectedSources)) {
                connectedSources.forEach(item => {
                    if (!item || !item.source) return;
                    let s2 = item.source;
                    let h_s2 = item.hieroglyph;

                    if (h_s2) addSafeLinkEntity(s2, h_s2);
                    processPairs(item.authorPairs, s2, false);
                    processPairs(item.classPairs, s2, true);
                    processPairs(item.publisherPairs, s2, true);
                });
            }
        });
    }

    graphRenderAdaptive("." + TEMPEST.pageREC() + "_graph");
}

const GRAPH_MODE_CONFIG = {
    vr: {
        factory: () => (typeof ForceGraphVR === "function" ? ForceGraphVR : null),
        backgroundColor: "lightgoldenrodyellow",
        forces: { charge: -222, linkDistance: 777, center: 0.888, cooldownTime: 3333 },
        hieroglyph: {
            font: "bold 128px Noto Sans Egyptian Hieroglyphs",
            textHeight: 110,
            padding: 60,
            hitboxRadius: 55,
            hitboxScaleY: 2.8,
            renderOrder: 0,
            raycastSprite: false
        },
        entity: {
            font: "16px Rationale",
            textHeight: 11,
            hoverTextHeight: 17,
            radiusDivisor: 4,
            renderOrder: 0,
            raycastMesh: true
        },
        linkOpacity: link => (link.isGold || link.isTargetSource ? 1 : 0.07),
        enableHover: true,
        enableDragGuard: true,
        afterMount: null
    },
    ar: {
        factory: () => (typeof ForceGraphAR === "function" ? ForceGraphAR : null),
        backgroundColor: "transparent",
        forces: { charge: -333, linkDistance: 222, center: 0.007, cooldownTime: 3333 },
        hieroglyph: {
            font: "360px Noto Sans Egyptian Hieroglyphs",
            textHeight: 100,
            padding: 45,
            hitboxRadius: 18,
            hitboxScaleY: 1,
            renderOrder: 999,
            raycastSprite: true
        },
        entity: {
            font: "16px Share Tech Mono",
            textHeight: 6,
            hoverTextHeight: 6,
            radiusDivisor: 5,
            renderOrder: 999,
            raycastMesh: true
        },
        linkOpacity: link => (link.isGold || link.isTargetSource ? 1 : 0.15),
        enableHover: false,
        enableDragGuard: false,
        afterMount: graph => {
            if (typeof setupMobileFullscreen === "function") {
                setupMobileFullscreen(graph);
            }
        }
    }
};

function graphRenderAdaptive(selector) {
    if (isMobileDevice() && typeof ForceGraphAR === "function") {
        graphRenderAR(selector);
    } else {
        graphRenderVR(selector);
    }
}

function graphRenderVR(selector) {
    renderForceGraph(selector, GRAPH_MODE_CONFIG.vr);
}

function graphRenderAR(selector) {
    renderForceGraph(selector, GRAPH_MODE_CONFIG.ar);
}

let highlightedNode = null;
let highlightedLinks = new Set();
let highlightedNodes = new Set();

function waitForNonZeroContainer(selector, retryFn) {
    const container = document.querySelector(selector);
    if (!container) return null;
    if (container.clientWidth === 0 || container.clientHeight === 0) {
        requestAnimationFrame(retryFn);
        return null;
    }
    return container;
}

function createHieroglyphObject(node, links, cfg) {
    const group = new THREE.Group();
    const isConnectedToGold = links.some(link => {
        const sId = typeof link.source === "object" ? link.source.id : link.source;
        const tId = typeof link.target === "object" ? link.target.id : link.target;
        return (sId === node.id || tId === node.id) && link.isGold;
    }) || node.isGold;

    const color = isConnectedToGold ? "gold" : (node.color || "darkgoldenrod");
    const sprite = new SpriteText(node.html_entity || "");
    sprite.font = cfg.font;
    sprite.color = color;
    sprite.textHeight = cfg.textHeight;
    sprite.position.set(0, 0, 0);
    sprite.padding = cfg.padding;
    sprite.material.depthWrite = false;
    if (cfg.renderOrder) sprite.renderOrder = cfg.renderOrder;
    if (!cfg.raycastSprite) sprite.raycast = () => {};

    node.__sprite = sprite;
    node.__defaultColor = color;
    group.add(sprite);

    const hitbox = new THREE.Mesh(
        new THREE.SphereGeometry(cfg.hitboxRadius),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    if (cfg.hitboxScaleY !== 1) hitbox.scale.set(1, cfg.hitboxScaleY, 1);
    group.add(hitbox);
    return group;
}

function createEntityObject(node, cfg) {
    const group = new THREE.Group();
    const sprite = new SpriteText(node.name || "");
    sprite.font = cfg.font;
    sprite.color = node.color;
    sprite.textHeight = cfg.textHeight;
    sprite.position.set(3, 6, 9);
    sprite.material.depthWrite = false;
    if (cfg.renderOrder) sprite.renderOrder = cfg.renderOrder;

    node.__sprite = sprite;
    node.__defaultColor = node.color;
    group.add(sprite);

    const radius = Math.max(3, (node.count || 0) / cfg.radiusDivisor);
    const visibleMesh = new THREE.Mesh(
        new THREE.SphereGeometry(radius),
        new THREE.MeshLambertMaterial({ color: node.color })
    );
    if (!cfg.raycastMesh) visibleMesh.raycast = () => {};
    group.add(visibleMesh);

    const hitbox = new THREE.Mesh(
        new THREE.SphereGeometry(radius + 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    group.add(hitbox);
    return group;
}

function bindHoverHighlights(Graph, cfg) {
    let isSimulationStable = false;
    Graph.onEngineStop(() => { isSimulationStable = true; });

    Graph.onNodeHover(node => {
        if (!isSimulationStable) return;

        if (highlightedNode && highlightedNode.__sprite) {
            highlightedNode.__sprite.color = highlightedNode.__defaultColor || "#475569";
            highlightedNode.__sprite.textHeight =
                highlightedNode.group === "Hieroglyph" ? cfg.hieroglyph.textHeight : cfg.entity.textHeight;
        }

        if (node && node.__sprite) {
            if (node.group === "Hieroglyph") {
                node.__sprite.color = "gold";
                node.__sprite.textHeight = cfg.hieroglyph.textHeight;
                if (typeof insertObelisk === "function") insertObelisk(node.name, node.html_entity);
            } else {
                node.__sprite.color = "gold";
                node.__sprite.textHeight = cfg.entity.hoverTextHeight;
            }
        }

        highlightedNode = node;
        highlightedNodes.clear();
        highlightedLinks.clear();

        if (node) {
            highlightedNodes.add(node);
            Graph.graphData().links.forEach(link => {
                const sId = typeof link.source === "object" ? link.source.id : link.source;
                const tId = typeof link.target === "object" ? link.target.id : link.target;
                if (sId === node.id || tId === node.id) {
                    highlightedLinks.add(link);
                    if (typeof link.source === "object") highlightedNodes.add(link.source);
                    if (typeof link.target === "object") highlightedNodes.add(link.target);
                }
            });
        }

        Graph
            .linkColor(link =>
                highlightedLinks.has(link) ? "gold" :
                link.isGold ? "gold" :
                link.isTargetSource ? "cyan" :
                "whitesmoke"
            )
            .linkWidth(link => (highlightedLinks.has(link) || link.isGold || link.isTargetSource) ? 3 : 0.08);

    });
}

const VR_BTN_SELECTOR = [
  ".a-enter-vr-button",
  ".a-enter-vr",
  ".a-enter-ar-button",
  ".a-enter-ar",
  "button[title*='VR' i]",
  "[class*='vr-button' i]"
].join(", ");

function moveVrButtonToTopOfDom(graphSelector = ".node_graph") {
  const graphEl = document.querySelector(graphSelector);
  const vrBtn =
    (graphEl && graphEl.querySelector(VR_BTN_SELECTOR)) ||
    document.querySelector(VR_BTN_SELECTOR);

  if (!vrBtn) return null;

  vrBtn.classList.add("graph-vr-button-lifted");

  // Re-insert at the very top of <body> (idempotent)
  if (document.body.firstElementChild !== vrBtn) {
    document.body.prepend(vrBtn);
  }

  return vrBtn;
}

function bindSceneRaycaster(container) {
    const sceneEl = container.querySelector("a-scene");
    if (!sceneEl) return;

    const bind = () => {
        setTimeout(() => {
            window.dispatchEvent(new Event("resize"));
            enableMouseRaycaster(sceneEl);
        }, 100);
    };

    if (sceneEl.hasLoaded) bind();
    else sceneEl.addEventListener("loaded", bind, { once: true });
}

function bindDragTapGuard(container) {
    let startX = 0, startY = 0, hasDragged = false;
    const THRESHOLD = 10;

    container.addEventListener("pointerdown", e => {
        startX = e.clientX;
        startY = e.clientY;
        hasDragged = false;
    }, { passive: true });

    container.addEventListener("pointermove", e => {
        if (!hasDragged && (Math.abs(e.clientX - startX) > THRESHOLD || Math.abs(e.clientY - startY) > THRESHOLD)) {
            hasDragged = true;
        }
    }, { passive: true });

    const target = container.querySelector("canvas") || container;
    target.addEventListener("click", e => {
        if (hasDragged) {
            e.stopImmediatePropagation();
            e.preventDefault();
        }
    }, true);
}

function renderForceGraph(selector, cfg) {
    const Factory = cfg.factory();
    if (!Factory) {
        if (cfg !== GRAPH_MODE_CONFIG.vr) graphRenderVR(selector);
        return;
    }

    const container = waitForNonZeroContainer(selector, () => renderForceGraph(selector, cfg));
    if (!container) return;

    if (typeof assertScrollPause === "function") assertScrollPause();

    const Graph = Factory()(container)
        .width(container.clientWidth)
        .height(container.clientHeight)
        .backgroundColor(cfg.backgroundColor)
        .graphData({ nodes: Obelisk.nodes, links: Obelisk.links })
        .nodeRelSize(7)
        .nodeLabel("")
        .nodeColor(d => d.color)
        .nodeThreeObject(node => (
            node.group === "Hieroglyph"
                ? createHieroglyphObject(node, Graph.graphData().links, cfg.hieroglyph)
                : createEntityObject(node, cfg.entity)
        ))
        .onNodeClick(node => handleNormalClick(node))
        .linkColor(link => (link.isGold ? "gold" : (link.isTargetSource ? "cyan" : "whitesmoke")))
        .linkWidth(link => (link.isGold || link.isTargetSource) ? 3 : 0.08)
        .linkDirectionalParticleColor("#007BFF")
        .linkOpacity(cfg.linkOpacity);

    Graph.d3Force("charge").strength(cfg.forces.charge);
    Graph.d3Force("link").distance(cfg.forces.linkDistance);
    Graph.d3Force("center").strength(cfg.forces.center);
    if (Graph.cooldownTime) Graph.cooldownTime(cfg.forces.cooldownTime);

    if (cfg.enableHover && typeof Graph.onNodeHover === "function") {
        bindHoverHighlights(Graph, cfg);
    }
    if (cfg.enableDragGuard) {
        bindDragTapGuard(container);
    }

    bindSceneRaycaster(container);
    if (typeof cfg.afterMount === "function") cfg.afterMount(Graph);

    setTimeout(function(){
        moveVrButtonToTopOfDom();
        let cachedVrSupported = null;

        async function detectVrSupport() {
          if (cachedVrSupported !== null) return cachedVrSupported;
          if (typeof navigator === "undefined" || !navigator.xr || !navigator.xr.isSessionSupported) {
            cachedVrSupported = false;
            return false;
          }
          try {
            cachedVrSupported = await navigator.xr.isSessionSupported("immersive-vr");
          } catch (_) {
            cachedVrSupported = false;
          }
          return cachedVrSupported;
        }

        function toggleGraphFullscreen(selector = ".node_graph") {
          const el = document.querySelector(selector);
          if (!el) return;

          const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
          if (fsEl) {
            if (document.exitFullscreen) document.exitFullscreen();
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
            return;
          }

          if (el.requestFullscreen) {
            el.requestFullscreen().catch(() => el.classList.toggle("is-pseudo-fullscreen"));
          } else if (el.webkitRequestFullscreen) {
            el.webkitRequestFullscreen();
          } else {
            el.classList.toggle("is-pseudo-fullscreen");
          }
        }

        function bindVrOrFullscreenButton(graphSelector = ".node_graph") {
          // Kick off async detection once so the cached value is ready on tap
          detectVrSupport();

          const graphEl = document.querySelector(graphSelector);
          const btn =
            (graphEl && graphEl.querySelector(".a-enter-vr-button, .a-enter-vr")) ||
            document.querySelector(".a-enter-vr-button, .a-enter-vr");
          if (!btn || btn.dataset.vrInterceptBound) return;

          btn.dataset.vrInterceptBound = "true";
          btn.addEventListener(
            "click",
            (e) => {
              const canUseVr = cachedVrSupported === true && !isMobileDevice();
              if (canUseVr) return; // let A-Frame handle enterVR()

              e.preventDefault();
              e.stopImmediatePropagation();
              toggleGraphFullscreen(graphSelector);
            },
            true
          );
        }

        bindVrOrFullscreenButton();
    },500)
}

function isMobileDevice() {
    const userAgent = navigator.userAgent || navigator.vendor || window.opera;
    const mobileRegex = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
    const isTouchMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    return mobileRegex || isTouchMac;
}

function enableMouseRaycaster(sceneEl) {
    const cameraEl = sceneEl.querySelector('[camera]') || (sceneEl.camera && sceneEl.camera.el);
    if (!cameraEl) return;

    const candidates = sceneEl.querySelectorAll('a-entity');
    let taggedCount = 0;
    candidates.forEach((el) => {
        if (el === cameraEl || el.hasAttribute('camera')) return;
        const obj = el.object3D;
        if (obj && obj.children && obj.children.length > 0) {
            el.setAttribute('data-raycastable', '');
            taggedCount++;
        }
    });

    cameraEl.setAttribute('cursor', 'rayOrigin: mouse');
    cameraEl.setAttribute(
        'raycaster',
        taggedCount > 0 ? 'objects: [data-raycastable]' : 'objects: a-entity'
    );

    if (sceneEl.resize) {
        sceneEl.resize();
    }

    const cursorComp = cameraEl.components && cameraEl.components.cursor;
    if (cursorComp && cursorComp.updateCanvasBounds) {
        cursorComp.updateCanvasBounds();
    }
}

let isRoutingNode = false;

function handleNormalClick(clickedNode) {
    if (isRoutingNode) return;

    if (clickedNode) {
        isRoutingNode = true;

        const d = clickedNode;
        const routeMap = {
            "Source": "source",
            "Author": "author",
            "Class": "class",
            "Publisher": "publisher",
            "Find Source": "source",
            "Find Author": "author",
            "Find Class": "class",
            "Find Publisher": "publisher",
            "Hieroglyph": "hieroglyph"
        };
        const label = routeMap[d.group] || d.group.toLowerCase();

        exitFullscreenIfActive();
        if (label === "hieroglyph") {
            processAbacus(d);
        } else {
            TEMPEST.route(`#node?label=${label}&uuid=${d.id}`);
        }

        setTimeout(() => {
            isRoutingNode = false;
        }, 300);
    }
}

function exitFullscreenIfActive() {
    if (document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement) {
        if (document.exitFullscreen) {
            document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
        } else if (document.mozCancelFullScreen) {
            document.mozCancelFullScreen();
        } else if (document.msExitFullscreen) {
            document.msExitFullscreen();
        }
    }
}