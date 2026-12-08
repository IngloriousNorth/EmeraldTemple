// ==========================================
// src/Control/Ramosa.js - DeBERTa Zero-Shot Engine (@huggingface/transformers)
// ==========================================

import MVC from '../MAINFRAME/MAINFRAME.js';
import RamosaModel from '../Model/Ramosa.js';
import WebTorrentControl from './WebTorrent.js';
import WebTorrentBase from '../Model/WebTorrent.js';
import * as pdfjsLib from 'pdfjs-dist';
import { pipeline, env } from '@huggingface/transformers';

// Configure transformers environment for browser execution
env.allowLocalModels = false;
class PipelineSingleton {
    static task = 'feature-extraction';
    static model = 'Xenova/all-MiniLM-L6-v2'; // Compact feature-extraction model optimized for browsers
    static instance = null;

    static async getInstance(progress_callback = null) {
        if (!this.instance) {
            console.info("[RAMOSA CONTROL] Initializing feature-extraction pipeline (Xenova/all-MiniLM-L6-v2)...");
            this.instance = await pipeline(this.task, this.model, { 
                progress_callback 
            });
        }
        return this.instance;
    }
}
const RamosaControl = {
    pipelineInstance: null,

    toTitleCase(str) {
        if (!str) return "";
        return String(str).replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
    },

    async initPipeline(progress_callback = null) {
        return await PipelineSingleton.getInstance(progress_callback);
    },

    /**
     * Classifies text using the DeBERTa zero-shot pipeline against a set of candidate labels.
     */
    async classifyText(text, candidateLabels) {
        const classifier = await this.initPipeline();
        const result = await classifier(text, candidateLabels, { multi_label: true });
        return result;
    },

    async extractFirst12PagesText(pdfFile) {
        let arrayBuffer;
        if (typeof pdfFile.arrayBuffer === 'function') {
            arrayBuffer = await pdfFile.arrayBuffer();
        } else if (pdfFile instanceof ArrayBuffer) {
            arrayBuffer = pdfFile;
        } else {
            throw new Error("[RAMOSA CONTROL] Invalid file reference passed to extractFirst12PagesText");
        }

        const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        const totalPagesToScan = Math.min(pdfDoc.numPages, 12);
        let extractedText = "";

        for (let i = 1; i <= totalPagesToScan; i++) {
            const page = await pdfDoc.getPage(i);
            const textContent = await page.getTextContent();
            const pageString = textContent.items.map(item => String(item.str || '')).join(" ");
            extractedText += `\n--- PAGE ${i} ---\n` + pageString;
        }

        return extractedText.trim();
    },

    async parseMetadata(pdfFile, userClasses = "Public Domain", webSeedUrl = null) {
        const rawTitlePagesText = await this.extractFirst12PagesText(pdfFile);
        
        // Initialize the feature-extraction pipeline via Singleton
        const extractor = await PipelineSingleton.getInstance();

        // Clean up text into individual non-empty lines
        const lines = rawTitlePagesText.split('\n').map(l => l.trim()).filter(l => l.length > 1);

        let extractedTitle = lines[0] || "Unknown Title";
        let author = "Unknown Author";
        let resolvedSourceDate = null;
        let resolvedEditionDate = null;
        let publisher = null;

        if (lines.length > 0) {
            // Take top candidate lines from the first 12 pages text block
            const candidateLines = lines.slice(0, 30);

            // Define semantic anchor queries to match against our text candidates
            const queries = [
                "the title of this document or book",
                "the author writer or creator byline"
            ];

            // Compute embeddings for both queries and candidate lines in a single batch call
            const queryEmbeddings = await extractor(queries, { pooling: 'mean', normalize: true });
            const lineEmbeddings = await extractor(candidateLines, { pooling: 'mean', normalize: true });

            // Helper function for cosine similarity between two Float32Arrays
            function cosineSimilarity(a, b) {
                let dot = 0, normA = 0, normB = 0;
                for (let i = 0; i < a.length; i++) {
                    dot += a[i] * b[i];
                    normA += a[i] * a[i];
                    normB += b[i] * b[i];
                }
                return dot / (Math.sqrt(normA) * Math.sqrt(normB));
            }

            // Find the best matching line for Title (query index 0)
            let bestTitleIdx = 0;
            let maxTitleScore = -1;
            for (let i = 0; i < candidateLines.length; i++) {
                const score = cosineSimilarity(queryEmbeddings.data ? queryEmbeddings.data.slice(i * 384, (i + 1) * 384) : queryEmbeddings[0], lineEmbeddings.data ? lineEmbeddings.data.slice(i * 384, (i + 1) * 384) : lineEmbeddings[i]);
                // Prefer lines near the very top for titles if scores are close
                const positionalBias = 1 / (1 + (i * 0.05));
                const totalScore = score * positionalBias;
                if (totalScore > maxTitleScore && candidateLines[i].length < 120) {
                    maxTitleScore = totalScore;
                    bestTitleIdx = i;
                }
            }
            if (candidateLines[bestTitleIdx]) {
                extractedTitle = candidateLines[bestTitleIdx];
            }

            // Find the best matching line for Author (query index 1)
            let bestAuthorIdx = -1;
            let maxAuthorScore = -1;
            for (let i = 0; i < candidateLines.length; i++) {
                if (i === bestTitleIdx) continue; // Don't pick the title as author
                const line = candidateLines[i];
                const score = cosineSimilarity(queryEmbeddings.data ? queryEmbeddings.data.slice(384, 768) : queryEmbeddings[1], lineEmbeddings.data ? lineEmbeddings.data.slice(i * 384, (i + 1) * 384) : lineEmbeddings[i]);
                
                // Heuristic filter: authors usually have 'by' or are short names
                const hasBy = /^by\s+/i.test(line);
                const adjustedScore = score * (hasBy ? 1.5 : 1.0);

                if (adjustedScore > maxAuthorScore && line.length < 50 && !line.toLowerCase().includes('university')) {
                    maxAuthorScore = adjustedScore;
                    bestAuthorIdx = i;
                }
            }

            if (bestAuthorIdx !== -1) {
                author = candidateLines[bestAuthorIdx].replace(/^by\s+/i, '');
            }
        }

        // Construct the formatted APA citation string
        const apaString = `${author}. (${resolvedSourceDate || 'n.d.'}). *${extractedTitle}*.${publisher ? ` ${publisher}.` : ''}`;

        return {
            apaString,
            metadata: { 
                title: extractedTitle,
                author,
                source_date: resolvedSourceDate, 
                edition_date: resolvedEditionDate, 
                publisher, 
                translator: null,
                userClasses 
            }
        };
    }
    ,

    parseSpheres(apaString, commaSeparatedClasses, sourceDate = null, editionDate = null, forcedTitle = null) {
        const regex = /^([\w\s,.-]+?)\s+\((\d{4}[^)]*)\)\s*\.\s+(?:[*](.*?)[*]|["'](.*?)["']|([^.]+?))\s*\.\s*(.+?)?\.?$/;
        const match = apaString.match(regex);

        let author = "Unknown Author";
        let year = sourceDate || "Pre-1931";
        let title = forcedTitle || "Historical Work";
        let publisher = "Public Domain Archive";

        if (match) {
            author = match[1] ? match[1].replace(/\*/g, '').trim() : author;
            year = match[2] ? match[2].replace(/\*/g, '').trim() : year;
            title = (match[3] || match[4] || match[5] || title).replace(/\*/g, '').trim();
            publisher = match[6] ? match[6].replace(/\*/g, '').replace(/\.$/, "").trim() : publisher;
        } else {
            const yearMatch = apaString.match(/\b(1[6-9]\d{2}|20\d{2})\b/);
            if (yearMatch) year = yearMatch[1];
            const parts = apaString.split('.').map(p => p.replace(/\*/g, '').trim()).filter(Boolean);
            if (parts.length > 0) author = parts[0];
            if (parts.length > 1) title = parts[1];
        }

        let eDate = editionDate || new Date().toISOString().split('T')[0];
        const classList = commaSeparatedClasses ? (typeof commaSeparatedClasses === 'string' ? commaSeparatedClasses.split(',').map(c => c.trim()).filter(Boolean) : commaSeparatedClasses) : ["Public Domain"];

        return {
            rayVersion: "1.0",
            categoryType: "Open Archive",
            Sphere: {
                source: {
                    uuid: `src_${Math.random().toString(36).substring(2, 9)}`,
                    name: title,
                    genus: "Historical Book",
                    date: year,
                    cover_img: ""
                },
                persons: [{ name: author, links: [{ rel: "wrote_source", targetName: title }] }],
                classes: classList.map(cName => ({ name: cName, links: [{ rel: "contains_source", targetName: title }] })),
                institution: { name: publisher, genus: "Archive" },
                edition: {
                    uuid: `ed_${Math.random().toString(36).substring(2, 9)}`,
                    title: `${title} (Digital Edition)`,
                    date: eDate,
                    created_at: Date.now(),
                    APA: apaString,
                    webSeed: "",
                    torrents: []
                },
                Doc: []
            }
        };
    },

    async extractCompressedCoverArt(pdfFile) {
        let arrayBuffer;
        if (typeof pdfFile.arrayBuffer === 'function') {
            arrayBuffer = await pdfFile.arrayBuffer();
        } else if (pdfFile instanceof ArrayBuffer) {
            arrayBuffer = pdfFile;
        } else {
            throw new Error("[RAMOSA CONTROL] Invalid file reference passed to extractCompressedCoverArt");
        }

        const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        const page1 = await pdfDoc.getPage(1);

        const unscaledViewport = page1.getViewport({ scale: 1.0 });
        const targetWidth = 222;
        const scale = targetWidth / unscaledViewport.width;
        
        const viewport = page1.getViewport({ scale: scale });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        
        canvas.width = targetWidth;
        canvas.height = viewport.height;

        await page1.render({ canvasContext: context, viewport: viewport }).promise;

        return new Promise((resolve) => {
            canvas.toBlob((blob) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.readAsDataURL(blob);
            }, 'image/jpeg', 0.75);
        });
    },

    async process(pdfFile, fileText, webSeedUrl = null, userClasses = "Public Domain") {
        console.info("[RAMOSA CONTROL] Processing PDF via DeBERTa zero-shot classification pipeline...");

        let arrayBuffer;
        if (typeof pdfFile.arrayBuffer === 'function') {
            arrayBuffer = await pdfFile.arrayBuffer();
        } else if (pdfFile instanceof ArrayBuffer) {
            arrayBuffer = pdfFile;
        } else {
            throw new Error("[RAMOSA CONTROL] Invalid file reference passed to process()");
        }
        const fileBytes = new Uint8Array(arrayBuffer.slice(0));

        //const parsedResult = await this.parseMetadata(pdfFile, userClasses, webSeedUrl);
        let rayPayload = this.parseSpheres(
            "Dummy Title", 
            userClasses, 
            "1000", //parsedResult.metadata.source_date, 
            "2000", //parsedResult.metadata.edition_date,
            "title" //parsedResult.metadata.title
        );
        
        const cover_img = await this.extractCompressedCoverArt(pdfFile);
        rayPayload.Sphere.source.cover_img = cover_img;

        let fileExtension = '.pdf';
        if (pdfFile && typeof pdfFile.name === 'string' && pdfFile.name.includes('.')) {
            fileExtension = pdfFile.name.substring(pdfFile.name.lastIndexOf('.'));
        }

        const cleanBookTitle = rayPayload.Sphere.source.name.replace(/[*_]/g, '').trim();
        const cleanTorrentName = `${cleanBookTitle}${fileExtension}`;
        const webseedList = webSeedUrl ? [webSeedUrl] : [];
        
        const seedOptions = {
            name: cleanTorrentName,
            urlList: webseedList,
            info: JSON.stringify(rayPayload),
            dht: false,
            tracker: false,
            announce: [],
            pex: true
        };

        WebTorrentControl.seed(fileBytes, seedOptions, rayPayload, (torrent) => {
            torrent.RAy = torrent.infoHash;
            console.info(`[RAMOSA CONTROL] Torrent active! RAy GraphDB ID (InfoHash): ${torrent.RAy}`);

            rayPayload.Sphere.Doc = {
                format: fileExtension.replace('.', '').toUpperCase(),
                res: `Pre-1931 Archive Scan`,
                RAy: torrent.RAy,
                size: pdfFile.size,
                webseeds: webseedList,
                torrentBuffer: torrent.torrentFile
            };

            const handleWireExtension = (wire, peerAddr) => {
                console.info(`[PEX IP GRAPH] Connected to peer at ${peerAddr}. Registering wire.ramosa protocol extension...`);
                if (typeof wire.use === 'function') {
                    wire.use(WebTorrentBase.RamosaWireExtension);
                }

                const sendPayloadWhenReady = () => {
                    if (wire.extendedMapping && wire.extendedMapping.ramosa !== undefined) {
                        if (wire.ramosa && typeof wire.ramosa.send === 'function') {
                            console.info("[RAMOSA CONTROL] Peer extended handshake confirmed. Broadcasting RAyPayload...");
                            wire.ramosa.send(rayPayload);
                        }
                    } else {
                        setTimeout(sendPayloadWhenReady, 200);
                    }
                };

                setTimeout(sendPayloadWhenReady, 400);

                wire.on('close', () => {
                    console.info(`[PEX IP GRAPH] Peer disconnected: ${peerAddr}`);
                });
            };

            torrent.on('wire', (wire, addr) => {
                const peerAddr = addr || wire.remoteAddress || (wire._socket && wire._socket.remoteAddress) || 'unknown';
                handleWireExtension(wire, peerAddr);
            });

            WebTorrentBase.PEX.wires.forEach(wire => {
                const peerAddr = wire.remoteAddress || (wire._socket && wire._socket.remoteAddress) || 'unknown';
                handleWireExtension(wire, peerAddr);
            
            });

            MVC.Base.Ramosa.put(torrent.RAy, rayPayload);
            setTimeout(() => window.TEMPEST?.route("#table"), 222);
          

            return rayPayload;
        })
    }
}
    
export default RamosaControl;