function assertScrollPause(){
    function stopScroll(e){
        if(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].indexOf(e.code) > -1) {
              e.preventDefault();
        }
      }

      $(".torrents_graph").on("mouseenter", function () {
            // Your existing keydown logic
            window.addEventListener("keydown", stopScroll);

            // FIX: Explicitly handle the wheel event on the graph container
            // Use the native DOM element to set passive: false
            
        });

      $(".torrents_graph").on('mouseleave', function () {
        window.removeEventListener("keydown", stopScroll);
      });

      $(".node_graph").on("mouseenter", function () {
            // Your existing keydown logic
            window.addEventListener("keydown", stopScroll);

            // FIX: Explicitly handle the wheel event on the graph container
            // Use the native DOM element to set passive: false
            
        });

      $(".node_graph").on('mouseleave', function () {
        window.removeEventListener("keydown", stopScroll);
      });
}

function removeGraph(containerSelector) {
    const container = document.querySelector(containerSelector);
    if (!container) return;

    // 1. If you saved your Graph instance globally or locally, call _destructor() if available
    if (window.myGraphInstance && typeof window.myGraphInstance._destructor === 'function') {
        window.myGraphInstance._destructor();
    }

    // 2. Wipe the container HTML clean to remove canvas, A-Frame elements, and tooltips
    container.innerHTML = '';
}


