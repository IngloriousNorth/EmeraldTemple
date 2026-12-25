import express from 'express';

const app = express();

import util from 'util';

import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import http from 'https';

import neo4j from 'neo4j-driver'

import he from "he";

import cb_scribe from "./js/cb_scribe.js"

import dotenv from 'dotenv';
dotenv.config({ path: '.env', override: true });
const uri = process.env.URI;
const user = process.env.USER;
const password = process.env.PASSWORD;

if (!uri || !user || !password) {
  throw new Error('Missing required env vars: URI, USER, PASSWORD');
}

const driver = neo4j.driver(uri, neo4j.auth.basic(user, password));
import path from 'path';

import bodyParser from 'body-parser'

app.use( bodyParser.json() );       
app.use(bodyParser.urlencoded({     
  extended: true
})); 

app.use(express.static(path.join(__dirname, 'static')));

import { check, query, validationResult } from 'express-validator';

// Helper so errors don't leak Neo4j sessions across warm invocations

var stopwords = ['i','me','my','myself','we','our','ours','ourselves','you','your','yours','yourself','yourselves','he','him','his','himself','she','her','hers','herself','it','its','itself','they','them','their','theirs','themselves','what','which','who','whom','this','that','these','those','am','is','are','was','were','be','been','being','have','has','had','having','do','does','did','doing','a','an','the','and','but','if','or','because','as','until','while','of','at','by','for','with','about','against','between','into','through','during','before','after','above','below','to','from','up','down','in','out','on','off','over','under','again','further','then','once','here','there','when','where','why','how','all','any','both','each','few','more','most','other','some','such','no','nor','not','only','own','same','so','than','too','very','s','t','can','will','just','don','should','now']

function remove_stopwords(str) {
    var res = []
    var str = str.toLowerCase();
    var words = str.split(' ')
    for(var i=0;i<words.length;i++) {
       var word_clean = words[i].split(".").join("")
       if(!stopwords.includes(word_clean)) {
           res.push(word_clean)
       }
    }
    return(res.join(' '))
}

/**
 * Removes stop words and common business suffixes from publisher names.
 * Targeted for graph search optimization.
 */
function remove_publisher_stopwords(str) {
    if (!str) return "";

    // 1. Un-escape HTML entities if express-validator or URL params escaped them (e.g. &amp; -> &)
    let decoded = str;
    if (typeof he !== 'undefined' && he.decode) {
        decoded = he.decode(str);
    } else {
        decoded = str.replace(/&amp;/g, '&')
                     .replace(/&lt;/g, '<')
                     .replace(/&gt;/g, '>')
                     .replace(/&quot;/g, '"')
                     .replace(/&#39;/g, "'");
    }

    // 2. Define Publisher-specific stop words (Case-Insensitive)
    const stopWords = new Set([
        "and", "the", "of", "for", "in", "by", "with", "a", "an", "amp",
        "ltd", "limited", "inc", "incorporated", "corp", "corporation",
        "publishers", "publisher", "publishing", "publications", "press",
        "books", "company", "co", "llc", "group", "house", "intl", "international"
    ]);

    // 3. Replace non-alphanumeric special characters (&, |, /, commas, periods, etc.) with spaces
    let cleanStr = decoded.replace(/[\+\-\!\(\)\{\}\[\]\^\~\\\"\*\?\:\/&|.,;:]/g, ' ');

    //om
    // 4. Split into tokens
    let words = cleanStr.split(/\s+/);

    // 5. Filter out stop words and empty tokens
    let filteredWords = words.filter(word => {
        let lowerWord = word.toLowerCase().trim();
        return lowerWord.length > 0 && !stopWords.has(lowerWord);
    });

    // 6. Rejoin and clean up extra whitespace
    return filteredWords.join(' ').trim();
}

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Range, Cache-Control, Content-Type, X-Requested-With"
  );
  res.setHeader(
    "Access-Control-Expose-Headers",
    "Content-Range, Accept-Ranges, Content-Length"
  );

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

app.get("/aten/:uuid", check("uuid").not().isEmpty().trim().escape(), function(req,res){
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
      return res.json({ errors: errors.array() });
  }
  const session = driver.session();
  var query = `OPTIONAL MATCH (n {uuid : $uuid})-[:CB_SCRIBE]-(h:Hieroglyph) 
                RETURN h`
  const params = {uuid : req.params.uuid};
  session.run(query, params).then(data=>{
    session.close();
    res.json({aten : data.records[0]})
  })
})

//obelisk just means a black box
// Updated route to dynamically handle source, author, class, or publisher recommendations
app.post("/sentinel/:uuid", check("obelisk").trim().escape(), check("uuid").trim().escape().not().isEmpty(), function(req, res){
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
      return res.json({ errors: errors.array() });
  }

  var propositional_content = []
  const aten = JSON.parse(he.decode(req.body.obelisk));
  aten.forEach(function(sol){
    propositional_content.push(sol.name);
  })

  const uuid = req.params.uuid;

  cb_scribe.warp(driver, uuid, propositional_content, function(data){
      console.log(data.records[0])
    
      quantumMermaid(data.records.length, function(index, isQuantum){
          if(data.records.length > 0 && data.records[index]){
              // Safely extract property depending on node label returned
              const nodeProps = data.records[index]._fields[0].properties;
              // Fallback to id if uuid isn't present on authors/classes/publishers
              const uuid = nodeProps.uuid
              const node = data.records[index].get(0)
              const label = node.labels[0];
              return res.json({ uuid: uuid, label : label.toLowerCase(), mermaid: isQuantum });
          } else {
              return res.json({ errors: [{ msg: "No records found" }] });
          }
      });
  });
});



function quantumMermaid(len, cb) {
    if (len === 0) {
        console.error("len === 0"); 
        return cb(0, false);
    }
    
    const options = {
        host: 'lfdr.de',
        path: '/qrng_api/qrng?length=1&format=HEX'
    };

    let finished = false;   

    const fallbackRandom = (errorType) => {
        if (finished) return;
        console.error(`QRNG failed due to ${errorType}. Falling back to Math.random().`);
        
        const min = Math.ceil(0);
        const max = Math.floor(Math.min(len - 1, 172));
        const qrn = Math.floor(Math.random() * (max - min + 1)) + min;

        finished = true;
        cb(mermaidHex(qrn, len), false);
    };

    const req = http.get(options, (res) => {
        if (res.statusCode !== 200) {
            res.resume();
            return fallbackRandom(`Bad Status Code: ${res.statusCode}`);
        }

        let bodyChunks = [];
        res.on('data', (chunk) => {
            bodyChunks.push(chunk);
        });

        res.on('end', () => {
            if (finished) return;
            finished = true;

            const body = Buffer.concat(bodyChunks).toString();

            try {
                const json = JSON.parse(body);
                if (json.qrn) {
                    console.info(json.qrn)
                    cb(mermaidHex(json.qrn, len), true);
                } else {
                    fallbackRandom('JSON parsing was incomplete or missing data');
                }
            } catch (error) {
                fallbackRandom('JSON Parsing Error');
            }
        });

        res.on("error", () => {
            fallbackRandom("Response Stream Error");
        });
    });

    req.on('error', (err) => {
        fallbackRandom(`Request/Connection Error: ${err.code}`);
    });

    req.setTimeout(5555, () => {
        req.abort();
        fallbackRandom("Timeout Error");
    });
}

function mermaidHex(qrn, ln){
  const decimal = parseInt(qrn, 16);
  if(ln > 373){
    return decimal % 373;
  }
  else{
    return decimal % ln;
  }
}

app.post("/abacus/:uuid", check("uuid").trim().escape().not().isEmpty(), check('aten').trim().escape().not().isEmpty(), function(req,res){
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.json({ errors: errors.array() });
    }
    const session = driver.session();

    const query = `
        MATCH (n {uuid: $uuid})
        MATCH (h:Hieroglyph {name: $obelisk})

        // Remove any existing CB_SCRIBE relationships on n0 to enforce max 1
        OPTIONAL MATCH (n)-[r0:CB_SCRIBE]-()
        DELETE r0

        WITH n, h

        // Create the new connection with a single CB_SCRIBE relationship per node
        CREATE (n)-[:CB_SCRIBE]->(h)
    `;
    const params = {uuid: req.params.uuid, obelisk : req.body.aten};
    session.run(query,params).then(data=>{
        session.close();
        res.json({});
    })
})



