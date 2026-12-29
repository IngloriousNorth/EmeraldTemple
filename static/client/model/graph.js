var Obelisk = {
	nodes : [
	],
	links : [
	]
}

function renewObelisk(){
	Obelisk = {
		nodes :[],
		links: []
	}
}

var graphParams = {
	"source" : "",
	"author" : "",
	"classes" : [],
	"publisher" : ""
}

function resetGraphParams(){
	graphParams.source = "";
	graphParams.author = "";
	graphParams.classes = [];
	graphParams.publisher = "";
}

