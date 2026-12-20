var upload;
var initialized;

function initializeUpload(){
	htmlUpload();
	$("#errorsDiv").empty();
	var uuid;
	var params = TEMPEST.paramREC();

	$("#uuid").hide();

	//editing edition
	if(!$.isEmptyObject(params)){
		//source has a uuid, autofilling from .get("/upload")
		if(params.uuid){
			//this comes from the href
			uploadModel.uuid = params.uuid;
			$("#uploadHeading a").text("Editing");
			$("#uploadHeading a").attr("href", "#upload?uuid=" + uploadModel.uuid);
			$("#uuid").show()
			$("#uuid").val(uploadModel.uuid)
			$("#uuid").prop("disabled", true)
			
			$(".DMCA").show();
			$(".merge_source").show();

			$(".newUpload").hide();
			//get the data for this uuid, it's a new format being added
			
			caller = setTimeout(function(){
				//retreives source, class, author nodes from TEMPEST.uuid
				$.get("/upload/" + uploadModel.uuid, function(data){
					$("#up_submit").prop("disabled", false)
					if(!data.record){
						resetUpload();
	
						return;
					}
					
					$("#newUploadHeader a").text(" " + toTitleCase(decodeEntities(decodeEntities(data.record._fields[0]))))
          $("#newUploadHeader a").attr("href", "#node?label=source&uuid=" + uploadModel.uuid);
          $("#newUploadHeader a").addClass("TEMPEST")
          $("#newUploadHeader a").addClass("source")
					$("#newUploadHeader a").click(function(e){
						e.preventDefault();
						TEMPEST.route("#source?uuid=" + uploadModel.uuid)
					})
					$("#title").val(decodeEntities(decodeEntities(data.record._fields[0]))).trigger("change")
					$("#date").val(decodeEntities(decodeEntities(data.record._fields[3]))).trigger("change");
					data.record._fields[1].forEach(function(author){
						addAuthor(author);
					})
					
					if(data.record._fields[2] && data.record._fields[2].length > 0){
						$("#classes_input").val(data.record._fields[2].join(", ")).trigger("change");
					}

					$("#edition_select").empty();
					uploadModel.editions = [];
					$("#edition_select").append("<option value='new'>New Edition</option>")
					$("#edition_select").val("new").trigger("change");
					$(".existing_edition").show();
					$("#edition_select").show();
					$("#edition_select").change(function(){
						if($("#edition_select").val() !== 'new'){
							$("#newEdition").hide();
						}
						else{
							//shows new edition input=text
							$("#newEdition").show();
						}
					})
					//iterates over each edition node from .get/upload
					data.record._fields[4].forEach(function(edition, j){
						var option = document.createElement("option");
						var publisherHtml = "";
						var editionField = "";
			      	data.record._fields[1].forEach(function(field, i){
				      	editionField += field.name ? decodeEntities(decodeEntities(field.name)) : ""
				      	if(data.record._fields[1][i+1]){
				      		editionField += ", "
				      	}
								else if(field.name && !field.name.endsWith(".")){
									editionField += ". "
								}
								else{
									editionField += " "
								}
				      })
			      		//for rome i need to decodeEntities two or even three times
				      editionField += data.record._fields[3] ? "(" + decodeEntities(decodeEntities(data.record._fields[3])) + (edition.date ? "-" + 
				      	decodeEntities(decodeEntities(edition.date)) + "). " : "). ") : ""
				      editionField += decodeEntities(decodeEntities(data.record._fields[0])) + ". "


				      if(edition.publisher){
				        publisherHtml += edition.publisher  ? decodeEntities(decodeEntities(edition.publisher)) : "";
				      }
				     
				      if(edition.title){
				      	if(!edition.title.endsWith(".")){
				      		editionField += decodeEntities(decodeEntities(edition.title)) + ". "
				      	}
				      	else{
				      		editionField += decodeEntities(decodeEntities(edition.title)) + " ";
				      	}
				      }
				      editionField += publisherHtml;
				      if(edition.no){
				      	editionField += "(" + decodeEntities(decodeEntities(edition.no)) + ")"
				      	if(edition.pages){
				      		editionField += ", "
				      	}
				      }
				      if(edition.pages){
				      	editionField += decodeEntities(decodeEntities(edition.pages)) + "."
				      }
						
						$(option).val(editionField);
						$(option).text(editionField);
						$("#edition_select").append(option);
						//pushes the literal edition node (server) to the uploadModel (client). then the server processes that node in .post/upload existing condition
						uploadModel.editions.push(edition);
					})
				
					$("#edition_title").val("");
					$("#edition_title").trigger("change");

					$("#edition_date").trigger("change");

					$("#edition_date").val("").trigger("change");

			
					//$("#edition_title").val($("#edition_select").val());

					//$("#edition_select").off();


					$("#edition_select option").each(function(){
					})

					/*$("#edition_select").change(function(){
						if($("#edition_select").val() !== "new"){
							var pos = $("#edition_select").prop('selectedIndex') - 1;

							//edition array holds old selection
							uploadModel.editions[pos].uuid = data.record._fields[4][pos].uuid;
							uploadModel.edition.edition_uuid = data.record._fields[4][pos].uuid;

							$("#edition_title").val(decodeEntities(uploadModel.editions[pos].title || "")).trigger("change");
							$("#edition_no").val(decodeEntities(uploadModel.editions[pos].no || "")).trigger("change");
							$("#edition_date").val(decodeEntities(uploadModel.editions[pos].date || "")).trigger("change");
							$("#edition_publisher").val(decodeEntities(uploadModel.editions[pos].publisher || "")).trigger("change");
							$("#edition_pages").val(decodeEntities(uploadModel.editions[pos].pages || "")).trigger("change");
							uploadModel.editions[pos].title = data.record._fields[4][pos].title;
							uploadModel.editions[pos].no = data.record._fields[4][pos].no
							uploadModel.editions[pos].date = data.record._fields[4][pos].date 
							uploadModel.editions[pos].publisher = data.record._fields[4][pos].publisher
							uploadModel.editions[pos].pages = data.record._fields[4][pos].pages

						}
						else{
							uploadModel.edition.edition_uuid = "";
							
						}

					})*/
					$("#edition_select").change(function () {
					  var selectedVal = $(this).val();

					  if (selectedVal !== "new") {
					    var pos = $("#edition_select").prop("selectedIndex") - 1;
					    var targetEdition = data.record._fields[4][pos];

					    // Lock edition UUID to existing node
					    uploadModel.edition.edition_uuid = targetEdition.uuid;

					    // Populate inputs and sync uploadModel
					    $("#edition_title")
					      .val(decodeEntities(targetEdition.title || ""))
					      .trigger("change");
					    $("#edition_no")
					      .val(decodeEntities(targetEdition.no || ""))
					      .trigger("change");
					    $("#edition_date")
					      .val(decodeEntities(targetEdition.date || ""))
					      .trigger("change");
					    $("#edition_publisher")
					      .val(decodeEntities(targetEdition.publisher || ""))
					      .trigger("change");
					    $("#edition_pages")
					      .val(decodeEntities(targetEdition.pages || ""))
					      .trigger("change");

					    $("#newEdition").hide();
					  } else {
					    // RESET model for a NEW edition
					    uploadModel.edition = {
					      edition_uuid: null, // Use null instead of string "null"
					      edition_title: "",
					      edition_no: "",
					      edition_date: "",
					      edition_publisher: "",
					      edition_pages: "",
					      edition_img: "",
					    };

					    // Clear input fields
					    $("#edition_title").val("").trigger("change");
					    $("#edition_no").val("").trigger("change");
					    $("#edition_date").val("").trigger("change");
					    $("#edition_publisher").val("").trigger("change");
					    $("#edition_pages").val("").trigger("change");

					    $("#newEdition").show();
					  }
					});


					$("#edition_publisher").change(function(){
						uploadModel.edition.edition_publisher = $("#edition_publisher").val();
					})

					$("#edition_pages").change(function(){
						uploadModel.edition.edition_pages = $("#edition_pages").val();
					})

					$("#edition_img").change(function(){
						uploadModel.edition.edition_img = $("#edition_img").val();
					})

					$("#edition_date").change(function(){
						uploadModel.edition.edition_date = $("#edition_date").val();
					})

					$("#edition_title").change(function(){ //this is the edition or volume, not the publisher
						uploadModel.edition.edition_title = $("#edition_title").val();
					})


					types.forEach(function(val){
						var option = document.createElement("option");
						$(option).val(val);
						$(option).text(decodeEntities(decodeEntities(decodeEntities(val))));
						$("#type").append(option);
						$("#type").val(data.record._fields[6]);
						uploadModel.type = $("#type").val();
					})

					media.forEach(function(val){
							var option = document.createElement("option");
							$(option).val(val);
							$(option).text(decodeEntities(decodeEntities(val)));
							$("#media").append(option);
							uploadModel.torrent.media = $("#media").val();
						})

					formats.forEach(function(val){
							var option = document.createElement("option");
							$(option).val(val);
							$(option).text(decodeEntities(decodeEntities(val)));
							$("#format").append(option);
							uploadModel.torrent.format = $("#format").val();
					})

										// Populate dropdown options without immediately assigning uploadModel.torrent.res
					pdf_resolutions.forEach(function(val){
					    $("#pdf_resolutions").append(new Option(decodeEntities(decodeEntities(val)), val));
					});

					music_resolutions.forEach(function(val){
					    $("#music_resolutions").append(new Option(decodeEntities(decodeEntities(val)), val));
					});

					video_resolutions.forEach(function(val){
					    $("#video_resolutions").append(new Option(decodeEntities(decodeEntities(val)), val));
					});

					// Set resolution based on whichever dropdown is currently visible/active
					uploadModel.torrent.res = $('.resolutions:visible').val() || $("#pdf_resolutions").val();


			
				})
			},100)			
			
		}
	}
	if($.isEmptyObject(params)){
			types.forEach(function(val){
				var option = document.createElement("option");
				$(option).val(val);
				$(option).text(decodeEntities(decodeEntities(val)));
				$("#type").append(option);
				uploadModel.type = $("#type").val();
			})

			media.forEach(function(val){
				var option = document.createElement("option");
				$(option).val(val);
				$(option).text(decodeEntities(decodeEntities(val)));
				$("#media").append(option);
				uploadModel.torrent.media = $("#media").val();

			})

			formats.forEach(function(val){
				var option = document.createElement("option");
				$(option).val(val);
				$(option).text(decodeEntities(decodeEntities(val)));
				$("#format").append(option);
				uploadModel.torrent.format = $("#format").val();

			})

			// Populate dropdown options without immediately assigning uploadModel.torrent.res
			pdf_resolutions.forEach(function(val){
			    $("#pdf_resolutions").append(new Option(decodeEntities(decodeEntities(val)), val));
			});

			music_resolutions.forEach(function(val){
			    $("#music_resolutions").append(new Option(decodeEntities(decodeEntities(val)), val));
			});

			video_resolutions.forEach(function(val){
			    $("#video_resolutions").append(new Option(decodeEntities(decodeEntities(val)), val));
			});

			// Set resolution based on whichever dropdown is currently visible/active
			uploadModel.torrent.res = $('.resolutions:visible').val() || $("#pdf_resolutions").val();


	}



		

}

