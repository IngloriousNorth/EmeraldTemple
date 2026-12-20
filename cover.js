import neo4j from 'neo4j-driver';
import https from 'https';

import dotenv from 'dotenv';
dotenv.config({ path: '.env', override: true });
const uri = process.env.URI;
const user = process.env.USER;
const password = process.env.PASSWORD;

if (!uri || !user || !password) {
  throw new Error('Missing required env vars: URI, USER, PASSWORD');
}

const driver = neo4j.driver(uri, neo4j.auth.basic(user, password));
function fetchJSON(url, headers = {}) {
    return new Promise((resolve, reject) => {
        const reqOptions = {
            headers: {
                'User-Agent': 'TempestCoverFetcher/1.0 (propagate.info; ingloriousnorth@gmail.com)',
                'Accept': 'application/json',
                ...headers
            }
        };

        https.get(url, reqOptions, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve(JSON.parse(data));
                } catch (e) {
                    reject(`Failed to parse JSON from ${url}: ${data.substring(0, 100)}...`);
                }
            });
        }).on('error', err => reject(err));
    });
}

// 1. Open Library (Books via ISBN or Title Search fallback)
async function fetchBookCover(identifier) {
    // First try as an ISBN if it looks like one
    if (identifier && (identifier.length === 10 || identifier.length === 13)) {
        const url = `https://openlibrary.org/api/books?bibkeys=ISBN:${identifier}&format=json&jscmd=data`;
        try {
            const data = await fetchJSON(url);
            const key = `ISBN:${identifier}`;
            if (data[key] && data[key].cover) {
                return data[key].cover.large || data[key].cover.medium || data[key].cover.small || null;
            }
        } catch (e) { /* ignore and fallback to title search */ }
    }

    // Fallback: search Open Library by name/title
    const searchUrl = `https://openlibrary.org/search.json?title=${encodeURIComponent(identifier)}&limit=1`;
    try {
        const data = await fetchJSON(searchUrl);
        if (data.docs && data.docs.length > 0 && data.docs[0].cover_i) {
            return `https://covers.openlibrary.org/b/id/${data.docs[0].cover_i}-L.jpg`;
        }
    } catch (e) { console.error(`Open Library search error for "${identifier}":`, e); }
    
    return null;
}

// 2. Classical Music Cover via Title Search (Resolves MBID via MusicBrainz Search API, then fetches Cover Art)
async function fetchMusicCover(title) {
    // Search MusicBrainz recordings/releases by title
    const searchUrl = `https://musicbrainz.org/ws/2/release/?query=release:${encodeURIComponent(title)}&fmt=json`;
    try {
        const searchData = await fetchJSON(searchUrl, {
            'User-Agent': 'TempestCoverFetcher/1.0 (propagate.info; ingloriousnorth@gmail.com)'
        });

        if (searchData.releases && searchData.releases.length > 0) {
            // Iterate through top search results to find one with a Cover Art Archive release
            for (const release of searchData.releases.slice(0, 3)) {
                const mbid = release.id;
                const coverUrl = `https://coverartarchive.org/release/${mbid}`;
                
                try {
                    const coverData = await fetchJSON(coverUrl);
                    const frontImage = coverData.images.find(img => img.front === true) || coverData.images[0];
                    if (frontImage) {
                        return frontImage.image || frontImage.thumbnails?.small || null;
                    }
                } catch (err) {
                    // This specific release didn't have cover art, try the next search result
                    continue;
                }
            }
        }
    } catch (e) {
        console.error(`MusicBrainz title search error for "${title}":`, e);
    }
    return null;
}

// 3. Wikimedia Commons (Renaissance Art via File Title)
async function fetchArtCover(fileTitle) {
    const formattedTitle = fileTitle.startsWith('File:') ? fileTitle : `File:${fileTitle}`;
    const url = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(formattedTitle)}&prop=imageinfo&iiprop=url&format=json`;
    try {
        const data = await fetchJSON(url);
        const pages = data.query?.pages;
        if (pages) {
            const pageId = Object.keys(pages)[0];
            if (pageId !== '-1' && pages[pageId].imageinfo && pages[pageId].imageinfo[0]) {
                return pages[pageId].imageinfo[0].url;
            }
        }
    } catch (e) { console.error(`Wikimedia error for file ${fileTitle}:`, e); }
    return null;
}

// --- NEO4J BATCH RUNNER BY TYPE ---
async function processNodeCovers() {
    const session = driver.session();
    try {
        console.log("Querying Neo4j by category for nodes needing cover art...");
        
        // 1. Process Book Sources
        const bookResult = await session.run(`
            MATCH (n:Source)-[]-(e:Edition)-[]-(t:Torrent) 
            WHERE t.deleted = false AND NOT n.type IN ['Classical Music', 'Renaissance Art', 'Documentary', 'Journal Article']
              AND n.coverUrl IS NULL
            RETURN n.uuid AS uuid, coalesce(n.isbn, n.name) AS identifier, n.type AS type
        `);

        // 2. Process Classical Music Sources
        const musicResult = await session.run(`
            MATCH (n:Source)-[]-(e:Edition)-[]-(t:Torrent) 
            WHERE t.deleted = false AND n.type = 'Classical Music'
              AND n.coverUrl IS NULL
            RETURN n.uuid AS uuid, coalesce(n.mbid, n.name) AS identifier, n.type AS type
        `);

        // 3. Process Renaissance Art Sources
        const artResult = await session.run(`
            MATCH (n:Source)-[]-(e:Edition)-[]-(t:Torrent) 
            WHERE t.deleted = false AND n.type = 'Renaissance Art'
              AND n.coverUrl IS NULL
            RETURN n.uuid AS uuid, coalesce(n.artFile, n.name) AS identifier, n.type AS type
        `);

        // Combine all records into a single processing queue
        const allRecords = [...bookResult.records, ...musicResult.records, ...artResult.records];
        console.log(`Found ${allRecords.length} categorized nodes to process.`);

        for (const record of allRecords) {
            const uuid = record.get('uuid');
            const identifier = record.get('identifier');
            const type = record.get('type');

            if (!identifier) continue;

            let coverUrl = null;

            if (type === 'Renaissance Art') {
                await new Promise(resolve => setTimeout(resolve, 500)); // 500ms Wikimedia rate-limit pause
                coverUrl = await fetchArtCover(identifier);
            } else if (type === 'Classical Music') {
                coverUrl = await fetchMusicCover(identifier);
            }
            else{
                coverUrl = await fetchBookCover(identifier);
            }

            if (coverUrl) {
                console.log(`Updating [${type.toUpperCase()}] node ${uuid} with cover: ${coverUrl}`);
                await session.run(`
                    MATCH (n:Source {uuid: $uuid})
                    SET n.coverUrl = $coverUrl
                `, { uuid, coverUrl });
            }
        }

        console.log("Cover fetching and Neo4j categorization sync complete.");
    } catch (error) {
        console.error("Error during categorization cover processing:", error);
    } finally {
        await session.close();
        await driver.close();
    }
}

processNodeCovers();