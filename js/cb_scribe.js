export default {
	// 1. Source-based recommendation (Original)
	 warp: function(driver, uuid, cb){
	 	const mahoo = this.mahoo;
	 	var query = ""
	 	
	 	/*const sentinel = `
	 		UNWIND $notion AS hName
	 		MATCH (h:Hieroglyph {name : hName})<-[:CB_SCRIBE]-(c:Class)
	 		MATCH (c)-[:TAGS]->(s:Source)-[:PUB_AS]->(:Edition)-[:DIST_AS]-(t:Torrent) WHERE t.deleted = false
	 		
	 		WITH c, collect(DISTINCT s) AS allSources

	 		with c, size(allSources) AS localFrequency
	 		ORDER BY localFrequency DESC
	 		LIMIT 1

	 		MATCH (c)-[:TAGS]->(s:Source)
	 	`

	 	const weltgeist = `
	        // 1. Unwind obelisk hieroglyphs and match valid sources and their classes
	        UNWIND $notion AS hName
	        MATCH (h:Hieroglyph {name: hName})<-[:CB_SCRIBE]-(s:Source)
	        MATCH (s)-[:PUB_AS]->(:Edition)-[:DIST_AS]->(t:Torrent) WHERE t.deleted = false
	        MATCH (s)<-[:TAGS]-(c:Class)
	        
	        // 2. Group by class and collect unique sources, then cap at 5 sources per class
	        WITH s, collect(DISTINCT c) AS allClasses
	        
	        // 3. Count the capped frequency, order descending, and take the top 1
	        WITH s, size(allClasses) AS localFrequency
	        ORDER BY localFrequency DESC
	        LIMIT 1
	        
	        // 4. Traverse from winning class to connected nodes and verify active torrents safely
	        MATCH (s)<-[:TAGS]-(c:Class)`
	    

	    
	    if(propositional_content.length >= 7){
	    	query += weltgeist;
	    }
	    else{
	    	query += sentinel;
	    }*/

	    query += `MATCH (n {uuid: $uuid})
				CALL {
				  WITH n
				  MATCH (n:Source)
				  RETURN n AS seedSource
				  UNION
				  WITH n
				  MATCH (n:Author)-[:AUTHOR]->(seedSource:Source)
				  RETURN seedSource
				  UNION
				  WITH n
				  MATCH (n:Publisher)<-[:PUBLISHED_BY]-(:Edition)<-[:PUB_AS]-(seedSource:Source)
				  RETURN seedSource
				  UNION
				  WITH n
				  MATCH (n:Class)-[:TAGS]->(seedSource:Source)
				  RETURN seedSource
				}
				WITH DISTINCT seedSource
				MATCH (seedSource)<-[:TAGS]-(c1:Class)-[:TAGS]->(s:Source)<-[:TAGS]-(c2:Class)
				WHERE c2 <> c1
				  AND s <> seedSource
				CALL {
				  WITH c2, s
				  MATCH (a:Author)-[:AUTHOR]->(s)
				  RETURN a AS target
				  UNION
				  WITH c2
				  RETURN c2 AS target
				  UNION
				  WITH c2
				  MATCH (c2)-[:TAGS]->(target:Source)
				  WHERE EXISTS {
				    MATCH (target)-[:PUB_AS]->(:Edition)-[:DIST_AS]->(t:Torrent {deleted: false})
				  }
				  RETURN target
				  UNION
				  WITH c2, s
				  MATCH (p:Publisher)<-[:PUBLISHED_BY]-(:Edition)<-[:PUB_AS]-(s)
				  RETURN p AS target
				}
				WITH DISTINCT target
				WHERE (target:Author OR target:Class OR target:Source OR target:Publisher)
				  AND target.uuid <> $uuid
				RETURN target, labels(target)[0] AS label
				LIMIT 30
	    `;
		

		const session = driver.session();
		session.run(query, { uuid : uuid })
        .then(data => {
        	console.log(data.records[0])
            session.close();
            if(!data.records[0])
            	mahoo(driver, cb);
            else
            	cb(data);
        })
        .catch(err => {
            session.close();
            console.error("Neo4j Recommend Source Error:", err);
        });
	},
	mahoo : function(driver, cb){
		const session = driver.session();
		const query = `MATCH (n:Source|Author|Class|Publisher) WHERE (n:Source AND (n)-[:PUB_AS]->(:Edition)-[:DIST_AS]->(:Torrent {deleted: false}))
		        OR 
		        (n:Class AND (n)-[:TAGS]->(:Source)-[:PUB_AS]->(:Edition)-[:DIST_AS]->(:Torrent {deleted: false}))
		        OR 
		        (n:Author AND (n)-[:AUTHOR]->(:Source)-[:PUB_AS]->(:Edition)-[:DIST_AS]->(:Torrent {deleted: false}))
		        OR 
		        (n:Publisher AND (n)-[:PUB_AS]->(:Edition)-[:DIST_AS]->(:Torrent{deleted : false}))
				RETURN n ORDER BY rand() LIMIT 1 `
		session.run(query, {}).then(data=>{
			cb(data);
		})
	}
}