function addAuthor(data){
	if(!data || !data.name){
		return false;
	}
	uploadModel.authors.push({
		uuid : data.uuid,
		name : data.name
	});

	addAuthorArea(uploadModel.authors[uploadModel.authors.length - 1].uuid, uploadModel.authors[uploadModel.authors.length - 1].name, function(err, div, select, remove, id){

		$(remove).click(function(){
			removeAuthorArea(div, id);
			uploadModel.authors = uploadModel.authors.filter(function( obj ) {
			    return obj.uuid !== data.uuid;
			});
		})
	});

	return false;

}

function htmlUpload(){
	resetUpload();
	TEMPEST.DOM();
	 //updateUpload();

	$("#newEdition").hide();
	$("#edition_select").hide();

	$("#edition").hide();
	$("#edition_check").click(function(){
		if($(this).is(":checked")){
			$("#edition").show();
			$("#newEdition").show();
		}
		else{
			$("#newEdition").hide();
			$("#edition").hide()
		}
	})


	$("#author_importance").hide();
	$("#author_role").hide();
  var apa;
	$("#APA").click(function(e){
		e.preventDefault();
    apa = APA();
		copyToClipboard(apa);
		function copyToClipboard(name) {
		    var $temp = $("<input>");
		    $("body").append($temp);
		    $temp.val(name).select();
		    document.execCommand("copy");
		    $temp.remove();
		}
		function APA(){
		


		  	var publisherHtml = "";
		  	var editionField = "";
		   uploadModel.authors.forEach(function(field, i){
		      	editionField += decodeEntities(decodeEntities(field.name))
		      	if(uploadModel.authors[i+1]){
		      		editionField += ", "
		      	}
					else if(field.name && !field.name.endsWith(".")){
						editionField += ". "
					}
					else{
						editionField += " "
					}
		      })
		      if(!uploadModel.date && $("#edition_date").val()){
		      	editionField += "(" + $("#edition_date").val() + "). ";
		      }
		      else{
		     	 editionField += uploadModel.date ? "(" + 
		     	 uploadModel.date + ($("#edition_date").val() && $("#edition_date").val() !== 
		     	 	uploadModel.date ? "-" + 
		     	 	$("#edition_date").val() + "). " : "). ") : ""

		      }
		      editionField += uploadModel.title + '. '
		      editionField = editionField.replaceAll(':', " - ");
		      editionField = editionField.replaceAll("/", "_");
		      editionField = editionField.replaceAll("\\", "_")
          editionField = editionField.substring(0,150)
		   		if(editionField.length === 150){
		   			editionField = editionField + "..."
		   		}

		      if(uploadModel.edition.edition_publisher){
		      	if(uploadModel.edition.edition_publisher && uploadModel.edition.edition_publisher.endsWith(".")){
		        	publisherHtml += uploadModel.edition.edition_publisher ? uploadModel.edition.edition_publisher + " " : " "
		      	}
		      	else{
		        	publisherHtml += (uploadModel.edition.edition_publisher ? uploadModel.edition.edition_publisher : " ") + 
		        	(uploadModel.type !== "Journal Article" ? ". " : (uploadModel.edition.edition_title ? ", " : "."))
		      	}
		      }
		     if(uploadModel.type === "Journal Article"){
		     	  editionField += publisherHtml;
		     }
		      if(uploadModel.edition.edition_title && uploadModel.edition.edition_title !== ""){
		      	if(!uploadModel.edition.edition_title.endsWith(".")){
		      		editionField += uploadModel.edition.edition_title + (uploadModel.type !== "Journal Article" ? ". " : "")
		      	}
		      	else{
		      		editionField += uploadModel.edition.edition_title + " ";
		      	}
		      }
		      if(uploadModel.type !== "Journal Article"){
		      	editionField += publisherHtml;
		      }
		      if(uploadModel.edition.edition_no){
		      	editionField += "(" + uploadModel.edition.edition_no + ")"
		      	if(uploadModel.edition.edition_pages){
		      		editionField += ", "
		      	}
		      }
		      if(uploadModel.edition.edition_pages){
		      	editionField += uploadModel.edition.edition_pages + "."
		      }
		  
		   		
		   		
		   		
		      return editionField.trim()
		}

	})

    $('input:file').change(function() {
    // Reference the underlying HTMLInputElement
	    var fileList = this.files;
	    var totalSize = 0;

	    for (var i = 0; i < fileList.length; i++) {
	        totalSize += fileList[i].size;
	    }
	    const files = this.files;

  		uploadModel.torrent.size = totalSize;
  		// Get default browser WebSocket trackers
		var defaultWsTrackers = (window.WebTorrent && window.WebTorrent.WEBTORRENT_ANNOUNCE) ? window.WebTorrent.WEBTORRENT_ANNOUNCE : [
		    'wss://tracker.openwebtorrent.com',
		    'wss://tracker.btorrent.xyz'
		];

		// Define traditional UDP / HTTP trackers for desktop clients
		var udpTrackers = [
		    'udp://tracker.opentrackr.org:1337/announce',
		    'udp://explodie.org:6969/announce'
		];

		// Combine all trackers together
		var allTrackers = defaultWsTrackers.concat(udpTrackers, [
		    'wss://tracker.webtorrent.dev'
		]);

		client.seed(files, { announce: allTrackers }, function(torrent) {
  			console.log(torrent);
			uploadModel.torrent.infoHash = torrent.infoHash;
			// 1. Create a Blob from the raw torrent file buffer
			const torrentBlob = new Blob([torrent.torrentFile], { type: 'application/x-bittorrent' });
			const torrentBlobURL = URL.createObjectURL(torrentBlob);

			// 2. Format custom download filename (fallback to infoHash if name missing)
			const fileName = (torrent.name || torrent.infoHash) + '.torrent';
			$("#MG").empty();

			// 3. Append the download link using the valid Blob URL
			$("#MG").append('<br><a href="' + torrentBlobURL + '" download="' + fileName + '">[Torrent]</a>');
            $("#MG").append("&nbsp;<a href='" + getMagnetURI(torrent.infoHash) + "'>[magnetURI]</a>");     		
		});
  	})

	$("#title").change(function(){
		uploadModel.title = $("#title").val();
	})


	$("#date").change(function(){
		uploadModel.date = $("#date").val();
	})


	$("#type").change(function(){
		uploadModel.type = $("#type").val();
	})

	$("#media").change(function(){
		uploadModel.torrent.media = $(this).val();
	})
	
	$("#format").change(function() {
	    var selectedFormat = $(this).val();
	    uploadModel.torrent.format = selectedFormat;

	    // Hide all first
	    $(".resolutions").hide();

	    // Show the specific one based on format
	    switch (selectedFormat) {
	        case "mp3":
	        case "FLAC":
	            $("#music_resolutions").show();
	            break;
	        case "mp4":
	        case "mkv (x264)":
	        case "mkv":
	            $("#video_resolutions").show();
	            break;
	        case "png":
	        case "JPEG":
	            $("#image_resolutions").show();
	            break;
	        case "PDF":
	            $("#pdf_resolutions").show();
	            break;
	    }

	    // Use the :visible selector instead of a custom attribute
	        uploadModel.torrent.res = $('.resolutions:visible').val();
	        console.log("Current Resolution:", uploadModel.torrent.res);
	});

	$(".resolutions").change(function(){
		console.log($(this).val())
		var res = $(this).val();
		uploadModel.torrent.res = res;
	})

	$("#edition_publisher").change(function(){
		uploadModel.edition.edition_publisher = $("#edition_publisher").val();
	})

	$("#edition_title").change(function(){
		uploadModel.edition.edition_title = $("#edition_title").val();

	})

	$("#edition_date").change(function(){
		uploadModel.edition.edition_date = $("#edition_date").val();
	})

	$("#edition_pages").change(function(){
		uploadModel.edition.edition_pages = $("#edition_pages").val();
	})

	$("#edition_img").change(function(){
		uploadModel.edition.edition_img = $("#edition_img").val();
	})

	$("#edition_no").change(function(){
		uploadModel.edition.edition_no = $("#edition_no").val()
	})

	

	$("#add_author").click(function(e){
		e.preventDefault();

      $("body").css("cursor", "progress");
		$.post("/add_author", {name : $("#author_input").val()}, function(data){
        $("body").css("cursor", "default");
			addAuthor(data);
		})
	})


	$("#create_author").off("click");
	$("#create_author").click(function(e){
		e.preventDefault();
       $("body").css("cursor", "progress");
		var retVal = confirm("Are you sure this author does not exist? Please create Author using APA format: Last name, Initials");
           if( retVal === false ) {
              return false;
          }
		$.post("/create_author", {name : $("#author_input").val()}, function(data){
         $("body").css("cursor", "default");
			addAuthor(data);
		})
	})

	$("#classes_input").change(function(){
		uploadModel.classes = $("#classes_input").val().split(",");		
	})

	$("#up_submit").off("click");
	$("#up_submit").click(function(e){
		e.preventDefault();
    /*if($("#link_address").val() === ""){
      alert("You must enter a valid LINK address, even if your torrent is in the Public Domain.")
      return;
    }*/
		$("#up_submit").prop("disabled", true)
		$("body").css("cursor", "progress");
		$.post("/upload/" + uploadModel.uuid, {size: uploadModel.torrent.size, APA : apa, type: uploadModel.type, edition_pages : uploadModel.edition.edition_pages, edition_publisher : uploadModel.edition.edition_publisher,
		 date: uploadModel.date, title : uploadModel.title, authors : JSON.stringify(uploadModel.authors), torrent : JSON.stringify(uploadModel.torrent), 
			edition_date : $("#edition_date").val(), edition_uuid : uploadModel.edition.edition_uuid, 
			edition_title : uploadModel.edition.edition_title, edition_no : uploadModel.edition.edition_no, classes : JSON.stringify(uploadModel.classes)},
			 function(data){
			 	$("body").css("cursor", "default");
			if(data.errors && data.errors.length > 0){
				console.log(data.errors)
				addError(data.errors[0].msg);
       			alert(data.errors[0].msg)
				$("#up_submit").prop("disabled", false)
        return;
			}
			else{				
				resetUpload();
			}
			if(data.uuid)
				//postHealth();
				TEMPEST.route("#node?label=source&uuid=" + data.uuid);
			return false; 
		})
	})


	initialized = true;

}