app.post("/set/:ward", function(req, res) {
    const session = driver.session();
    const ward = req.params.ward;
    const { start, length, order } = req.body;
    
    const params = {
        skip: start || 0,
        limit: length || 25
    };

    let relationshipLabel = '';
    let connectedNodeLabel = '';
    let countAlias = '';
    let actualNodeLabel;

    // We define the standard "Live Torrent" path suffix here
    // This ensures we only see nodes connected to non-deleted files
    const liveFilter = "-[:PUB_AS]->(:Edition)-[:DIST_AS]->(t:Torrent {deleted: false})";

    switch (ward) {
        case "authors":
            relationshipLabel = '-[:AUTHOR]->'; 
            connectedNodeLabel = 's:Source';
            countAlias = 'numSources';
            break;
        case "classes":
            relationshipLabel = '-[:TAGS]->';
            connectedNodeLabel = 's:Source';
            countAlias = 'numSources';
            actualNodeLabel = 'Class';
            break;
        case "publishers":
            // Publishers connect to Edition, so the path to Torrent is shorter from here
            relationshipLabel = '<-[:PUBLISHED_BY]-';
            connectedNodeLabel = 'e:Edition';
            countAlias = 'numEditions';
            break;
        default:
            session.close();
            return res.status(400).json({ error: "Invalid ward" });
    }

    const nodeVar = ward.charAt(0);
    const nodeLabel = actualNodeLabel || ward.charAt(0).toUpperCase() + ward.slice(1, -1);

    // Determine the full path based on whether the starting node connects to Source or Edition
    // Authors/Classes -> Source -> Edition -> Torrent
    // Publishers -> Edition -> Torrent
    const fullPathSuffix = (ward === "publishers") 
        ? `${relationshipLabel}(e:Edition)-[:DIST_AS]->(t:Torrent {deleted: false})`
        : `${relationshipLabel}(s:Source)-[:PUB_AS]->(e:Edition)-[:DIST_AS]->(t:Torrent {deleted: false})`;

    // --- Dynamic Sort Logic (unchanged) ---
    let orderByClause = `${nodeVar}.name ASC`;
    if (order && order.length > 0) {
        const colIndex = order[0].column;
        const dir = order[0].dir.toUpperCase();
        switch (colIndex) {
            case '0': orderByClause = `${nodeVar}.name ${dir}`; break;
            case '1': orderByClause = `${countAlias} ${dir}`; break;
            case '2': orderByClause = `snatches ${dir}`; break;
        }
    }

    // 1. Updated Count Query: Filters by the presence of a non-deleted Torrent
    const countQuery = 
        `MATCH (n:${nodeLabel})${fullPathSuffix} ` +
        `WHERE n.name <> '' ` +
        `RETURN count(DISTINCT n) AS count`;

    // 2. Updated Data Query: Aggregates based on the live paths only
    const dataQuery = 
        `MATCH (${nodeVar}:${nodeLabel})${fullPathSuffix} ` +
        `WHERE ${nodeVar}.name <> '' ` +
        `WITH ${nodeVar}, ` +
        // We count the unique Sources or Editions connected to the live torrents
        `count(DISTINCT ${connectedNodeLabel.split(':')[0]}) AS ${countAlias}, ` +
        `coalesce(${nodeVar}.snatches, 0) AS snatches ` +
        `ORDER BY ${orderByClause} ` + 
        `SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) ` +
        `RETURN ${nodeVar}, ${countAlias}, snatches`;

    let totalCount = 0;

    session.run(countQuery)
        .then(countData => {
            totalCount = countData.records[0].get('count').toNumber();
            return session.run(dataQuery, params);
        })
        .then(data => {
            session.close();
            res.json({
                draw: parseInt(req.body.draw),
                recordsTotal: totalCount,
                recordsFiltered: totalCount,
                data: data.records
            });
        })
        .catch(error => {
            session.close();
            console.error(`Cypher Error:`, error);
            res.status(500).send("Internal Error");
        });
});

