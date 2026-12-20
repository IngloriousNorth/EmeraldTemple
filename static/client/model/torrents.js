var tableData;
var dataTable;
var dtRecs; //for DataTable records[]

function refreshDTRecs(){
	dtRecs = [];
}

function insertTableData(data){
	tableData = data;
}

const types = ["Nonfiction", "Fiction", "Holy Book", "Codex", "Journal Article", "Play", "Textbook", "Poetry", "Short Story", "Essay", "Lecture", "Letter", "Children Book", "Classical Music", "Renaissance Art", "Documentary"]
const media = ["Ebook", "Audiobook", "Sheet Music", "Performance", "Painting", "TV Episode", "Video Short", "Feature Film"]
const formats = ["PDF", "mp3", "FLAC", "JPEG", "png", "mkv", "mp4"]
const music_resolutions = ["Unknown kbps", "64kbps", "128kbps", "192kbps", "VBR", "320kbps", "CD", "Vinyl"]
const video_resolutions = ["SD", "720p", "1080p", "4k", "8k"]
const pdf_resolutions = ["Digital", "Scan"]