function resetUpload(){
	$(".resolutions").hide();
	$("#pdf_resolutions").show();
	$(".newUpload").show();
	$("#newUploadHeader a").text("")
	authorCount = 0;

	$("#edition_select").empty();
	$("#edition_select").off("change");
	$(".torrentArea").empty();
	uploadModel.torrent = {infoHash : "", media : "", format : ""};
	uploadModel.uuid = undefined;
	uploadModel.edition = {
	edition_date : "",
	edition_title : "",
	edition_img : "",
	edition_publisher : "",
	edition_no : "",
	edition_pages : "",
	edition_uuid : null
	};

	uploadModel.editions = [];
	uploadModel.date = "";
	uploadModel.authors = [];
	uploadModel.classes = []
	uploadModel.title = "";

	$(".merge_source").hide();
	$("#merge_source_input").val("");
	$("#uploadHeading a").text("Upload")

	$("#MG").empty();

	$(".torrent_a").remove();

	$("#title").val("");
	$("#date").val("");

	$("#author_input").val("");
	$(".removeAuthor").click();
	$(".author_break").remove();

	$("#upload_files").val(null);
	$("#classes_input").val("");


	$("#edition_publisher").val("");
	$("#edition_pages").val("");
	$("#edition_title").val("");
	$("#edition_date").val("");
	$("#edition_img").val("");
	$("#edition_no").val("");

	$("#edition_title").prop("disabled",false)
	$("#edition_date").prop("disabled",false)
	$("#edition_no").prop("disabled",false)
	$("#edition_publisher").prop("disabled",false)
	$("#edition_pages").prop("disabled",false)

	//$("#tags_select").val("----")

	$("#edition_check").prop("checked", false)
	$("#edition").hide();

	//$("#edition_select").append("<option selected value='Standard Edition'>Standard Edition</option>")
	$("#edition_select").hide();
	$(".existing_edition").hide();
	//$("#media").val("ebook");
	//$("#format").val("PDF")

	$(".break").remove();

	$("#type").empty();
	$("#media").empty();
	$("#format").empty();
	$(".resolutions").empty();
	$("#image_resolutions").val("");
	$("#up_submit").prop("disabled", false)

	//$("#errorsDiv").empty();
}
	