app.post("/sources/adv_search", check("res").trim().escape().isLength({max : 256}), check("title").trim().escape().isLength({max: 400}),
 check("author").trim().escape().isLength({max: 200}), check("classes").trim().escape().isLength({max:1251}).toLowerCase(),
  check("publisher").trim().escape().isLength({max: 612}), check("type").trim().escape().isLength({max:200}), check("media").trim().escape().isLength({max:350}),
  check("format").trim().escape().isLength({max:360}), function(req,res){
    const errors = validationResult(req);
    if (!errors.isEmpty()) { return res.json({ errors: errors.array() }); }

    // 1. Define the Escape Helper
    function escapeLucene(val) {
        if (!val) return "";
        // Escapes reserved Lucene characters while keeping spaces
        return val.replace(/([\+\-\!\(\)\{\}\[\]\^\~\\\"\*\?\:\/]|&&|\|\|)/g, "\\$1").trim();
    }

    // 2. Initial cleanup
    let rawTitle = req.body.title || "";
    let rawAuthor = req.body.author || "";
    let rawPub = req.body.publisher || "";

    // 3. Apply your stopword and character filters
    let title = remove_stopwords(rawTitle.toLowerCase()).replace(/[:!#;]/g, "");
    let author = remove_stopwords(rawAuthor.toLowerCase().replace(/[:!#;]/g, ""));
    let publisher = remove_publisher_stopwords(rawPub.toLowerCase().replace(/[:!]/g, ""));

    // 4. THE CRITICAL STEP: Lucene Escape for all searchable strings
    // This prevents the "-" crash in fulltext CALLs
    let sTitle = escapeLucene(title);
    let sAuthor = escapeLucene(author);
    let sPublisher = escapeLucene(publisher);

    // 5. Handle empty cases to prevent <EOF> errors
    // If a field was JUST a hyphen, we treat it as empty
    if (sTitle === "\\-") sTitle = "";
    if (sAuthor === "\\-") sAuthor = "";
    if (sPublisher === "\\-") sPublisher = "";

    const session = driver.session();
    if(req.body.classes){
      var classes = JSON.parse(he.decode(req.body.classes)).split(",");
      if(classes[0] === ['']){
        classes = []
      }
      else{
        for (var i = 0; i < classes.length; i++) {
         classes[i] = he.decode(classes[i].trim()).replace(/['"]+/g, '')
        }  
      }
    }
    
    sTitle = remove_stopwords(sTitle.toLowerCase()).replace(":", ' ').replace("!", "").replace("#", "").replace(";", "");
    sAuthor = remove_stopwords(sAuthor.toLowerCase().replace(":", ' ').replace("!", "").replace("#", "").replace(";", ""));
    sPublisher = remove_publisher_stopwords(sPublisher.toLowerCase().replace(':', ' ').replace("!", ""));
    if(req.body.publisher.toLowerCase() === "propagate" || req.body.publisher.toLowerCase() === "propagateinfo"){
      req.body.publisher = "propagate.info"
    }

    var query = ""


    if (req.body.type && req.body.type !== "all") {
        query += "MATCH (s:Source)-[:PUB_AS]->(e:Edition)-[:DIST_AS]->(t:Torrent) WHERE t.deleted = false AND s.type = $type ";
    }
    if (sTitle) {
        query += "CALL db.index.fulltext.queryNodes('sourceName', $title) YIELD node AS nodeTitle " +
                 "MATCH (s:Source)-[:PUB_AS]->(e:Edition)-[:DIST_AS]->(t:Torrent) WHERE t.deleted = false AND s.uuid = nodeTitle.uuid ";
    } else {
        query += "MATCH (s:Source)-[:PUB_AS]->(e:Edition)-[:DIST_AS]->(t:Torrent) WHERE t.deleted = false ";
    }

    if (sAuthor) {
        query += "WITH s CALL db.index.fulltext.queryNodes('authorName', $author) YIELD node AS nodeAuthor " +
                 "MATCH (a1:Author)-[:AUTHOR]->(s) WHERE a1.uuid = nodeAuthor.uuid ";
    }

    if (req.body.classes) {
        query += "WITH s MATCH (c1:Class) WHERE c1.name IN $classes " +
                 "WITH s, collect(c1) as cList " +
                 "MATCH (s)<-[:TAGS]-(head) WHERE head IN cList " +
                 "AND ALL(c in cList WHERE (s)<-[:TAGS]-(c)) ";
    }

    if (sPublisher) {
        query += "WITH s CALL db.index.fulltext.queryNodes('publisherName', $publisher) YIELD node AS nodePub " +
                 "MATCH (p:Publisher)<-[:PUBLISHED_BY]-(e:Edition)<-[:PUB_AS]-(s) " +
                 "WHERE p.uuid = nodePub.uuid ";
    }
    query += "WITH DISTINCT s "; 

    // 2. Calculate the total count of these unique sources
    query += "WITH collect(s) as allSources, count(s) as totalCount ";

    // 3. Unwind to turn them back into rows, but keep the totalCount attached to every row
    query += "UNWIND allSources as s " +
    "WITH s, totalCount as count ";

    // --- FINAL DATA COLLECTION & FILTERING ---
    // Apply res, media, and format filters FIRST so totalCount reflects the final filtered dataset
    query += "MATCH (s)-[:PUB_AS]->(e:Edition)-[:DIST_AS]->(t:Torrent) WHERE t.deleted = false " +
        (req.body.res !== "all" && req.body.res ? "AND t.res = $res " : "") +
        (req.body.media !== "all" && req.body.media ? "AND t.media = $media " : "") +
        (req.body.format !== "all" && req.body.format ? "AND t.format = $format " : "");

    // Calculate totalCount on unique sources AFTER all filters are applied
    query += "WITH DISTINCT s " +
        "WITH collect(s) as allSources, count(s) as totalCount " +
        "UNWIND allSources as s " +
        "WITH s, totalCount as count ";

    // Re-match relations to construct edition/torrent/author shapes
    query += "MATCH (s)-[:PUB_AS]->(e:Edition)-[:DIST_AS]->(t:Torrent) WHERE t.deleted = false " +
        (req.body.res !== "all" && req.body.res ? "AND t.res = $res " : "") +
        (req.body.media !== "all" && req.body.media ? "AND t.media = $media " : "") +
        (req.body.format !== "all" && req.body.format ? "AND t.format = $format " : "") +
        "WITH s, e, t, count " +
        "OPTIONAL MATCH (a:Author)-[:AUTHOR]->(s) " +
        "OPTIONAL MATCH (c:Class)-[:TAGS]->(s) " +    
        "OPTIONAL MATCH (e)-[:PUBLISHED_BY]->(p:Publisher) " +
        "WITH s, count, collect(DISTINCT a) AS authors, " +
        "collect(DISTINCT {edition: e, publisher: p, torrent: t}) AS edition_torrents, " +
        "collect(DISTINCT c) as classes ";
    var column = 0;
    if(req.body.order){
        column = req.body.order[0].column;
    }
  switch(column){
    case '0':
      query += "RETURN s, authors, edition_torrents, classes, count ORDER BY s.updated DESC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "
      break;
    case '1':
      if(req.body.order[0].dir === 'asc'){
        query += "RETURN s, authors, edition_torrents, classes, count ORDER BY s.name ASC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "

      }
      else{
        query += "RETURN s, authors, edition_torrents, classes, count ORDER BY s.name DESC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "

      }
      break;
    case '2':
      if(req.body.order[0].dir === 'asc'){
        query += "RETURN s, authors, edition_torrents, classes, count ORDER BY TOINTEGER(s.snatches) ASC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "

      }
      else{
        query += "RETURN s, authors, edition_torrents, classes, count ORDER BY TOINTEGER(s.snatches) DESC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "
      }
      break;
    case '3':
      if(req.body.order[0].dir === 'asc'){
        query += "RETURN s, authors, edition_torrents, classes, count ORDER BY s.adjDate ASC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "

      }
      else{
        query += "RETURN s, authors, edition_torrents, classes, count ORDER BY s.adjDate DESC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "

      }
      break;    
    case '4':
      if(req.body.order[0].dir === 'asc'){
        query += "RETURN s, authors, edition_torrents, classes, count ORDER BY s.updated ASC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "

      }
      else{
        query += "RETURN s, authors, edition_torrents, classes, count ORDER BY s.updated DESC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "
      }
      break;
    default :
      query += "RETURN s, authors, edition_torrents, classes, count ORDER BY s.updated DESC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "
      break;

  }

 var params = {
        skip: req.body.start,
        limit: req.body.length,
        title: sTitle, // Use sanitized version
        author: sAuthor, // Use sanitized version
        classes: classes,
        publisher: sPublisher, // Use sanitized version
        type: he.encode(he.decode(he.decode(req.body.type))),
        media: req.body.media,
        format: req.body.format,
        res: req.body.res
    };

    session.run(query, params).then(data => {
        session.close();     
        var recordsTotal = 0;
        var recordsFiltered = 0;
        
        if (data.records.length > 0) {
            recordsTotal = parseInt(data.records[0]._fields[4]);
            recordsFiltered = recordsTotal;
        }
        
        return res.json({
            recordsTotal: recordsTotal, 
            recordsFiltered: recordsFiltered, 
            records: data.records
        });
    });
})


// SMEE: The route is now a single door for all node types!
app.post("/node/:label", [
    check("label").trim().escape().isIn(['source', 'author', 'class', 'publisher']),
    check("uuid").notEmpty().trim().escape() 
], async (req, res) => {
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        console.error("KRAKEN ATTACK: Validation Mutiny!", errors.array());
        return res.json({ errors: errors.array() });
    }

    const label = req.params.label; 
    const uuid = req.query.uuid; 
    const { start, length, order } = req.body;
    const session = driver.session();

    // SMEE: Renamed to cypherQuery to avoid collision with the 'query' validator
    // SMEE: The matchClause now uses $uuid placeholder instead of template literals!
    let countClause = "";
    switch(label) {
        case 'source':    countClause = "MATCH (s:Source {uuid: $uuid})"; break;
        case 'author':    countClause = "MATCH (a:Author {uuid: $uuid})-[]->(s:Source)"; break;
        case 'class':     countClause = "MATCH (c:Class {uuid: $uuid})-[:TAGS]->(s:Source)"; break;
        case 'publisher': countClause = "MATCH (p:Publisher {uuid: $uuid})<-[:PUBLISHED_BY]-(e:Edition)<-[:PUB_AS]-(s:Source)"; break;
    }

    let matchClause = ""
    switch(label) {
        case 'source':    matchClause = "MATCH (s1:Source {uuid: $uuid})"; break;
        case 'author':    matchClause = "MATCH (a:Author {uuid: $uuid})-[]->(s1:Source)"; break;
        case 'class':     matchClause = "MATCH (c:Class {uuid: $uuid})-[:TAGS]->(s1:Source)"; break;
        case 'publisher': matchClause = "MATCH (p:Publisher {uuid: $uuid})<-[:PUBLISHED_BY]-(e:Edition)<-[:PUB_AS]-(s1:Source)"; break;
    }

    let orderBy = "s1.updated DESC"; // Default

    if (order && order.length > 0) {
        const dir = order[0].dir === 'asc' ? 'ASC' : 'DESC';
        switch(order[0].column) {
            case '0': orderBy = `s1.updated ${dir}`; break;
            case '1': orderBy = `s1.title ${dir}`; break;
            case '2': orderBy = `s1.snatches ${dir}`; break;
            case '3': orderBy = `s1.adjDate ${dir}`; break;
            case '4': orderBy = `s1.updated ${dir}`; break;
        }
    }

    const cypherQuery = `
        ${countClause}
        WITH s
        MATCH (s)-[:PUB_AS]->(:Edition)-[:DIST_AS]->(t:Torrent) WHERE t.deleted = false
        WITH TOFLOAT(count(DISTINCT s)) AS full_count

        ${matchClause}
        // Step A: Collect metadata first to avoid row multiplication
        OPTIONAL MATCH (authors:Author)-[]->(s1)
        OPTIONAL MATCH (classes:Class)-[:TAGS]->(s1)
        WITH s1, full_count, collect(DISTINCT authors) AS authorList, collect(DISTINCT classes) AS classList

        // Step B: Match Editions and Torrents specifically for this s1
        MATCH (s1)-[:PUB_AS]->(e:Edition)-[:DIST_AS]->(t:Torrent) 
        WHERE t.deleted = false
        OPTIONAL MATCH (e)-[:PUBLISHED_BY]->(p:Publisher)
        
        // Step C: Collect the edition info
        // We use DISTINCT here to ensure Torrent A doesn't appear under Edition B
        WITH s1, full_count, authorList, classList, 
             collect(DISTINCT {publisher: p, edition: e, torrent: t}) AS edition_torrents
        RETURN s1, authorList, edition_torrents, classList, full_count ORDER BY ` + orderBy + ` , s1.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit)`;

    try {
        const data = await session.run(cypherQuery, {
            uuid: uuid,
            skip: start || 0,
            limit: length || 10
        });
         
        session.close();     
        var recordsTotal = 0;
        var recordsFiltered = 0;

        if (data.records.length > 0) {
            recordsTotal = parseInt(data.records[0]._fields[4]);
            recordsFiltered = recordsTotal;
        }

        res.json({
            draw: parseInt(req.body.draw) || 0,
            recordsTotal: recordsTotal,
            recordsFiltered: recordsFiltered,
            records: data.records
        });
    } catch (err) {
        console.error("KRAKEN ATTACK:", err);
        res.status(500).send("KRAKEN ATTACK: Internal Server Error");
    } finally {
        await session.close();
    }
});

app.get("/mahoo", function(req,res){
    cb_scribe.mahoo(driver ,function(data){
        return res.json({uuid : data.records[0]._fields[0].properties.uuid, label : data.records[0].get(0).labels[0]});
    })
})

const graphQuery = `WITH s 
    WHERE s IS NOT NULL 

    // 0. Fetch Hieroglyph for the primary source s
    OPTIONAL MATCH (h:Hieroglyph)<-[:CB_SCRIBE]-(s)

    // 1. Collect direct 1-layer neighbors for s with their exact 1-to-1 Hieroglyphs
    CALL {
        WITH s
        OPTIONAL MATCH (s)<-[:AUTHOR]-(a:Author)
        OPTIONAL MATCH (h_a:Hieroglyph)<-[:CB_SCRIBE]-(a)
        WITH a, h_a LIMIT 15
        RETURN collect(DISTINCT {node: a, hieroglyph: h_a}) AS authorPairs
    }

    CALL {
        WITH s
        OPTIONAL MATCH (s)<-[:TAGS]-(c:Class)
        OPTIONAL MATCH (h_c:Hieroglyph)<-[:CB_SCRIBE]-(c)
        WITH h_c, c LIMIT 15 
        RETURN collect(DISTINCT {node: c, hieroglyph: h_c}) AS classPairs
    }

    CALL {
        WITH s
        OPTIONAL MATCH (s)-[:PUB_AS]->(:Edition)-[:PUBLISHED_BY]->(p:Publisher)
        WHERE p.name <> ''
        OPTIONAL MATCH (h_p:Hieroglyph)<-[:CB_SCRIBE]-(p)
        WITH h_p, p LIMIT 15 
        RETURN collect(DISTINCT {node: p, hieroglyph: h_p}) AS publisherPairs
    }

    WITH s, h, authorPairs, classPairs, publisherPairs,
         [ap IN authorPairs | ap.node] AS authors,
         [cp IN classPairs | cp.node] AS classes,
         [pp IN publisherPairs | pp.node] AS publishers

    // 2a. Fetch up to 9 sources per class
    UNWIND (CASE WHEN size(classes) = 0 THEN [null] ELSE classes END) AS c_elem
    CALL {
        WITH c_elem, s
        OPTIONAL MATCH (c_elem)-[:TAGS]->(s2:Source)-[:PUB_AS]->(:Edition)-[:DIST_AS]->(t2:Torrent)
         WHERE c_elem IS NOT NULL AND t2.deleted = false AND s2 <> s
        RETURN s2
        ORDER BY s2.snatches DESC LIMIT 5
    }
    WITH s, h, authorPairs, classPairs, publisherPairs, authors, classes, publishers, collect(DISTINCT s2) AS s2_classes

    // 2b. Fetch up to 6 sources per author
    UNWIND (CASE WHEN size(authors) = 0 THEN [null] ELSE authors END) AS a_elem
    CALL {
        WITH a_elem, s
        OPTIONAL MATCH (a_elem)-[:AUTHOR]->(s2:Source)-[:PUB_AS]->(:Edition)-[:DIST_AS]->(t2:Torrent)
         WHERE a_elem IS NOT NULL AND t2.deleted = false AND s2 <> s
        RETURN s2 ORDER by s2.snatches DESC 
        LIMIT 3
    }
    WITH s, h, authorPairs, classPairs, publisherPairs, authors, classes, publishers, s2_classes, collect(DISTINCT s2) AS s2_authors

    // 2c. Fetch up to 3 sources per publisher
    UNWIND (CASE WHEN size(publishers) = 0 THEN [null] ELSE publishers END) AS p_elem
    CALL {
        WITH p_elem, s
        OPTIONAL MATCH (p_elem)<-[:PUBLISHED_BY]-(:Edition)<-[:PUB_AS]-(s2:Source)-[:PUB_AS]->(:Edition)-[:DIST_AS]->(t2:Torrent)
         WHERE p_elem IS NOT NULL AND t2.deleted = false AND s2 <> s AND p_elem.name <> '' 
        RETURN s2 ORDER BY s2.snatches DESC 
        LIMIT 3
    }
    WITH s, h, authorPairs, classPairs, publisherPairs, authors, classes, publishers, s2_classes, s2_authors, collect(DISTINCT s2) AS s2_publishers

    // 3. Combine and deduplicate all s2 lists
    UNWIND (s2_classes + s2_authors + s2_publishers) AS s2_item
    WITH s, h, authorPairs, classPairs, publisherPairs, authors, classes, publishers, [x IN collect(DISTINCT s2_item) WHERE x IS NOT NULL] AS s2_list

    // 4. Fetch metadata and exact 1-to-1 Hieroglyphs for s2 sources and their neighbors
    UNWIND (CASE WHEN size(s2_list) = 0 THEN [null] ELSE s2_list END) AS s2
    OPTIONAL MATCH (h_s2:Hieroglyph)<-[:CB_SCRIBE]-(s2)

    CALL {
        WITH s2
        OPTIONAL MATCH (s2)<-[:AUTHOR]-(a_s2:Author)
        OPTIONAL MATCH (h_a_s2:Hieroglyph)<-[:CB_SCRIBE]-(a_s2)
        WITH a_s2, h_a_s2 LIMIT 15
        RETURN collect(DISTINCT {node: a_s2, hieroglyph: h_a_s2}) AS authorPairs_s2
    }

    CALL {
        WITH s2
        OPTIONAL MATCH (s2)<-[:TAGS]-(c_s2:Class)
        OPTIONAL MATCH (h_c_s2:Hieroglyph)<-[:CB_SCRIBE]-(c_s2)
        WITH c_s2, h_c_s2 LIMIT 15
        RETURN collect(DISTINCT {node: c_s2, hieroglyph: h_c_s2}) AS classPairs_s2
    }

    CALL {
        WITH s2
        OPTIONAL MATCH (s2)-[:PUB_AS]->(:Edition)-[:PUBLISHED_BY]->(p_s2:Publisher) 
        WHERE p_s2.name <> '' 
        OPTIONAL MATCH (h_p_s2:Hieroglyph)<-[:CB_SCRIBE]-(p_s2)
        WITH p_s2, h_p_s2 LIMIT 15
        RETURN collect(DISTINCT {node: p_s2, hieroglyph: h_p_s2}) AS publisherPairs_s2
    }

    WITH s, h, authorPairs, classPairs, publisherPairs, s2, h_s2, authorPairs_s2, classPairs_s2, publisherPairs_s2

    // 5. Collect connected sources bundle cleanly
    WITH s, h, authorPairs, classPairs, publisherPairs,
         [item IN collect(DISTINCT {
             source: s2,
             hieroglyph: h_s2,
             authorPairs: authorPairs_s2,
             classPairs: classPairs_s2,
             publisherPairs: publisherPairs_s2
         }) WHERE item.source IS NOT NULL] AS allConnectedSources

    RETURN s, 
           h,
           authorPairs, 
           classPairs, 
           publisherPairs, 
           allConnectedSources LIMIT 64`;

app.post("/node_graph/:label", [
    check("label").trim().escape().isIn(['source', 'author', 'class', 'publisher']),
    check("uuid").notEmpty().trim().escape()
], async(req,res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.json({ errors: errors.array() });
    }
    const session = driver.session();

    var query = ""
    switch(req.params.label){
        case "source":
            query = "MATCH (s:Source {uuid : $uuid})-[:PUB_AS]->(:Edition)-[:DIST_AS]->(t:Torrent) WHERE t.deleted = false ";
            break;
        case "author" :
            query = "MATCH (a:Author {uuid : $uuid})-[:AUTHOR]->(s:Source)-[:PUB_AS]->(:Edition)-[:DIST_AS]->(t:Torrent) WHERE t.deleted = false "
            break;
        case "class":
            query = "MATCH (c:Class {uuid : $uuid})-[:TAGS]->(s:Source)-[:PUB_AS]->(:Edition)-[:DIST_AS]->(t:Torrent) WHERE t.deleted = false "
            break;
        case "publisher":
            query = "MATCH (p:Publisher {uuid : $uuid})<-[:PUBLISHED_BY]-(e:Edition)<-[:PUB_AS]-(s:Source) "
            query += "MATCH (s)-[:PUB_AS]->(e)-[:DIST_AS]->(t:Torrent) WHERE t.deleted = false "
            break;
    }
    query += graphQuery;

    const params = {uuid : req.body.uuid};
    session.run(query, params).then(data => {
        session.close();
        return res.json({ gData: data.records });
    }).catch(err => {

        session.close();
        console.error("Neo4j Error:", err);
        res.status(500).json({ error: err.message });
    });
})



app.post("/graph_search", 
    check("all").trim().escape().isLength({max:100}), 
    check("title").trim().escape().isLength({max: 400}),
    check("author").trim().escape().isLength({max: 200}), 
    check("classes").trim().escape().isLength({max:1251}).toLowerCase(),
    check("publisher").trim().escape().isLength({max: 612}), 
    check("type").trim().escape().isLength({max:200}), 
    check("media").trim().escape().isLength({max:350}),
    check("format").trim().escape().isLength({max:360}), 
    check("res").trim().escape().isLength({max : 256}),
    function(req, res) {    
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.json({ errors: errors.array() });

        let classes = []; 
        if (req.body.classes) {
            try {
                let parsed = JSON.parse(he.decode(req.body.classes));
                if (typeof parsed === 'string') parsed = parsed.split(",");
                classes = parsed.map(c => he.decode(c.trim()).replace(/['"]+/g, '')).filter(c => c.length > 0);
            } catch (e) { 
                classes = []; 
            }
        }

        function escapeLucene(val) {
            if (!val) return "";
            return val.replace(/([\+\-\!\(\)\{\}\[\]\^\~\\\"\*\?\:\/]|&&|\|\|)/g, "\\$1").trim();
        }

        let title = remove_stopwords(req.body.title || "").replace(/[:!#;]/g, " ");
        let author = remove_stopwords(req.body.author || "").replace(/[:!#;]/g, " ");
        let publisher = remove_publisher_stopwords(req.body.publisher || "").replace(/[:!]/g, " ");

        let sTitle = escapeLucene(title);
        let sAuthor = escapeLucene(author);
        let sPublisher = escapeLucene(publisher);

        const hasActiveSearch = (sTitle && sTitle !== "\\-") || 
                                (sAuthor && sAuthor !== "\\-") || 
                                (sPublisher && sPublisher !== "\\-") || 
                                (classes.length > 0) ||
                                (req.body.type && req.body.type !== "all") ||
                                (req.body.media && req.body.media !== "all") ||
                                (req.body.format && req.body.format !== "all") ||
                                (req.body.res && req.body.res !== "all");

        const session = driver.session();
        let query = "";

        if (hasActiveSearch) {
            let branches = [];

            if (sTitle && sTitle !== "\\-") {
                branches.push(`
                    CALL db.index.fulltext.queryNodes('source_name', $title) YIELD node AS titleSource
                    WHERE titleSource:Source
                    RETURN titleSource AS s
                `);
            }

            if (sAuthor && sAuthor !== "\\-") {
                branches.push(`
                    CALL db.index.fulltext.queryNodes('authorSearch', $author) YIELD node AS aNode
                    MATCH (aNode)-[:AUTHOR]->(authorSource:Source)
                    RETURN authorSource AS s
                `);
            }

            if (sPublisher && sPublisher !== "\\-") {
                branches.push(`
                    CALL db.index.fulltext.queryNodes('publisherName', $publisher) YIELD node AS pNode
                    MATCH (pNode)<-[:PUBLISHED_BY]-(:Edition)<-[:PUB_AS]-(pubSource:Source)
                    RETURN pubSource AS s
                `);
            }

            if (classes.length > 0) {
                branches.push(`
                    MATCH (cNode:Class)-[:TAGS]->(classSource:Source)
                    WHERE cNode.name IN $classes
                    RETURN classSource AS s
                `);
            }

            if (branches.length === 0) {
                branches.push(`
                    MATCH (s:Source)
                    RETURN s
                `);
            }

            query += "CALL { " + branches.join(" UNION ") + " } ";
            query += "MATCH (s)-[:PUB_AS]->(:Edition)-[:DIST_AS]->(t:Torrent) WHERE t.deleted = false ";

            if (req.body.media !== "all" && req.body.media) query += "AND t.media = $media ";
            if (req.body.format !== "all" && req.body.format) query += "AND t.format = $format ";
            if (req.body.res !== "all" && req.body.res) query += "AND t.res = $res ";
            if (req.body.type && req.body.type !== "all") query += "AND s.type = $type ";

            query += "WITH DISTINCT s ";
        } else {
            query += "MATCH (s:Source)-[:PUB_AS]->(:Edition)-[:DIST_AS]->(t:Torrent) WHERE t.deleted = false " +
                     "WITH DISTINCT s ";
        }

        const seedLimit = 150;

        query += graphQuery;

        var params = {
            title: sTitle, 
            author: sAuthor, 
            classes: classes, 
            publisher: sPublisher, 
            type: req.body.type, 
            media: req.body.media, 
            format: req.body.format,
            res: req.body.res
        };

        session.run(query, params).then(data => {
            session.close();
            return res.json({ gData: data.records });
        }).catch(err => {
            session.close();
            console.error("Neo4j Error:", err);
            res.status(500).json({ error: err.message });
        });
    }
);

app.get("/search", check("term").trim().escape(), check("field").not().isEmpty().trim().escape(), check("upload").trim().escape(), function(req, res) {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.json({ errors: errors.array() });
    }

    // 1. Process the term
    let term = req.query.term || "";
    
    if (req.query.field === "search_publishers") {
        term = remove_publisher_stopwords(term);
    } else {
        term = remove_stopwords(term);
    }

    // 2. Clean and Sanitize
    term = term.replace(/[:!;]/g, "");

    function escapeLucene(val) {
        return val.replace(/([\+\-\!\(\)\{\}\[\]\^\~\\\"\*\?\:\/]|&&|\|\|)/g, "\\$1");
    }

    let sanitizedTerm = escapeLucene(term).trim();

    // 3. THE CRITICAL GUARD: Stop if empty or just an escaped hyphen
    if (!sanitizedTerm || sanitizedTerm === "\\-") {
        return res.json([]); // Return empty list instead of hitting the DB
    }

    // 4. Build Query
    const session = driver.session();
    var query = "";

    switch (req.query.field) {
        case "search_sources":
            query = "CALL db.index.fulltext.queryNodes('sourceName', $sourceName) YIELD node " +
                    "MATCH (s:Source)-[]->(e:Edition)-[]->(t:Torrent {deleted : false}) WHERE s.uuid = node.uuid " +
                    "RETURN DISTINCT s";
            break;
        case "search_authors":
            query = "CALL db.index.fulltext.queryNodes('authorName', $authorName) YIELD node " +
                    "MATCH (a:Author)-[:AUTHOR]->(:Source) ";
            if (req.query.upload !== "true") {
                query += "-[]->(e:Edition)-[]->(t:Torrent {deleted : false}) ";
            }
            query += "WHERE a.uuid = node.uuid RETURN DISTINCT a";
            break;
        case "search_classes":
            query = "MATCH (c:Class {name : $className})-[]->(s:Source)-[]->(e:Edition)-[]->(t:Torrent {deleted : false}) " +
                    "RETURN DISTINCT c";
            break;
        case "search_publishers":
            query = "CALL db.index.fulltext.queryNodes('publisherName', $publisherName) YIELD node " +
                    "MATCH (p:Publisher)<-[]-(e:Edition)-[]->(t:Torrent {deleted : false}) WHERE p.uuid = node.uuid " +
                    "RETURN DISTINCT p";
            break;
        default:
            session.close();
            return res.status(400).send("Invalid field");
    }

    var params = {
        sourceName: sanitizedTerm, 
        authorName: sanitizedTerm, 
        publisherName: sanitizedTerm,
        className: sanitizedTerm, // Already handled in your code
    };

    session.run(query, params).then(data => {
        session.close();
    
        // Map the Neo4j records back to the format the autocomplete expects
        var recordData = [];
        if (data.records) {
            data.records.forEach(function(record) {
                // Reaching into the first field returned (s, a, c, or p)
                const node = record._fields[0];
                recordData.push({
                    label: node.properties.name,
                    value: node.properties.uuid
                });
            });
        }
        return res.json(recordData); // Return the array directly
    }).catch(err => {
        session.close();
        console.error("Search Error:", err);
        res.status(500).json([]); // Return empty array on error so frontend doesn't crash
    });
});

var torrentQuery = "OPTIONAL MATCH (a:Author)-[]->(s) " + 
  "OPTIONAL MATCH (e:Edition)<-[:PUB_AS]-(s) " +
  "MATCH (e)-[:DIST_AS]->(t:Torrent) WHERE t.deleted = false " +
  "OPTIONAL MATCH (e)-[:PUBLISHED_BY]->(p:Publisher) WHERE t.deleted = false " +
  "OPTIONAL MATCH (c:Class)-[:TAGS]->(s) " +
  "WITH s, a, collect(DISTINCT{publisher :p, edition : e, torrent: t} ) AS edition_torrents, c, count "

app.post("/sources", [check("start").trim().escape(), check("length").trim().escape()], async function(req,res){
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.json({ errors: errors.array() });
  }
  const session = driver.session()

  var query = '';

  var params = {};
  query += "MATCH (s:Source)-[:PUB_AS]->(e:Edition)-[:DIST_AS]->(t:Torrent) " +
         "WHERE t.deleted = false " +
         "WITH count(DISTINCT s) as totalCount " + // Standardize variable name
         "MATCH (s:Source) " + // Re-match sources
         "WHERE (s)-[:PUB_AS]->(:Edition)-[:DIST_AS]->(:Torrent {deleted: false}) " +
         "WITH s, totalCount as count "; // Pass 'count' into the next part of the query

query += torrentQuery;
var column = '0';
if(req.body.order){
    column = req.body.order[0].column;
}
  switch(column){
    case '0':
      query += "RETURN s, collect(DISTINCT a), edition_torrents, collect(DISTINCT c), count ORDER BY s.updated DESC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "
      break;
    case '1':
      if(req.body.order[0].dir === 'asc'){
        query += "RETURN s, collect(DISTINCT a), edition_torrents, collect(DISTINCT c), count ORDER BY s.name ASC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "

      }
      else{
        query += "RETURN s, collect(DISTINCT a), edition_torrents, collect(DISTINCT c), count ORDER BY s.name DESC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "

      }
      break;
    case '3':
      if(req.body.order[0].dir === 'asc'){
        query += "RETURN s, collect(DISTINCT a), edition_torrents, collect(DISTINCT c), count ORDER BY s.adjDate ASC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "

      }
      else{
        query += "RETURN s, collect(DISTINCT a), edition_torrents, collect(DISTINCT c), count ORDER BY s.adjDate DESC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "

      }
      break;    
    case '2':
      if(req.body.order[0].dir === 'asc'){
        query += "RETURN s, collect(DISTINCT a), edition_torrents, collect(DISTINCT c), count ORDER BY s.snatches ASC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "

      }
      else{
        query += "RETURN s, collect(DISTINCT a), edition_torrents, collect(DISTINCT c), count ORDER BY s.snatches DESC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "
      }
      break;
    case '4':
      if(req.body.order[0].dir === 'asc'){
        query += "RETURN s, collect(DISTINCT a), edition_torrents, collect(DISTINCT c), count ORDER BY s.updated ASC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "

      }
      else{
        query += "RETURN s, collect(DISTINCT a), edition_torrents, collect(DISTINCT c), count ORDER BY s.updated DESC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "
      }
      break;
    default :
      query += "RETURN s, collect(DISTINCT a), edition_torrents, collect(DISTINCT c), count ORDER BY s.updated DESC, s.uuid DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "
      break;

  }

  params = {skip : req.body.start, limit : req.body.length}

    session.run(query, params).then(data => {
        session.close();     
        var recordsTotal = 0;
        var recordsFiltered = 0;
        
        if (data.records.length > 0) {
            recordsTotal = parseInt(data.records[0]._fields[4]);
            recordsFiltered = recordsTotal;
        }
        
        return res.json({
            recordsTotal: recordsTotal, 
            recordsFiltered: recordsFiltered, 
            records: data.records
        });
    });
})



function decodeEntities(encodedString) {
    var translate_re = /&(nbsp|amp|quot|lt|gt);/g;
    var translate = {
        "nbsp":" ",
        "amp" : "&",
        "quot": "\"",
        "lt"  : "<",
        "gt"  : ">"
    };
    return encodedString.replace(translate_re, function(match, entity) {
        return translate[entity];
    }).replace(/&#(\d+);/gi, function(match, numStr) {
        var num = parseInt(numStr, 10);
        return String.fromCharCode(num);
    });
}

function camelize(str) {
  return str.replace(/(?:^\w|[A-Z]|\b\w)/g, function(word, index) {
    return index === 0 ? decodeEntities(decodeEntities(word.toLowerCase())) : decodeEntities(decodeEntities(word.toUpperCase()));
  }).replace(/\s+/g, '');
}
app.post("/rev/:infoHash", check("infoHash").trim().escape().not().isEmpty(), async function (req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    console.log(errors);
    return res.json({ errors: errors.array() });
  }

  const session = driver.session();
  const params = { infoHash: req.params.infoHash };

  const query = `
    MATCH (t:Torrent {infoHash: $infoHash})
    WITH DISTINCT t
    SET t.snatches = toFloat(coalesce(t.snatches, 0) + 1)

    WITH t
    OPTIONAL MATCH (e:Edition)-[:DIST_AS]->(t)
    OPTIONAL MATCH (p:Publisher)<-[:PUBLISHED_BY]-(e)
    WITH t,
         [x IN collect(DISTINCT e) WHERE x IS NOT NULL] AS editions,
         [x IN collect(DISTINCT p) WHERE x IS NOT NULL] AS publishers
    FOREACH (e IN editions | SET e.snatches = toFloat(coalesce(e.snatches, 0) + 1))
    FOREACH (p IN publishers | SET p.snatches = toFloat(coalesce(p.snatches, 0) + 1))

    WITH t, editions
    OPTIONAL MATCH (s:Source)-[:PUB_AS]->(e) WHERE e IN editions
    WITH t, [x IN collect(DISTINCT s) WHERE x IS NOT NULL] AS sources
    FOREACH (s IN sources |
      SET s.snatches = toFloat(coalesce(s.snatches, 0) + 1),
          s.count = coalesce(s.count, 0) + 1,
          s.lastSnatched = datetime()
    )

    WITH sources
    OPTIONAL MATCH (c:Class)-[:TAGS]-(s) WHERE s IN sources
    WITH sources, [x IN collect(DISTINCT c) WHERE x IS NOT NULL] AS classes
    FOREACH (c IN classes |
      SET c.snatches = toFloat(coalesce(c.snatches, 0) + 1),
          c.updated = datetime()
    )

    WITH sources
    OPTIONAL MATCH (a:Author)-[:AUTHOR]->(s) WHERE s IN sources
    WITH [x IN collect(DISTINCT a) WHERE x IS NOT NULL] AS authors
    FOREACH (a IN authors |
      SET a.snatches = toFloat(coalesce(a.snatches, 0) + 1)
    )
  `;

  try {
    await session.run(query, params);
    return res.status(200).end();
  } catch (err) {
    console.error("Error in POST /rev/:infoHash:", err);
    return res.status(500).json({ error: "Failed to record rev" });
  } finally {
    await session.close();
  }
});

var top10Query = "WITH s, count ORDER BY s.snatches DESC LIMIT 250 " +
    "OPTIONAL MATCH (a:Author)-[]->(s)-[]-(e:Edition)-[]-(t:Torrent) WHERE t.deleted = false " + 
    "WITH s, a, count " +  
    "OPTIONAL MATCH (p:Publisher)<-[:PUBLISHED_BY]-(e:Edition)<-[:PUB_AS]-(s) " +
    "WITH s, a, count " +
    "OPTIONAL MATCH (s)-[:PUB_AS]->(e:Edition)-[:DIST_AS]->(t:Torrent) WHERE t.deleted = false " +
    "OPTIONAL MATCH (e)-[:PUBLISHED_BY]->(p:Publisher) " +
    "WITH s, a, e, t, p, count " +  
    "OPTIONAL MATCH (c:Class)-[:TAGS]->(s) " +
    "WITH s, a, collect(DISTINCT CASE WHEN e IS NOT NULL AND t IS NOT NULL THEN {publisher: p, edition: e, torrent: t} END) AS raw_editions, c, count " +
    "WITH s, a, [x IN raw_editions WHERE x IS NOT NULL] AS edition_torrents, c, count ";

app.post("/top10/:time", check("time").trim().escape(), async function(req,res){
  const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.json({ errors: errors.array() });
    }
    const session = driver.session()

    var params = {limit : req.body.length, skip : req.body.start}

    switch(req.params.time){
      case "day":
        params.time = "P1D";
        break;
      case "week":
        params.time = "P7D";
        break;
      case "month":
        params.time = "P30D";
        break;
      case "year":
        params.time = "P365D";
        break;
      case "alltime":
        params.time = "P99Y";
        break;
    }

    var query = "WITH DATETIME() - duration($time) AS threshold " +
                "MATCH (t:Torrent)<-[]-(e:Edition)<-[]-(s:Source) WHERE t.deleted = false AND t.snatches > TOFLOAT(0) " + 
                "AND s.top10 > threshold " + // set to s.top10 > threshold for top10 based on upload date
                "WITH s LIMIT 250 " +
                "WITH count(DISTINCT s) AS count " +
                "WITH DATETIME() - duration($time) AS threshold, count " + // set to s.top10 > threshold for top10 based on upload date
                "MATCH (t:Torrent)<-[]-(e:Edition)<-[]-(s:Source) WHERE t.deleted = false AND t.snatches > TOFLOAT(0) " + 
                "AND s.top10 > threshold "

    query += top10Query;
    query += "WITH s, a, edition_torrents, c, count " 
    query += "RETURN s, collect(DISTINCT a), edition_torrents, collect(DISTINCT c), TOFLOAT(count) ORDER BY s.snatches DESC SKIP TOINTEGER($skip) LIMIT TOINTEGER($limit) "

    session.run(query,params).then(async data => {
      session.close();
            
     var total = 0;
      if(data.records.length > 0){
          total = data.records[0]._fields[4]

        }

      return res.json({recordsTotal : total, recordsFiltered : total, records: data.records});
    })

})


app.post("/create_author", check("name").trim().escape().not().isEmpty().isLength({max : 256}).withMessage("Author must be <= 256 characters"), function(req,res){
  const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.json({ errors: errors.array() });
    }
    const session = driver.session()
    var searchableDecoded = he.decode(req.body.name);
    var searchable = he.encode(searchableDecoded.split(",")[0]);
    session.run('MERGE (a:Author {name : $authorName, searchable : $searchable, snatches : toFloat(0)}) ' +
    'ON CREATE SET a.uuid = randomUUID() ' +
    'RETURN a.uuid AS uuid, a.name AS name' ,{authorName : he.encode(req.body.name), searchable : searchable}).then(data => {
        session.close()
        return res.json({uuid : data.records[0].get('uuid'), name : data.records[0].get('name')});
    })    
})

app.post("/add_author", check("name").trim().escape().not().isEmpty().isLength({max : 256}).withMessage("Author must be <= 256 characters"), function(req,res){
  const errors = validationResult(req);
    if (!errors.isEmpty()) {
        console.log(errors.array())
      return res.json({ errors: errors.array() });
    }
    const session = driver.session()
    session.run('MATCH (a:Author {name : $authorName}) ' +
      'RETURN a.uuid AS uuid, a.name AS name', {authorName : he.decode(req.body.name)}).then(data => {
        session.close()
        if(data.records[0]){
          return res.json({uuid : data.records[0].get('uuid'), name : data.records[0].get('name')});
        }
        else{
          return res.json({});
        }
      })  
})


app.get("/upload/:uuid", check("uuid").trim().escape().isLength({max:256}), function(req,res){
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    console.log(util.inspect(errors.array()));
    return res.json({ errors: errors.array() });
  }
  const session = driver.session()

  var query = '';
  var params = {};

  query += "MATCH (s:Source {uuid : $uniqueID}) " +
  "WITH s " +
  "OPTIONAL MATCH (a:Author)-[]->(s) " +
  "WITH s, a " +
  "OPTIONAL MATCH (c:Class)-[]->(s) " +
  "WITH s, a, c " +
  "MATCH (e:Edition)<-[:PUB_AS]-(s) " +
  "OPTIONAL MATCH (p:Publisher)<-[:PUBLISHED_BY]-(e) " +
  "WITH s,p,a,e,c, {title : e.title, date: e.date, pages : e.pages, img: e.img, uuid: e.uuid, publisher: p.name} AS edition " +
  "OPTIONAL MATCH (t:Torrent)<-[:DIST_AS]-(e) " +
  "RETURN s.name AS title, COLLECT(DISTINCT {uuid: a.uuid, name : a.name}) AS author, COLLECT(DISTINCT c.name) AS classes, s.date AS date, " +
  "collect(DISTINCT edition) AS editions, COLLECT(DISTINCT t) AS torrents, s.type AS type"

  params["uniqueID"] = req.params.uuid;

  session.run(query , params).then(data => {
    session.close();

    return res.json({record : data.records[0]});
  })
})

const INFOHASH_V1_RE = /^[0-9a-f]{40}$/i;
const INFOHASH_V2_RE = /^[0-9a-f]{64}$/i;

function extractInfoHash(req) {
    if (req.params && typeof req.params.infoHash === "string") {
        return req.params.infoHash.trim();
    }
    if (req.body && typeof req.body.infoHash === "string") {
        return req.body.infoHash.trim();
    }
    if (req.body && req.body.torrent) {
        let torrent = req.body.torrent;
        if (typeof torrent === "string") {
            try {
                torrent = JSON.parse(torrent);
            } catch (_) {
                return "";
            }
        }
        if (torrent && typeof torrent.infoHash === "string") {
            return torrent.infoHash.trim();
        }
    }
    return "";
}

function isValidInfoHash(hash) {
    return typeof hash === "string" && (INFOHASH_V1_RE.test(hash) || INFOHASH_V2_RE.test(hash));
}

function requireValidInfoHash(req, res, next) {
    const rawHash = extractInfoHash(req);
    if (!isValidInfoHash(rawHash)) {
        return res.status(400).json({
            errors: [{ msg: "Valid torrent infoHash (40-char hex v1 or 64-char hex v2) is required." }]
        });
    }
    req.validatedInfoHash = rawHash.toLowerCase();
    return next();
}

app.post("/upload/:uuid", requireValidInfoHash, check("APA").trim().escape(), check("type").trim().escape(), 
  check("edition_no").trim().escape().isLength({max: 256}), check("edition_pages").trim().escape().isLength({max :256}), 
  check("edition_publisher").trim().escape().isLength({max:256}), 
  check("uuid").trim().escape().isLength({max:256}), check("edition_date").trim().escape().isLength({max:256}), 
  check("date").trim().escape().isLength({max:256}), check("classes").trim().escape().toLowerCase().isLength({max:3000}), 
  check("torrent").trim().escape(),
   check("edition_title").trim().escape().isLength({max:256}), check("authors").trim().escape().isLength({max : 9000}), 
   check("edition_uuid").trim().escape(),check("coverUrl").trim().escape(),
   check("title").trim().escape().not().isEmpty().isLength({max : 256}).withMessage("Primary Source Title must be >0<= 256 characters"), async function(req,res){
  const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log(util.inspect(errors.array()));
      return res.json({ errors: errors.array() });
    }

    if(req.body.authors){
      var authors = JSON.parse(he.decode(req.body.authors));
    }


    var torrent = JSON.parse(he.decode(req.body.torrent));

    if(!torrent.infoHash){
        return res.json({errors : [{msg: "No infoHash found, please upload a legal file to be processed by WebTorrent!"}]})
    }

    if(req.params.uuid === "undefined" && torrent && !torrent.infoHash){
      return res.json({errors : [{msg : "You must upload a torrent file."}]})
    }

    const session = driver.session()

    var query = '';
    var params = {};

    var edition;
    if(req.body.edition_title.length === 0){
      edition = ""
    }
    else{
      edition = req.body.edition_title;
    }

    var classes = JSON.parse(he.decode(req.body.classes));
    if(classes[0] === ['']){
      classes = []
    }
    else{
      for (var i = 0; i < classes.length; i++) {
       classes[i] = he.encode(classes[i].trim())
      }  
    }

     function parseHistoricalDate(rawDate) {
      if (rawDate === undefined || rawDate === null) return 0;

      var raw = String(rawDate).trim();
      if (!raw) return 0;

      // Extract the first number/range before stripping non-digits (supports "45-10 B.C." -> "45")
      var rangeMatch = raw.match(/(-?\d+(?:\.\d+)?)\s*(?:–|-|to)\s*(-?\d+(?:\.\d+)?)/i);
      var numMatch = rangeMatch ? rangeMatch[1] : (raw.match(/-?\d+(?:\.\d+)?/) || [])[0];

      if (numMatch === undefined) {
        return raw; // e.g., "Cold War Era"
      }

      var value = parseFloat(numMatch);
      if (Number.isNaN(value)) return raw;

      var upper = raw.toUpperCase();
      var isCentury = /\b\d+(?:ST|ND|RD|TH)?\s+CENTURY\b/.test(upper) || /\bCENTURY\b/.test(upper);
      var isBce = /\bB\.?\s*C\.?\s*E?\.?\b/.test(upper) || /\bBC\b/.test(upper);

      if (isCentury) {
        value = value * 100;
      }

      return isBce ? -Math.abs(value) : value;
    }

    var date = req.body.date;
    var adjDate = parseHistoricalDate(date);
    if(req.params.uuid === "undefined"){

      async function newUpload(){

          query += 'MERGE (s:Source {name : $sourceTitle, coverUrl : $coverUrl, snatches: toFloat(0), top10: DATETIME(), count : 0, ' +
          'type: $sourceType, date: $sourceDate, adjDate : $adjDate, uuid : randomUUID(), updated : toFloat(TIMESTAMP()), ' +
          'created_at: toFloat(TIMESTAMP())}) ' +

            'FOREACH( ' + 
              'class IN $classes | MERGE (c:Class {name : class}) ' +
              'ON CREATE SET c.uuid = randomUUID(), c.snatches = toFloat(0) ' +
              'MERGE (s)<-[:TAGS]-(c) ' + 
            ') ' +

            'MERGE (e:Edition {title : $editionTitle, snatches: toFloat(0), publisher: $editionPublisher, uuid : randomUUID()})<-[:PUB_AS]-(s) ' +
            'SET e.pages = $editionPages, e.no = $editionNo, e.date = $editionDate, e.img = $editionIMG, e.created_at = toFloat(TIMESTAMP()) '     
            if(req.body.edition_publisher){
                 query += 'MERGE (p:Publisher {name : $editionPublisher}) ' +
                'ON CREATE SET p.uuid = randomUUID(), p.snatches = TOFLOAT(0) ' +
                'MERGE (p)<-[:PUBLISHED_BY]-(e) '
            }
            
            query += 'CREATE (t:Torrent {infoHash: $infoHash, Fsize : $torrentSize, res: $res, coverUrl : $coverUrl, media : $media, format: $format})<-[:DIST_AS]-(e) ' +
            'SET t.snatches = toFloat(0), t.uuid = randomUUID(), t.created_at = toFloat(TIMESTAMP()), t.deleted = false, t.created_at = toFloat(TIMESTAMP()) '

          params["sourceTitle"] = he.encode(req.body.title);
          params["sourceDate"] = he.encode(req.body.date);
          params["adjDate"] = adjDate;
          params["editionTitle"] = he.encode(edition);
          params["editionIMG"] = req.body.edition_img ? he.encode(req.body.edition_img) : null;
          params["editionPublisher"] = he.encode(req.body.edition_publisher).toLowerCase();
          params["editionPages"] = he.encode(req.body.edition_pages);
          params["editionDate"] = he.encode(req.body.edition_date);
          params["editionNo"] = he.encode(req.body.edition_no);
          params["classes"] = classes;
          params["sourceType"] = he.encode(req.body.type);
          params["torrentSize"] = parseFloat(torrent.size);
          params["infoHash"] = he.encode(torrent.infoHash);
          params["media"] = he.encode(torrent.media);
          params["format"] = he.encode(torrent.format);
          params["res"] = he.encode(torrent.res);
          params["webseed"] = he.encode(JSON.stringify([torrent.webseed]));
          params["coverUrl"] = he.encode(req.body.coverUrl);
          params["name"] = he.encode(torrent.name);

          if(authors && authors.length > 0){
            authors.forEach(function(author, i){  
               query += 'WITH s ' + 
              'OPTIONAL MATCH (a:Author {uuid : $authorUUID' + i + '}) ' +
              'WITH s, a ' + 
              'MERGE (s)<-[au:AUTHOR]-(a) '
              params["authorUUID" + i] = author.uuid;
            })
          }
          query += 'RETURN s.uuid AS uuid '

          session.run(query , params).then(async data => {
                session.close()
                var classTags = ""
                classes.forEach(function(c, i){
                  classTags += "#" + he.decode(camelize(c))
                  if(i !== classes.length - 1){
                    classTags += ", "
                  }
                })
                /*setTimeout(function(){
                  postTweet(he.decode(req.body.APA.substring(0, 180)) + " " + params.format +
                       " Torrent at propagate.info/#source?uuid=" + data.records[0]._fields[0] + " " +
                      classTags)
                },1000)*/
                
                if(req.user){

                  promote(data.records[0]._fields[1].properties)

                }
               
                return res.json({"uuid" : data.records[0]._fields[0]});
            })  
          .catch(function(err){
            if(err.code === "Neo.ClientError.Schema.ConstraintValidationFailed"){
              err = "Torrent infoHash already exists on the site."
            }
            console.log("NEO4J ERROR: " + err);
            return res.json({errors: [{msg : err}]})
          })
      }

      newUpload();

    }
    //existing upload condition
    else{
      var edition_uuid =
      req.body.edition_uuid &&
      req.body.edition_uuid !== "null" &&
      req.body.edition_uuid !== "undefined"
        ? req.body.edition_uuid
        : null;

       params["edition_uuid"] = edition_uuid;

       if(torrent.infoHash){
            query += 'MATCH (s:Source {uuid : $uniqueID}) ' +
            "SET s.name = $title, s.adjDate = $adjDate, s.updated = toFloat(TIMESTAMP()), s.top10 = DATETIME(), s.coverUrl = $coverUrl " +
            'WITH s ' +
            'FOREACH( ' + 
              'class IN $classes | MERGE (c:Class {name : class}) ' +
              'ON CREATE SET c.uuid = randomUUID(), c.snatches = toFloat(0) ' +
              'MERGE (s)<-[:TAGS]-(c) ' + 
            ') '
            // 1. Find or create the node based on the UUID provided
            query += "MERGE (e:Edition {uuid: coalesce($edition_uuid, randomUUID())}) "

           //empty in dropdown, since coalesce null is not an edition.uuid
            query += 'ON CREATE SET ' +
                     'e.uuid = randomUUID(), e.snatches = 0.0, e.no = $editionNo, ' +
                     'e.date = $editionDate, e.created_at = TOFLOAT(TIMESTAMP()), ' +
                     'e.pages = $editionPages, e.title = $editionTitle, e.publisher = $editionPublisher '              

            query += 'WITH s, e ';
            query += 'MERGE (s)-[pu:PUB_AS]->(e) ';
            if(req.body.edition_publisher){
                query += 'MERGE (p:Publisher {name : $editionPublisher}) ' +
                'ON CREATE SET p.uuid = randomUUID(), p.snatches = TOFLOAT(0) ' +
                'MERGE (p)<-[:PUBLISHED_BY]-(e) '
            }
            query += "WITH s, e "
            query += "MERGE (t:Torrent {infoHash: $torrentInfoHash, deleted : false, media : $torrentMedia, format: $torrentFormat, "+
            "res : $torrentRes" +
            "}) SET t.snatches = TOFLOAT(0), t.Fsize = $size, t.created_at = toFloat(TIMESTAMP()), t.uuid = randomUUID() "
            query += "MERGE (t)<-[di:DIST_AS]-(e) " 
        }
        //(:Source)->(:Edition)->(:Torrent), also (:Publisher)->(:Edition). A Publisher is distinct from an Edition (since one publisher may connect to multiple Editions)
       
      params["classes"] = classes;
      params["uniqueID"] = he.encode(req.params.uuid);
      params["name"] = he.encode(req.body.title)
      params["adjDate"] = adjDate;
      params["classes"] = classes;
      params["sourceTitle"] = he.encode(req.body.title)
      params["sourceDate"] = he.encode(req.body.date)
      params["editionPublisher"] = he.encode(req.body.edition_publisher).toLowerCase();
      params["editionPages"] = he.encode(req.body.edition_pages);
      params["editionDate"] = he.encode(req.body.edition_date);
      params["editionTitle"] = he.encode(req.body.edition_title);
      params["editionNo"] = he.encode(req.body.edition_no);
      params["torrentInfoHash"] = torrent.infoHash;
      params["torrentMedia"] = he.encode(torrent.media); //media is ebook/audiobook/album/concert/tv episode (as in documentary, which is an s.type)
      params['torrentFormat'] = he.encode(torrent.format); //media and format are held on the torrent, since the same :Edition node can have both an Ebook and an Audiobook, as when H.L. Mencken translates the Antichrist, and there is a PDF and mp3 of his translation. If you understand this, you know the magic of Gazelle
      params["torrentRes"] = he.encode(torrent.res);
      params["title"] = he.encode(req.body.title);
      params["size"] = parseFloat(torrent.size);
      params["sourceType"] = he.encode(req.body.type)
      params["coverUrl"] = he.encode(req.body.coverUrl)

     if(authors && authors.length > 0){
            authors.forEach(function(author, i){  
               query += 'WITH s, t ' + 
              'OPTIONAL MATCH (a:Author {uuid : $authorUUID' + i + '}) ' +
              'WITH s, a, t ' + 
              'MERGE (s)<-[au:AUTHOR]-(a) '
              params["authorUUID" + i] = author.uuid;
            })
       }

      query += 'RETURN s.uuid AS uuid, t.infoHash AS infoHash '
      session.run(query , params).then(async data => {
            session.close()
            var classTags = ""
            classes.forEach(function(c, i){
              classTags += "#" + he.decode(camelize(c))
              if(i !== classes.length - 1){
                classTags += ", "
              }
            })
            /*postTweet(he.decode(req.body.APA.substring(0, 180)) + " " + params.torrentFormat + 
                 " Torrent at propagate.info/#source?uuid=" + data.records[0]._fields[0] + " " +
                classTags)*/

            
            return res.json({"uuid" : data.records[0].get("uuid")});
        })  
      .catch(function(err){
        if(err.code === "Neo.ClientError.Schema.ConstraintValidationFailed"){
          err = "Torrent infoHash already exists on the site."
        }
        console.log("ERROR: " + err);
        return res.json({errors: [{msg : err}]})
      })
    }
})

app.get('/procWeltgeist', async (req, res) => {
    try {
        // Request 4 bytes of quantum random hex data from lfdr.de
        const response = await fetch('https://lfdr.de/qrng_api/qrng?length=4&format=HEX');
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (!data.qrn) {
            return res.status(500).json({ error: 'Invalid response from QRNG service' });
        }

        // Convert the 8-character hex string into a 32-bit unsigned integer
        const intVal = parseInt(data.qrn, 16);
        
        // Normalize the integer to a float between 0 and 1 (exclusive of 1.0)
        const randomFloat = intVal / 4294967296;

        res.json({ value: randomFloat });
    } catch (err) {
        console.error('Error fetching quantum random number:', err.message);
        res.status(500).json({ error: 'Failed to generate quantum entropy' });
    }
});

if (!process.env.VERCEL) {
  const port = process.env.PORT || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`Server started at http://localhost:${port}`);
  });
}

export default app;